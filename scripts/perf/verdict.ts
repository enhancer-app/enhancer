export type Metric = {
	key: string;
	label: string;
	unit: string;
	/** Smallest median change that counts. Without it, the metric is only shown, because the site decides most of it. */
	tolerance?: number;
};

export type Verdict = "regression" | "unclear" | "faster" | "same" | "no data" | "info";

export type Comparison = { metric: Metric; before: number[]; after: number[]; verdict: Verdict };

const MIN_SAMPLES = 5;
const MIN_CHANGE = 0.15;
const CLEAR_SEPARATION = 0.8;
const MAX_DROPPED = 0.5;

export function median(values: number[]): number {
	const sorted = values.toSorted((a, b) => a - b);
	const middle = sorted.length >> 1;
	return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function shareOfHigherPairs(from: number[], to: number[]): number {
	let score = 0;
	for (const a of from) for (const b of to) score += b > a ? 1 : b === a ? 0.5 : 0;
	return score / (from.length * to.length);
}

function findIncrease(from: number[], to: number[], tolerance: number): "none" | "noisy" | "clear" {
	const increase = median(to) - median(from);
	if (increase < tolerance || increase < median(from) * MIN_CHANGE) return "none";
	return shareOfHigherPairs(from, to) >= CLEAR_SEPARATION ? "clear" : "noisy";
}

function judge({ tolerance }: Metric, before: number[], after: number[]): Verdict {
	if (tolerance === undefined) return "info";
	if (Math.min(before.length, after.length) < MIN_SAMPLES) return "no data";
	const slowdown = findIncrease(before, after, tolerance);
	if (slowdown === "clear") return "regression";
	if (slowdown === "noisy") return "unclear";
	return findIncrease(after, before, tolerance) === "clear" ? "faster" : "same";
}

/** 0 no regression, 1 regression, 2 the samples cannot tell. */
export function toExitCode(verdicts: Verdict[], droppedShare: number): number {
	if (verdicts.includes("regression")) return 1;
	return verdicts.includes("unclear") || verdicts.includes("no data") || droppedShare > MAX_DROPPED ? 2 : 0;
}

export function compare(metric: Metric, before: number[], after: number[]): Comparison {
	return { metric, before, after, verdict: judge(metric, before, after) };
}
