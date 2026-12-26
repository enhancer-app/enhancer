import { existsSync } from "node:fs";
import { mkdir, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";

const REPO = resolve(import.meta.dir, "../..");
const CACHE = join(tmpdir(), "enhancer-perf");

async function run(command: string[], cwd: string): Promise<string> {
	const child = Bun.spawn(command, {
		cwd,
		env: { ...process.env, ENVIRONMENT: "production" },
		stdout: "pipe",
		stderr: "pipe",
	});
	const [output, errors] = await Promise.all([new Response(child.stdout).text(), new Response(child.stderr).text()]);
	if ((await child.exited) !== 0) throw new Error(`${command.join(" ")} failed:\n${errors || output}`);
	return output.trim();
}

export async function buildWorkingTree(): Promise<string> {
	const dist = join(CACHE, "working-tree");
	await run(["bunx", "vite", "build", "--outDir", dist, "--emptyOutDir"], REPO);
	return dist;
}

export async function buildRef(ref: string): Promise<{ commit: string; dist: string }> {
	const commit = await run(["git", "rev-parse", "--verify", `${ref}^{commit}`], REPO);
	const dist = join(CACHE, commit);
	if (existsSync(join(dist, "manifest.json"))) return { commit, dist };

	const source = join(CACHE, `${commit}-source`);
	await rm(source, { recursive: true, force: true });
	await mkdir(source, { recursive: true });
	await run(["git", "archive", "--format=tar", `--output=${join(source, "source.tar")}`, commit], REPO);
	await run(["tar", "-xf", "source.tar"], source);
	await run(["bun", "install", "--frozen-lockfile"], source);
	await run(["bunx", "vite", "build", "--outDir", dist, "--emptyOutDir"], source);
	await rm(source, { recursive: true, force: true });
	return { commit, dist };
}

export function mergeBase(ref: string): Promise<string> {
	return run(["git", "merge-base", "HEAD", ref], REPO);
}
