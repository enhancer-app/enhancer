import { readdirSync, readFileSync } from "node:fs";
import { expect, test } from "bun:test";

const readSkill = (folder: string, name: string) => readFileSync(`${folder}/skills/${name}/SKILL.md`, "utf8");
const readHeader = (skill: string) => skill.split("---\n")[1];

test("every skill in .agents has a pointer with the same header for Claude Code", () => {
	const skills = readdirSync(".agents/skills");
	expect(readdirSync(".claude/skills")).toEqual(skills);
	for (const name of skills) {
		const pointer = readSkill(".claude", name);
		expect(readHeader(pointer)).toBe(readHeader(readSkill(".agents", name)));
		expect(pointer).toContain(`.agents/skills/${name}/SKILL.md`);
	}
});
