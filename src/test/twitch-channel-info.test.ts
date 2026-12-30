import { afterEach, expect, test } from "bun:test";

(globalThis as { __channel__?: string }).__channel__ = "canary";
const { default: ChannelSectionModule } = await import("$twitch/modules/channel-section/channel-section.module.tsx");
delete (globalThis as { __channel__?: string }).__channel__;

const originalNow = Date.now;

afterEach(() => {
	Date.now = originalNow;
});

function setup() {
	let now = 1_000_000;
	Date.now = () => now;
	const channel = { displayName: "First", channelLogin: "first" };
	let answer: () => Promise<{ time: number } | null> = async () => ({ time: 600 });
	const module = new ChannelSectionModule(
		{} as never,
		{} as never,
		{} as never,
		{} as never,
		{} as never,
		{ send: () => answer() } as never,
		{} as never,
		{ getChannelInfo: () => channel } as never,
		{} as never,
	);
	module["logger"] = { error() {} } as never;
	return {
		channel,
		reply: (next: typeof answer) => (answer = next),
		refresh: () => {
			now += 5000;
			return module["updateWatchtime"]();
		},
		shown: () => module["watchtimeCounter"].value,
	};
}

const failures = {
	"no answer": async () => null,
	"an error": async () => Promise.reject(new Error("The database connection is closing.")),
};

test.each(Object.entries(failures))(
	"keeps the last watch time after %s, but not for another channel",
	async (_, fail) => {
		const { channel, reply, refresh, shown } = setup();
		await refresh();
		reply(fail);
		await refresh();
		expect(shown()).toBe(600);

		channel.channelLogin = "second";
		await refresh();
		expect(shown()).toBeNull();

		reply(async () => ({ time: 0 }));
		await refresh();
		expect(shown()).toBe(0);
	},
);

test("ignores an answer for the previous channel", async () => {
	const { channel, reply, refresh, shown } = setup();
	let answerFirst: (value: { time: number }) => void = () => {};
	reply(() => new Promise((resolve) => (answerFirst = resolve)));
	const first = refresh();
	channel.channelLogin = "second";
	reply(async () => ({ time: 60 }));
	await refresh();

	answerFirst({ time: 600 });
	await first;

	expect(shown()).toBe(60);
});
