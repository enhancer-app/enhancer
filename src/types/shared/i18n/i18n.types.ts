import type en from "$shared/i18n/locales/en.json";
import type { ComponentChildren } from "preact";

export type Language = "en" | "pl" | "ar";

export type LanguageSetting = "auto" | Language;

export type TextDirection = "ltr" | "rtl";

export type PluralCategory = "zero" | "one" | "two" | "few" | "many" | "other";

export type Messages = Record<string, string>;

type WithoutPluralSuffix<K extends string> = K extends `${infer Base}_${PluralCategory}` ? Base : K;

export type TranslationKey = WithoutPluralSuffix<keyof typeof en & string>;

export type TranslationParams = Record<string, string | number>;

export type RichTranslationParams = Record<string, ComponentChildren | ((text: string) => ComponentChildren)>;
