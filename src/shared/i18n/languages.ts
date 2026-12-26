import type { Language, LanguageSetting, TextDirection } from "$types/shared/i18n/i18n.types.ts";

export const LANGUAGE_NAMES: Record<Language, string> = {
	en: "English",
	pl: "Polski",
	ar: "العربية",
};

const LANGUAGES = Object.keys(LANGUAGE_NAMES) as Language[];
const RTL_LANGUAGES: Language[] = ["ar"];

export function isLanguageSetting(value: unknown): value is LanguageSetting {
	return value === "auto" || LANGUAGES.includes(value as Language);
}

export function resolveLanguage(setting: LanguageSetting, preferred: readonly string[]): Language {
	if (setting !== "auto") return setting;
	const primary = preferred[0]?.toLowerCase().split("-")[0];
	return LANGUAGES.find((language) => language === primary) ?? "en";
}

export function directionOf(language: Language): TextDirection {
	return RTL_LANGUAGES.includes(language) ? "rtl" : "ltr";
}
