import { afterEach, beforeEach, expect, jest, spyOn, test } from "bun:test";
import type { VNode } from "preact";
import * as hooks from "preact/hooks";
import { ChannelPinsHelper } from "$shared/module/helpers/channel-pins.helper.ts";
import type {
	FollowsHomeChannel,
	FollowsHomeTileProps,
} from "$types/shared/components/follows-home.component.types.ts";

(globalThis as { __channel__?: string }).__channel__ = "canary";
const { FollowsHomeTileComponent } = await import("$shared/components/follows-home/follows-home-tile.component.tsx");
const { PinnedChannelsComponent } = await import("$twitch/modules/pinned-channels/pinned-channels.component.tsx");
delete (globalThis as { __channel__?: string }).__channel__;

const originals = (["document", "window"] as const).map(
	(name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const,
);

let page: EventTarget & { visibilityState: string };

beforeEach(() => {
	page = Object.assign(new EventTarget(), { visibilityState: "visible" });
	Object.defineProperty(globalThis, "document", { configurable: true, value: page });
	Object.defineProperty(globalThis, "window", { configurable: true, value: globalThis });
	jest.useFakeTimers();
});

afterEach(() => {
	jest.useRealTimers();
	jest.restoreAllMocks();
	for (const [name, descriptor] of originals) {
		if (descriptor) Object.defineProperty(globalThis, name, descriptor);
		else Reflect.deleteProperty(globalThis, name);
	}
});

function channel(login: string): FollowsHomeChannel {
	return { platform: "twitch", login, displayName: login, live: true, pinned: true } as FollowsHomeChannel;
}

function findTiles(node: unknown): FollowsHomeTileProps[] {
	if (Array.isArray(node)) return node.flatMap(findTiles);
	const { type, props } = (node ?? {}) as Partial<VNode<{ children?: unknown }>>;
	if (type === (FollowsHomeTileComponent as unknown)) return [props as unknown as FollowsHomeTileProps];
	return props ? findTiles(props.children) : [];
}

/** Runs the component without a DOM: keeps its state between renders and its effect until the dependencies change. */
async function mountRow(logins: string[], loadChannels: (logins: string[]) => Promise<FollowsHomeChannel[] | null>) {
	const states: unknown[] = [];
	let next = 0;
	let mounted: { deps: unknown[]; cleanup: () => void } | undefined;
	spyOn(hooks, "useState").mockImplementation(((initial: unknown) => {
		const index = next++;
		if (!(index in states)) states[index] = typeof initial === "function" ? initial() : initial;
		return [states[index], (value: unknown) => (states[index] = value)];
	}) as never);
	spyOn(hooks, "useEffect").mockImplementation(((effect: () => () => void, deps: unknown[]) => {
		if (mounted?.deps.every((dep, index) => dep === deps[index])) return;
		mounted?.cleanup();
		mounted = { deps, cleanup: effect() };
	}) as never);

	const send = jest.fn(async (action: string, _payload?: unknown) =>
		action === "getChannelPins" ? { platform: "twitch", logins } : { success: true },
	);
	const pins = new ChannelPinsHelper("twitch", { onBroadcast() {}, send } as never);
	await pins.load();
	const render = () => {
		next = 0;
		const props = { pins, loadChannels, resolvePreviewUrl: async () => null, onNavigate() {} };
		return findTiles(PinnedChannelsComponent(props));
	};
	const settle = async () => {
		for (let i = 0; i < 5; i++) await Promise.resolve();
		return render();
	};
	render();
	return {
		pins,
		send,
		settle,
		logins: async () => (await settle()).map((tile) => tile.channel.login),
		unmount: () => mounted?.cleanup(),
	};
}

test("loads the row at once and then every minute until it is removed", async () => {
	const load = jest.fn(async (logins: string[]) => logins.map(channel));
	const row = await mountRow(["one", "two"], load);
	expect(await row.logins()).toEqual(["one", "two"]);
	expect(load.mock.calls).toEqual([[["one", "two"]]]);

	jest.advanceTimersByTime(60_000);
	expect(load).toHaveBeenCalledTimes(2);

	row.unmount();
	jest.advanceTimersByTime(120_000);
	page.dispatchEvent(new Event("visibilitychange"));
	expect(load).toHaveBeenCalledTimes(2);
});

test("asks nothing in a hidden tab and catches up once it is visible again", async () => {
	const load = jest.fn(async (logins: string[]) => logins.map(channel));
	const row = await mountRow(["one"], load);

	page.visibilityState = "hidden";
	page.dispatchEvent(new Event("visibilitychange"));
	jest.advanceTimersByTime(150_000);
	expect(load).toHaveBeenCalledTimes(1);

	page.visibilityState = "visible";
	page.dispatchEvent(new Event("visibilitychange"));
	page.dispatchEvent(new Event("visibilitychange"));
	expect(load).toHaveBeenCalledTimes(2);
	row.unmount();
});

test("keeps the last channels when a request fails", async () => {
	const load = jest.fn(async (logins: string[]): Promise<FollowsHomeChannel[] | null> => logins.map(channel));
	const row = await mountRow(["one"], load);
	await row.settle();

	load.mockResolvedValueOnce(null);
	jest.advanceTimersByTime(60_000);

	expect(load).toHaveBeenCalledTimes(2);
	expect(await row.logins()).toEqual(["one"]);
	row.unmount();
});

test("loads again after a new pin and ignores the late answer for the old pins", async () => {
	const answers: ((channels: FollowsHomeChannel[]) => void)[] = [];
	const load = jest.fn((_logins: string[]) => new Promise<FollowsHomeChannel[]>((resolve) => answers.push(resolve)));
	const row = await mountRow(["one"], load);

	void row.pins.setPinned("two", true);
	await row.settle();
	expect(load.mock.calls).toEqual([[["one"]], [["one", "two"]]]);

	answers[1]?.([channel("one"), channel("two")]);
	await row.settle();
	answers[0]?.([channel("one")]);
	expect(await row.logins()).toEqual(["one", "two"]);
	row.unmount();
});

test("removes a channel at once when its star is clicked", async () => {
	const row = await mountRow(["one", "two"], async (logins) => logins.map(channel));
	const [tile] = await row.settle();

	tile?.onTogglePin?.(tile.channel);

	expect(row.send).toHaveBeenLastCalledWith("setChannelPinned", { platform: "twitch", login: "one", pinned: false });
	expect(await row.logins()).toEqual(["two"]);
	row.unmount();
});
