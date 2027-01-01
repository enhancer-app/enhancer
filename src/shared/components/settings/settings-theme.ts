import { ACCENT, accentAlpha } from "$shared/theme/accent.ts";
import { css } from "styled-components";

export const SETTINGS_FONT = `"Inter", "Noto Sans Arabic", "Roobert", "Enhancer Arabic", "Helvetica Neue", Helvetica, Arial, sans-serif`;

export const SETTINGS_DARK_THEME = css`
	--settings-background: #09090d;
	--settings-rail: #0e0e14;
	--settings-surface: #14141c;
	--settings-surface-raised: #1c1c27;
	--settings-surface-hover: #242432;
	--settings-well: #0e0e14;
	--settings-border: rgb(196 189 235 / 14%);
	--settings-divider: rgb(196 189 235 / 12%);
	--settings-divider-subtle: rgb(196 189 235 / 8%);
	--settings-control-background: #1c1c27;
	--settings-control-border: rgb(196 189 235 / 24%);
	--settings-control-hover: #292939;
	--settings-toggle-background: #424052;
	--settings-toggle-hover: #545068;
	--settings-toggle-knob: #e7e5ef;
	--settings-text-primary: #f7f6fc;
	--settings-text-strong: #f7f6fc;
	--settings-text: #d8d6e5;
	--settings-text-secondary: #c4c1d4;
	--settings-text-muted: #b6b4c6;
	--settings-text-dim: #a7a4b9;
	--settings-text-faint: #9693a8;
	--settings-input-placeholder: #9693a8;
	--settings-accent: ${ACCENT.base};
	--settings-accent-hover: ${ACCENT.hover};
	--settings-accent-soft: ${accentAlpha(0.14)};
	--settings-accent-gradient: ${ACCENT.gradient};
	--settings-accent-contrast: ${ACCENT.textOnAccent};
	--settings-accent-text: ${ACCENT.textOnDark};
	--settings-danger: #ff5c6c;
	--settings-sheen: rgba(255, 255, 255, 0.015);
	--settings-highlight: rgba(255, 255, 255, 0.025);
	--settings-glow: ${accentAlpha(0.16)};
	--settings-shadow: rgba(0, 0, 0, 0.7);
`;

export const SETTINGS_LIGHT_THEME = css`
	--settings-background: #faf9fd;
	--settings-rail: #f2f1f8;
	--settings-surface: #ffffff;
	--settings-surface-raised: #ffffff;
	--settings-surface-hover: #ececef;
	--settings-well: #ececef;
	--settings-border: #dedee3;
	--settings-divider: #e5e5e7;
	--settings-divider-subtle: #e5e5e7;
	--settings-control-background: #ffffff;
	--settings-control-border: #cfcfd5;
	--settings-control-hover: #e5e5e7;
	--settings-toggle-background: #c4c4c9;
	--settings-toggle-hover: #b5b5bb;
	--settings-toggle-knob: #ffffff;
	--settings-text-primary: #0e0e10;
	--settings-text-strong: #18181b;
	--settings-text: #2f2f35;
	--settings-text-secondary: #53535f;
	--settings-text-muted: #5f5c70;
	--settings-text-dim: #635f74;
	--settings-text-faint: #696579;
	--settings-input-placeholder: #696579;
	--settings-accent-soft: ${accentAlpha(0.09)};
	--settings-sheen: rgba(255, 255, 255, 0);
	--settings-highlight: rgba(255, 255, 255, 0);
	--settings-accent: ${ACCENT.baseOnLight};
	--settings-accent-hover: ${ACCENT.hoverOnLight};
	--settings-accent-gradient: ${ACCENT.gradientOnLight};
	--settings-accent-text: ${ACCENT.textOnLight};
	--settings-glow: ${accentAlpha(0.1)};
	--settings-shadow: rgba(0, 0, 0, 0.25);
`;

export const SETTINGS_THEME = css`
	${SETTINGS_DARK_THEME}

	html.tw-root--theme-light & {
		${SETTINGS_LIGHT_THEME}
	}
`;

export const SETTINGS_PAGE_TITLE = css`
	margin: 0 0 22px;
	padding-inline-end: 32px;
	font-size: clamp(23px, 2.4vw, 29px);
	line-height: 1.24;
	font-weight: 650;
	letter-spacing: -0.04em;
	overflow-wrap: anywhere;
	color: var(--settings-text-primary);
`;

export const SETTINGS_SECTION_TITLE = css`
	margin: 0 0 10px;
	font-size: 16px;
	font-weight: 600;
	line-height: 1.4;
	letter-spacing: -0.02em;
	color: var(--settings-text-primary);
`;

export const SETTINGS_CARD = css`
	border-radius: 12px;
	background:
		var(--settings-card-glow, none), linear-gradient(180deg, var(--settings-sheen), transparent 140px),
		var(--settings-surface);
	box-shadow:
		inset 0 0 0 1px var(--settings-border),
		inset 0 1px 0 var(--settings-highlight);
`;
