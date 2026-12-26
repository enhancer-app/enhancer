export const FOLLOWS_LIST_STEP = 5;

export function isFollowsListSize(value: unknown): value is number {
	return Number.isSafeInteger(value) && (value as number) >= FOLLOWS_LIST_STEP;
}

export function getFollowsListView(total: number, pinned: number, size: number) {
	const collapsed = Math.max(FOLLOWS_LIST_STEP, pinned);
	const visible = Math.min(total, Math.max(size, collapsed));
	return {
		visible,
		canExpand: visible < total,
		canCollapse: visible > collapsed,
		expandedSize: visible + FOLLOWS_LIST_STEP,
		collapsedSize: FOLLOWS_LIST_STEP,
	};
}
