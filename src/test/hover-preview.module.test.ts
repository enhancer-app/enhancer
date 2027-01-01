import { afterEach, beforeEach, expect, jest, spyOn, test } from "bun:test";
import * as preact from "preact";

(globalThis as { __channel__?: string }).__channel__ = "canary";
const { default: ReactUtils } = await import("$shared/utils/react.utils.ts");
const { default: TwitchUtils } = await import("$twitch/twitch.utils.ts");
const { default: HoverPreviewModule } = await import("$twitch/modules/hover-preview/hover-preview.module.tsx");
delete (globalThis as { __channel__?: string }).__channel__;

const GLOBALS = ["document", "window", "Element"] as const;
const originals = GLOBALS.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);

beforeEach(() => void jest.useFakeTimers());

afterEach(() => {
	jest.useRealTimers();
	jest.restoreAllMocks();
	for (const [name, descriptor] of originals) {
		if (descriptor) Object.defineProperty(globalThis, name, descriptor);
		else Reflect.deleteProperty(globalThis, name);
	}
});

class FakeElement {
	id = "";
	style = {};
	parent: FakeElement | null = null;
	connected = true;

	get isConnected(): boolean {
		return this.parent ? this.parent.isConnected : this.connected;
	}

	closest(_selector: string): FakeElement | null {
		return null;
	}

	append(child: FakeElement) {
		child.parent = this;
	}

	remove() {
		this.parent = null;
		this.connected = false;
	}
}

class Thumbnail extends FakeElement {
	readonly image = new FakeElement();
	blurred = false;
	twitchVideo = false;
	readonly twitchTile = { memoizedProps: { phase: "idle" }, alternate: null as object | null };

	constructor(
		public href: string,
		private readonly live = true,
	) {
		super();
		this.image.parent = this;
	}

	closest(selector: string) {
		if (selector.includes("preview-card-image-link")) return this;
		return selector === ".blurred-preview-card-image" && this.blurred ? this : null;
	}

	querySelector(selector: string) {
		if (selector === ".tw-aspect") return this.image;
		if (selector === "img") return { __reactFiber$test: { memoizedProps: {}, return: this.twitchTile } };
		return (selector.startsWith("video") ? this.twitchVideo : this.live) ? this : null;
	}

	getAttribute() {
		return this.href;
	}
}

function setup(pathname = "/directory/following") {
	const settings = { followingHoverPreviewEnabled: true };
	const location = { pathname };
	const listeners = new Map<string, (event: unknown) => void>();
	const playing = new Map<unknown, string>();
	const globals = {
		document: {
			createElement: () => new FakeElement(),
			addEventListener: (type: string, listener: (event: unknown) => void) => listeners.set(type, listener),
			removeEventListener: (type: string) => listeners.delete(type),
		},
		window: { location },
		Element: FakeElement,
	};
	for (const name of GLOBALS) Object.defineProperty(globalThis, name, { configurable: true, value: globals[name] });
	spyOn(preact, "render").mockImplementation((node, host) => {
		if (node) playing.set(host, (node as { props: { login: string } }).props.login);
		else playing.delete(host);
	});

	const unused = {} as never;
	const cache = { get: () => settings } as never;
	const twitchUtils = new TwitchUtils(new ReactUtils());
	const module = new HoverPreviewModule(unused, unused, cache, unused, unused, unused, unused, twitchUtils, unused);
	const [update, refreshSettings] = module.config.appliers.map(({ callback }) => callback as () => void);
	update();
	return {
		location,
		listeners,
		update,
		playing: () => [...playing.values()],
		over: (target: unknown) => listeners.get("mouseover")?.({ target }),
		leaveWindow: () => listeners.get("mouseout")?.({ relatedTarget: null }),
		hover: (thumbnail: Thumbnail) => {
			listeners.get("mouseover")?.({ target: thumbnail });
			jest.advanceTimersByTime(300);
		},
		turnOff: () => {
			settings.followingHoverPreviewEnabled = false;
			refreshSettings();
		},
	};
}

test("plays a live thumbnail once the pointer rests on it", () => {
	const { over, playing } = setup();
	const thumbnail = new Thumbnail("/Posty?tt_medium=following_directory");
	over(thumbnail);
	jest.advanceTimersByTime(299);
	expect(playing()).toEqual([]);
	over(thumbnail);
	jest.advanceTimersByTime(1);
	expect(playing()).toEqual(["posty"]);
});

test("plays one stream at a time and stops when the pointer leaves", () => {
	const { hover, over, leaveWindow, playing } = setup("/directory/following/live");
	const first = new Thumbnail("/first");
	hover(first);
	over(new Thumbnail("/skipped"));
	expect(playing()).toEqual([]);
	hover(new Thumbnail("/second"));
	expect(playing()).toEqual(["second"]);
	leaveWindow();
	expect(playing()).toEqual([]);
	jest.advanceTimersByTime(1000);
	expect(playing()).toEqual([]);
});

test("stops when the pointer moves from a thumbnail to another part of the page", () => {
	const { hover, over, playing } = setup();
	hover(new Thumbnail("/posty"));
	expect(playing()).toEqual(["posty"]);
	over(new FakeElement());
	expect(playing()).toEqual([]);

	over(new Thumbnail("/posty"));
	jest.advanceTimersByTime(299);
	over(new FakeElement());
	jest.advanceTimersByTime(1000);
	expect(playing()).toEqual([]);
});

test("leaves videos and blurred thumbnails alone", () => {
	const { hover, playing } = setup();
	const blurred = Object.assign(new Thumbnail("/posty"), { blurred: true });
	for (const thumbnail of [new Thumbnail("/videos/123", false), new Thumbnail("/videos/123"), blurred]) {
		hover(thumbnail);
		expect(playing()).toEqual([]);
	}
});

test("never starts while Twitch plays its own preview", () => {
	const states: ((thumbnail: Thumbnail) => void)[] = [
		({ twitchTile }) => (twitchTile.memoizedProps.phase = "previewing"),
		({ twitchTile }) => (twitchTile.alternate = { memoizedProps: { phase: "previewing" } }),
		(thumbnail) => (thumbnail.twitchVideo = true),
	];
	for (const setState of states) {
		const { hover, playing } = setup();
		const thumbnail = new Thumbnail("/posty");
		setState(thumbnail);
		hover(thumbnail);
		expect(playing()).toEqual([]);
	}
});

test("stops when Twitch changes the tile below a resting pointer", () => {
	const changes: ((thumbnail: Thumbnail) => void)[] = [
		(thumbnail) => thumbnail.remove(),
		(thumbnail) => (thumbnail.href = "/other"),
		(thumbnail) => (thumbnail.twitchVideo = true),
	];
	for (const change of changes) {
		const { hover, update, playing } = setup();
		const thumbnail = new Thumbnail("/posty");
		hover(thumbnail);
		update();
		expect(playing()).toEqual(["posty"]);
		change(thumbnail);
		update();
		expect(playing()).toEqual([]);
	}
});

test("listens only on the Following page and only while it is turned on", () => {
	expect(setup("/directory/category/chess").listeners.size).toBe(0);
	expect(setup("/directory/followings").listeners.size).toBe(0);

	const page = setup();
	page.hover(new Thumbnail("/posty"));
	page.location.pathname = "/posty";
	page.update();
	expect(page.playing()).toEqual([]);
	expect(page.listeners.size).toBe(0);

	const setting = setup();
	setting.over(new Thumbnail("/posty"));
	setting.turnOff();
	jest.advanceTimersByTime(300);
	expect(setting.playing()).toEqual([]);
	expect(setting.listeners.size).toBe(0);
});
