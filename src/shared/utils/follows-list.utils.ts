export const FOLLOWS_LIST_STEP = 5;

export function isFollowsListSize(value: unknown): value is number {
	return Number.isSafeInteger(value) && (value as number) >= FOLLOWS_LIST_STEP;
}

export function getFollowsListView<T extends { pinned: boolean }>(channels: T[], size: number) {
	const isShown = (channel: T, index: number) => index < size || channel.pinned;
	const hidden = channels.flatMap((channel, index) => (isShown(channel, index) ? [] : [index]));
	const lastRevealed = hidden[FOLLOWS_LIST_STEP - 1] ?? hidden.at(-1) ?? 0;
	return {
		visible: channels.filter(isShown),
		canExpand: hidden.length > 0,
		canCollapse: channels.slice(FOLLOWS_LIST_STEP, size).some((channel) => !channel.pinned),
		expandedSize: Math.max(size + FOLLOWS_LIST_STEP, lastRevealed + 1),
		collapsedSize: FOLLOWS_LIST_STEP,
	};
}
