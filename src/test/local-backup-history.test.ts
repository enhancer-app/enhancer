import { afterEach, beforeEach, expect, test } from "bun:test";
import { Logger } from "$shared/logger/logger.ts";
import { sharedCodec, watchtimeCodec } from "$shared/worker/local-backup/copy-codecs.ts";
import { type CopyKind, CopyStore } from "$shared/worker/local-backup/copy-store.ts";
import type { WatchtimeRecord } from "$types/shared/worker/worker.types.ts";
import { createExtensionStorage } from "./helpers/extension-storage.ts";

const PREFIX = "enhancer.backup.watchtime";
const HOUR = 60 * 60 * 1000;
const originalNow = Date.now;
const originalTimeZone = process.env.TZ;
const originals = ["chrome", "__environment__"].map(
	(name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const,
);

let storage: ReturnType<typeof createExtensionStorage>;
let store: ReturnType<typeof createStore>;

beforeEach(() => {
	process.env.TZ = "Europe/Warsaw";
	storage = createExtensionStorage();
	setGlobal("__environment__", "test");
	setGlobal("chrome", { storage: { local: storage.area } });
	store = createStore();
});

afterEach(() => {
	Date.now = originalNow;
	if (originalTimeZone === undefined) delete process.env.TZ;
	else process.env.TZ = originalTimeZone;
	for (const [name, descriptor] of originals) {
		if (descriptor) Object.defineProperty(globalThis, name, descriptor);
		else Reflect.deleteProperty(globalThis, name);
	}
});

function setGlobal(name: string, value: unknown) {
	Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
}

/** A new store is also what a restarted background has: nothing but the storage. */
function createStore() {
	return new CopyStore("watchtime", watchtimeCodec, new Logger({ source: "background" }));
}

function watched(time: number): WatchtimeRecord[] {
	return [{ id: "twitch:alpha", platform: "twitch", username: "alpha", time, firstUpdate: 1, lastUpdate: 2 }];
}

function toTime(localTime: string): number {
	return new Date(localTime.replace(" ", "T")).getTime();
}

/** Saves a copy at a local time, like "2026-01-31 23:50". The watch time tells the copies apart. */
async function saveAt(localTime: string, time: number, hoursLater = 0) {
	const at = toTime(localTime) + hoursLater * HOUR;
	Date.now = () => at;
	await store.save(watched(time));
}

/** The watch time of the copies of one kind, from the newest. */
async function list(kind: CopyKind) {
	return (await store.list()).filter((copy) => copy.kind === kind).map((copy) => copy.summary.time);
}

test("makes a periodic copy right away and then at least 3 days apart", async () => {
	await saveAt("2026-01-10 12:00", 1);
	expect(await list("periodic")).toEqual([1]);

	await saveAt("2026-01-13 11:59", 2);
	expect(await list("periodic")).toEqual([1]);
	await saveAt("2026-01-13 12:00", 3);
	await saveAt("2026-01-13 13:00", 4);

	expect(await list("periodic")).toEqual([3, 1]);
	expect(await list("latest")).toEqual([4]);
	expect(await list("monthly")).toEqual([]);
});

test("keeps the last copy of a finished month, once a later month has data", async () => {
	await saveAt("2026-01-30 10:00", 1);
	await saveAt("2026-01-31 23:50", 2);
	await saveAt("2026-02-01 00:01", 3);
	await saveAt("2026-02-01 12:00", 4);

	expect(await list("monthly")).toEqual([2]);
});

test("keeps 1 latest, 4 periodic and 3 monthly copies, and drops the oldest first", async () => {
	for (let day = 0; day < 150; day++) await saveAt("2026-01-01 12:00", day + 1, day * 24 + 1);

	expect(await list("latest")).toEqual([150]);
	expect(await list("periodic")).toEqual([148, 145, 142, 139]);
	// The last days of April, March and February.
	expect(await list("monthly")).toEqual([120, 90, 59]);
	expect(storage.values.size).toBe(1 + 4 + 3 + 1);
});

test("keeps the old copies of somebody who comes back after months", async () => {
	await saveAt("2026-01-10 12:00", 1);
	await saveAt("2026-01-14 12:00", 2);
	await saveAt("2026-01-15 12:00", 3);

	for (let hour = 0; hour < 48; hour++) await saveAt("2026-06-20 12:00", 10 + hour, hour);

	expect(await list("periodic")).toEqual([10, 2, 1]);
	expect(await list("monthly")).toEqual([3]);
});

test("still has a good periodic copy a week after a database was lost", async () => {
	for (let day = 0; day < 12; day++) await saveAt("2026-01-10 12:00", 1000 + day, day * 24);

	for (let hour = 1; hour <= 7 * 24; hour++) await saveAt("2026-01-21 12:00", hour, hour);

	expect((await list("periodic")).filter((time) => time >= 1000)).toEqual([1009]);
});

test("does not write to the history or read it for a usual copy", async () => {
	await saveAt("2026-01-10 12:00", 1);
	storage.writes.length = 0;
	storage.reads.length = 0;

	await saveAt("2026-01-10 13:00", 2);

	expect(storage.writes.sort()).toEqual([`${PREFIX}.index`, `${PREFIX}.latest`]);
	expect(storage.reads.sort()).toEqual([`${PREFIX}.index`, `${PREFIX}.latest`]);
});

test("loses nothing when the background stops in the middle of a copy", async () => {
	await saveAt("2026-01-28 12:00", 1);
	await saveAt("2026-01-31 13:00", 2);
	await saveAt("2026-01-31 14:00", 3);
	for (const writesLeft of [0, 1]) {
		storage.writesLeft = writesLeft;
		await expect(saveAt("2026-02-03 14:00", 4)).rejects.toThrow("background stopped");
		storage.writesLeft = Number.POSITIVE_INFINITY;
		store = createStore();
		expect((await store.readNewest())?.content).toEqual(watched(3));
	}

	await saveAt("2026-02-03 15:00", 5);
	await saveAt("2026-02-03 16:00", 6);

	expect(await list("latest")).toEqual([6]);
	expect(await list("periodic")).toEqual([4, 2, 1]);
	expect(await list("monthly")).toEqual([3]);
});

test("a clock that was set back does not replace earlier copies", async () => {
	await saveAt("2026-02-10 12:00", 1);
	await saveAt("2026-03-20 12:00", 2);

	await saveAt("2026-02-11 12:00", 3);
	await saveAt("2026-03-21 12:00", 4);

	expect((await store.readNewest())?.content).toEqual(watched(4));
	expect(await list("monthly")).toEqual([3, 2, 1]);
	expect(await list("periodic")).toEqual([4, 3, 2, 1]);
});

test("a clock that was wrongly in the future does not stop the history", async () => {
	await saveAt("2035-01-01 12:00", 1);
	for (let day = 0; day < 13; day++) await saveAt("2026-03-10 12:00", day + 2, day * 24);

	expect(await list("periodic")).toEqual([14, 11, 8, 5]);
});

test("uses the local month, and a trip to an earlier time zone does not finish a month twice", async () => {
	await saveAt("2026-01-31 23:30", 1);
	await saveAt("2026-02-01 00:30", 2);
	expect(await list("monthly")).toEqual([1]);

	process.env.TZ = "America/Los_Angeles";
	await saveAt("2026-01-31 18:00", 3);
	await saveAt("2026-02-01 18:00", 4);
	await saveAt("2026-03-01 08:00", 5);

	expect(await list("monthly")).toEqual([4, 1]);
});

test("finds every copy again when the index is lost or damaged", async () => {
	for (let day = 0; day < 40; day++) await saveAt("2026-01-10 12:00", day + 1, day * 24);
	const expected = await store.list();
	expect(expected.map(({ kind }) => kind)).toEqual([
		"latest",
		"periodic",
		"periodic",
		"periodic",
		"periodic",
		"monthly",
	]);

	storage.values.delete(`${PREFIX}.index`);
	expect(await store.list()).toEqual(expected);
	storage.values.set(`${PREFIX}.index`, JSON.stringify({ version: 1, copies: [{ slot: "periodic.99" }] }));
	expect(await store.list()).toEqual(expected);
	expect((await store.readNewest())?.content).toEqual(watched(40));
});

test("restores the latest, then periodic, then monthly copies, and skips damaged ones", async () => {
	await saveAt("2026-01-31 12:00", 1);
	await saveAt("2026-01-31 13:00", 2);
	await saveAt("2026-02-05 12:00", 3);
	await saveAt("2026-02-05 13:00", 4);

	for (const [time, slot] of [
		[4, "latest"],
		[3, "periodic.1"],
		[1, "periodic.0"],
		[2, "monthly.0"],
	] as const) {
		expect((await store.readNewest())?.content).toEqual(watched(time));
		storage.damage(`${PREFIX}.${slot}`);
	}
	expect(await store.readNewest()).toBeNull();
});

test("does not keep a month twice when the newer copies are damaged", async () => {
	await saveAt("2026-01-10 12:00", 1);
	await saveAt("2026-02-10 12:00", 2);
	for (const slot of ["latest", "periodic.1"]) storage.damage(`${PREFIX}.${slot}`);

	await saveAt("2026-02-11 12:00", 3);

	expect(await list("monthly")).toEqual([1]);
	expect((await store.readNewest())?.content).toEqual(watched(3));
});

test("lists copies from the index alone and reads one of them", async () => {
	await saveAt("2026-01-30 12:00", 60);
	await saveAt("2026-01-30 13:00", 90);
	storage.reads.length = 0;

	const periodic = (await store.list()).find((copy) => copy.kind === "periodic");

	expect(storage.reads).toEqual([`${PREFIX}.index`]);
	expect(periodic).toMatchObject({ savedAt: toTime("2026-01-30 12:00"), summary: { records: 1, time: 60 } });
	expect(periodic && (await store.read(periodic))).toEqual(watched(60));
});

test("does not read another copy when the listed one was replaced", async () => {
	await saveAt("2026-01-30 12:00", 60);
	const [latest] = await store.list();
	await saveAt("2026-01-30 13:00", 90);

	expect(await store.read(latest)).toBeNull();
});

test("treats a changed or cut packed text as damaged", async () => {
	const key = `${PREFIX}.latest`;
	await saveAt("2026-01-30 12:00", 1);
	await saveAt("2026-01-30 13:00", 2);
	const copy = JSON.parse(storage.values.get(key) as string) as { data: string };

	for (let position = 16; position < copy.data.length - 12; position++) {
		const changed = copy.data[position] === "A" ? "B" : "A";
		const data = copy.data.slice(0, position) + changed + copy.data.slice(position + 1);
		storage.values.set(key, JSON.stringify({ ...copy, data }));
		expect((await store.readNewest())?.content).toEqual(watched(1));
	}
	for (const length of [0, 4, copy.data.length >> 1, copy.data.length - 4, copy.data.length - 1]) {
		storage.values.set(key, JSON.stringify({ ...copy, data: copy.data.slice(0, length) }));
		expect((await store.readNewest())?.content).toEqual(watched(1));
	}
});

test("keeps thousands of records exactly, with names in any script", async () => {
	const records = Array.from({ length: 5000 }, (_, index): WatchtimeRecord => {
		const username = index % 100 === 0 ? `żółw_${index}` : `demo_streamer_${index}`;
		const lastUpdate = 1790000111123 + index * 991;
		return {
			id: `kick:${username}`,
			platform: "kick",
			username,
			time: index * 5,
			firstUpdate: 1760000000001 + index,
			lastUpdate,
		};
	});
	await store.save(records);

	expect((await store.readNewest())?.content).toEqual(records);
});

test("an empty list of pins is a valid latest copy and leaves the history alone", async () => {
	const shared = new CopyStore("shared", sharedCodec, new Logger({ source: "background" }));
	const pin = { id: "twitch:alpha", platform: "twitch" as const, login: "alpha", pinnedAt: 1 };
	expect(await shared.save({ pins: [], links: [] })).toBe(false);
	await shared.save({ pins: [pin], links: [] });
	await shared.save({ pins: [], links: [] });

	expect((await shared.readNewest())?.content).toEqual({ pins: [], links: [] });
	expect((await shared.list()).map(({ kind, summary }) => [kind, summary.pins])).toEqual([
		["latest", 0],
		["periodic", 1],
	]);
});
