import { afterEach, expect, jest, spyOn, test } from "bun:test";
import { createNanoEvents } from "nanoevents";
import * as preact from "preact";
import EventModuleApplier from "$shared/module/applier/event-module-applier.ts";
import SelectorModuleApplier from "$shared/module/applier/selector-module-applier.ts";
import ReactUtils from "$shared/utils/react.utils.ts";

(globalThis as { __channel__?: string }).__channel__ = "canary";
const { default: KickFollows } = await import("$kick/modules/cross-platform-follows/cross-platform-follows.module.tsx");
const { default: TwitchFollows } =
	await import("$twitch/modules/cross-platform-follows/cross-platform-follows.module.tsx");
const { default: KickHover } = await import("$kick/modules/cross-platform-follows/sidebar-channel-hover.module.tsx");
const { default: TwitchHover } =
	await import("$twitch/modules/cross-platform-follows/sidebar-channel-hover.module.tsx");
delete (globalThis as { __channel__?: string }).__channel__;

const originalGlobals = (["document", "MutationObserver"] as const).map(
	(name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const,
);

afterEach(() => {
	jest.restoreAllMocks();
	for (const [name, descriptor] of originalGlobals) {
		if (descriptor) Object.defineProperty(globalThis, name, descriptor);
		else Reflect.deleteProperty(globalThis, name);
	}
});

class SidebarElement {
	private readonly attributes = new Map<string, string>();
	parentElement: SidebarElement | null = null;
	nextElementSibling: SidebarElement | null = null;
	querySelector = (_selector: string) => false;

	get isConnected() {
		return !!this.parentElement;
	}

	append(element: SidebarElement) {
		element.parentElement = this;
	}

	before(element: SidebarElement) {
		element.parentElement = this.parentElement;
		element.nextElementSibling = this;
	}

	remove() {
		this.parentElement = null;
	}

	getAttribute = (key: string) => this.attributes.get(key) ?? null;
	hasAttribute = (key: string) => this.attributes.has(key);
	setAttribute = (key: string, value: string) => this.attributes.set(key, value);
	removeAttribute = (key: string) => this.attributes.delete(key);
	toggleAttribute = (key: string, enabled: boolean) =>
		enabled ? this.setAttribute(key, "") : this.removeAttribute(key);
}

for (const [platform, Follows, Hover] of [
	["Kick", KickFollows, KickHover],
	["Twitch", TwitchFollows, TwitchHover],
] as const) {
	async function setup({ hydrated = true } = {}) {
		const sidebar = new SidebarElement();
		const hydrate = () => Object.assign(sidebar, { __reactFiber$test: {} });
		if (hydrated) hydrate();
		const following = new SidebarElement();
		const toggle = new SidebarElement();
		sidebar.append(following);
		sidebar.append(toggle);
		following.nextElementSibling = toggle;
		following.querySelector = (selector) =>
			selector.includes(platform === "Kick" ? "sidebar-following-channel" : "followed-channel");
		toggle.querySelector = (selector) => selector.includes("sidebar-show-more-following");
		const body = new SidebarElement();
		let describedRow: string | null = null;
		const observers = new Set<() => void>();
		Object.defineProperty(globalThis, "MutationObserver", {
			configurable: true,
			value: class {
				constructor(private readonly callback: () => void) {}
				observe = () => observers.add(this.callback);
				disconnect = () => observers.delete(this.callback);
			},
		});
		const describeRow = (testId: string | null) => {
			describedRow = testId;
			observers.forEach((notify) => notify());
		};
		const sidebarSelector = platform === "Kick" ? "#sidebar-wrapper" : "#side-nav";
		const sectionsSelector = platform === "Kick" ? "#sidebar-wrapper section" : "#side-nav .side-nav-section";
		Object.defineProperty(globalThis, "document", {
			configurable: true,
			value: {
				body,
				createElement: () => new SidebarElement(),
				querySelector: (selector: string) =>
					describedRow && selector.includes(`"${describedRow}"`) && selector.includes("[aria-describedby]")
						? new SidebarElement()
						: null,
				querySelectorAll: (selector: string) => {
					if (selector === sidebarSelector) return [sidebar];
					if (selector === sectionsSelector) return [following];
					return [];
				},
			},
		});
		const roots = new Set<HTMLElement>();
		let listSize: number | undefined;
		spyOn(preact, "render").mockImplementation((node, root) => {
			if (node && (root as HTMLElement).id === "enhancer-cross-platform-follows")
				listSize = (node as preact.VNode<{ listSize: number }>).props.listSize;
			if (node) roots.add(root as HTMLElement);
			else roots.delete(root as HTMLElement);
		});
		const mounted = (id: string) => [...roots].filter((root) => root.id === id && root.isConnected);
		const emitter = createNanoEvents();
		const settings = {
			crossPlatformFollowsSyncEnabled: true,
			crossPlatformFollowsDisplayEnabled: true,
			followsListSize: 5,
			followsDisplayPlatform: "both",
		};
		const unused = {} as never;
		const cache = { getGlobal: () => settings } as never;
		const utils = { reactUtils: new ReactUtils() } as never;
		const selectors = new SelectorModuleApplier(console as never);
		const events = new EventModuleApplier(console as never, emitter);
		for (const Module of [Follows, Hover]) {
			const module = new Module(emitter as never, unused, cache, utils, unused, unused, unused, unused, unused);
			await selectors.apply(module as never);
			await events.apply(module as never);
		}
		const scan = () => selectors["run"]();
		const setDisplay = (enabled: boolean) => {
			settings.crossPlatformFollowsDisplayEnabled = enabled;
			emitter.emit("extension:settings-refresh");
			scan();
		};
		const setListSize = (size: number) => {
			settings.followsListSize = size;
			emitter.emit("extension:settings-refresh");
		};
		const getListSize = () => listSize;
		const setDisplayPlatform = (displayPlatform: "both" | "twitch" | "kick") => {
			settings.followsDisplayPlatform = displayPlatform;
			emitter.emit("extension:settings-refresh");
			scan();
		};
		scan();
		return {
			mounted,
			following,
			toggle,
			setDisplay,
			setDisplayPlatform,
			setListSize,
			getListSize,
			scan,
			body,
			describeRow,
			hydrate,
		};
	}

	test(`${platform} restores native channel previews on the same sidebar after toggling merged follows`, async () => {
		const { mounted, setDisplay, scan } = await setup();
		expect(mounted("enhancer-sidebar-channel-hover")).toHaveLength(1);
		setDisplay(false);
		expect(mounted("enhancer-sidebar-channel-hover")).toHaveLength(0);
		setDisplay(true);
		expect(mounted("enhancer-sidebar-channel-hover")).toHaveLength(1);
		scan();
		expect(mounted("enhancer-sidebar-channel-hover")).toHaveLength(1);
	});

	test(`${platform} hides native follows on the first scan and restores them when disabled`, async () => {
		const { mounted, following, toggle, setDisplay } = await setup();
		const check = (merged: boolean) => {
			expect(mounted("enhancer-cross-platform-follows")).toHaveLength(merged ? 1 : 0);
			expect(following.hasAttribute("data-enhancer-merged-follows")).toBe(merged);
			if (platform === "Kick") expect(toggle.hasAttribute("data-enhancer-merged-follows")).toBe(merged);
		};
		check(true);
		setDisplay(false);
		check(false);
		setDisplay(true);
		check(true);
	});

	test(`${platform} shows the list size saved on the other platform`, async () => {
		const { setListSize, getListSize } = await setup();
		expect(getListSize()).toBe(5);
		setListSize(15);
		expect(getListSize()).toBe(15);
	});

	test(`${platform} shows merged follows only on the selected site`, async () => {
		const { mounted, following, setDisplayPlatform } = await setup();
		const own = platform === "Twitch" ? "twitch" : "kick";
		const other = platform === "Twitch" ? "kick" : "twitch";
		const check = (merged: boolean) => {
			expect(mounted("enhancer-cross-platform-follows")).toHaveLength(merged ? 1 : 0);
			expect(mounted("enhancer-sidebar-channel-hover")).toHaveLength(merged ? 1 : 0);
			expect(following.hasAttribute("data-enhancer-merged-follows")).toBe(merged);
		};
		setDisplayPlatform(own);
		check(true);
		setDisplayPlatform(other);
		check(false);
		setDisplayPlatform("both");
		check(true);
	});

	if (platform !== "Kick") continue;

	test("Kick leaves the server-rendered sidebar alone until React takes it over", async () => {
		const { mounted, following, scan, hydrate } = await setup({ hydrated: false });
		scan();
		expect(mounted("enhancer-cross-platform-follows")).toHaveLength(0);
		expect(following.hasAttribute("data-enhancer-merged-follows")).toBe(false);
		hydrate();
		scan();
		expect(mounted("enhancer-cross-platform-follows")).toHaveLength(1);
		expect(following.hasAttribute("data-enhancer-merged-follows")).toBe(true);
	});

	test("Kick hides its native card only while a covered sidebar row shows one", async () => {
		const { body, describeRow, setDisplay } = await setup();
		const hidden = () => body.hasAttribute("data-enhancer-hide-native-card");
		expect(hidden()).toBe(false);
		describeRow("sidebar-recommended-channel");
		expect(hidden()).toBe(true);
		describeRow("sidebar-similar-channel");
		expect(hidden()).toBe(true);
		describeRow("sidebar-following-channel");
		expect(hidden()).toBe(false);
		describeRow("sidebar-recommended-channel");
		setDisplay(false);
		expect(hidden()).toBe(false);
		describeRow("sidebar-recommended-channel");
		expect(hidden()).toBe(false);
	});
}
