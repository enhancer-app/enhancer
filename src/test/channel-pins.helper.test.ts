import { expect, test } from "bun:test";
import { ChannelPinsHelper } from "$shared/module/helpers/channel-pins.helper.ts";

function setup(answer: () => Promise<unknown>) {
	const worker = { onBroadcast() {}, send: answer };
	const helper = new ChannelPinsHelper("twitch", worker as never);
	const shown: string[][] = [];
	helper.onChange((pins) => shown.push([...pins]));
	return { helper, shown };
}

test("keeps a saved pin", async () => {
	const { helper, shown } = setup(async () => ({ success: true }));
	await helper.setPinned("Streamer", true);
	expect(shown).toEqual([["streamer"]]);
});

test("takes a pin back when it was not saved", async () => {
	for (const answer of [
		async () => null,
		async () => Promise.reject(new Error("The database connection is closing.")),
	]) {
		const { helper, shown } = setup(answer);
		await helper.setPinned("streamer", true);
		expect(shown).toEqual([["streamer"], []]);
	}
});

test("shows the saved state when a pin and a quick unpin both fail", async () => {
	const { helper } = setup(async () => null);
	await Promise.all([helper.setPinned("streamer", true), helper.setPinned("streamer", false)]);
	expect(helper.isPinned("streamer")).toBe(false);
});
