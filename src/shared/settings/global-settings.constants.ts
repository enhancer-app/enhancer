import { isChangelogId } from "$shared/changelog/changelog.utils.ts";
import { isEnhancerApiEnvironment } from "$shared/enhancer-environment.ts";
import { isLanguageSetting } from "$shared/i18n/languages.ts";
import { DEFAULT_TRUSTED_IMAGE_SITES, isTrustedImageSites } from "$shared/module/chat-attachments/image-site-trust.ts";
import { isFollowsDisplayPlatform } from "$shared/utils/follows-display.utils.ts";
import { isFollowsPlatformFilter } from "$shared/utils/follows-filter.utils.ts";
import { FOLLOWS_LIST_STEP, isFollowsListSize } from "$shared/utils/follows-list.utils.ts";
import { FOLLOWS_SORT_ORDERS } from "$shared/utils/follows-sort.utils.ts";
import type { GlobalSettings } from "$types/shared/settings/global-settings.types.ts";

export const GLOBAL_DEFAULT_SETTINGS: GlobalSettings = {
	language: "auto",
	crossPlatformFollowsSyncEnabled: false,
	crossPlatformFollowsDisplayEnabled: true,
	followsDisplayPlatform: "both",
	followsHomeEnabled: false,
	pinnedStreamersEnabled: true,
	followsSort: "recommended",
	followsPlatformFilter: "all",
	followsListSize: FOLLOWS_LIST_STEP,
	developerSettingsEnabled: false,
	apiEnvironment: "production",
	whatsNewEnabled: true,
	lastSeenChangelogId: null,
	onboardingNoticeSeen: false,
	trustedImageSites: [...DEFAULT_TRUSTED_IMAGE_SITES],
};

export function isGlobalSettingKey(key: PropertyKey): key is keyof GlobalSettings {
	return Object.hasOwn(GLOBAL_DEFAULT_SETTINGS, key);
}

function isValidGlobalSetting(key: keyof GlobalSettings, item: unknown): boolean {
	if (key === "language") return isLanguageSetting(item);
	if (key === "followsSort") return (FOLLOWS_SORT_ORDERS as unknown[]).includes(item);
	if (key === "followsDisplayPlatform") return isFollowsDisplayPlatform(item);
	if (key === "followsPlatformFilter") return isFollowsPlatformFilter(item);
	if (key === "followsListSize") return isFollowsListSize(item);
	if (key === "apiEnvironment") return isEnhancerApiEnvironment(item);
	if (key === "lastSeenChangelogId") return item === null || isChangelogId(item);
	if (key === "trustedImageSites") return isTrustedImageSites(item);
	return typeof item === "boolean";
}

export function sanitizeGlobalSettings(value: unknown): Partial<GlobalSettings> {
	if (typeof value !== "object" || value === null) return {};
	const result: Record<string, unknown> = {};
	for (const [key, item] of Object.entries(value)) {
		if (!isGlobalSettingKey(key)) continue;
		if (isValidGlobalSetting(key, item)) result[key] = item;
	}
	return result as Partial<GlobalSettings>;
}
