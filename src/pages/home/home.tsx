import { FollowsHomeComponent } from "$shared/components/follows-home/follows-home.component.tsx";
import { t } from "$shared/i18n/i18n.ts";
import { loadPageLanguage } from "$shared/i18n/page-language.ts";
import { render } from "preact";

void loadPageLanguage().then(() => {
	document.title = t("follows.home.pageTitle");
	render(<FollowsHomeComponent />, document.getElementById("app")!);
});
