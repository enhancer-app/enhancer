import { expect, test } from "bun:test";
import { isEnhancerLanguage, translateText } from "$shared/i18n/language.ts";
import { GLOBAL_DEFAULT_SETTINGS, sanitizeGlobalSettings } from "$shared/settings/global-settings.constants.ts";

test("English is the default language", () => {
	expect(GLOBAL_DEFAULT_SETTINGS.language).toBe("en");
	expect(translateText("Settings", "en")).toBe("Settings");
});

test("Arabic translates known interface text and keeps unknown text", () => {
	expect(translateText("Settings", "ar")).toBe("الإعدادات");
	expect(translateText("Something new", "ar")).toBe("Something new");
	expect(translateText("What's new in 5.5.0", "ar")).toBe("الجديد في 5.5.0");
	expect(translateText("Live", "ar")).toBe("Live");
});

test("only supported languages are accepted from stored settings", () => {
	expect(isEnhancerLanguage("ar")).toBe(true);
	expect(sanitizeGlobalSettings({ language: "ar" })).toEqual({ language: "ar" });
	expect(sanitizeGlobalSettings({ language: "fr" })).toEqual({});
});
