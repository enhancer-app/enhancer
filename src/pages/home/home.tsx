import { applyStoredLanguage } from "$shared/i18n/language.ts";
import { FollowsHomeComponent } from "$shared/components/follows-home/follows-home.component.tsx";
import { render } from "preact";

render(<FollowsHomeComponent />, document.getElementById("app")!);

void applyStoredLanguage();
