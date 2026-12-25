import { addArabicFont } from "$shared/i18n/arabic-font.ts";
import { directionOf, resolveLanguage } from "$shared/i18n/languages.ts";
import en from "$shared/i18n/locales/en.json";
import type {
	Language,
	LanguageSetting,
	Messages,
	RichTranslationParams,
	TextDirection,
	TranslationKey,
	TranslationParams,
} from "$types/shared/i18n/i18n.types.ts";
import type { ComponentChildren } from "preact";

const ENGLISH: Messages = en;
const RICH_TOKEN = /\{(\w+)\}|<(\w+)>(.*?)<\/\2>/g;

const LOADERS: Record<Exclude<Language, "en">, () => Promise<Messages>> = {
	pl: () => import("$shared/i18n/locales/pl.json").then((module) => module.default),
	ar: () => import("$shared/i18n/locales/ar.json").then((module) => module.default),
};

let language: Language = "en";
let messages: Messages = {};
let pluralRules = new Intl.PluralRules("en");

const englishPluralRules = new Intl.PluralRules("en");

export function setLanguage(next: Language, nextMessages: Messages): void {
	language = next;
	messages = nextMessages;
	pluralRules = new Intl.PluralRules(next);
}

export async function loadLanguage(setting: LanguageSetting): Promise<void> {
	const next = resolveLanguage(setting, navigator.languages);
	if (next === "en") {
		setLanguage("en", {});
		return;
	}
	try {
		setLanguage(next, await LOADERS[next]());
		if (next === "ar") addArabicFont();
	} catch (error) {
		console.warn(`Failed to load the "${next}" translation, using English:`, error);
		setLanguage("en", {});
	}
}

export function getLanguage(): Language {
	return language;
}

export function textDirection(): TextDirection {
	return directionOf(language);
}

export function formatLocale(): string | undefined {
	return navigator.language.toLowerCase().split("-")[0] === language ? undefined : language;
}

function lookup(source: Messages, rules: Intl.PluralRules, key: string, count: unknown): string | undefined {
	if (typeof count === "number") {
		const plural = source[`${key}_${rules.select(count)}`] ?? source[`${key}_other`];
		if (plural !== undefined) return plural;
	}
	return source[key];
}

function resolve(key: string, count: unknown): string {
	return lookup(messages, pluralRules, key, count) ?? lookup(ENGLISH, englishPluralRules, key, count) ?? key;
}

function interpolate(text: string, params: Record<string, unknown>): string {
	return text.replace(/\{(\w+)\}/g, (token, name: string) => {
		const value = params[name];
		return typeof value === "string" || typeof value === "number" ? String(value) : token;
	});
}

export function t(key: TranslationKey, params: TranslationParams = {}): string {
	return interpolate(resolve(key, params.count), params);
}

export function rich(key: TranslationKey, params: RichTranslationParams): ComponentChildren[] {
	const text = resolve(key, params.count);
	const parts: ComponentChildren[] = [];
	let position = 0;
	for (const match of text.matchAll(RICH_TOKEN)) {
		const [token, name, tag, inner] = match;
		if (match.index > position) parts.push(text.slice(position, match.index));
		const value = params[name ?? tag];
		const content = tag ? interpolate(inner, params) : "";
		if (tag) parts.push(typeof value === "function" ? value(content) : content);
		else parts.push(typeof value === "function" ? value(content) : (value ?? token));
		position = match.index + token.length;
	}
	if (position < text.length) parts.push(text.slice(position));
	return parts;
}
