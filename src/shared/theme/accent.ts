import type { ExtensionChannel } from "$types/shared/extension.types.ts";
import type { AccentPalette } from "$types/shared/theme.types.ts";

export const ACCENT_PALETTES: Record<ExtensionChannel, AccentPalette> = {
	stable: {
		rgb: "145, 71, 255",
		base: "#9147ff",
		hover: "#772ce8",
		pressed: "#5c16c5",
		soft: "#b48cff",
		gradient: "linear-gradient(135deg, #a873ff, #7c3aed)",
		baseOnLight: "#9147ff",
		hoverOnLight: "#772ce8",
		gradientOnLight: "linear-gradient(135deg, #9147ff, #772ce8)",
		textOnAccent: "#ffffff",
		textOnDark: "#bf94ff",
		textOnLight: "#772ce8",
	},
	canary: {
		rgb: "255, 122, 26",
		base: "#ff7a1a",
		hover: "#ff9447",
		pressed: "#e5680e",
		soft: "#ffd0a0",
		gradient: "linear-gradient(135deg, #ffb070, #ff7a1a)",
		baseOnLight: "#d9600a",
		hoverOnLight: "#e0660f",
		gradientOnLight: "linear-gradient(135deg, #e0660f, #d9600a)",
		textOnAccent: "#1a0f05",
		textOnDark: "#ffb070",
		textOnLight: "#a14905",
	},
};

export const ACCENT = ACCENT_PALETTES[__channel__];

export function accentAlpha(alpha: number): string {
	return `rgba(${ACCENT.rgb}, ${alpha})`;
}

export const ACCENT_CSS_VARIABLES: Record<string, string> = {
	"--enhancer-accent": ACCENT.base,
	"--enhancer-accent-soft": ACCENT.soft,
	"--enhancer-accent-rgb": ACCENT.rgb,
	"--enhancer-accent-text": ACCENT.textOnAccent,
};

export function applyAccentVariables(element: HTMLElement = document.documentElement): void {
	for (const [name, value] of Object.entries(ACCENT_CSS_VARIABLES)) element.style.setProperty(name, value);
}
