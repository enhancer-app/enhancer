import { afterEach, beforeEach, expect, test } from "bun:test";
import { SharedDatabase } from "$shared/worker/database/shared.database.ts";
import { MigrateLegacyPinsHandler } from "$shared/worker/pins/migrate-legacy-pins.handler.ts";
import { SettingsDatabase } from "$shared/worker/settings/settings.database.ts";
import { TWITCH_DEFAULT_SETTINGS } from "$twitch/twitch.constants.ts";
import type { TwitchSettings } from "$types/platforms/twitch/twitch.settings.types.ts";
import type { WorkerBroadcast } from "$types/shared/worker/worker.types.ts";
import { installIndexedDb } from "./helpers/indexed-db.ts";

const originalChrome = Object.getOwnPropertyDescriptor(globalThis, "chrome");
let idb: ReturnType<typeof installIndexedDb>;

beforeEach(() => {
	idb = installIndexedDb();
});

afterEach(() => {
	idb.restore();
	if (originalChrome) Object.defineProperty(globalThis, "chrome", originalChrome);
	else Reflect.deleteProperty(globalThis, "chrome");
});

function setup(ids: string[]) {
	const storage: Record<string, unknown> = { "enhancer.settings.twitch": { pinnedStreamers: ids } };
	const sentToTab: WorkerBroadcast[] = [];
	Object.defineProperty(globalThis, "chrome", {
		configurable: true,
		writable: true,
		value: {
			storage: {
				local: {
					get: async (key: string) => ({ [key]: storage[key] }),
					set: async (entries: Record<string, unknown>) => void Object.assign(storage, entries),
				},
			},
			runtime: { sendMessage: async () => {} },
			tabs: {
				query: async () => [{ id: 1 }],
				sendMessage: async (_tab: number, message: WorkerBroadcast) => void sentToTab.push(message),
			},
		},
	});
	const logger = { debug() {}, info() {}, warn() {}, error() {} } as never;
	const database = new SharedDatabase();
	const settings = new SettingsDatabase(new Map([["twitch", TWITCH_DEFAULT_SETTINGS]]));
	const handler = new MigrateLegacyPinsHandler(logger, database, settings);
	return {
		database,
		sentToTab,
		migrate: (users: string[]) =>
			handler.handle({ platform: "twitch", pins: users.map((id) => ({ id, login: `Streamer_${id}` })) }),
		pins: async () => (await database.getPins("twitch")).map((pin) => pin.login).sort(),
		waiting: () => (storage["enhancer.settings.twitch"] as TwitchSettings).pinnedStreamers,
	};
}

test("moves all pins with one update of each kind and keeps the IDs Twitch did not find", async () => {
	const ids = Array.from({ length: 563 }, (_, index) => String(index));
	const { migrate, pins, waiting, sentToTab, database } = setup(ids);
	await database.setPins("twitch", ["existing"], true);

	expect(await migrate(ids.slice(0, 560))).toEqual({ migrated: 560 });

	expect(await pins()).toHaveLength(561);
	expect(await pins()).toContain("existing");
	expect(waiting()).toEqual(["560", "561", "562"]);
	expect(sentToTab.map((message) => message.type)).toEqual(["channel-pins-updated", "settings-updated"]);
});

test("keeps every old ID when the pins cannot be saved, and a later try moves them", async () => {
	const { migrate, pins, waiting } = setup(["1", "2"]);
	idb.unavailable.add("enhancer_shared");
	await expect(migrate(["1", "2"])).rejects.toThrow();
	expect(waiting()).toEqual(["1", "2"]);

	idb.unavailable.clear();
	await migrate(["1", "2"]);

	expect(await pins()).toEqual(["streamer_1", "streamer_2"]);
	expect(waiting()).toEqual([]);
});

test("a second tab does not pin a channel again that was unpinned after the first migration", async () => {
	const { migrate, pins, sentToTab, database } = setup(["1", "2"]);
	await Promise.all([migrate(["1", "2"]), migrate(["1", "2"])]);
	expect(sentToTab).toHaveLength(2);
	await database.setPins("twitch", ["streamer_1"], false);

	expect(await migrate(["1", "2"])).toEqual({ migrated: 0 });

	expect(await pins()).toEqual(["streamer_2"]);
});
