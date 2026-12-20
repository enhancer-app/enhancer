import { expect, test } from "bun:test";

(globalThis as { __channel__?: string }).__channel__ = "canary";
const { ACCENT, ACCENT_PALETTES } = await import("$shared/theme/accent.ts");
delete (globalThis as { __channel__?: string }).__channel__;

const DARK_SURFACES = ["#0e0e10", "#151517", "#1c1c1f"];
const LIGHT_SURFACES = ["#f7f7f8", "#f0f0f2", "#ffffff"];

function luminance(hex: string): number {
	const channels = [1, 3, 5].map((start) => Number.parseInt(hex.slice(start, start + 2), 16) / 255);
	const [r, g, b] = channels.map((value) => (value <= 0.03928 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(foreground: string, background: string): number {
	const [lighter, darker] = [luminance(foreground), luminance(background)].sort((a, b) => b - a);
	return (lighter + 0.05) / (darker + 0.05);
}

test("picks the palette of the build channel", () => {
	expect(ACCENT).toBe(ACCENT_PALETTES.canary);
});

for (const [channel, palette] of Object.entries(ACCENT_PALETTES)) {
	test(`${channel}: button text is readable on every accent background`, () => {
		for (const background of [palette.base, palette.hover, palette.pressed]) {
			expect(contrast(palette.textOnAccent, background)).toBeGreaterThanOrEqual(4.5);
		}
	});

	test(`${channel}: accent text is readable on dark and light surfaces`, () => {
		for (const surface of DARK_SURFACES) expect(contrast(palette.textOnDark, surface)).toBeGreaterThanOrEqual(4.5);
		for (const surface of LIGHT_SURFACES) expect(contrast(palette.textOnLight, surface)).toBeGreaterThanOrEqual(4.5);
	});

	test(`${channel}: accent controls stand out on light surfaces`, () => {
		const gradientStops = palette.gradientOnLight.match(/#[0-9a-f]{6}/gi) ?? [];
		expect(gradientStops.length).toBeGreaterThanOrEqual(2);
		for (const color of [palette.baseOnLight, palette.hoverOnLight, ...gradientStops]) {
			for (const surface of LIGHT_SURFACES) expect(contrast(color, surface)).toBeGreaterThanOrEqual(3);
			expect(contrast(palette.textOnAccent, color)).toBeGreaterThanOrEqual(4.5);
		}
	});

	test(`${channel}: rgb matches the base color`, () => {
		const channels = [1, 3, 5].map((start) => Number.parseInt(palette.base.slice(start, start + 2), 16));
		expect(palette.rgb).toBe(channels.join(", "));
	});
}
