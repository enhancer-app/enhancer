import type { EnhancerApiEnvironment } from "$types/shared/enhancer-environment.types.ts";
import type {
	FollowsPlatformFilter,
	FollowsSortOrder,
} from "$types/shared/worker/cross-platform-follows-worker.types.ts";

export type GlobalSettings = {
	crossPlatformFollowsSyncEnabled: boolean;
	crossPlatformFollowsDisplayEnabled: boolean;
	crossPlatformFollowsPreviewTwitchEnabled: boolean;
	crossPlatformFollowsPreviewKickEnabled: boolean;
	crossPlatformFollowsPreviewKickOnTwitchEnabled: boolean;
	crossPlatformFollowsPreviewTwitchOnKickEnabled: boolean;
	crossPlatformFollowsHidePlatformDotsEnabled: boolean;
	followsHomeEnabled: boolean;
	pinnedStreamersEnabled: boolean;
	followsSort: FollowsSortOrder;
	followsPlatformFilter: FollowsPlatformFilter;
	developerSettingsEnabled: boolean;
	apiEnvironment: EnhancerApiEnvironment;
	whatsNewEnabled: boolean;
	lastSeenChangelogId: string | null;
	onboardingNoticeSeen: boolean;
};

export type GlobalSettingsEvents = {
	[K in keyof GlobalSettings as `global:settings:${K & string}`]: (value: GlobalSettings[K]) => void | Promise<void>;
};
