import { afterEach, expect, jest, spyOn, test } from "bun:test";
import { createNanoEvents } from "nanoevents";
import * as preact from "preact";
import EventModuleApplier from "$shared/module/applier/event-module-applier.ts";
import SelectorModuleApplier from "$shared/module/applier/selector-module-applier.ts";
import { isSidebarPreviewEnabled } from "$shared/utils/follows-preview.utils.ts";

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

test("preview settings distinguish the viewing site and channel platform", () => {
	expect(isSidebarPreviewEnabled("twitch", "twitch", false, true)).toBe(false);
	expect(isSidebarPreviewEnabled("twitch", "kick", false, true)).toBe(true);
	expect(isSidebarPreviewEnabled("kick", "kick", true, true)).toBe(true);
	expect(isSidebarPreviewEnabled("kick", "twitch", true, true)).toBe(true);
	expect(isSidebarPreviewEnabled("twitch", "kick", true, false)).toBe(false);
	expect(isSidebarPreviewEnabled("kick", "twitch", true, false)).toBe(false);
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
	async function setup() {
		const sidebar = new SidebarElement();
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
		let mergedPreviewEnabled: boolean | undefined;
		let mergedCrossPreviewEnabled: boolean | undefined;
		spyOn(preact, "render").mockImplementation((node, root) => {
			if (node) roots.add(root as HTMLElement);
			else roots.delete(root as HTMLElement);
			if ((root as HTMLElement).id === "enhancer-cross-platform-follows" && preact.isValidElement(node)) {
				const props = node.props as { previewEnabled?: boolean; crossPlatformPreviewEnabled?: boolean };
				mergedPreviewEnabled = props.previewEnabled;
				mergedCrossPreviewEnabled = props.crossPlatformPreviewEnabled;
			}
		});
		const mounted = (id: string) => [...roots].filter((root) => root.id === id && root.isConnected);
		const emitter = createNanoEvents();
		const settings = {
			crossPlatformFollowsSyncEnabled: true,
			crossPlatformFollowsDisplayEnabled: true,
			crossPlatformFollowsPreviewTwitchEnabled: true,
			crossPlatformFollowsPreviewKickEnabled: true,
			crossPlatformFollowsPreviewKickOnTwitchEnabled: true,
			crossPlatformFollowsPreviewTwitchOnKickEnabled: true,
			crossPlatformFollowsHidePlatformDotsEnabled: true,
		};
		const unused = {} as never;
		const cache = { getGlobal: () => settings } as never;
		const selectors = new SelectorModuleApplier(console as never);
		const events = new EventModuleApplier(console as never, emitter);
		for (const Module of [Follows, Hover]) {
			const module = new Module(emitter as never, unused, cache, unused, unused, unused, unused, unused, unused);
			await selectors.apply(module as never);
			await events.apply(module as never);
		}
		const scan = () => selectors["run"]();
		const setDisplay = (enabled: boolean) => {
			settings.crossPlatformFollowsDisplayEnabled = enabled;
			emitter.emit("extension:settings-refresh");
			scan();
		};
		const setPreview = (enabled: boolean) => {
			if (platform === "Kick") settings.crossPlatformFollowsPreviewKickEnabled = enabled;
			else settings.crossPlatformFollowsPreviewTwitchEnabled = enabled;
			emitter.emit("extension:settings-refresh");
			scan();
		};
		const setCrossPreview = (enabled: boolean) => {
			if (platform === "Kick") settings.crossPlatformFollowsPreviewTwitchOnKickEnabled = enabled;
			else settings.crossPlatformFollowsPreviewKickOnTwitchEnabled = enabled;
			emitter.emit("extension:settings-refresh");
			scan();
		};
		scan();
		return {
			mounted,
			following,
			toggle,
			setDisplay,
			setPreview,
			setCrossPreview,
			scan,
			body,
			describeRow,
			mergedPreview: () => mergedPreviewEnabled,
			mergedCrossPreview: () => mergedCrossPreviewEnabled,
		};
	}

	test(`${platform} toggles native channel previews independently of merged follows`, async () => {
		const { mounted, setPreview, setCrossPreview, setDisplay, scan, mergedPreview, mergedCrossPreview } = await setup();
		expect(mounted("enhancer-sidebar-channel-hover")).toHaveLength(1);
		expect(mergedPreview()).toBe(true);
		expect(mergedCrossPreview()).toBe(true);
		setPreview(false);
		expect(mounted("enhancer-cross-platform-follows")).toHaveLength(1);
		expect(mergedPreview()).toBe(false);
		expect(mergedCrossPreview()).toBe(true);
		setCrossPreview(false);
		expect(mergedCrossPreview()).toBe(false);
		expect(mergedPreview()).toBe(false);
		setCrossPreview(true);
		expect(mergedCrossPreview()).toBe(true);
		setPreview(true);
		expect(mergedPreview()).toBe(true);
		setPreview(false);
		expect(mounted("enhancer-sidebar-channel-hover")).toHaveLength(0);
		setPreview(true);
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

	if (platform !== "Kick") continue;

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
