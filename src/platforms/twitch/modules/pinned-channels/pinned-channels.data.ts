import { compareFollowedChannels } from "$shared/components/cross-platform-follows/platform.shared.tsx";
import { createSidebarChannel } from "$shared/utils/sidebar-channel.utils.ts";
import type { PinnedChannelUser } from "$types/platforms/twitch/twitch.api.types.ts";
import type { FollowsHomeChannel } from "$types/shared/components/follows-home.component.types.ts";

function parseTime(value: string | null | undefined): number | null {
	return value ? Date.parse(value) || null : null;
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
