import { expect, test } from "bun:test";
import { unlockDelay } from "$shared/utils/cooldown.utils.ts";

const NOW = Date.parse("2026-01-01T00:00:00.000Z");

test("waits exactly until the cooldown ends", () => {
	expect(unlockDelay(NOW + 5 * 60_000, NOW)).toBe(5 * 60_000);
});

test("unlocks at once when the cooldown ended in the meantime", () => {
	expect(unlockDelay(NOW - 1, NOW)).toBe(0);
});

test("keeps a 30-day cooldown within what setTimeout can hold", () => {
	expect(unlockDelay(NOW + 30 * 24 * 3_600_000, NOW)).toBe(2 ** 31 - 1);
});
