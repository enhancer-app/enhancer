import type { SettingDefinition } from "$types/shared/components/settings.component.types.ts";

export function languageSetting<T>(categoryId: string): SettingDefinition<T> {
	return {
		id: "language",
		title: "Language",
		description: "Choose the language for Enhancer. Arabic uses a right-to-left layout.",
		type: "select",
		categoryId,
		tags: ["Language", "Arabic", "RTL"],
		options: [
			{ value: "en", label: "English" },
			{ value: "ar", label: "العربية" },
		],
	};
}
