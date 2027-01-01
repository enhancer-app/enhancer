import { afterEach, expect, jest, spyOn, test } from "bun:test";
import * as preact from "preact";
import * as i18n from "$shared/i18n/i18n.ts";
import { loadInChunks } from "$shared/utils/chunk.utils.ts";
import type { Language } from "$types/shared/i18n/i18n.types.ts";
import type { PinnedChannelUser } from "$types/platforms/twitch/twitch.api.types.ts";

(globalThis as { __channel__?: string }).__channel__ = "canary";
const { formatViewerCount, getUnfollowedChannels } =
	await import("$twitch/modules/pinned-channels/pinned-channels.data.ts");
const { default: PinnedChannelsModule } = await import("$twitch/modules/pinned-channels/pinned-channels.module.tsx");
delete (globalThis as { __channel__?: string }).__channel__;

const originals = (["document", "window"] as const).map(
	(name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const,
);

afterEach(() => {
	jest.restoreAllMocks();
	for (const [name, descriptor] of originals) {
		if (descriptor) Object.defineProperty(globalThis, name, descriptor);
		else Reflect.deleteProperty(globalThis, name);
	}
});

function user(login: string, changes: Partial<PinnedChannelUser> = {}): PinnedChannelUser {
	return {
		login,
		displayName: login.toUpperCase(),
		profileImageURL: null,
		self: { follower: null },
		stream: null,
		lastBroadcast: null,
		...changes,
	};
}

function stream(viewersCount: number): PinnedChannelUser["stream"] {
	return { title: "Title", viewersCount, createdAt: "2026-12-29T18:00:00Z", previewImageURL: null, game: null };
}

test("lists only pinned channels the user does not follow, live ones with most viewers first", () => {
	const channels = getUnfollowedChannels(
		[
			user("offline_old", { lastBroadcast: { startedAt: "2026-01-01T00:00:00Z" } }),
			user("followed", { self: { follower: { followedAt: "2026-01-01T00:00:00Z" } }, stream: stream(999) }),
			null,
			user("small", { stream: stream(5) }),
			user("offline_new", { lastBroadcast: { startedAt: "2026-12-01T00:00:00Z" } }),
			user("big", { stream: stream(50) }),
		],
		1234,
	);

	expect(channels.map((channel) => channel.login)).toEqual(["big", "small", "offline_new", "offline_old"]);
	expect(channels[0]).toMatchObject({
		platform: "twitch",
		displayName: "BIG",
		live: true,
		viewers: 50,
		startedAt: Date.parse("2026-12-29T18:00:00Z"),
		pinned: true,
		checkedAt: 1234,
	});
});

test("shortens viewer counts the way Twitch does in each language", () => {
	const format = (language: Language) => {
		spyOn(i18n, "getLanguage").mockReturnValue(language);
		return [23, 1764, 38104, 1_250_000].map(formatViewerCount);
	};

	expect(format("de" as Language)).toEqual(["23", "1.764", "38.104", "1,3\u00a0Mio."]);
	expect(format("en")).toEqual(["23", "1.8K", "38.1K", "1.3M"]);
});

test("loads long lists in chunks and keeps the order", async () => {
	const chunks: number[][] = [];
	const results = await loadInChunks([1, 2, 3, 4, 5], 2, async (chunk) => {
		chunks.push(chunk);
		return chunk.map((item) => item * 10);
	});

	expect(chunks).toEqual([[1, 2], [3, 4], [5]]);
	expect(results).toEqual([10, 20, 30, 40, 50]);
});

class FakeElement {
	id = "";
	parentElement: FakeElement | null = null;
	children: FakeElement[] = [];

	constructor(readonly name = "div") {}

	get isConnected(): boolean {
		return this.name === "content" || !!this.parentElement?.isConnected;
	}

	get firstElementChild() {
		return this.children[0] ?? null;
	}

	get nextElementSibling() {
		const siblings = this.parentElement?.children ?? [];
		return siblings[siblings.indexOf(this) + 1] ?? null;
	}

	querySelector() {
		const liveRow = this.children.find((child) => child.name === "live");
		return liveRow ? { closest: () => ({ parentElement: liveRow }) } : null;
	}

	insert(index: number, child: FakeElement) {
		child.remove();
		child.parentElement = this;
		this.children.splice(index, 0, child);
	}

	prepend(child: FakeElement) {
		this.insert(0, child);
	}

	after(child: FakeElement) {
		child.remove();
		this.parentElement?.insert(this.parentElement.children.indexOf(this) + 1, child);
	}

	remove() {
		if (this.parentElement) this.parentElement.children = this.parentElement.children.filter((item) => item !== this);
		this.parentElement = null;
	}
}

function setup(...rows: string[]) {
	const page = { pathname: "/directory/following", content: createContent(...rows) };
	const define = (name: string, value: unknown) =>
		Object.defineProperty(globalThis, name, { configurable: true, value });
	define("window", { location: page });
	define("document", { createElement: () => new FakeElement("pinned"), querySelector: () => page.content });
	const render = spyOn(preact, "render").mockImplementation(() => {});
	const module = new PinnedChannelsModule(
		{} as never,
		{} as never,
		{ getGlobal: () => ({ pinnedStreamersEnabled: true }) } as never,
		{} as never,
		{} as never,
		{ onBroadcast() {}, send: async () => ({ platform: "twitch", logins: [] }) } as never,
		{} as never,
		{} as never,
		{} as never,
	);
	module.initialize();
	return { page, render, update: () => module["update"](), rows: () => page.content.children.map(({ name }) => name) };
}

function createContent(...rows: string[]) {
	const content = new FakeElement("content");
	rows.forEach((name, index) => content.insert(index, new FakeElement(name)));
	return content;
}

test("puts the pinned row between the live and the recommended channels", () => {
	const { update, rows, render } = setup("live", "recommended", "continue");

	update();
	update();

	expect(rows()).toEqual(["live", "pinned", "recommended", "continue"]);
	expect(render).toHaveBeenCalledTimes(1);
});

test("comes first without a live row and moves below it once Twitch adds one", () => {
	const { page, update, rows } = setup("recommended");
	update();
	expect(rows()).toEqual(["pinned", "recommended"]);

	page.content.prepend(new FakeElement("live"));
	update();

	expect(rows()).toEqual(["live", "pinned", "recommended"]);
});

test("unmounts on the other tabs and mounts again when Twitch replaces the page", () => {
	const { page, update, rows, render } = setup("live", "recommended");
	update();

	page.pathname = "/directory/following/live";
	update();
	expect(rows()).toEqual(["live", "recommended"]);
	expect(render).toHaveBeenLastCalledWith(null, expect.anything());

	page.pathname = "/directory/following/";
	update();
	page.content = createContent("live", "recommended");
	update();
	expect(rows()).toEqual(["live", "pinned", "recommended"]);
});
