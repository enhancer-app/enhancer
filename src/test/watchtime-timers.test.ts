import { afterEach, beforeEach, expect, jest, test } from "bun:test";
import KickCounter from "$kick/modules/local-watchtime-counter/local-watchtime-counter.module.tsx";
import TwitchCounter from "$twitch/modules/local-watchtime-counter/local-watchtime-counter.module.tsx";

(globalThis as { __channel__?: string }).__channel__ = "canary";
const { default: KickSection } = await import("$kick/modules/channel-section/channel-section.module.tsx");
const { default: TwitchSection } = await import("$twitch/modules/channel-section/channel-section.module.tsx");
delete (globalThis as { __channel__?: string }).__channel__;

const originals = (["document", "window"] as const).map(
	(name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const,
);

beforeEach(() => {
	const define = (name: string, value: unknown) =>
		Object.defineProperty(globalThis, name, { configurable: true, value });
	define("document", { hidden: false, querySelector: () => ({ paused: false }) });
	define("window", { location: { pathname: "/streamer" } });
	jest.useFakeTimers();
});

afterEach(() => {
	jest.clearAllTimers();
	jest.useRealTimers();
	for (const [name, descriptor] of originals) {
		if (descriptor) Object.defineProperty(globalThis, name, descriptor);
		else Reflect.deleteProperty(globalThis, name);
	}
});

const twitchUtils = {
	getMediaPlayerComponent: () => ({
		content: { type: "live", channelLogin: "streamer" },
		mediaPlayerInstance: { core: { paused: false } },
	}),
	getCurrentLiveStatus: () => ({ isLive: true, isOffline: false }),
	getChannelInfo: () => ({ displayName: "Streamer", channelLogin: "streamer" }),
};
const kickUtils = { getChannelInfo: () => ({ slug: "streamer" }), isLiveVideo: () => true };

function create(Module: new (...args: never[]) => object, utils: object) {
	const worker = { isConnected: true, send: jest.fn(async () => ({ time: 5 })) };
	const args = [{}, {}, {}, {}, {}, worker, {}, utils, {}] as never[];
	const module = new Module(...args) as any;
	module.logger = { debug: jest.fn(), error: jest.fn() };
	return { module, worker };
}

const timers = {
	"Twitch counts watch time": async () => {
		const created = create(TwitchCounter, twitchUtils);
		created.module.startWatchingChecker();
		return created;
	},
	"Kick counts watch time": async () => {
		const created = create(KickCounter, kickUtils);
		created.module.startWatchingChecker();
		return created;
	},
	"Twitch shows watch time": async () => {
		const created = create(TwitchSection, twitchUtils);
		await created.module.startWatchtimeUpdates();
		return created;
	},
	"Kick shows watch time": async () => {
		const created = create(KickSection, kickUtils);
		const panel = { wrapper: { isConnected: true }, login: "streamer", watchTime: { value: 0 } };
		created.module.panels.set({ isConnected: true }, panel);
		setInterval(() => created.module.refreshPanels(), 5000);
		return created;
	},
};

for (const [name, start] of Object.entries(timers)) {
	test(`${name} until the extension is reloaded`, async () => {
		const { module, worker } = await start();
		worker.send.mockClear();
		jest.advanceTimersByTime(10_000);
		expect(worker.send).toHaveBeenCalledTimes(2);

		worker.isConnected = false;
		worker.send.mockClear();
		module.logger.debug.mockClear();
		jest.advanceTimersByTime(60_000);

		expect(worker.send).not.toHaveBeenCalled();
		expect(module.logger.debug).not.toHaveBeenCalled();
	});
}
