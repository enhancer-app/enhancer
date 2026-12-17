import type { ExtensionChannel } from "$types/shared/extension.types.ts";
import type { AccentPalette } from "$types/shared/theme.types.ts";

export const ACCENT_PALETTES: Record<ExtensionChannel, AccentPalette> = {
	stable: {
		rgb: "145, 71, 255",
		base: "#9147ff",
		hover: "#a970ff",
		pressed: "#772ce8",
		soft: "#b48cff",
		gradient: "linear-gradient(135deg, #a873ff, #7c3aed)",
		textOnAccent: "#ffffff",
		textOnDark: "#bf94ff",
		textOnLight: "#9147ff",
	},
	canary: {
		rgb: "255, 122, 26",
		base: "#ff7a1a",
		hover: "#ff9447",
		pressed: "#e5680e",
		soft: "#ffd0a0",
		gradient: "linear-gradient(135deg, #ffb070, #ff7a1a)",
		textOnAccent: "#1a0f05",
		textOnDark: "#ffb070",
		textOnLight: "#b4520a",
	},
};

export const ACCENT = ACCENT_PALETTES[__channel__];

export function accentAlpha(alpha: number): string {
	return `rgba(${ACCENT.rgb}, ${alpha})`;
}

export const ACCENT_CSS_VARIABLES: Record<string, string> = {
	"--enhancer-accent": ACCENT.base,
	"--enhancer-accent-hover": ACCENT.hover,
	"--enhancer-accent-soft": ACCENT.soft,
	"--enhancer-accent-rgb": ACCENT.rgb,
	"--enhancer-accent-text": ACCENT.textOnAccent,
};

export function applyAccentVariables(element: HTMLElement = document.documentElement): void {
	for (const [name, value] of Object.entries(ACCENT_CSS_VARIABLES)) element.style.setProperty(name, value);
}
