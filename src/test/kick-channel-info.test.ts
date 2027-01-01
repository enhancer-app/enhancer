import { afterEach, expect, jest, spyOn, test } from "bun:test";
import * as preact from "preact";
import { KICK_DEFAULT_SETTINGS } from "$kick/kick.constants.ts";
import KickUtils from "$kick/kick.utils.ts";
import SelectorModuleApplier from "$shared/module/applier/selector-module-applier.ts";
import CommonUtils from "$shared/utils/common.utils.ts";
import ReactUtils from "$shared/utils/react.utils.ts";
import type { KickEvents } from "$types/platforms/kick/kick.events.types.ts";
import type { KickSettings } from "$types/platforms/kick/kick.settings.types.ts";
import type { KickStorage } from "$types/platforms/kick/kick.storage.types.ts";

(globalThis as { __channel__?: string }).__channel__ = "canary";
const { default: ChannelSectionModule } = await import("$kick/modules/channel-section/channel-section.module.tsx");
const { ChannelSectionComponent } = await import("$shared/components/channel-section/channel-section.component.tsx");
delete (globalThis as { __channel__?: string }).__channel__;

const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
const originalWindow = Object.getOwnPropertyDescriptor(globalThis, "window");

afterEach(() => {
	jest.useRealTimers();
	jest.restoreAllMocks();
	for (const [name, descriptor] of [
		["document", originalDocument],
		["window", originalWindow],
	] as const) {
		if (descriptor) Object.defineProperty(globalThis, name, descriptor);
		else Reflect.deleteProperty(globalThis, name);
	}
});

class Wrapper {
	parent?: ReturnType<typeof panelHost>;
	props?: Parameters<typeof ChannelSectionComponent>[0];
	classList = new Set<string>();

	get isConnected(): boolean {
		return !!this.parent?.isConnected;
	}

	remove() {
		if (this.parent) this.parent.children.splice(this.parent.children.indexOf(this), 1);
		this.parent = undefined;
	}
}

function panelHost() {
	const children: Wrapper[] = [];
	return {
		isConnected: true,
		children,
		append(wrapper: Wrapper) {
			wrapper.remove();
			children.push(wrapper);
			wrapper.parent = this;
		},
	};
}

function channelContent(slug: string, channelId: number) {
	const attributes = new Map<string, string>();
	const host = panelHost();
	const { children } = host;
	const belowAbout = panelHost();
	const row = {
		get nextElementSibling() {
			return belowAbout.children[0];
		},
		after: (wrapper: Wrapper) => belowAbout.append(wrapper),
	};
	const section = { closest: (selector: string) => (selector.includes("xl:flex-row") ? row : null) };
	const description = { closest: (selector: string) => (selector === "section" ? section : null) };
	return {
		...host,
		__reactFiber$test: { return: { memoizedProps: { slug, channelId } } },
		aboutVisible: false,
		row,
		closest(selector: string) {
			if (selector !== "main" || !this.aboutVisible) return null;
			return { querySelector: (query: string) => (query.includes("channel-about-description") ? description : null) };
		},
		contains: (child: Wrapper) => children.includes(child),
		getAttribute: (name: string) => attributes.get(name) ?? null,
		hasAttribute: (name: string) => attributes.has(name),
		setAttribute: (name: string, value: string) => attributes.set(name, value),
		querySelector: (selector: string) => children.find((child) => child.classList.has(selector.slice(1))),
	};
}

function links(tree: preact.ComponentChildren): string[] {
	return preact.toChildArray(tree).flatMap((node) => {
		if (!preact.isValidElement(node)) return [];
		if ("href" in node.props && typeof node.props.href === "string") return [node.props.href];
		return links(node.props.children);
	});
}

function clickPin(tree: preact.ComponentChildren): boolean {
	return preact.toChildArray(tree).some((node) => {
		if (!preact.isValidElement(node)) return false;
		const { props } = node;
		if (
			"aria-label" in props &&
			props["aria-label"] === "Pin streamer" &&
			"onClick" in props &&
			typeof props.onClick === "function"
		) {
			props.onClick();
			return true;
		}
		return clickPin(props.children);
	});
}

async function setup() {
	const first = channelContent("first", 1);
	const second = channelContent("second", 2);
	const contents = [first, second];
	const location = { pathname: "/second" };
	const times = new Map<string, number | "error" | "timeout">([
		["first", 60],
		["second", 240],
	]);
	const pins: string[] = [];
	const worker = {
		onBroadcast() {},
		async send(action: string, payload: { channel: string; login: string }) {
			if (action === "getWatchtime") {
				const time = times.get(payload.channel);
				if (time === "error") throw new Error("The database connection is closing.");
				return time === "timeout" ? null : { time };
			}
			if (action === "setChannelPinned") pins.push(payload.login);
		},
	};
	Object.defineProperty(globalThis, "window", { configurable: true, value: { location } });
	Object.defineProperty(globalThis, "document", {
		configurable: true,
		value: {
			createElement: () => new Wrapper(),
			querySelector: () => second,
			querySelectorAll: () => contents.filter((content) => content.isConnected),
		},
	});
	jest.useFakeTimers();
	spyOn(preact, "render").mockImplementation((node, root) => {
		Object.assign(root, { props: preact.isValidElement(node) ? node.props : undefined });
	});
	const commonUtils = new CommonUtils();
	const utils = new KickUtils(new ReactUtils(), commonUtils);
	const module = new ChannelSectionModule(
		{} as never,
		{} as never,
		{ get: () => KICK_DEFAULT_SETTINGS, getGlobal: () => ({ pinnedStreamersEnabled: true }) } as never,
		{ commonUtils } as never,
		{} as never,
		worker as never,
		{} as never,
		utils,
		{} as never,
	);
	module["logger"] = { error() {} } as never;
	await module.initialize();
	const applier = new SelectorModuleApplier<KickEvents, KickStorage, KickSettings>({ error: console.error } as never);
	await applier.apply(module);
	const scan = async () => {
		applier["run"]();
		await jest.advanceTimersByTimeAsync(0);
	};
	return { first, second, times, pins, location, scan, utils };
}

test("keeps each cached Kick panel's links, pin action and watch time tied to its own channel", async () => {
	const { first, second, times, pins, location, scan, utils } = await setup();
	expect(utils.getChannelInfo()?.slug).toBe("second");
	expect(utils.getChannelInfo({} as Element)).toBeUndefined();
	await scan();
	location.pathname = "/first";
	times.set("first", 120);
	times.set("second", 360);
	await jest.advanceTimersByTimeAsync(5000);
	for (const [content, login, time] of [
		[first, "first", 120],
		[second, "second", 240],
	] as const) {
		const props = content.children[0]?.props;
		if (!props) throw new Error(`Missing panel for ${login}`);
		expect(props.displayName.value).toBe(login);
		expect(props.login.value).toBe(login);
		const panel = ChannelSectionComponent(props);
		expect(links(panel)).toEqual([`https://streamscharts.com/channels/${login}?platform=kick`]);
		expect(props.watchTime.value).toBe(time);
		expect(clickPin(panel)).toBe(true);
	}
	expect(pins).toEqual(["first", "second"]);
});

test("remounts a cleaned-up Kick panel once when the same channel content returns", async () => {
	const { first, second, scan } = await setup();
	await scan();
	const old = first.children[0];
	expect(old.props?.login.value).toBe("first");
	first.isConnected = false;
	await jest.advanceTimersByTimeAsync(5000);
	expect(old.props).toBeUndefined();
	first.isConnected = true;
	await scan();
	await scan();
	expect(first.children).toHaveLength(1);
	expect(first.children[0].props?.login.value).toBe("first");
	expect(second.children).toHaveLength(1);
	expect(second.children[0].props?.login.value).toBe("second");
});

test("updates the links, watch time and pin target when Kick reuses a channel content element", async () => {
	const { first, second, times, pins, location, scan } = await setup();
	await scan();
	expect(second.children[0].props?.login.value).toBe("second");
	second.__reactFiber$test.return.memoizedProps = { slug: "third", channelId: 3 };
	location.pathname = "/third";
	times.set("third", 480);
	await scan();
	await scan();
	expect(second.children).toHaveLength(1);
	const props = second.children[0].props;
	if (!props) throw new Error("Missing panel after channel change");
	expect(props.displayName.value).toBe("third");
	expect(props.watchTime.value).toBe(480);
	const panel = ChannelSectionComponent(props);
	expect(links(panel)).toEqual(["https://streamscharts.com/channels/third?platform=kick"]);
	expect(clickPin(panel)).toBe(true);
	expect(pins).toEqual(["third"]);
	expect(first.children[0].props?.login.value).toBe("first");
});

test("moves a Kick card after its own About row when it loads and back when it disappears", async () => {
	const { first, second, scan } = await setup();
	await scan();
	const card = second.children[0];
	second.aboutVisible = true;
	await scan();
	expect(second.row.nextElementSibling).toBe(card);
	expect(second.children).toHaveLength(0);
	expect(first.children[0].props?.login.value).toBe("first");
	second.aboutVisible = false;
	await scan();
	expect(second.row.nextElementSibling).toBeUndefined();
	expect(second.children[0]).toBe(card);
});

function text(tree: preact.ComponentChildren): string {
	return preact
		.toChildArray(tree)
		.map((node) => (preact.isValidElement(node) ? text(node.props.children) : String(node)))
		.join("");
}

test.each(["error", "timeout"] as const)(
	"does not show a Kick watch time it cannot read as 0m (%s)",
	async (failure) => {
		const { second, times, scan } = await setup();
		times.set("second", failure);
		await scan();
		const props = second.children[0].props;
		if (!props) throw new Error("Missing panel");
		const shown = () => text(ChannelSectionComponent(props));
		expect(shown()).toContain("Watch time unavailable");
		expect(shown()).not.toContain("0m");

		times.set("second", 0);
		await jest.advanceTimersByTimeAsync(5000);
		expect(shown()).toContain("0m watched");

		times.set("second", 600);
		await jest.advanceTimersByTimeAsync(5000);
		times.set("second", failure);
		await jest.advanceTimersByTimeAsync(5000);
		expect(shown()).toContain("10m watched");
	},
);
