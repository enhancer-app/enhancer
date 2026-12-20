import { expect, test } from "bun:test";
import {
	advanceCatchUp,
	getCatchUpProgress,
	getLatencyReading,
} from "$shared/components/latency/latency-readout.component.tsx";
import type { CatchUpState } from "$types/shared/components/latency.component.types.ts";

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

function replay(samples: [latency: number, rate: number][], target = 3) {
	let state: CatchUpState = { peak: 0, catching: false, settled: 0 };
	return samples.map(([latency, rate]) => {
		const reading = getLatencyReading(latency, rate);
		state = advanceCatchUp(state, reading, rate, latency);
		const progress = state.catching && reading.speed ? getCatchUpProgress(state.peak, latency, target) : 1;
		return [Number(progress.toFixed(2)), state.settled];
	});
}

test("the ring fills from the highest delay of the current catch-up to the target", () => {
	expect(
		replay([
			[2, 1],
			[5, 1.05],
			[9, 1.1],
			[6, 1.1],
			[3, 1.03],
			[2.8, 1],
		]),
	).toEqual([
		[1, 0],
		[0, 0],
		[0, 0],
		[0.5, 0],
		[1, 0],
		[1, 1],
	]);
});

test("the ring empties again when the delay grows during a catch-up", () => {
	expect(
		replay([
			[7, 1.1],
			[5, 1.1],
			[8, 1.1],
			[5.5, 1.1],
		]).map(([progress]) => progress),
	).toEqual([0, 0.5, 0, 0.5]);
});

test("a new catch-up starts from its own delay instead of an earlier peak", () => {
	expect(
		replay([
			[9, 1.1],
			[4, 1.05],
			[2, 1],
			[5, 1.05],
			[4, 1.05],
		]).map(([progress]) => progress),
	).toEqual([0, 0.83, 1, 0, 0.5]);
});

test("a missing reading during a catch-up keeps its peak and does not settle it", () => {
	expect(
		replay([
			[9, 1.1],
			[6, 1.1],
			[-1, 1.1],
			[5, 1.1],
		]),
	).toEqual([
		[0, 0],
		[0.5, 0],
		[1, 0],
		[0.67, 0],
	]);
});

test("a delay already at the target shows a full ring", () => {
	expect(getCatchUpProgress(2.5, 2.5, 3)).toBe(1);
	expect(getCatchUpProgress(Number.NaN, 4, 3)).toBe(1);
});
