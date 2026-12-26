import { expect, test } from "bun:test";
import {
	bindSenderPlatform,
	isActionAllowedFrom,
	SENDER_PLATFORM_ACTIONS,
	senderPlatform,
} from "$shared/worker/enhancer-account/account-access.ts";
import { GetPaginatedWatchtimeHandler } from "$shared/worker/watchtime/get-paginated-watchtime.handler.ts";

const EXTENSION = "chrome-extension://abc/";
const TWITCH_PAGE = "https://www.twitch.tv/somechannel";
const KICK_PAGE = "https://kick.com/somechannel";

test("the sender's site decides the platform", () => {
	for (const url of [TWITCH_PAGE, "https://twitch.tv/", "https://player.twitch.tv/?channel=x"]) {
		expect(senderPlatform(url)).toBe("twitch");
	}
	for (const url of [KICK_PAGE, "https://dashboard.kick.com/"]) {
		expect(senderPlatform(url)).toBe("kick");
	}
	for (const url of [
		"http://www.twitch.tv/",
		"https://eviltwitch.tv/",
		"https://twitch.tv.example.com/",
		"https://evilkick.com/",
		`${EXTENSION}home.html`,
		"not a url",
		undefined,
	]) {
		expect(senderPlatform(url)).toBeNull();
	}
});

test("a Twitch page gets its own watch history even when it asks for Kick", async () => {
	const requested: string[] = [];
	const database = {
		getAllWatchtimePaginated: async (platform: string) => {
			requested.push(platform);
			return [];
		},
		countWatchtime: async (platform: string) => {
			requested.push(platform);
			return 0;
		},
	};
	const handler = new GetPaginatedWatchtimeHandler(
		{ debug() {}, info() {}, warn() {}, error() {} } as never,
		database as never,
	);

	const payload = bindSenderPlatform(
		"getPaginatedWatchtime",
		{ platform: "kick", page: 1, pageSize: 100000 },
		TWITCH_PAGE,
		EXTENSION,
	);
	expect(payload).toEqual({ platform: "twitch", page: 1, pageSize: 100000 });
	await handler.handle(payload as never);

	expect(requested).toEqual(["twitch", "twitch"]);
});

test("background logs are only available on extension pages", () => {
	expect(isActionAllowedFrom("getLogs", TWITCH_PAGE, EXTENSION)).toBe(false);
	expect(isActionAllowedFrom("getLogs", KICK_PAGE, EXTENSION)).toBe(false);
	expect(isActionAllowedFrom("getLogs", `${EXTENSION}logs.html`, EXTENSION)).toBe(true);
	expect(isActionAllowedFrom("exportDiagnosticLogs", TWITCH_PAGE, EXTENSION)).toBe(true);
	expect(isActionAllowedFrom("exportDiagnosticLogs", KICK_PAGE, EXTENSION)).toBe(true);
});

test("every per-site action gets the sender's platform and is refused from other sites", () => {
	for (const action of SENDER_PLATFORM_ACTIONS) {
		expect(bindSenderPlatform(action, { platform: "twitch" }, KICK_PAGE, EXTENSION)).toEqual({ platform: "kick" });
		expect(bindSenderPlatform(action, { platform: "kick" }, TWITCH_PAGE, EXTENSION)).toEqual({ platform: "twitch" });
		expect(bindSenderPlatform(action, { platform: "twitch" }, "https://example.com/", EXTENSION)).toBeNull();
		expect(bindSenderPlatform(action, { platform: "twitch" }, undefined, EXTENSION)).toBeNull();
	}
});

test("extension pages choose the platform but only Twitch or Kick", () => {
	const welcome = `${EXTENSION}welcome.html`;
	expect(bindSenderPlatform("getSettings", { platform: "kick" }, welcome, EXTENSION)).toEqual({ platform: "kick" });
	expect(bindSenderPlatform("getSettings", { platform: "Twitch" }, welcome, EXTENSION)).toBeNull();
	expect(bindSenderPlatform("getSettings", {}, welcome, EXTENSION)).toBeNull();
});

test("the follows sidebar still reads both platforms and pins channels on either", () => {
	for (const action of ["getFollowsStatus", "setChannelPinned", "getStreamPlaybackUrl"] as const) {
		const payload = { platform: "kick", login: "someone" };
		expect(bindSenderPlatform(action, payload, TWITCH_PAGE, EXTENSION)).toBe(payload);
	}
});
