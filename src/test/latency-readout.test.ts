import { expect, test } from "bun:test";
import {
	getCatchUpProgress,
	getLatencyReading,
	updateCatchUpPeak,
} from "$shared/components/latency/latency-readout.component.tsx";

test("latency quality follows the displayed tenths at both thresholds", () => {
	for (const [seconds, delay, quality] of [
		[3.04, "3.0s", "Low"],
		[3.06, "3.1s", "Moderate"],
		[5.94, "5.9s", "Moderate"],
		[5.96, "6.0s", "High"],
	] as const) {
		expect(getLatencyReading(seconds, 1.05)).toEqual({ delay, quality, speed: "×1.05" });
	}
});

test("missing and offline readings never display a stale playback speed", () => {
	expect(getLatencyReading(-1, 1.05)).toEqual({ delay: "—", quality: "Unavailable", speed: "" });
	expect(getLatencyReading(8.2, 1.05, false)).toEqual({ delay: "Offline", quality: "Stream offline", speed: "" });
});

function replay(samples: [latency: number, catching: boolean][], target = 3) {
	let peak = 0;
	let wasCatching = false;
	return samples.map(([latency, catching]) => {
		peak = updateCatchUpPeak(peak, wasCatching, catching, latency);
		wasCatching = catching;
		return catching ? Number(getCatchUpProgress(peak, latency, target).toFixed(2)) : 1;
	});
}

test("the ring fills from the highest delay of the current catch-up to the target", () => {
	expect(
		replay([
			[2, false],
			[5, true],
			[9, true],
			[6, true],
			[3, true],
			[2.8, false],
		]),
	).toEqual([1, 0, 0, 0.5, 1, 1]);
});

test("the ring empties again when the delay grows during a catch-up", () => {
	expect(
		replay([
			[7, true],
			[5, true],
			[8, true],
			[5.5, true],
		]),
	).toEqual([0, 0.5, 0, 0.5]);
});

test("a new catch-up starts from its own delay instead of an earlier peak", () => {
	expect(
		replay([
			[9, true],
			[4, true],
			[2, false],
			[5, true],
			[4, true],
		]),
	).toEqual([0, 0.83, 1, 0, 0.5]);
});

test("a delay already at the target shows a full ring", () => {
	expect(getCatchUpProgress(2.5, 2.5, 3)).toBe(1);
	expect(getCatchUpProgress(Number.NaN, 4, 3)).toBe(1);
});
