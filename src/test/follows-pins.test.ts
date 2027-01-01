import { expect, test } from "bun:test";
import { applyChannelPins } from "$shared/utils/follows-pins.utils.ts";

test("shows the new pins on the platform they belong to", () => {
	const channels = [
		{ login: "a", pinned: true, viewers: 5 },
		{ login: "b", pinned: false, viewers: 3 },
	];
	const twitch = { platform: "twitch", checkedAt: 7, channels };
	const kick = { platform: "kick", channels };
	const snapshots = { twitch, kick } as never;

	expect(applyChannelPins(snapshots, { platform: "twitch", logins: ["b"] }) as unknown).toEqual({
		twitch: {
			platform: "twitch",
			checkedAt: 7,
			channels: [
				{ login: "a", pinned: false, viewers: 5 },
				{ login: "b", pinned: true, viewers: 3 },
			],
		},
		kick,
	});
	expect(applyChannelPins({}, { platform: "twitch", logins: ["b"] })).toEqual({});
});
