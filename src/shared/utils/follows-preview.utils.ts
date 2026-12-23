import type { PlatformType } from "$types/shared/platform.types.ts";

export function isSidebarPreviewEnabled(
	host: PlatformType,
	channel: PlatformType,
	nativeEnabled: boolean,
	crossPlatformEnabled: boolean,
): boolean {
	return host === channel ? nativeEnabled : crossPlatformEnabled;
}
