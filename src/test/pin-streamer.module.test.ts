import { afterEach, expect, jest, spyOn, test } from "bun:test";
import * as preact from "preact";
import SelectorModuleApplier from "$shared/module/applier/selector-module-applier.ts";
import CommonUtils from "$shared/utils/common.utils.ts";
import type { TwitchEvents } from "$types/platforms/twitch/twitch.events.types.ts";
import type { TwitchSettings } from "$types/platforms/twitch/twitch.settings.types.ts";
import type { TwitchStorage } from "$types/platforms/twitch/twitch.storage.types.ts";

(globalThis as { __channel__?: string }).__channel__ = "canary";
const { default: PinStreamerModule } = await import("$twitch/modules/pin-streamer/pin-streamer.module.tsx");
delete (globalThis as { __channel__?: string }).__channel__;

const GLOBALS = ["document"] as const;
const originals = GLOBALS.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);

afterEach(() => {
	jest.useRealTimers();
	jest.restoreAllMocks();
	for (const [name, descriptor] of originals) {
		if (descriptor) Object.defineProperty(globalThis, name, descriptor);
		else Reflect.deleteProperty(globalThis, name);
	}
});

class FakeElement {
	readonly style: Record<string, string> = {};
	readonly children: FakeElement[] = [];
	readonly classList = { add: (name: string) => this.classes.push(name) };

	constructor(
		private readonly tag: string,
		private readonly classes: string[] = [],
		private readonly attributes: Record<string, string> = {},
		children: FakeElement[] = [],
	) {
		this.children.push(...children);
	}

	addEventListener() {}

	appendChild(child: FakeElement) {
		this.children.push(child);
	}

	getAttribute(name: string) {
		return this.attributes[name] ?? null;
	}

	hasAttribute(name: string) {
		return name in this.attributes;
	}

	setAttribute(name: string, value: string) {
		this.attributes[name] = value;
	}

	matches(selector: string): boolean {
		return selector.split(",").some((part) => {
			const compound = part.trim();
			const tag = compound.match(/^[a-z]+/)?.[0];
			const classes = [...compound.matchAll(/\.([\w-]+)/g)].map((match) => match[1]);
			const attributes = [...compound.matchAll(/\[([\w-]+)(?:="([^"]*)")?\]/g)];
			return (
				(!tag || tag === this.tag) &&
				classes.every((name) => this.classes.includes(name)) &&
				attributes.every(([, name, value]) =>
					value === undefined ? name in this.attributes : this.attributes[name] === value,
				)
			);
		});
	}

	querySelector(selector: string): FakeElement | null {
		for (const child of this.children) {
			const found = child.matches(selector) ? child : child.querySelector(selector);
			if (found) return found;
		}
		return null;
	}
}

function channelLink(state: "expanded" | "collapsed", login: string) {
	const linkClass = state === "expanded" ? "side-nav-card__link" : "side-nav-card";
	return new FakeElement("a", [linkClass], { href: `/${login}` }, [new FakeElement("div", ["tw-avatar"])]);
}

function channelList(link: FakeElement) {
	const card = new FakeElement("div", ["side-nav-card"], {}, [link]);
	const list = new FakeElement("div", ["tw-transition-group"], {}, [new FakeElement("div", [], {}, [card])]);
	return { card, list };
}

async function setup(link: FakeElement, similarChannels: FakeElement[] = []) {
	const { card, list } = channelList(link);
	Object.defineProperty(globalThis, "document", {
		configurable: true,
		value: {
			documentElement: { toggleAttribute() {} },
			createElement: (tag: string) => new FakeElement(tag),
			contains: () => true,
			querySelectorAll: (selector: string) =>
				selector.endsWith(".tw-transition-group") ? [list, ...similarChannels] : [],
		},
	});
	spyOn(preact, "render").mockImplementation(() => {});
	const commonUtils = new CommonUtils();
	spyOn(commonUtils, "createGlobalStyle").mockImplementation(() => ({}) as HTMLStyleElement);
	const module = new PinStreamerModule(
		{} as never,
		{} as never,
		{ getGlobal: () => ({ pinnedStreamersEnabled: true }) } as never,
		{ commonUtils } as never,
		{} as never,
		{ onBroadcast() {}, send: async () => ({ platform: "twitch", logins: [] }) } as never,
		{} as never,
		{ getPersonalSections: () => undefined } as never,
		{} as never,
	);
	await module.initialize();
	const applier = new SelectorModuleApplier<TwitchEvents, TwitchStorage, TwitchSettings>({
		error: console.error,
	} as never);
	await applier.apply(module);
	const scan = () => applier["run"]();
	scan();
	const replaceLink = (next: FakeElement) => {
		card.children.splice(0, 1, next);
		scan();
	};
	return { card, replaceLink };
}

test("shows the pin button when Twitch loads with the sidebar collapsed", async () => {
	const { card } = await setup(channelLink("collapsed", "streamer"));
	expect(card.querySelector(".pin-streamer-button")).not.toBeNull();
});

test("puts the pin button back when Twitch replaces the links on collapse and expand", async () => {
	const { card, replaceLink } = await setup(channelLink("expanded", "streamer"));
	expect(card.querySelector(".pin-streamer-button")).not.toBeNull();
	replaceLink(channelLink("collapsed", "streamer"));
	expect(card.querySelector(".pin-streamer-button")).not.toBeNull();
	replaceLink(channelLink("expanded", "streamer"));
	expect(card.querySelector(".pin-streamer-button")).not.toBeNull();
});

test("leaves similar channels without a pin button in the collapsed sidebar", async () => {
	const { list: similarChannels } = channelList(channelLink("collapsed", "similar"));
	const { card } = await setup(channelLink("collapsed", "streamer"), [similarChannels]);
	expect(card.querySelector(".pin-streamer-button")).not.toBeNull();
	expect(similarChannels.querySelector(".pin-streamer-button")).toBeNull();
});

function setupMigration(
	send: (attempt: number) => Promise<unknown>,
	users: unknown[] | null = [{ id: "1", login: "one" }],
) {
	jest.useFakeTimers();
	const settings = { pinnedStreamers: ["1", "2"] };
	const requests: unknown[] = [];
	const module = new PinStreamerModule(
		{} as never,
		{} as never,
		{ get: () => settings } as never,
		{ commonUtils: new CommonUtils() } as never,
		{} as never,
		{
			send: (action: string, payload: unknown) => {
				requests.push([action, payload]);
				return send(requests.length);
			},
		} as never,
		{} as never,
		{ getApolloClient: () => (users ? { query: async () => ({ data: { users } }) } : undefined) } as never,
		{} as never,
	);
	module["logger"] = { warn() {}, info() {} } as never;
	const start = module.config.appliers.find((applier) => applier.key === "pin-streamer-migrate");
	(start as unknown as { callback: () => void }).callback();
	return { settings, requests };
}

const MIGRATION_REQUEST = ["migrateLegacyPins", { platform: "twitch", pins: [{ id: "1", login: "one" }] }];

test("tries the pin migration again when the background does not answer", async () => {
	const { requests } = setupMigration(async (attempt) => (attempt === 1 ? null : { migrated: 1 }));
	await jest.advanceTimersByTimeAsync(10 * 60_000);

	expect(requests).toEqual([MIGRATION_REQUEST, MIGRATION_REQUEST]);
});

test("stops trying the pin migration after a few failures", async () => {
	const { requests } = setupMigration(async () => {
		throw new Error("The database connection is closing.");
	});
	await jest.advanceTimersByTimeAsync(60 * 60_000);

	expect(requests).toHaveLength(4);
});

test("skips the next try when another tab has moved the pins", async () => {
	const { settings, requests } = setupMigration(async () => null);
	await jest.advanceTimersByTimeAsync(1000);
	settings.pinnedStreamers = [];
	await jest.advanceTimersByTimeAsync(60 * 60_000);

	expect(requests).toHaveLength(1);
});
