import type { ChangelogNotifier } from "$shared/changelog/changelog.notifier.ts";
import { ChangelogResetButton } from "$shared/components/changelog/changelog-notice.component.tsx";
import { t } from "$shared/i18n/i18n.ts";
import { SETTING_SECTION } from "$shared/module/helpers/common-setting-definitions.ts";
import type { SettingDefinition } from "$types/shared/components/settings.component.types.ts";

export function createChangelogSettings<T>(categoryId: string, notifier: ChangelogNotifier): SettingDefinition<T>[] {
	return [
		{
			id: "whatsNewEnabled",
			title: t("settings.whatsNew.title"),
			description: t("settings.whatsNew.description"),
			type: "toggle",
			categoryId,
			section: t(SETTING_SECTION.UPDATES),
			tags: ["Changelog", "Release notes", "Update notification"],
		},
		{
			id: "whatsNewShowAgain",
			title: t("settings.whatsNewAgain.title"),
			description: t("settings.whatsNewAgain.description"),
			type: "text",
			categoryId,
			section: t(SETTING_SECTION.UPDATES),
			tags: ["Changelog", "Release notes"],
			content: () => <ChangelogResetButton notifier={notifier} />,
		},
	];
}
