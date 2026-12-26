import { FollowsHomeComponent } from "$shared/components/follows-home/follows-home.component.tsx";
import { t } from "$shared/i18n/i18n.ts";
import { loadPageLanguage } from "$shared/i18n/page-language.ts";
import { INTER_FONT_FACES } from "$shared/theme/inter-font.ts";
import { render } from "preact";
import { createGlobalStyle } from "styled-components";

const FontFaces = createGlobalStyle`${INTER_FONT_FACES}`;

void loadPageLanguage().then(() => {
	document.title = t("follows.home.pageTitle");
	render(
		<>
			<FontFaces />
			<FollowsHomeComponent />
		</>,
		document.getElementById("app")!,
	);
});
