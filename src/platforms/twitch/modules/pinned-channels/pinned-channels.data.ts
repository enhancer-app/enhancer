import { compareFollowedChannels } from "$shared/components/cross-platform-follows/platform.shared.tsx";
import { formatLocale } from "$shared/i18n/i18n.ts";
import { createSidebarChannel } from "$shared/utils/sidebar-channel.utils.ts";
import type { PinnedChannelUser } from "$types/platforms/twitch/twitch.api.types.ts";
import type { FollowsHomeChannel } from "$types/shared/components/follows-home.component.types.ts";

function parseTime(value: string | null | undefined): number | null {
	return value ? Date.parse(value) || null : null;
}

/** Shortens like Twitch, which depends on the language: "1.8K" in English, "1.764" in German. */
export function formatViewerCount(viewers: number): string {
	return viewers.toLocaleString(formatLocale(), {
		notation: "compact",
		maximumFractionDigits: 1,
		useGrouping: true,
	});
}

/** Twitch already lists followed channels in its own rows, so only the others are returned. */
export function getUnfollowedChannels(users: (PinnedChannelUser | null)[], checkedAt: number): FollowsHomeChannel[] {
	return users
		.filter((user): user is PinnedChannelUser => !!user && !user.self?.follower)
		.map(({ login, displayName, profileImageURL, stream, lastBroadcast }) => ({
			...createSidebarChannel("twitch", {
				login,
				displayName: displayName || login,
				avatarUrl: profileImageURL,
				live: !!stream,
				viewers: stream?.viewersCount ?? 0,
				title: stream?.title ?? null,
				category: stream?.game?.displayName ?? null,
				thumbnailUrl: stream?.previewImageURL ?? null,
				startedAt: parseTime(stream?.createdAt),
				lastLiveAt: parseTime(lastBroadcast?.startedAt),
				pinned: true,
			}),
			checkedAt,
		}))
		.sort(compareFollowedChannels);
}
