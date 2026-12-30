import type { PlatformType } from "$types/shared/platform.types.ts";
import type { WorkerAction } from "$types/shared/worker/worker.types.ts";

// Page scripts on Twitch and Kick can reach the content-script bridge, so account actions only accept extension pages.
const EXTENSION_PAGE_ACTIONS: ReadonlySet<WorkerAction> = new Set<WorkerAction>([
	"getEnhancerAccount",
	"loginEnhancerAccount",
	"logoutEnhancerAccount",
	"getEnhancerProfile",
	"getEnhancerBadges",
	"saveEnhancerBadgeSlot",
	"getEnhancerBilling",
	"saveEnhancerChatStyle",
	"submitEnhancerNickname",
	"clearEnhancerNickname",
	"getEnhancerAccountCache",
	"acceptEnhancerLegal",
	"getLogs",
]);

// Tabs only ever ask about their own site here; follows status, pins and stream URLs stay cross-platform on purpose.
export const SENDER_PLATFORM_ACTIONS: ReadonlySet<WorkerAction> = new Set<WorkerAction>([
	"exportDiagnosticLogs",
	"addWatchtime",
	"getWatchtime",
	"getPaginatedWatchtime",
	"importWatchtime",
	"getSettings",
	"updateSettings",
	"initializeEnhancerApi",
	"joinEnhancerChannel",
	"getEnhancerWatchTime",
	"disconnectEnhancerApi",
	"syncFollows",
	"updateFollow",
	"clearFollows",
	"getChannelPins",
	"addChannelPins",
	"migrateLegacyPins",
]);

const PLATFORM_HOSTS: Record<PlatformType, string> = { twitch: "twitch.tv", kick: "kick.com" };

export function senderPlatform(senderUrl: string | undefined): PlatformType | null {
	if (typeof senderUrl !== "string" || !URL.canParse(senderUrl)) return null;
	const { protocol, hostname } = new URL(senderUrl);
	if (protocol !== "https:") return null;
	for (const [platform, host] of Object.entries(PLATFORM_HOSTS) as [PlatformType, string][]) {
		if (hostname === host || hostname.endsWith(`.${host}`)) return platform;
	}
	return null;
}

export function isExtensionPage(senderUrl: string | undefined, extensionUrl: string): boolean {
	return typeof senderUrl === "string" && extensionUrl.length > 0 && senderUrl.startsWith(extensionUrl);
}

export function isActionAllowedFrom(
	action: WorkerAction,
	senderUrl: string | undefined,
	extensionUrl: string,
	payload?: unknown,
): boolean {
	if (action === "syncKickSession") return senderPlatform(senderUrl) === "kick";
	if (isExtensionPage(senderUrl, extensionUrl)) return true;
	if (EXTENSION_PAGE_ACTIONS.has(action)) return false;
	if (action === "updateGlobalSettings") {
		const settings = (payload as { settings?: Record<string, unknown> } | undefined)?.settings;
		return settings?.crossPlatformFollowsSyncEnabled !== true;
	}
	return true;
}

// Returns the payload to hand to the handler, or null when the sender may not use this action at all.
export function bindSenderPlatform<T>(
	action: WorkerAction,
	payload: T,
	senderUrl: string | undefined,
	extensionUrl: string,
): T | null {
	if (!SENDER_PLATFORM_ACTIONS.has(action)) return payload;
	if (isExtensionPage(senderUrl, extensionUrl)) {
		const platform = (payload as { platform?: unknown } | undefined)?.platform;
		return platform === "twitch" || platform === "kick" ? payload : null;
	}
	const platform = senderPlatform(senderUrl);
	if (!platform) return null;
	return { ...(payload as object), platform } as T;
}
