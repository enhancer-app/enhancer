import { expect, test } from "bun:test";
import { type CpuProfile, scriptTime } from "./profile.ts";

const ENHANCER = "chrome-extension://enhancer";

function node(id: number, functionName: string, url: string, children: number[] = []): CpuProfile["nodes"][number] {
	return { id, callFrame: { functionName, url }, children };
}

test("counts Enhancer and the browser functions it calls, but not the site it calls into", () => {
	const profile: CpuProfile = {
		nodes: [
			node(1, "(root)", "", [2, 5, 8]),
			node(2, "run", `${ENHANCER}/index.js`, [3, 4]),
			node(3, "getBoundingClientRect", ""),
			node(4, "render", "https://assets.twitch.tv/core.js"),
			node(5, "dispatch", "https://assets.twitch.tv/core.js", [6, 7]),
			node(6, "querySelectorAll", ""),
			node(7, "onMessage", `${ENHANCER}/index.js`),
			node(8, "(idle)", ""),
		],
		samples: [2, 3, 4, 5, 6, 7, 8],
		timeDeltas: [1_000, 2_000, 4_000, 8_000, 16_000, 32_000, 64_000],
	};
	expect(scriptTime(profile, ENHANCER)).toBe(1 + 2 + 32);
});

test("returns zero for an empty profile", () => {
	expect(scriptTime({ nodes: [], samples: [], timeDeltas: [] }, ENHANCER)).toBe(0);
});
