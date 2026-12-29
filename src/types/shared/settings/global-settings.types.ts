import type { EnhancerApiEnvironment } from "$types/shared/enhancer-environment.types.ts";
import type { LanguageSetting } from "$types/shared/i18n/i18n.types.ts";
import type {
	FollowsDisplayPlatform,
	FollowsPlatformFilter,
	FollowsSortOrder,
} from "$types/shared/worker/cross-platform-follows-worker.types.ts";

export type GlobalSettings = {
	language: LanguageSetting;
	crossPlatformFollowsSyncEnabled: boolean;
	crossPlatformFollowsDisplayEnabled: boolean;
	followsDisplayPlatform: FollowsDisplayPlatform;
	followsHomeEnabled: boolean;
	pinnedStreamersEnabled: boolean;
	followsSort: FollowsSortOrder;
	followsPlatformFilter: FollowsPlatformFilter;
	followsListSize: number;
	developerSettingsEnabled: boolean;
	apiEnvironment: EnhancerApiEnvironment;
	whatsNewEnabled: boolean;
	lastSeenChangelogId: string | null;
	onboardingNoticeSeen: boolean;
	trustedImageSites: string[];
};

export type GlobalSettingsEvents = {
	[K in keyof GlobalSettings as `global:settings:${K & string}`]: (value: GlobalSettings[K]) => void | Promise<void>;
};
