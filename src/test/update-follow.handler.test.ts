import { afterEach, expect, test } from "bun:test";
import { CrossPlatformFollowsRefresher } from "$shared/worker/cross-platform-follows/cross-platform-follows.refresher.ts";
import { GetFollowsStatusHandler } from "$shared/worker/cross-platform-follows/get-follows-status.handler.ts";
import { UpdateFollowHandler } from "$shared/worker/cross-platform-follows/update-follow.handler.ts";

const globals = globalThis as Record<string, unknown>;
const original = { fetch: globals.fetch, chrome: globals.chrome, document: globals.document };
const logger = { error: () => {}, warn: () => {}, info: () => {}, debug: () => {} } as never;

afterEach(() => {
	globals.fetch = original.fetch;
	globals.chrome = original.chrome;
	globals.document = original.document;
});

function setup(channels: unknown[] = []) {
	globals.fetch = async () => {
		throw new Error("network disabled in test");
	};
	globals.chrome = { runtime: { sendMessage: async () => {} }, tabs: { query: async () => [] } };
	globals.document = { addEventListener: () => {}, visibilityState: "hidden" };
	const now = Date.now();
	const follows = new Map<string, any>([
		[
			"twitch",
			{
				platform: "twitch",
				channels,
				syncedAt: now - 60 * 60_000,
				statusCheckedAt: now,
				statusProblem: null,
				statusProblemSince: null,
			},
		],
	]);
	const database = {
		getFollows: async (platform: string) => follows.get(platform) ?? null,
		putFollows: async (record: any) => void follows.set(record.platform, structuredClone(record)),
		getStatuses: async () => [],
		getPins: async () => [],
		deleteStatus: async () => {},
	};
	const settingsDatabase = { getGlobalSettings: async () => ({ crossPlatformFollowsSyncEnabled: true }) };
	const refresher = new CrossPlatformFollowsRefresher(
		logger,
		database as never,
		{ getPlatformWatchtime: async () => [] } as never,
		{ hasCredential: async () => false } as never,
	);
	(refresher as any).startRefresh = () => {};
	return {
		follows,
		updateFollow: new UpdateFollowHandler(logger, database as never, settingsDatabase as never, refresher),
		getFollowsStatus: new GetFollowsStatusHandler(logger, settingsDatabase as never, refresher),
	};
}

test("updateFollow stores the login when the display name or avatar is not a string", async () => {
	const { follows, updateFollow, getFollowsStatus } = setup();

	for (const login of ["zz_a", "zz_b"]) {
		await updateFollow.handle({
			platform: "twitch",
			channel: { login, displayName: 1, avatarUrl: { src: "x" } },
			followed: true,
		} as never);
	}

	expect(follows.get("twitch").channels).toEqual([
		{ login: "zz_a", displayName: "zz_a", avatarUrl: null },
		{ login: "zz_b", displayName: "zz_b", avatarUrl: null },
	]);
	const snapshot = await getFollowsStatus.handle({ platform: "twitch" } as never);
	expect(snapshot.channels.map((channel) => channel.displayName)).toEqual(["zz_a", "zz_b"]);
});

test("the follows snapshot still loads when bad names were saved before", async () => {
	const { getFollowsStatus } = setup([
		{ login: "zz_b", displayName: 1, avatarUrl: null },
		{ login: "zz_a", displayName: null, avatarUrl: null },
		{ login: "real", displayName: "Real", avatarUrl: null },
	]);

	const snapshot = await getFollowsStatus.handle({ platform: "twitch" } as never);

	expect(snapshot.channels.map((channel) => channel.displayName)).toEqual(["Real", "zz_a", "zz_b"]);
});
