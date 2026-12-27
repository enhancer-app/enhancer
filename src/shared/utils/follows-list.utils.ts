export const FOLLOWS_LIST_STEP = 5;

export function isFollowsListSize(value: unknown): value is number {
	return Number.isSafeInteger(value) && (value as number) >= FOLLOWS_LIST_STEP;
}

export function getFollowsListView<T>(channels: T[], size: number) {
	const shown = Math.min(channels.length, size);
	return {
		visible: channels.slice(0, size),
		canExpand: channels.length > size,
		canCollapse: shown > FOLLOWS_LIST_STEP,
		expandedSize: size + FOLLOWS_LIST_STEP,
		collapsedSize: Math.max(Math.ceil(shown / FOLLOWS_LIST_STEP) - 1, 1) * FOLLOWS_LIST_STEP,
	};
}
