import { expect, setSystemTime, test } from "bun:test";
import { MissingPins } from "$twitch/modules/pin-streamer/missing-pins.ts";
import type { SidebarChannelUser } from "$types/platforms/twitch/twitch.api.types.ts";
import type { FollowedSectionData } from "$types/platforms/twitch/twitch.utils.types.ts";

function user(login: string) {
	return {
		__typename: "User",
		id: `id-${login}`,
		login,
		displayName: login.toUpperCase(),
		profileImageURL: "avatar.png",
		primaryColorHex: null,
		broadcastSettings: { __typename: "BroadcastSettings", id: `id-${login}`, title: "Title" },
	};
}

function channel(login: string, viewersCount?: number): SidebarChannelUser {
	const stream =
		viewersCount === undefined
			? null
			: { __typename: "Stream", id: `stream-${login}`, type: "live", viewersCount, game: null };
	return { ...user(login), stream };
}

function section(streams: string[], offlineChannels: string[] = []): FollowedSectionData {
	return {
		streams: streams.map((login) => ({ user: user(login), content: { viewersCount: 1 } })) as never,
		offlineChannels: offlineChannels.map((login) => ({ user: user(login) })) as never,
	};
}

function logins({ streams, offlineChannels }: FollowedSectionData) {
	return { live: streams.map((item) => item.user.login), offline: offlineChannels.map((item) => item.user.login) };
}

function setup(...responses: (SidebarChannelUser[] | Error)[]) {
	const requests: string[][] = [];
	const missingPins = new MissingPins(async (requested) => {
		requests.push(requested);
		const response = responses[requests.length - 1];
		if (response instanceof Error) throw response;
		return response;
	});
	return { missingPins, requests };
}

test("adds pinned channels the user does not follow to the live and offline lists", async () => {
	const { missingPins, requests } = setup([channel("live_pin", 42), channel("offline_pin")]);
	const followed = section(["followed_live"], ["followed_offline"]);
	const pins = new Set(["live_pin", "offline_pin", "followed_live", "followed_offline"]);

	expect(await missingPins.refresh(followed, pins)).toBe(true);
	missingPins.apply(followed, pins);

	expect(requests).toEqual([["live_pin", "offline_pin"]]);
	expect(logins(followed)).toEqual({
		live: ["followed_live", "live_pin"],
		offline: ["followed_offline", "offline_pin"],
	});
	expect(followed.streams[1]).toMatchObject({
		user: { login: "live_pin", displayName: "LIVE_PIN" },
		content: { __typename: "Stream", viewersCount: 42, broadcaster: { login: "live_pin" } },
		sectionId: "",
	});
});

test("does not add a channel twice when Twitch renders the same section again", async () => {
	const { missingPins } = setup([channel("pin", 1)]);
	const followed = section([]);
	await missingPins.refresh(followed, new Set(["pin"]));

	missingPins.apply(followed, new Set(["pin"]));
	missingPins.apply(followed, new Set(["pin"]));

	expect(logins(followed).live).toEqual(["pin"]);
});

test("moves a channel between live and offline and keeps asking for channels it added itself", async () => {
	const pins = new Set(["pin"]);
	const { missingPins, requests } = setup([channel("pin", 1)], [channel("pin")]);
	const followed = section([]);
	await missingPins.refresh(followed, pins);
	missingPins.apply(followed, pins);

	await missingPins.refresh(followed, pins);
	missingPins.apply(followed, pins);

	expect(requests).toEqual([["pin"], ["pin"]]);
	expect(logins(followed)).toEqual({ live: [], offline: ["pin"] });
});

test("removes its channels after an unpin and when Twitch lists them itself", async () => {
	const pins = new Set(["pin", "other"]);
	const { missingPins } = setup([channel("pin", 1), channel("other", 1)]);
	const followed = section([]);
	await missingPins.refresh(followed, pins);
	missingPins.apply(followed, pins);
	expect(logins(followed).live).toEqual(["pin", "other"]);

	missingPins.apply(followed, new Set(["pin"]));
	expect(logins(followed).live).toEqual(["pin"]);

	const nowFollowed = section([], ["pin"]);
	missingPins.apply(nowFollowed, new Set(["pin"]));
	expect(logins(nowFollowed)).toEqual({ live: [], offline: ["pin"] });

	missingPins.apply(followed, new Set());
	expect(logins(followed)).toEqual({ live: [], offline: [] });
});

test("sends no request and renders nothing when Twitch already lists every pin", async () => {
	const { missingPins, requests } = setup();

	const changed = await missingPins.refresh(section(["live"], ["offline"]), new Set(["live", "offline"]));

	expect(changed).toBe(false);
	expect(requests).toEqual([]);
});

test("keeps the last known channels when a request fails and retries after a minute", async () => {
	const pins = new Set(["pin"]);
	const { missingPins } = setup([channel("pin", 1)], new Error("offline"));
	const followed = section([]);
	const start = Date.now();
	try {
		setSystemTime(start);
		expect(missingPins.isRefreshDue()).toBe(true);
		await missingPins.refresh(followed, pins);
		await expect(missingPins.refresh(followed, pins)).rejects.toThrow("offline");
		missingPins.apply(followed, pins);
		expect(logins(followed).live).toEqual(["pin"]);

		expect(missingPins.isRefreshDue()).toBe(false);
		setSystemTime(start + 60_000);
		expect(missingPins.isRefreshDue()).toBe(true);
	} finally {
		setSystemTime();
	}
});

test("asks again right after the pins changed, but never twice at the same time", async () => {
	let finish = (_channels: SidebarChannelUser[]) => {};
	const missingPins = new MissingPins(() => new Promise((resolve) => (finish = resolve)));
	const refresh = missingPins.refresh(section([]), new Set(["pin"]));

	missingPins.invalidate();
	expect(missingPins.isRefreshDue()).toBe(false);
	finish([]);
	await refresh;

	expect(missingPins.isRefreshDue()).toBe(true);
});
