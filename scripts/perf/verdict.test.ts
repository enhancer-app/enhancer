import { expect, test } from "bun:test";
import { compare, median, type Metric, toExitCode } from "./verdict.ts";

const metric: Metric = { key: "work", label: "Work", unit: "ms", tolerance: 100 };
const verdict = (before: number[], after: number[]) => compare(metric, before, after).verdict;

const FAST = [380, 400, 410, 420, 450, 460];

test("takes the middle of an even number of samples", () => {
	expect(median([4, 1, 3, 2])).toBe(2.5);
});

test("reports a slowdown that separates from the normal spread", () => {
	expect(verdict(FAST, [1500, 1600, 2600, 2700, 3000, 3800])).toBe("regression");
	expect(verdict([1500, 1600, 2600, 2700, 3000, 3800], FAST)).toBe("faster");
});

test("asks for more samples when a slowdown is inside the spread", () => {
	expect(verdict([200, 300, 400, 900, 1000, 1100], [250, 700, 900, 950, 1000, 1050])).toBe("unclear");
});

test("ignores small changes, both in percent and in absolute time", () => {
	const slow = FAST.map((value) => value * 10);
	expect(
		verdict(
			slow,
			slow.map((value) => value + 300),
		),
	).toBe("same");
	expect(verdict([10, 11, 12, 13, 14], [50, 51, 52, 53, 54])).toBe("same");
});

test("never judges a metric without a tolerance", () => {
	expect(
		compare({ key: "playback", label: "Playback", unit: "ms" }, FAST, [3000, 3100, 3200, 3300, 3400]).verdict,
	).toBe("info");
});

test("only passes when every judged metric has a clear result", () => {
	expect(toExitCode(["same", "faster", "info"], 0)).toBe(0);
	expect(toExitCode(["same", "no data"], 0)).toBe(2);
	expect(toExitCode(["same", "unclear"], 0)).toBe(2);
	expect(toExitCode(["no data", "regression"], 0)).toBe(1);
});

test("does not pass when most channel switches were dropped", () => {
	expect(toExitCode(["same"], 0.5)).toBe(0);
	expect(toExitCode(["same"], 0.6)).toBe(2);
});

test("gives no verdict without enough samples", () => {
	expect(verdict([400, 410], [2000, 2100])).toBe("no data");
});
