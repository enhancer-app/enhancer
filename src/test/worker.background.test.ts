import { afterAll, expect, test } from "bun:test";
import { installIndexedDb } from "./helpers/indexed-db.ts";

type Listener = (message: unknown, sender: unknown, sendResponse: (response: unknown) => void) => void;

const GLOBALS = ["chrome", "setInterval", "__version__", "__channel__", "__changelog_feed_url__"] as const;
const originals = GLOBALS.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
const idb = installIndexedDb();

afterAll(() => {
	idb.restore();
	for (const [name, descriptor] of originals) {
		if (descriptor) Object.defineProperty(globalThis, name, descriptor);
		else Reflect.deleteProperty(globalThis, name);
	}
});

test("the background starts without the watch time database and reads it once it opens again", async () => {
	const storage: Record<string, unknown> = {};
	let listener: Listener = () => {};
	const event = { addListener() {} };
	const values = {
		chrome: {
			storage: {
				local: {
					get: async (key: string) => ({ [key]: storage[key] }),
					set: async (entries: Record<string, unknown>) => void Object.assign(storage, entries),
					remove: async () => {},
				},
			},
			runtime: {
				getURL: () => "chrome-extension://test/",
				onMessage: { addListener: (added: Listener) => (listener = added) },
				onInstalled: event,
			},
			tabs: { query: async () => [], onRemoved: event, onUpdated: event },
		},
		setInterval: () => 0,
		__version__: "1.0.0",
		__channel__: "stable",
		__changelog_feed_url__: "",
	};
	for (const name of GLOBALS) {
		Object.defineProperty(globalThis, name, { configurable: true, writable: true, value: values[name] });
	}
	const send = (action: string, payload: unknown) =>
		Promise.race([
			new Promise<unknown>((resolve) =>
				listener({ action, payload }, { url: "https://www.twitch.tv/streamer" }, resolve),
			),
			Bun.sleep(1000).then(() => "no answer"),
		]);
	idb.unavailable.add("enhancer_watchtime");

	await import("$shared/worker/worker.background.ts");

	expect(await send("getSettings", {})).toHaveProperty("pinnedStreamers");
	expect(await send("getWatchtime", { channel: "streamer" })).toHaveProperty("__enhancerWorkerError");
	idb.unavailable.clear();
	expect(await send("getWatchtime", { channel: "streamer" })).toEqual({ time: 0 });
});
