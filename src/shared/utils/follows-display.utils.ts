import type { PlatformType } from "$types/shared/platform.types.ts";
import type { GlobalSettings } from "$types/shared/settings/global-settings.types.ts";
import type { FollowsDisplayPlatform } from "$types/shared/worker/cross-platform-follows-worker.types.ts";

export const FOLLOWS_DISPLAY_PLATFORMS: FollowsDisplayPlatform[] = ["both", "twitch", "kick"];

export function isFollowsDisplayPlatform(value: unknown): value is FollowsDisplayPlatform {
	return FOLLOWS_DISPLAY_PLATFORMS.includes(value as FollowsDisplayPlatform);
}

export function isMergedFollowsShownOn(settings: GlobalSettings, platform: PlatformType): boolean {
	return (
		settings.crossPlatformFollowsSyncEnabled &&
		settings.crossPlatformFollowsDisplayEnabled &&
		(settings.followsDisplayPlatform === "both" || settings.followsDisplayPlatform === platform)
	);
}
