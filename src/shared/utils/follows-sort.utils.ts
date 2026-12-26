import type { FollowsSortOrder } from "$types/shared/worker/cross-platform-follows-worker.types.ts";

export const FOLLOWS_SORT_ORDERS: FollowsSortOrder[] = ["recommended", "viewers-desc", "viewers-asc"];

export function parseFollowsSort(value: unknown): FollowsSortOrder {
	return FOLLOWS_SORT_ORDERS.includes(value as FollowsSortOrder) ? (value as FollowsSortOrder) : "recommended";
}
