import { afterEach, beforeEach, expect, test } from "bun:test";
import { CrossPlatformFollowsRefresher } from "$shared/worker/cross-platform-follows/cross-platform-follows.refresher.ts";
import { SharedDatabase } from "$shared/worker/database/shared.database.ts";
import { WatchtimeDatabase } from "$shared/worker/watchtime/watchtime.database.ts";
import { installIndexedDb } from "./helpers/indexed-db.ts";

let idb: ReturnType<typeof installIndexedDb>;

beforeEach(() => {
	idb = installIndexedDb();
});

afterEach(() => idb.restore());

const logins = async (database: SharedDatabase) => (await database.getPins("twitch")).map((pin) => pin.login);

async function watchtimeOf(...channels: [string, number][]) {
	const database = new WatchtimeDatabase();
	await database.initialize();
	for (const [username, time] of channels) {
		const record = { id: `twitch:${username}`, platform: "twitch" as const, username, time };
		await database.setWatchtime({ ...record, firstUpdate: 1, lastUpdate: 1 });
	}
	return database;
}

test("reads and writes again after the browser closes the connection", async () => {
	const database = new SharedDatabase();
	await database.initialize();
	await database.setPins("twitch", ["first"], true);

	idb.closeAll();

	expect(await logins(database)).toEqual(["first"]);
	await database.setPins("twitch", ["second"], true);
	expect(await logins(database)).toEqual(["first", "second"]);
});

test("followed channels keep their watch time after both databases are closed", async () => {
	const shared = new SharedDatabase();
	await shared.initialize();
	const watchtime = await watchtimeOf(["streamer", 123]);
	const refresher = new CrossPlatformFollowsRefresher({} as never, shared, watchtime, {} as never);
	const channel = { login: "streamer", displayName: "Streamer", avatarUrl: null };
	await shared.putFollows({ platform: "twitch", syncedAt: 1, channels: [channel] } as never);

	idb.closeAllSilently();

	const { synced, channels } = await refresher.snapshot("twitch");
	expect(synced).toBe(true);
	expect(channels.map(({ login, watchtime }) => [login, watchtime])).toEqual([["streamer", 123]]);

	idb.closeAllSilently();
	await watchtime.addWatchtime({ at: 1000, entries: [{ platform: "twitch", username: "streamer", seconds: 5 }] });
	expect((await watchtime.getWatchtime("twitch", "streamer"))?.time).toBe(128);
});

test("parallel calls share one new connection", async () => {
	const database = new SharedDatabase();
	await database.initialize();
	idb.closeAll();
	idb.opened.length = 0;

	await Promise.all([
		database.getPins("twitch"),
		database.setPins("twitch", ["first"], true),
		database.getLinks(),
		database.getFollows("kick"),
	]);

	expect(idb.opened).toEqual(["enhancer_shared"]);
});

test("works once the browser can open the database again", async () => {
	idb.unavailable.add("enhancer_shared");
	const database = new SharedDatabase();
	await expect(database.initialize()).rejects.toThrow("backing store");
	await expect(database.getPins("twitch")).rejects.toThrow("backing store");

	idb.unavailable.clear();
	await database.setPins("twitch", ["first"], true);

	expect(await logins(database)).toEqual(["first"]);
});

test("adds a batch once when the first try was undone", async () => {
	const database = await watchtimeOf(["streamer", 100]);
	idb.abortNextTransaction();

	await database.addWatchtime({ at: 1000, entries: [{ platform: "twitch", username: "streamer", seconds: 5 }] });

	expect((await database.getWatchtime("twitch", "streamer"))?.time).toBe(105);
});

test("adds a batch once when the first try was saved but its answer was lost", async () => {
	const database = await watchtimeOf(["streamer", 100]);
	idb.loseNextCommitAnswer();

	await database.addWatchtime({
		at: 1000,
		entries: [
			{ platform: "twitch", username: "streamer", seconds: 5 },
			{ platform: "twitch", username: "new", seconds: 5 },
		],
	});

	expect((await database.getWatchtime("twitch", "streamer"))?.time).toBe(105);
	expect((await database.getWatchtime("twitch", "new"))?.time).toBe(5);
});

test("a repeated read of a page has no duplicates", async () => {
	const database = await watchtimeOf(["a", 50], ["b", 40], ["c", 30], ["d", 20], ["e", 10]);
	const page = async (number: number) =>
		(await database.getAllWatchtimePaginated("twitch", number, 2)).map((record) => record.username);
	idb.loseNextCommitAnswer();

	expect(await page(1)).toEqual(["a", "b"]);
	expect(await page(2)).toEqual(["c", "d"]);
	expect(await page(3)).toEqual(["e"]);
	expect(await page(4)).toEqual([]);
});

test("adding pins keeps the ones that exist", async () => {
	const database = new SharedDatabase();
	await database.setPins("twitch", ["first"], true);
	await database.setPins("kick", ["other"], true);
	const [before] = await database.getPins("twitch");
	await Bun.sleep(2);

	await database.addPins("twitch", ["First", "second", "second"]);

	const pins = await database.getPins("twitch");
	expect(pins.map((pin) => pin.login)).toEqual(["first", "second"]);
	expect(pins[0]).toEqual(before);
	expect(pins[1].pinnedAt).toBeGreaterThan(before.pinnedAt);
	expect((await database.getPins("kick")).map((pin) => pin.login)).toEqual(["other"]);
});
