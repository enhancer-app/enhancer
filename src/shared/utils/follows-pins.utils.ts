import type { PlatformType } from "$types/shared/platform.types.ts";
import type { CrossPlatformFollowsSnapshot } from "$types/shared/worker/cross-platform-follows-worker.types.ts";
import type { ChannelPinsPayload } from "$types/shared/worker/pins-worker.types.ts";

type Snapshots = Partial<Record<PlatformType, CrossPlatformFollowsSnapshot>>;

export function applyChannelPins(snapshots: Snapshots, { platform, logins }: ChannelPinsPayload): Snapshots {
	const snapshot = snapshots[platform];
	if (!snapshot) return snapshots;
	const pinned = new Set(logins);
	const channels = snapshot.channels.map((channel) => ({ ...channel, pinned: pinned.has(channel.login) }));
	return { ...snapshots, [platform]: { ...snapshot, channels } };
}
