export const FOLLOWS_LIST_STEP = 5;

export function isFollowsListSize(value: unknown): value is number {
	return Number.isSafeInteger(value) && (value as number) >= FOLLOWS_LIST_STEP;
}

export function getFollowsListView<T>(channels: T[], size: number) {
	return {
		visible: channels.slice(0, size),
		canExpand: channels.length > size,
		canCollapse: Math.min(channels.length, size) > FOLLOWS_LIST_STEP,
		expandedSize: size + FOLLOWS_LIST_STEP,
		collapsedSize: FOLLOWS_LIST_STEP,
	};
}
