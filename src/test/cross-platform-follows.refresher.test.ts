import { afterEach, expect, jest, test } from "bun:test";
import { CrossPlatformFollowsRefresher } from "$shared/worker/cross-platform-follows/cross-platform-follows.refresher.ts";
import type {
	ChannelStatusRecord,
	CrossPlatformFollowsRecord,
	CrossPlatformFollowsSnapshot,
} from "$types/shared/worker/cross-platform-follows-worker.types.ts";

const HOUR = 60 * 60_000;
const originalFetch = globalThis.fetch;
const originalChrome = (globalThis as { chrome?: unknown }).chrome;

afterEach(() => {
	jest.useRealTimers();
	globalThis.fetch = originalFetch;
	(globalThis as { chrome?: unknown }).chrome = originalChrome;
});

function setup(kickVault?: object) {
	const checkedAt = Date.now() - 6 * HOUR;
	let record: CrossPlatformFollowsRecord = {
		platform: kickVault ? "kick" : "twitch",
		channels: [
			{ login: "old_live", displayName: "Old Live", avatarUrl: null },
			{ login: "now_live", displayName: "Now Live", avatarUrl: null },
		],
		syncedAt: checkedAt,
		statusCheckedAt: checkedAt,
		statusProblem: null,
		statusProblemSince: null,
	};
	let statuses: ChannelStatusRecord[] = [
		{
			id: "twitch:old_live",
			platform: "twitch",
			login: "old_live",
			displayName: "Old Live",
			avatarUrl: null,
			live: true,
			viewers: 500,
			title: "Last night",
			category: "Just Chatting",
			thumbnailUrl: null,
			startedAt: checkedAt - HOUR,
			lastLiveAt: checkedAt,
			checkedAt,
		},
	];
	const writes = { putFollows: 0, replaceStatuses: 0 };
	const database = {
		clear: async () => {
			record = null as never;
			statuses = [];
			return true;
		},
		getFollows: async () => record,
		putFollows: async (next: CrossPlatformFollowsRecord) => {
			writes.putFollows++;
			record = next;
		},
		getStatuses: async () => statuses,
		replaceStatuses: async (_platform: string, next: ChannelStatusRecord[]) => {
			writes.replaceStatuses++;
			statuses = next;
		},
		getPins: async () => [],
	};
	const broadcasts: CrossPlatformFollowsSnapshot[] = [];
	(globalThis as { chrome?: unknown }).chrome = {
		runtime: {
			sendMessage: async (message: { payload: CrossPlatformFollowsSnapshot }) => {
				broadcasts.push(message.payload);
			},
		},
		tabs: { query: async () => [] },
	};
	const logger = { error: () => {}, warn: () => {}, info: () => {}, debug: () => {} };
	const refresher = new CrossPlatformFollowsRefresher(
		logger as never,
		database as never,
		{ getPlatformWatchtime: async () => [] } as never,
		(kickVault ?? { hasCredential: async () => false }) as never,
	);
	const settle = async () => {
		await Promise.all(refresher["inFlight"].values());
		await new Promise((resolve) => setTimeout(resolve, 0));
	};
	return {
		refresher,
		database,
		settle,
		broadcasts,
		checkedAt,
		writes,
		getRecord: () => record,
		getStatuses: () => statuses,
	};
}

test("Kick shares one live check between views every minute and reimports the list after ten minutes", async () => {
	jest.useFakeTimers();
	const calls: string[] = [];
	const { refresher, getRecord } = setup({
		hasCredential: async () => true,
		pendingAccount: async () => null,
		fetch: async (_scope: string, url: string) => {
			const path = new URL(url).pathname;
			calls.push(path);
			const data = path.endsWith("followed") ? { channels: [{ channel_slug: "name" }] } : [];
			return { ok: true, response: Response.json(data) };
		},
	});
	const refresh = async () => {
		await Promise.all([refresher.refreshIfStale("kick"), refresher.refreshIfStale("kick")]);
		await Promise.all(refresher["inFlight"].values());
		await refresher["kickList"];
	};
	await refresh();
	const first = getRecord().syncedAt;
	for (let i = 1; i <= 9; i++) {
		jest.advanceTimersByTime(60_000);
		await refresh();
		expect(getRecord().syncedAt).toBe(first);
	}
	jest.advanceTimersByTime(60_000);
	await refresh();
	expect(calls.filter((p) => p.endsWith("followed"))).toHaveLength(2);
	expect(calls.filter((p) => p.endsWith("livestreams"))).toHaveLength(11);
});

test("a slow Kick list never stalls live checks for the cached channels", async () => {
	jest.useFakeTimers();
	const page = Promise.withResolvers<Response>();
	const started = Promise.withResolvers<void>();
	const checks: number[] = [];
	const { refresher } = setup({
		hasCredential: async () => true,
		pendingAccount: async () => null,
		fetch: async (_scope: string, url: string) => {
			if (url.includes("followed")) {
				started.resolve();
				return { ok: true, response: await page.promise };
			}
			checks.push(Date.now());
			return { ok: true, response: Response.json([]) };
		},
	});
	const start = Date.now();
	await refresher.refreshIfStale("kick");
	await started.promise;
	jest.advanceTimersByTime(60_000);
	await refresher.refreshIfStale("kick");
	page.resolve(Response.json({ channels: [] }));
	await Promise.all(refresher["inFlight"].values());
	await refresher["kickList"];
	expect(checks).toEqual([start, start + 60_000]);
});

test("a Kick list committed during a live check does not trigger a second import", async () => {
	jest.useFakeTimers();
	const saving = Promise.withResolvers<void>();
	const commit = Promise.withResolvers<void>();
	const checking = Promise.withResolvers<void>();
	const reply = Promise.withResolvers<void>();
	let pages = 0;
	const { refresher, database, getRecord } = setup({
		hasCredential: async () => true,
		pendingAccount: async () => null,
		fetch: async (_scope: string, url: string) => {
			if (url.includes("followed")) {
				pages++;
				jest.advanceTimersByTime(5 * 60_000);
				return { ok: true, response: Response.json({ channels: [{ channel_slug: "fresh" }] }) };
			}
			if (pages) {
				checking.resolve();
				await reply.promise;
			}
			return { ok: true, response: Response.json([]) };
		},
	});
	const write = database.putFollows;
	database.putFollows = async (record) => {
		if (record.syncedAt !== getRecord().syncedAt) {
			saving.resolve();
			await commit.promise;
		}
		await write(record);
	};
	await refresher.refreshIfStale("kick");
	await saving.promise;
	await refresher.refreshIfStale("kick");
	await checking.promise;
	commit.resolve();
	await refresher["kickList"];
	reply.resolve();
	await Promise.all(refresher["inFlight"].values());
	await refresher["kickList"];
	expect(getRecord().channels.map((c) => c.login)).toEqual(["fresh"]);
	expect(pages).toBe(1);
});

test("a throttled background import leaves the cached Kick list and pauses later live checks", async () => {
	jest.useFakeTimers();
	const calls: string[] = [];
	const { refresher, getRecord } = setup({
		hasCredential: async () => true,
		pendingAccount: async () => null,
		fetch: async (_scope: string, url: string) => {
			calls.push(new URL(url).pathname);
			const response = url.includes("followed")
				? new Response(null, { status: 429, headers: { "Retry-After": "120" } })
				: Response.json([]);
			return { ok: true, response };
		},
	});
	const original = getRecord();
	await refresher.refreshIfStale("kick");
	await Promise.all(refresher["inFlight"].values());
	await refresher["kickList"];
	jest.advanceTimersByTime(60_000);
	await refresher.refreshIfStale("kick");
	await Promise.all(refresher["inFlight"].values());
	expect(calls).toEqual(["/api/v1/user/livestreams", "/api/v2/channels/followed"]);
	expect(getRecord().channels).toEqual(original.channels);
	expect(getRecord().syncedAt).toBe(original.syncedAt);
});

test("the first successful check of a replacement Kick account fetches its own list immediately", async () => {
	jest.useFakeTimers();
	let pending = true;
	let attempts = 0;
	const { refresher } = setup({
		hasCredential: async () => true,
		pendingAccount: async () => (pending ? { accountId: "previous", savedAt: 5 } : null),
		setAccountId: async () => {
			pending = false;
		},
		fetch: async (_scope: string, url: string) => {
			if (!attempts++)
				return { ok: true, response: new Response(null, { status: 429, headers: { "retry-after": "60" } }) };
			const body = url.endsWith("user")
				? { id: 12 }
				: url.includes("followed")
					? { channels: [{ channel_slug: "new_account" }] }
					: [];
			return { ok: true, response: Response.json(body) };
		},
	});
	await refresher.kickSessionChanged();
	await Promise.all(refresher["inFlight"].values());
	const hidden = await refresher.snapshot("kick");
	jest.advanceTimersByTime(60_000);
	await refresher.refreshIfStale("kick");
	await Promise.all(refresher["inFlight"].values());
	expect((await refresher.snapshot("kick")).channels.map((c) => c.login)).toEqual(["new_account"]);
	expect(hidden.channels).toEqual([]);
});

test("a throttled account check blocks list, status and forced checks until Kick permits a retry", async () => {
	jest.useFakeTimers();
	const paths: string[] = [];
	let pending = true;
	const { refresher, getRecord } = setup({
		hasCredential: async () => true,
		pendingAccount: async () => (pending ? { accountId: "123", savedAt: 1 } : null),
		setAccountId: async () => {
			pending = false;
		},
		fetch: async (_scope: string, url: string) => {
			const path = new URL(url).pathname;
			paths.push(path);
			if (paths.length === 1)
				return { ok: true, response: new Response(null, { status: 429, headers: { "retry-after": "600" } }) };
			const data = path.endsWith("user")
				? { id: 123 }
				: path.endsWith("followed")
					? { channels: [{ channel_slug: "fresh" }] }
					: [];
			return { ok: true, response: Response.json(data) };
		},
	});
	await refresher.kickSessionChanged();
	await Promise.all(refresher["inFlight"].values());
	jest.advanceTimersByTime(599_999);
	await refresher.refreshIfStale("kick");
	await refresher.refreshNow("kick");
	await Promise.all(refresher["inFlight"].values());
	expect(paths).toEqual(["/api/v1/user"]);
	expect(getRecord().statusProblem).toBe("request-failed");
	jest.advanceTimersByTime(1);
	await refresher.refreshIfStale("kick");
	await Promise.all(refresher["inFlight"].values());
	await refresher["kickList"];
	expect(paths).toEqual(["/api/v1/user", "/api/v1/user", "/api/v1/user/livestreams", "/api/v2/channels/followed"]);
	expect(getRecord().channels.map((c) => c.login)).toEqual(["fresh"]);
});

const TWITCH_USERS = [
	{ login: "old_live", displayName: "Old Live", profileImageURL: null, stream: null, lastBroadcast: null },
	{
		login: "now_live",
		displayName: "Now Live",
		profileImageURL: null,
		stream: { viewersCount: 42, title: "Morning", createdAt: null, previewImageURL: null, game: null },
		lastBroadcast: null,
	},
];

function respondWithTwitch(users: unknown[]) {
	globalThis.fetch = (async () => Response.json({ data: { users } })) as unknown as typeof fetch;
}

test("a partial Twitch batch updates successful channels and keeps the failed group's last status", async () => {
	const { refresher, getRecord, getStatuses, settle, checkedAt } = setup();
	getRecord().channels.push(
		...Array.from({ length: 99 }, (_, i) => ({ login: `extra${i}`, displayName: `extra${i}`, avatarUrl: null })),
	);
	const channels = getRecord().channels;
	[channels[0], channels[100]] = [channels[100], channels[0]];
	globalThis.fetch = (async () =>
		Response.json([
			{ data: { users: [TWITCH_USERS[1]] } },
			{ errors: [{ message: "failed" }] },
		])) as unknown as typeof fetch;
	await refresher.refreshIfStale("twitch");
	await settle();
	expect(getRecord().statusProblem).toBe("request-failed");
	expect(getStatuses().find((s) => s.login === "old_live")).toMatchObject({ live: true, viewers: 500, checkedAt });
	expect(getStatuses().find((s) => s.login === "now_live")).toMatchObject({ live: true, viewers: 42 });
});

test("keeps the last known statuses and their age when the startup refresh fails", async () => {
	const { refresher, settle, broadcasts, checkedAt, getRecord, getStatuses } = setup();
	globalThis.fetch = (async () => {
		throw new TypeError("Failed to fetch");
	}) as unknown as typeof fetch;

	await refresher.refreshIfStale("twitch");
	await settle();

	expect(getStatuses().map((status) => [status.login, status.live])).toEqual([["old_live", true]]);
	expect(getRecord().channels).toHaveLength(2);
	expect(getRecord().statusCheckedAt).toBe(checkedAt);
	expect(getRecord().statusProblem).toBe("request-failed");
	expect(broadcasts.at(-1)).toMatchObject({ checkedAt, problem: "request-failed", refreshing: false });
	expect(broadcasts.at(-1)?.channels.map((channel) => channel.login)).toEqual(["old_live", "now_live"]);
});

test("waits 15 seconds before retrying a failed refresh instead of trusting the failure", async () => {
	const { refresher, settle } = setup();
	let requests = 0;
	globalThis.fetch = (async () => {
		requests++;
		throw new TypeError("Failed to fetch");
	}) as unknown as typeof fetch;

	await refresher.refreshIfStale("twitch");
	await settle();
	await refresher.refreshIfStale("twitch");
	await settle();
	expect(requests).toBe(1);

	refresher["attemptedAt"].set("twitch", Date.now() - 16_000);
	await refresher.refreshIfStale("twitch");
	await settle();
	expect(requests).toBe(2);
});

test("replaces hours-old live statuses and broadcasts the fresh list once the network is back", async () => {
	const { refresher, settle, broadcasts, checkedAt, getRecord } = setup();
	respondWithTwitch(TWITCH_USERS);

	await refresher.refreshIfStale("twitch");
	await settle();

	expect(getRecord().statusCheckedAt).toBeGreaterThan(checkedAt);
	expect(getRecord().statusProblem).toBeNull();
	const live = broadcasts
		.at(-1)
		?.channels.filter((channel) => channel.live)
		.map((channel) => channel.login);
	expect(live).toEqual(["now_live"]);
});

test("drops the results of a refresh that was running when the follows were cleared", async () => {
	const { refresher, settle, checkedAt, writes, getRecord, getStatuses } = setup();
	let release = () => {};
	let fetchStarted = () => {};
	const started = new Promise<void>((resolve) => (fetchStarted = resolve));
	globalThis.fetch = (async () => {
		fetchStarted();
		await new Promise<void>((resolve) => (release = resolve));
		return Response.json({ data: { users: TWITCH_USERS } });
	}) as unknown as typeof fetch;

	await refresher.refreshIfStale("twitch");
	await started;
	refresher.invalidate("twitch");
	release();
	await settle();

	expect(writes).toEqual({ putFollows: 0, replaceStatuses: 0 });
	expect(getRecord().statusCheckedAt).toBe(checkedAt);
	expect(getStatuses().map((status) => status.login)).toEqual(["old_live"]);
});

test("keeps writing refresh results started after the follows were cleared", async () => {
	const { refresher, settle, checkedAt, writes, getRecord } = setup();
	respondWithTwitch(TWITCH_USERS);

	refresher.invalidate("twitch");
	await refresher.refreshIfStale("twitch");
	await settle();

	expect(writes).toEqual({ putFollows: 1, replaceStatuses: 1 });
	expect(getRecord().statusCheckedAt).toBeGreaterThan(checkedAt);
});
