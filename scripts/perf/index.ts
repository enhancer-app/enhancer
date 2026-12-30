import { mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { buildRef, buildWorkingTree, mergeBase } from "./build.ts";
import { measureBuild, METRICS, type Sample } from "./measure.ts";
import { compare, type Comparison, median, toExitCode } from "./verdict.ts";

const HELP = `Compares the performance of your working tree with master on live Twitch.

  bun run perf [options]

  --set key=value   Change a setting in both builds. Use it to turn on the feature you changed. Repeatable.
  --before <ref>    Git ref or dist directory to compare with. Default: where your branch left origin/master.
  --after <dir>     Dist directory to test. Default: a new build of the working tree.
  --rounds <n>      Browser starts per build. Default: 2. Use 4 when a result is unclear.
  --switches <n>    Measured channel switches per browser start. Default: 6.

The browser is hidden, muted and signed out, with a new profile for every start.
Exit codes: 0 no regression, 1 regression or error, 2 unclear, no data or most switches dropped.`;

const { values } = parseArgs({
	options: {
		set: { type: "string", multiple: true, default: [] },
		before: { type: "string" },
		after: { type: "string" },
		rounds: { type: "string", default: "2" },
		switches: { type: "string", default: "6" },
		help: { type: "boolean", short: "h", default: false },
	},
});

if (values.help) {
	console.log(HELP);
	process.exit(0);
}

type Variant = "before" | "after";

function parseSetting(pair: string): [string, unknown] {
	const separator = pair.indexOf("=");
	if (separator < 1) throw new Error(`--set needs key=value, got "${pair}"`);
	const value = pair.slice(separator + 1);
	try {
		return [pair.slice(0, separator), JSON.parse(value)];
	} catch {
		return [pair.slice(0, separator), value];
	}
}

async function resolveBefore(): Promise<{ name: string; dist: string }> {
	if (values.before && (await Bun.file(join(values.before, "manifest.json")).exists())) {
		return { name: values.before, dist: resolve(values.before) };
	}
	const { commit, dist } = await buildRef(values.before ?? (await mergeBase("origin/master")));
	return { name: commit.slice(0, 8), dist };
}

function describe(samples: number[]): string {
	if (!samples.length) return "no data";
	const [middle, low, high] = [median(samples), Math.min(...samples), Math.max(...samples)].map((value) =>
		Math.round(value).toLocaleString("en-US"),
	);
	return `${middle} (${low} to ${high})`;
}

function toRow({ metric, before, after, verdict }: Comparison): string {
	const label = metric.unit ? `${metric.label} (${metric.unit})` : metric.label;
	return `| ${label} | ${describe(before)} | ${describe(after)} | ${verdict} |`;
}

const settings = Object.fromEntries(values.set.map(parseSetting));
const switches = Number(values.switches);
const rounds = Number(values.rounds);

console.log("Building both versions...");
const before = await resolveBefore();
const after = values.after ? resolve(values.after) : await buildWorkingTree();
const reportDir = join(tmpdir(), "enhancer-perf", `report-${Date.now()}`);
await mkdir(reportDir, { recursive: true });

const samples: Record<Variant, Sample[]> = { before: [], after: [] };
for (let round = 1; round <= rounds; round++) {
	const order: Variant[] = round % 2 ? ["after", "before"] : ["before", "after"];
	for (const variant of order) {
		console.log(`Round ${round} of ${rounds}: ${variant}`);
		samples[variant].push(
			...(await measureBuild({
				dist: variant === "before" ? before.dist : after,
				settings,
				ignoreUnknownSettings: variant === "before",
				switches,
				screenshot: join(reportDir, `${round}-${variant}.jpg`),
			})),
		);
	}
}
await Bun.write(join(reportDir, "samples.json"), JSON.stringify({ settings, before, after, samples }, null, 2));

const pick = (variant: Variant, key: string) =>
	samples[variant].map((sample) => sample[key]).filter((value) => typeof value === "number");
const comparisons = METRICS.map((metric) => compare(metric, pick("before", metric.key), pick("after", metric.key)));
const setup = values.set.length ? `with \`${values.set.join("`, `")}\`` : "with default settings";
const planned = 2 * rounds * switches;
const dropped = planned - samples.before.length - samples.after.length;

console.log(`
**Twitch** ${setup}, compared with \`${before.name}\`. Median (range) of ${samples.before.length} and ${samples.after.length} channel switches, ${dropped} dropped.

| | Before | After | Result |
|:--|--:|--:|:--|
${comparisons.map(toRow).join("\n")}

Samples and screenshots: ${reportDir}`);

process.exit(
	toExitCode(
		comparisons.map(({ verdict }) => verdict),
		dropped / planned,
	),
);
