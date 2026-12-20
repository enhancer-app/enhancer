import { expect, test } from "bun:test";
import { getLatencyReading } from "$shared/components/latency/latency-readout.component.tsx";

test("latency quality follows the displayed hundredths at both thresholds", () => {
	for (const [seconds, delay, quality] of [
		[3.004, "3.00s", "Low"],
		[3.006, "3.01s", "Moderate"],
		[5.994, "5.99s", "Moderate"],
		[5.996, "6.00s", "High"],
	] as const) {
		expect(getLatencyReading(seconds, 1.05)).toEqual({ delay, quality, speed: "×1.05" });
	}
});

test("missing and offline readings never display a stale playback speed", () => {
	expect(getLatencyReading(-1, 1.05)).toEqual({ delay: "—", quality: "Unavailable", speed: "" });
	expect(getLatencyReading(8.2, 1.05, false)).toEqual({ delay: "Offline", quality: "Stream offline", speed: "" });
});
