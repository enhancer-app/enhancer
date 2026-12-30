import { afterEach, beforeEach, expect, jest, spyOn, test } from "bun:test";
import * as preact from "preact";
import SelectorModuleApplier from "$shared/module/applier/selector-module-applier.ts";
import type { TwitchEvents } from "$types/platforms/twitch/twitch.events.types.ts";
import type { TwitchSettings } from "$types/platforms/twitch/twitch.settings.types.ts";
import type { TwitchStorage } from "$types/platforms/twitch/twitch.storage.types.ts";

(globalThis as { __channel__?: string }).__channel__ = "canary";
const { default: StreamLatencyModule } = await import("$twitch/modules/stream-latency/stream-latency.module.tsx");
delete (globalThis as { __channel__?: string }).__channel__;

const READOUT = "enhancer-stream-latency";
const GLOBALS = ["document", "window"] as const;
const originals = GLOBALS.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);

class FakeElement {
	id = "";
	parent: FakeElement | null = null;
	children: FakeElement[] = [];
	private readonly attributes = new Map<string, string>();

	constructor(
		readonly name = "",
		children: FakeElement[] = [],
	) {
		for (const child of children) this.insertBefore(child, null);
	}

	get isConnected(): boolean {
		return this === body || (this.parent?.isConnected ?? false);
	}

	insertBefore(child: FakeElement, next: FakeElement | null) {
		child.parent = this;
		this.children.splice(next ? this.children.indexOf(next) : this.children.length, 0, child);
	}

	appendChild(child: FakeElement) {
		this.insertBefore(child, null);
	}

	remove() {
		this.parent?.children.splice(this.parent.children.indexOf(this), 1);
		this.parent = null;
	}

	matches(selector: string): boolean {
		return selector.split(",").some((part) => {
			const names = part.trim().split(/\s+/);
			if (`.${this.name}` !== names.pop()) return false;
			const ancestor = names.pop();
			return !ancestor || !!this.parent?.closest(ancestor);
		});
	}

	closest(selector: string): FakeElement | null {
		return this.matches(selector) ? this : (this.parent?.closest(selector) ?? null);
	}

	querySelectorAll(selector: string): FakeElement[] {
		return this.children.flatMap((child) => [
			...(child.matches(selector) ? [child] : []),
			...child.querySelectorAll(selector),
		]);
	}

	querySelector(selector: string) {
		return this.querySelectorAll(selector)[0] ?? null;
	}

	getAttribute(name: string) {
		return this.attributes.get(name) ?? null;
	}

	hasAttribute(name: string) {
		return this.attributes.has(name);
	}

	setAttribute(name: string, value: string) {
		this.attributes.set(name, value);
	}
}

let body: FakeElement;
let render: ReturnType<typeof spyOn<typeof preact, "render">>;

beforeEach(() => {
	jest.useFakeTimers();
	body = new FakeElement("body");
	render = spyOn(preact, "render").mockImplementation(() => {});
	Object.defineProperty(globalThis, "window", {
		configurable: true,
		value: { location: new URL("https://www.twitch.tv/moderator/streamer") },
	});
	Object.defineProperty(globalThis, "document", {
		configurable: true,
		value: {
			createElement: () => new FakeElement(),
			querySelector: (selector: string) => body.querySelector(selector),
			querySelectorAll: (selector: string) => body.querySelectorAll(selector),
		},
	});
});

afterEach(() => {
	jest.clearAllTimers();
	jest.useRealTimers();
	jest.restoreAllMocks();
	for (const [name, descriptor] of originals) {
		if (descriptor) Object.defineProperty(globalThis, name, descriptor);
		else Reflect.deleteProperty(globalThis, name);
	}
});

const header = () => new FakeElement("mod-view-panel-header", [new FakeElement("title"), new FakeElement("menu")]);
const player = () => new FakeElement("modview-player-widget");

function gridPanel(content: FakeElement) {
	return new FakeElement("mosaic-window", [
		new FakeElement("mosaic-window-toolbar", [header()]),
		content,
		new FakeElement("mosaic-preview", [header()]),
	]);
}

function dockPreview(content: FakeElement) {
	return new FakeElement("modview-dock-widget__preview", [header(), content]);
}

async function start() {
	const module = new StreamLatencyModule(
		{} as never,
		{} as never,
		{ get: () => ({ streamLatencyEnabled: true }) } as never,
		{} as never,
		{} as never,
		{} as never,
		{} as never,
		{
			getVideoInfo: () => undefined,
			getCurrentLiveStatus: () => undefined,
			getMediaPlayerInstance: () => undefined,
		} as never,
		{} as never,
	);
	const applier = new SelectorModuleApplier<TwitchEvents, TwitchStorage, TwitchSettings>({
		error: console.error,
	} as never);
	await applier.apply(module);
	const scan = () => applier["run"]();
	scan();
	return scan;
}

const contents = (element: FakeElement | null) => element?.children.map((child) => child.id || child.name);

test("shows the delay only in the visible header of the Stream panel in Mod View", async () => {
	const stream = gridPanel(player());
	const modActions = gridPanel(new FakeElement("mod-actions"));
	body.appendChild(stream);
	body.appendChild(modActions);

	await start();

	const headers = [stream, modActions].flatMap((panel) => panel.querySelectorAll(".mod-view-panel-header"));
	expect(headers.map(contents)).toEqual([
		["title", READOUT, "menu"],
		["title", "menu"],
		["title", "menu"],
		["title", "menu"],
	]);
});

test("moves the delay to the dock preview and unmounts the one in the closed panel", async () => {
	const stream = gridPanel(player());
	body.appendChild(stream);
	const scan = await start();
	const closed = stream.querySelector(".mod-view-panel-header")?.children[1];

	stream.remove();
	const preview = dockPreview(player());
	body.appendChild(preview);
	scan();

	expect(contents(preview.querySelector(".mod-view-panel-header"))).toEqual(["title", READOUT, "menu"]);
	expect(render.mock.calls.filter(([content]) => content === null).map(([, host]) => host)).toEqual([closed] as never);
});
