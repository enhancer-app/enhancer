import { EnhancerAccountComponent } from "$shared/components/enhancer-account/enhancer-account.component.tsx";
import {
	SETTINGS_DARK_THEME,
	SETTINGS_FONT,
	SETTINGS_LIGHT_THEME,
} from "$shared/components/settings/settings-theme.ts";
import { t } from "$shared/i18n/i18n.ts";
import { loadPageLanguage } from "$shared/i18n/page-language.ts";
import { INTER_FONT_FACES } from "$shared/theme/inter-font.ts";
import { RuntimeWorkerClient } from "$shared/worker/runtime-worker.client.ts";
import type { PlatformType } from "$types/shared/platform.types.ts";
import { render } from "preact";
import { createGlobalStyle } from "styled-components";

const params = new URLSearchParams(location.search);
const platform: PlatformType = params.get("platform") === "kick" ? "kick" : "twitch";
const light = params.get("theme") === "light";

const GlobalStyle = createGlobalStyle<{ $light: boolean }>`
	${INTER_FONT_FACES}

	:root {
		${SETTINGS_DARK_THEME}
		${({ $light }) => ($light ? SETTINGS_LIGHT_THEME : "")}
		color-scheme: ${({ $light }) => ($light ? "light" : "dark")};
	}

	* {
		box-sizing: border-box;
	}

	html,
	body {
		margin: 0;
		min-height: 100%;
		background: var(--settings-background);
		color: var(--settings-text-primary);
		font-family: ${SETTINGS_FONT};
		font-feature-settings: "ss01", "cv11";
		-webkit-font-smoothing: antialiased;
		scrollbar-width: thin;
		scrollbar-color: var(--settings-surface-hover) transparent;
	}

	#app {
		display: flex;
		flex-direction: column;
		min-height: 100vh;
	}

	#app > * {
		flex: 1;
	}
`;

void loadPageLanguage().then(() => {
	document.title = t("account.name");
	render(
		<>
			<GlobalStyle $light={light} />
			<EnhancerAccountComponent
				workerService={new RuntimeWorkerClient()}
				platform={platform}
				logoUrl={chrome.runtime.getURL("assets/enhancer/logo.svg")}
			/>
		</>,
		document.getElementById("app")!,
	);
});
