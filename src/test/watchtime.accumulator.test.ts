import { afterEach, beforeEach, expect, test } from "bun:test";
import { WatchtimeAccumulator } from "$shared/worker/watchtime/watchtime.accumulator.ts";
import { WatchtimeDatabase } from "$shared/worker/watchtime/watchtime.database.ts";
import { installIndexedDb } from "./helpers/indexed-db.ts";

const originalSetInterval = globalThis.setInterval;
const originalNow = Date.now;
let idb: ReturnType<typeof installIndexedDb>;

beforeEach(() => {
	idb = installIndexedDb();
});

afterEach(() => {
	globalThis.setInterval = originalSetInterval;
	Date.now = originalNow;
	idb.restore();
});

function setup() {
	let now = 1_000_000;
	Date.now = () => now;
	let update: () => Promise<void> = async () => {};
	globalThis.setInterval = ((callback: () => Promise<void>, delay: number) => {
		expect(delay).toBe(5000);
		update = callback;
		return 0;
	}) as unknown as typeof setInterval;
	const database = new WatchtimeDatabase();
	const accumulator = new WatchtimeAccumulator(database);
	accumulator.initialize();
	const tick = async (elapsed = 5000) => {
		now += elapsed;
		await update();
	};
	const time = async (platform: "twitch" | "kick", login: string) =>
		(await database.getWatchtime(platform, login))?.time ?? 0;
	return { accumulator, database, tick, time };
}

test("credits a channel once per tick even when several tabs watch it", async () => {
	const { accumulator, tick, time } = setup();

	accumulator.watchChannel("twitch", "Streamer");
	accumulator.watchChannel("twitch", "streamer");
	accumulator.watchChannel("kick", "streamer");
	await tick();

	expect(await time("twitch", "streamer")).toBe(5);
	expect(await time("kick", "streamer")).toBe(5);
});

test("stops crediting a channel once its tabs stop reporting", async () => {
	const { accumulator, tick, time } = setup();

	accumulator.watchChannel("twitch", "streamer");
	await tick();
	await tick();
	accumulator.watchChannel("twitch", "streamer");
	await tick();

	expect(await time("twitch", "streamer")).toBe(10);
});

test("saves the time watched while the database was unavailable", async () => {
	const { accumulator, tick, time } = setup();
	idb.unavailable.add("enhancer_watchtime");
	accumulator.watchChannel("twitch", "left");
	accumulator.watchChannel("twitch", "stayed");
	await tick();
	for (let count = 0; count < 3; count++) {
		accumulator.watchChannel("twitch", "stayed");
		await tick();
	}

	idb.unavailable.clear();
	await tick();

	expect(await time("twitch", "left")).toBe(5);
	expect(await time("twitch", "stayed")).toBe(20);
});

test("a batch that was saved without an answer does not count again after an outage", async () => {
	const { accumulator, database, tick, time } = setup();
	await database.initialize();
	idb.loseNextCommitAnswer();
	idb.unavailable.add("enhancer_watchtime");
	accumulator.watchChannel("twitch", "streamer");
	await tick();
	accumulator.watchChannel("twitch", "streamer");
	await tick();

	idb.unavailable.clear();
	await tick();

	expect(await time("twitch", "streamer")).toBe(10);
});

test("counts both batches when the clock did not move between them", async () => {
	const { accumulator, tick, time } = setup();
	accumulator.watchChannel("twitch", "streamer");
	await tick();
	accumulator.watchChannel("twitch", "streamer");
	await tick(0);

	expect(await time("twitch", "streamer")).toBe(10);
});
