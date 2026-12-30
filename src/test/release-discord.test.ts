import { expect, test } from "bun:test";
import { toDiscord } from "../../.github/scripts/changelog.cjs";

const credit = (pull: number) =>
	` ([#${pull}](https://github.com/enhancer-app/enhancer/pull/${pull}) by [@igorovh](https://github.com/igorovh))`;

const SECTION = [
	"### Minor Changes",
	"",
	`- Add a setting. ([docs](https://enhancer.at/docs))${credit(1)}`,
	`- Kick: Add a button.${credit(2)}`,
	"  It sits next to the input.",
	"",
	"### Patch Changes",
	"",
	`- Fix one.${credit(3)}`,
	`- Fix two (again).${credit(4)}`,
	"- Fix three. (by [@renovate[bot]](https://github.com/apps/renovate))",
].join("\n");

const NEW = [
	"**New**",
	"",
	"- Add a setting. ([docs](<https://enhancer.at/docs>))",
	"- Kick: Add a button.",
	"  It sits next to the input.",
].join("\n");

test("the Discord changelog drops credits but keeps links from the text", () => {
	expect(toDiscord(SECTION)).toBe(
		`${NEW}\n\n**Fixes and improvements**\n\n- Fix one.\n- Fix two (again).\n- Fix three.`,
	);
});

test("only fixes above the limit are replaced with their count", () => {
	expect(toDiscord(SECTION, { maxFixes: 1 })).toBe(
		`${NEW}\n\n**Fixes and improvements**\n\n- Fix one.\n- ...and 2 more`,
	);
	expect(toDiscord(SECTION, { maxFixes: 3 })).not.toContain("more");
});

test("a changelog that is too long loses whole entries from the end, fixes first", () => {
	expect(toDiscord(SECTION, { maxLength: NEW.length + 20 })).toBe(`${NEW}\n- ...and 3 more`);
	for (let maxLength = 20; maxLength < 250; maxLength++) {
		const text = toDiscord(SECTION, { maxLength });
		expect(text.length).toBeLessThanOrEqual(maxLength);
		expect(text.split("(<").length).toBe(text.split(">)").length);
	}
});
