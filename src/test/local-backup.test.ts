import { afterEach, beforeEach, expect, test } from "bun:test";
import { IDBFactory, IDBKeyRange } from "fake-indexeddb";
import { SharedDatabase } from "$shared/worker/database/shared.database.ts";
import {
	LocalBackup,
	SHARED_COPY_DELAY,
	WATCHTIME_COPY_INTERVAL,
	WATCHTIME_RETRY_DELAY,
} from "$shared/worker/local-backup/local-backup.ts";
import { WatchtimeDatabase } from "$shared/worker/watchtime/watchtime.database.ts";
import type { ChannelLinkRecord } from "$types/shared/worker/channel-links-worker.types.ts";
import type { WatchtimeRecord } from "$types/shared/worker/worker.types.ts";
import { createExtensionStorage } from "./helpers/extension-storage.ts";

const START = Date.UTC(2026, 0, 1);
const LINK: ChannelLinkRecord = {
	id: "alpha:alpha_kick",
	twitch: "alpha",
	kick: "alpha_kick",
	primary: "kick",
	updatedAt: START - 5000,
};

const replacedGlobals = ["indexedDB", "IDBKeyRange", "chrome", "__environment__", "setTimeout"] as const;
const originals = replacedGlobals.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
const originalNow = Date.now;

let now = START;
let storage: ReturnType<typeof createExtensionStorage>;

beforeEach(() => {
	now = START;
	storage = createExtensionStorage();
	Date.now = () => now;
	const realSetTimeout = globalThis.setTimeout;
	setGlobal("setTimeout", (callback: () => void, delay?: number) =>
		realSetTimeout(callback, delay === SHARED_COPY_DELAY ? 0 : delay),
	);
	setGlobal("__environment__", "test");
	setGlobal("IDBKeyRange", IDBKeyRange);
	setGlobal("chrome", { storage: { local: storage.area } });
	deleteDatabases();
});

afterEach(() => {
	Date.now = originalNow;
	for (const [name, descriptor] of originals) {
		if (descriptor) Object.defineProperty(globalThis, name, descriptor);
		else Reflect.deleteProperty(globalThis, name);
	}
});

function setGlobal(name: string, value: unknown) {
	Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
}

/** What Chrome does after it finds a corrupted database: everything is gone, the next open starts from scratch. */
function deleteDatabases() {
	setGlobal("indexedDB", new IDBFactory());
}

async function startBackground() {
	const watchtime = new WatchtimeDatabase();
	const shared = new SharedDatabase();
	const backup = new LocalBackup(watchtime, shared);
	await Promise.all([watchtime.initialize(), shared.initialize()]);
	return { watchtime, shared, backup };
}

async function waitForWrites(prefix: string, count: number) {
	const deadline = performance.now() + 2000;
	const matching = () => storage.writes.filter((key) => key.startsWith(`enhancer.backup.${prefix}.latest`)).length;
	while (matching() < count) {
		if (performance.now() > deadline) throw new Error(`Expected ${count} ${prefix} copies, got ${matching()}`);
		await Bun.sleep(1);
	}
	expect(matching()).toBe(count);
}

/** Long enough for a planned copy to finish, to check that none was made. */
async function settle() {
	await Bun.sleep(50);
}

function damageCopies(...kinds: string[]) {
	for (const key of storage.values.keys()) {
		if (kinds.some((kind) => key.includes(`.${kind}`))) storage.damage(key);
	}
}

function record(username: string, time: number, changes: Partial<WatchtimeRecord> = {}): WatchtimeRecord {
	return {
		id: `twitch:${username}`,
		platform: "twitch",
		username,
		time,
		firstUpdate: START - 9000,
		lastUpdate: START - 1000,
		...changes,
	};
}

test("restores watch time into a deleted database and keeps counting from it", async () => {
	const kick = record("beta", 300, { id: "kick:beta", platform: "kick" });
	const before = await startBackground();
	await before.watchtime.setWatchtime(kick);
	await waitForWrites("watchtime", 1);
	await before.watchtime.setWatchtime(record("alpha", 7200));
	now += WATCHTIME_COPY_INTERVAL;
	await before.watchtime.addWatchtime([{ platform: "twitch", username: "alpha" }], 5);
	await waitForWrites("watchtime", 2);

	deleteDatabases();
	now += 5000;
	const after = await startBackground();
	await after.watchtime.addWatchtime([{ platform: "twitch", username: "alpha" }], 5);

	expect(await after.watchtime.getWatchtime("twitch", "alpha")).toEqual(record("alpha", 7210, { lastUpdate: now }));
	expect(await after.watchtime.getWatchtime("kick", "beta")).toEqual(kick);
});

test("restores pins of both platforms and channel links", async () => {
	const before = await startBackground();
	await before.shared.setPins("twitch", ["alpha", "gamma"], true);
	await before.shared.setPins("kick", ["beta"], true);
	await before.shared.putLink(LINK, []);
	await waitForWrites("shared", 1);

	deleteDatabases();
	now += 1000;
	const after = await startBackground();

	expect(await after.shared.getPins("twitch")).toEqual([
		{ id: "twitch:alpha", platform: "twitch", login: "alpha", pinnedAt: START },
		{ id: "twitch:gamma", platform: "twitch", login: "gamma", pinnedAt: START },
	]);
	expect((await after.shared.getPins("kick")).map((pin) => pin.login)).toEqual(["beta"]);
	expect(await after.shared.getLinks()).toEqual([LINK]);
});

test("does not bring back a pin and a link that the user removed", async () => {
	const before = await startBackground();
	await before.shared.setPins("twitch", ["alpha"], true);
	await before.shared.putLink(LINK, []);
	await waitForWrites("shared", 1);
	await before.shared.setPins("twitch", ["alpha"], false);
	await before.shared.deleteLink(LINK.id);
	await waitForWrites("shared", 2);

	deleteDatabases();
	const after = await startBackground();

	expect(await after.shared.getPins("twitch")).toEqual([]);
	expect(await after.shared.getLinks()).toEqual([]);
});

test("restores a periodic copy when the latest one is damaged", async () => {
	const before = await startBackground();
	await before.watchtime.setWatchtime(record("alpha", 60));
	await before.shared.setPins("twitch", ["alpha"], true);
	await waitForWrites("watchtime", 1);
	await waitForWrites("shared", 1);
	now += WATCHTIME_COPY_INTERVAL;
	await before.watchtime.setWatchtime(record("alpha", 90));
	await before.shared.setPins("twitch", ["beta"], true);
	await waitForWrites("watchtime", 2);
	await waitForWrites("shared", 2);

	damageCopies("latest");
	deleteDatabases();
	const after = await startBackground();

	expect((await after.watchtime.getWatchtime("twitch", "alpha"))?.time).toBe(60);
	expect((await after.shared.getPins("twitch")).map((pin) => pin.login)).toEqual(["alpha"]);
});

test("starts empty on a new install and when every copy is damaged", async () => {
	const first = await startBackground();
	expect(await first.watchtime.countWatchtime("twitch")).toBe(0);
	await first.watchtime.setWatchtime(record("alpha", 60));
	await waitForWrites("watchtime", 1);
	damageCopies("latest", "periodic");

	deleteDatabases();
	const second = await startBackground();
	await second.watchtime.addWatchtime([{ platform: "twitch", username: "alpha" }], 5);

	expect((await second.watchtime.getWatchtime("twitch", "alpha"))?.time).toBe(5);
});

test("leaves an existing database alone, even when the copy differs", async () => {
	const before = await startBackground();
	await before.shared.setPins("twitch", ["alpha"], true);
	await before.watchtime.setWatchtime(record("alpha", 60));
	await waitForWrites("shared", 1);
	await waitForWrites("watchtime", 1);
	before.shared.getPins = () => Promise.reject(new Error("closed"));
	await before.shared.setPins("twitch", ["alpha"], false);
	await before.watchtime.setWatchtime(record("alpha", 65));

	const after = await startBackground();

	expect(await after.shared.getPins("twitch")).toEqual([]);
	expect((await after.watchtime.getWatchtime("twitch", "alpha"))?.time).toBe(65);
});

test("does not create an empty database while the copy cannot be read, and restores it later", async () => {
	const before = await startBackground();
	await before.watchtime.setWatchtime(record("alpha", 7200));
	await waitForWrites("watchtime", 1);

	deleteDatabases();
	storage.readFails = true;
	const watchtime = new WatchtimeDatabase();
	const shared = new SharedDatabase();
	void new LocalBackup(watchtime, shared);
	await expect(watchtime.initialize()).rejects.toThrow("storage unavailable");
	storage.readFails = false;
	await watchtime.initialize();

	expect((await watchtime.getWatchtime("twitch", "alpha"))?.time).toBe(7200);
});

test("keeps the good copy when the database cannot be read", async () => {
	const { watchtime, shared, backup } = await startBackground();
	await watchtime.setWatchtime(record("alpha", 7200));
	await shared.setPins("twitch", ["alpha"], true);
	await waitForWrites("watchtime", 1);
	await waitForWrites("shared", 1);
	const good = new Map(storage.values);

	watchtime.getPlatformWatchtime = () => Promise.reject(new Error("The database connection is closing"));
	shared.getPins = () => Promise.reject(new Error("The database connection is closing"));
	now += WATCHTIME_COPY_INTERVAL;
	backup.start();
	await settle();

	expect(storage.values).toEqual(good);
});

test("copies watch time once per interval, also across background restarts, and only when it changed", async () => {
	const first = await startBackground();
	await first.watchtime.setWatchtime(record("alpha", 60));
	await waitForWrites("watchtime", 1);

	now += WATCHTIME_COPY_INTERVAL - 1;
	await first.watchtime.setWatchtime(record("alpha", 65));
	const second = await startBackground();
	second.backup.start();
	await second.watchtime.setWatchtime(record("alpha", 70));
	await settle();
	await waitForWrites("watchtime", 1);

	now += 1;
	await second.watchtime.setWatchtime(record("alpha", 75));
	await waitForWrites("watchtime", 2);

	now += WATCHTIME_COPY_INTERVAL;
	const third = await startBackground();
	third.backup.start();
	await settle();
	await waitForWrites("watchtime", 2);
});

test("tries again soon after a failed copy", async () => {
	const { watchtime } = await startBackground();
	const read = watchtime.getPlatformWatchtime;
	watchtime.getPlatformWatchtime = () => Promise.reject(new Error("closed"));
	await watchtime.setWatchtime(record("alpha", 60));
	await settle();

	watchtime.getPlatformWatchtime = read;
	now += WATCHTIME_RETRY_DELAY;
	await watchtime.setWatchtime(record("alpha", 65));

	await waitForWrites("watchtime", 1);
});

test("keeps copying after the system clock was moved back", async () => {
	const { watchtime } = await startBackground();
	await watchtime.setWatchtime(record("alpha", 60));
	await waitForWrites("watchtime", 1);

	now -= 24 * 60 * 60 * 1000;
	await watchtime.setWatchtime(record("alpha", 65));
	await waitForWrites("watchtime", 2);

	deleteDatabases();
	const after = await startBackground();
	expect((await after.watchtime.getWatchtime("twitch", "alpha"))?.time).toBe(65);
});

test("a record with missing dates does not spoil the copy", async () => {
	const before = await startBackground();
	await before.watchtime.setWatchtime(record("alpha", 60));
	await waitForWrites("watchtime", 1);
	await before.watchtime.setWatchtime({ id: "twitch:old", platform: "twitch", username: "old", time: 30 } as never);
	now += WATCHTIME_COPY_INTERVAL;
	await before.watchtime.setWatchtime(record("alpha", 65));
	await waitForWrites("watchtime", 2);

	deleteDatabases();
	const after = await startBackground();

	expect((await after.watchtime.getWatchtime("twitch", "alpha"))?.time).toBe(65);
	expect((await after.watchtime.getWatchtime("twitch", "old"))?.time).toBe(30);
});

test("does not copy empty watch time over a good copy", async () => {
	const { watchtime, backup } = await startBackground();
	await watchtime.setWatchtime(record("alpha", 60));
	await waitForWrites("watchtime", 1);

	watchtime.getPlatformWatchtime = async () => [];
	now += WATCHTIME_COPY_INTERVAL;
	backup.start();
	await settle();

	await waitForWrites("watchtime", 1);
});
