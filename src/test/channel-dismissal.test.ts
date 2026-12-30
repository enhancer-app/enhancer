import { afterEach, beforeEach, expect, jest, test } from "bun:test";
import { ChannelDismissal, REFRESH_DELAY_MS } from "$twitch/modules/not-interested/channel-dismissal.ts";
import type { DismissalNotice, RecommendedChannel } from "$types/platforms/twitch/not-interested.types.ts";

const channel = (login: string): RecommendedChannel => ({ id: login, login, displayName: login, trackingId: "" });

beforeEach(() => {
	jest.useFakeTimers();
});

afterEach(() => {
	jest.useRealTimers();
});

function setup({ save = async () => "feedback" as string | null, remove = async () => true } = {}) {
	const hidden = new Set<string>();
	const shown: DismissalNotice[] = [];
	const removed: string[] = [];
	let refreshes = 0;
	const dismissal = new ChannelDismissal({
		save,
		remove: (id) => {
			removed.push(id);
			return remove();
		},
		setHidden: (login, isHidden) => void (isHidden ? hidden.add(login) : hidden.delete(login)),
		refresh: () => void refreshes++,
		notify: (notice) => {
			shown.push(notice);
			return () => {};
		},
	});
	return { dismissal, hidden, shown, removed, refreshes: () => refreshes };
}

async function flush() {
	for (let i = 0; i < 10; i++) await Promise.resolve();
}

test("hides the channel before Twitch answers and keeps it hidden after the refresh", async () => {
	const { dismissal, hidden, shown, refreshes } = setup();
	const done = dismissal.dismiss(channel("posty"));
	expect([...hidden]).toEqual(["posty"]);
	await done;
	jest.advanceTimersByTime(REFRESH_DELAY_MS);
	expect(refreshes()).toBe(1);
	expect([...hidden]).toEqual(["posty"]);
	expect(shown.map(({ kind }) => kind)).toEqual(["hidden"]);
});

test("refreshes the list once, after the last of several channels", async () => {
	const { dismissal, refreshes } = setup();
	await dismissal.dismiss(channel("posty"));
	jest.advanceTimersByTime(REFRESH_DELAY_MS - 1);
	await dismissal.dismiss(channel("dantes"));
	jest.advanceTimersByTime(REFRESH_DELAY_MS - 1);
	expect(refreshes()).toBe(0);
	jest.advanceTimersByTime(1);
	expect(refreshes()).toBe(1);
});

test("brings the channel back with an error when Twitch does not save the feedback", async () => {
	for (const save of [async () => null, () => Promise.reject(new Error("offline"))]) {
		const { dismissal, hidden, shown, refreshes } = setup({ save });
		await dismissal.dismiss(channel("posty"));
		expect([...hidden]).toEqual([]);
		expect(shown.map(({ kind }) => kind)).toEqual(["hidden", "saveFailed"]);
		jest.advanceTimersByTime(REFRESH_DELAY_MS);
		expect(refreshes()).toBe(0);
	}
});

test("undo waits for a feedback that is still being saved and then removes it", async () => {
	let finishSaving: (id: string) => void = () => {};
	const { dismissal, hidden, shown, removed } = setup({
		save: () => new Promise((resolve) => (finishSaving = resolve)),
	});
	const done = dismissal.dismiss(channel("posty"));
	shown[0].onUndo?.();
	expect([...hidden]).toEqual([]);
	expect(removed).toEqual([]);

	finishSaving("feedback");
	await done;
	await flush();
	expect(removed).toEqual(["feedback"]);
	expect(shown).toHaveLength(1);
});

test("says when undo failed on Twitch", async () => {
	const { dismissal, shown } = setup({ remove: () => Promise.reject(new Error("offline")) });
	await dismissal.dismiss(channel("posty"));
	shown[0].onUndo?.();
	await flush();
	expect(shown.map(({ kind }) => kind)).toEqual(["hidden", "undoFailed"]);
});

test("does nothing more after the feature is turned off", async () => {
	const saved = setup();
	await saved.dismissal.dismiss(channel("posty"));
	saved.dismissal.stop();
	jest.advanceTimersByTime(REFRESH_DELAY_MS);
	expect(saved.refreshes()).toBe(0);

	const failing = setup({ save: async () => null });
	const done = failing.dismissal.dismiss(channel("posty"));
	failing.dismissal.stop();
	await done;
	expect(failing.shown.map(({ kind }) => kind)).toEqual(["hidden"]);

	const undoing = setup({ remove: async () => false });
	await undoing.dismissal.dismiss(channel("posty"));
	undoing.shown[0].onUndo?.();
	undoing.dismissal.stop();
	await flush();
	expect(undoing.removed).toEqual(["feedback"]);
	expect(undoing.shown.map(({ kind }) => kind)).toEqual(["hidden"]);
});
