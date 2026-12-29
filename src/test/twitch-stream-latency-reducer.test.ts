import { afterEach, expect, jest, test } from "bun:test";
import SelectorModuleApplier from "$shared/module/applier/selector-module-applier.ts";
import ReactUtils from "$shared/utils/react.utils.ts";
import LocalWatchtimeCounterModule from "$twitch/modules/local-watchtime-counter/local-watchtime-counter.module.tsx";
import StreamLatencyReducerModule from "$twitch/modules/stream-latency-reducer/stream-latency-reducer.module.tsx";
import type TwitchModule from "$twitch/twitch.module.ts";
import TwitchUtils from "$twitch/twitch.utils.ts";
import type { TwitchEvents } from "$types/platforms/twitch/twitch.events.types.ts";
import type { TwitchSettings } from "$types/platforms/twitch/twitch.settings.types.ts";
import type { TwitchStorage } from "$types/platforms/twitch/twitch.storage.types.ts";

const GLOBALS = ["document", "window", "HTMLMediaElement", "HTMLVideoElement"] as const;
const originals = GLOBALS.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);

afterEach(() => {
	jest.clearAllTimers();
	jest.useRealTimers();
	for (const [name, descriptor] of originals) {
		if (descriptor) Object.defineProperty(globalThis, name, descriptor);
		else Reflect.deleteProperty(globalThis, name);
	}
});

class FakeElement {
	private readonly attributes = new Map<string, string>();

	constructor(
		readonly selectors: string[],
		readonly __reactFiber$test: unknown,
	) {}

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

async function openPlayer(url: string) {
	const modView = url.includes("/moderator/");
	class FakeMediaElement {
		private rate = 1;
		get playbackRate() {
			return this.rate;
		}
		set playbackRate(rate: number) {
			this.rate = rate;
		}
	}
	class FakeVideoElement extends FakeMediaElement {}

	const video = new FakeVideoElement();
	const state = { liveLatency: 0, liveLowLatency: true };
	const player = { core: { state, renderSurface: { video: { element: () => video } } } };
	const fiber = (content?: { type: string; channelLogin: string }) => ({
		child: {
			stateNode: {
				props: {
					mediaPlayerInstance: { playerInstance: player },
					content,
					isLive: true,
					isOffline: false,
					isPlaying: true,
					liveContentChannelLogin: content?.channelLogin,
				},
			},
		},
	});
	const live = fiber({ type: "live", channelLogin: "streamer" });
	const defaultPlayer = ".video-player__default-player";
	const videoPlayer = new FakeElement(['div[data-a-target="video-player"]'], live);
	const elements = modView
		? [
				videoPlayer,
				new FakeElement([".modview-player-widget"], fiber()),
				new FakeElement(["[data-a-player-state]"], fiber()),
				new FakeElement([defaultPlayer, `.modview-player-widget ${defaultPlayer}`], live),
			]
		: [
				videoPlayer,
				new FakeElement([".persistent-player", "[data-a-player-state]"], live),
				new FakeElement([defaultPlayer], live),
			];
	const find = (selector: string) => {
		const parts = selector.split(",").map((part) => part.trim());
		return elements.filter((element) => element.selectors.some((own) => parts.includes(own)));
	};
	const values = {
		document: { querySelector: (selector: string) => find(selector)[0] ?? null, querySelectorAll: find },
		window: { location: new URL(url) },
		HTMLMediaElement: FakeMediaElement,
		HTMLVideoElement: FakeVideoElement,
	};
	for (const [name, value] of Object.entries(values)) {
		Object.defineProperty(globalThis, name, { configurable: true, value });
	}

	jest.useFakeTimers();
	const settings = {
		streamLatencyReducerEnabled: true,
		streamLatencyReducerMinRate: 1.05,
		streamLatencyReducerMaxRate: 1.1,
		streamLatencyReducerMinThreshold: 3,
		streamLatencyReducerMaxThreshold: 6,
	};
	const send = jest.fn(async () => null);
	const start = async (Module: new (...args: ConstructorParameters<typeof TwitchModule>) => TwitchModule) => {
		const module = new Module(
			{} as never,
			{} as never,
			{ get: () => settings } as never,
			{} as never,
			{} as never,
			{ isConnected: true, send } as never,
			{} as never,
			new TwitchUtils(new ReactUtils()),
			{} as never,
		);
		module["logger"] = { debug() {}, info() {}, warn() {}, error: console.error } as never;
		const applier = new SelectorModuleApplier<TwitchEvents, TwitchStorage, TwitchSettings>({
			error: console.error,
		} as never);
		await applier.apply(module);
		applier["run"]();
	};
	const rateAt = (latency: number) => {
		state.liveLatency = latency;
		jest.advanceTimersByTime(1000);
		return video.playbackRate;
	};
	return { start, rateAt, send };
}

const pages = [
	["a channel page", "https://www.twitch.tv/streamer"],
	["Mod View", "https://www.twitch.tv/moderator/streamer"],
] as const;

test.each(pages)("speeds playback up on %s until the stream has caught up", async (_name, url) => {
	const { start, rateAt } = await openPlayer(url);
	await start(StreamLatencyReducerModule);

	expect(rateAt(8)).toBe(1.1);
	expect(rateAt(2)).toBe(1);
});

test.each(pages)("counts local watchtime on %s", async (_name, url) => {
	const { start, send } = await openPlayer(url);
	await start(LocalWatchtimeCounterModule);

	jest.advanceTimersByTime(5000);

	expect(send.mock.calls).toEqual([["addWatchtime", { platform: "twitch", channel: "streamer" }]] as never);
});
