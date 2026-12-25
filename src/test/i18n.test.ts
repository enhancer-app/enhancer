import { afterEach, expect, test } from "bun:test";
import { rich, setLanguage, t } from "$shared/i18n/i18n.ts";
import { directionOf, isLanguageSetting, resolveLanguage } from "$shared/i18n/languages.ts";
import ar from "$shared/i18n/locales/ar.json";
import en from "$shared/i18n/locales/en.json";
import pl from "$shared/i18n/locales/pl.json";
import { GLOBAL_DEFAULT_SETTINGS, sanitizeGlobalSettings } from "$shared/settings/global-settings.constants.ts";
import type { Messages, TranslationKey } from "$types/shared/i18n/i18n.types.ts";
import { baseKey, inspectSource, tokensOf } from "./helpers/i18n-source.ts";

const key = (value: string) => value as TranslationKey;

afterEach(() => setLanguage("en", {}));

test("follows the browser language until the user picks one", () => {
	expect(GLOBAL_DEFAULT_SETTINGS.language).toBe("auto");
	expect(resolveLanguage("auto", ["pl-PL", "en-US"])).toBe("pl");
	expect(resolveLanguage("auto", ["ar-SA"])).toBe("ar");
	expect(resolveLanguage("auto", ["de-DE", "pl"])).toBe("en");
	expect(resolveLanguage("auto", [])).toBe("en");
	expect(resolveLanguage("en", ["pl-PL"])).toBe("en");
	expect(resolveLanguage("pl", ["en-US"])).toBe("pl");
});

test("rejects unknown languages in stored settings and backups", () => {
	expect(isLanguageSetting("auto")).toBe(true);
	expect(sanitizeGlobalSettings({ language: "pl" })).toEqual({ language: "pl" });
	expect(sanitizeGlobalSettings({ language: "xx" })).toEqual({});
	expect(sanitizeGlobalSettings({ language: null })).toEqual({});
});

test("only Arabic is written right to left", () => {
	expect(directionOf("ar")).toBe("rtl");
	expect(directionOf("pl")).toBe("ltr");
	expect(directionOf("en")).toBe("ltr");
});

test("falls back to English when a translation is missing", () => {
	setLanguage("pl", { "common.cancel": "Anuluj" });
	expect(t("common.cancel")).toBe("Anuluj");
	expect(t("common.close")).toBe("Close");
});

test("fills in parameters and keeps unknown ones visible", () => {
	setLanguage("pl", { "x.greeting": "Cześć {name}, {missing}" });
	expect(t(key("x.greeting"), { name: "$& {name}" })).toBe("Cześć $& {name}, {missing}");
});

test("picks the plural form of the active language", () => {
	setLanguage("pl", { "x.days_one": "{count} dzień", "x.days_few": "{count} dni", "x.days_many": "{count} dni!" });
	expect(t(key("x.days"), { count: 1 })).toBe("1 dzień");
	expect(t(key("x.days"), { count: 3 })).toBe("3 dni");
	expect(t(key("x.days"), { count: 5 })).toBe("5 dni!");
	setLanguage("ar", { "x.days_two": "يومان", "x.days_other": "{count} يوم" });
	expect(t(key("x.days"), { count: 2 })).toBe("يومان");
	expect(t(key("x.days"), { count: 0 })).toBe("0 يوم");
});

test("puts elements into the translated word order", () => {
	setLanguage("pl", { "x.link": "Otwórz <a>{site}</a>, żeby wczytać {what}." });
	const link = (text: string) => `[${text}]`;
	expect(rich(key("x.link"), { a: link, site: "kick.com", what: "obserwowanych" })).toEqual([
		"Otwórz ",
		"[kick.com]",
		", żeby wczytać ",
		"obserwowanych",
		".",
	]);
});

test("every visible text goes through a used key resolved at render time", async () => {
	const report = await inspectSource();
	expect(report.untranslated).toEqual([]);
	expect(report.evaluatedOnImport).toEqual([]);
	expect(report.dynamicKeys).toEqual([]);
	const keys = new Set(Object.keys(en).map(baseKey));
	expect([...keys].filter((value) => !report.usedKeys.has(value))).toEqual([]);
});

const locales: [string, Messages][] = [
	["pl", pl],
	["ar", ar],
];

test.each(locales)("%s covers every English key with the same placeholders", (language, messages) => {
	const english: Messages = en;
	const categories = new Intl.PluralRules(language).resolvedOptions().pluralCategories;
	const plurals = new Set(
		Object.keys(english)
			.filter((value) => value.endsWith("_other"))
			.map(baseKey),
	);
	const expected = [
		...new Set(Object.keys(english).map((value) => (plurals.has(baseKey(value)) ? baseKey(value) : value))),
	]
		.flatMap((value) => (plurals.has(value) ? categories.map((category) => `${value}_${category}`) : [value]))
		.sort();
	expect(Object.keys(messages).sort()).toEqual(expected);

	const mismatched = Object.entries(messages).filter(([value, text]) => {
		const source = english[value] ?? english[`${baseKey(value)}_other`];
		const allowed = tokensOf(source);
		const actual = tokensOf(text);
		if (plurals.has(baseKey(value))) return actual.some((token) => !allowed.includes(token));
		return actual.join() !== allowed.join();
	});
	expect(mismatched).toEqual([]);
});
