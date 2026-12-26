import { getLanguage } from "$shared/i18n/i18n.ts";
import type { LocalizedFixtures } from "$types/welcome/welcome.types.ts";

export function localizedFixtures<T>(fixtures: LocalizedFixtures<T>): T {
	return fixtures[getLanguage()] ?? fixtures.en;
}
