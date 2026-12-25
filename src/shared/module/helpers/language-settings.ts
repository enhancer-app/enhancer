import { t } from "$shared/i18n/i18n.ts";
import { LANGUAGE_NAMES } from "$shared/i18n/languages.ts";
import type { SettingDefinition } from "$types/shared/components/settings.component.types.ts";

export function languageSetting<T>(categoryId: string): SettingDefinition<T> {
	return {
		id: "language",
		title: t("settings.language.title"),
		description: t("settings.language.description"),
		type: "select",
		categoryId,
		tags: ["Language", ...Object.values(LANGUAGE_NAMES)],
		requiresRefresh: true,
		options: [
			{ value: "auto", label: t("settings.language.auto") },
			...Object.entries(LANGUAGE_NAMES).map(([value, label]) => ({ value, label })),
		],
	};
}
