import { afterEach, beforeEach, expect, jest, mock, test } from "bun:test";
import { scheduleUnlock } from "$shared/utils/cooldown.utils.ts";

const NOW = Date.parse("2026-01-01T00:00:00.000Z");
const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

beforeEach(() => {
	jest.useFakeTimers({ now: NOW });
});

afterEach(() => {
	jest.useRealTimers();
});

test("unlocks once, exactly when the cooldown ends", () => {
	const onUnlock = mock(() => {});
	scheduleUnlock(NOW + 5 * MINUTE, onUnlock);
	jest.advanceTimersByTime(5 * MINUTE - 1);
	expect(onUnlock).not.toHaveBeenCalled();
	jest.advanceTimersByTime(1);
	expect(onUnlock).toHaveBeenCalledTimes(1);
	jest.advanceTimersByTime(DAY);
	expect(onUnlock).toHaveBeenCalledTimes(1);
});

test("unlocks at once when the cooldown ended in the meantime", () => {
	const onUnlock = mock(() => {});
	scheduleUnlock(NOW - 1, onUnlock);
	jest.advanceTimersByTime(1);
	expect(onUnlock).toHaveBeenCalledTimes(1);
});

test("a 30-day cooldown outlives the longest timeout a browser can hold", () => {
	const onUnlock = mock(() => {});
	scheduleUnlock(NOW + 30 * DAY, onUnlock);
	jest.advanceTimersByTime(30 * DAY - 1);
	expect(onUnlock).not.toHaveBeenCalled();
	jest.advanceTimersByTime(1);
	expect(onUnlock).toHaveBeenCalledTimes(1);
});

test("a cancelled unlock never fires, even after it was re-armed", () => {
	const onUnlock = mock(() => {});
	const cancel = scheduleUnlock(NOW + 30 * DAY, onUnlock);
	jest.advanceTimersByTime(26 * DAY);
	cancel();
	jest.advanceTimersByTime(10 * DAY);
	expect(onUnlock).not.toHaveBeenCalled();
});
