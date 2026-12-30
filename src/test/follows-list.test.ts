import { expect, test } from "bun:test";
import { compareFollowedChannels } from "$shared/components/cross-platform-follows/platform.shared.tsx";
import { GLOBAL_DEFAULT_SETTINGS, sanitizeGlobalSettings } from "$shared/settings/global-settings.constants.ts";
import { getFollowsListView } from "$shared/utils/follows-list.utils.ts";
import type { CrossPlatformChannel } from "$types/shared/worker/cross-platform-follows-worker.types.ts";

const START = GLOBAL_DEFAULT_SETTINGS.followsListSize;

function channels(...groups: [count: number, state: { live: boolean; pinned: boolean }][]) {
	return groups
		.flatMap(([count, state]) => Array.from({ length: count }, () => state))
		.map((state, index) => ({ ...state, displayName: `${index}`, viewers: 0 }) as CrossPlatformChannel)
		.sort(compareFollowedChannels);
}

const live = { live: true, pinned: false };
const livePinned = { live: true, pinned: true };
const offlinePinned = { live: false, pinned: true };

test("starts with 5 channels and collapses back to them after expanding", () => {
	const list = channels([34, live]);
	const start = getFollowsListView(list, START);
	expect(start).toMatchObject({ visible: list.slice(0, 5), canExpand: true, canCollapse: false });
	const expanded = getFollowsListView(list, start.expandedSize);
	expect(expanded).toMatchObject({ visible: list.slice(0, 10), canExpand: true, canCollapse: true });
	expect(getFollowsListView(list, expanded.collapsedSize)).toEqual(start);
});

test("offers no buttons when every channel already fits", () => {
	expect(getFollowsListView(channels([5, live]), START)).toMatchObject({ canExpand: false, canCollapse: false });
	expect(getFollowsListView(channels([5, live]), 20)).toMatchObject({ canExpand: false, canCollapse: false });
	expect(getFollowsListView([], START)).toMatchObject({ visible: [], canExpand: false, canCollapse: false });
});

test("only offers to collapse once the whole list is shown", () => {
	const list = channels([8, live]);
	const view = getFollowsListView(list, 20);
	expect(view).toMatchObject({ visible: list, canExpand: false, canCollapse: true });
	expect(getFollowsListView(list, view.collapsedSize).visible).toHaveLength(5);
});

for (const [name, list] of [
	["offline pinned channels below live ones", channels([12, live], [3, offlinePinned])],
	["more pinned channels than fit", channels([22, livePinned], [12, live])],
] as const) {
	test(`counts pinned channels in the limit and moves by 5 at the end of the list: ${name}`, () => {
		let view = getFollowsListView(list, START);
		expect(view.visible).toHaveLength(5);
		while (view.canExpand) {
			const next = getFollowsListView(list, view.expandedSize);
			expect(next.visible).toHaveLength(Math.min(view.visible.length + 5, list.length));
			expect(next.visible.slice(0, view.visible.length)).toEqual(view.visible);
			view = next;
		}
		expect(view.visible).toEqual(list);
		while (view.canCollapse) {
			const previous = getFollowsListView(list, view.collapsedSize);
			expect(previous.visible).toHaveLength(Math.ceil(view.visible.length / 5) * 5 - 5);
			view = previous;
		}
		expect(view.visible).toHaveLength(5);
	});
}

test("accepts only whole list sizes of at least 5 from saved or imported settings", () => {
	expect(sanitizeGlobalSettings({ followsListSize: 15 })).toEqual({ followsListSize: 15 });
	for (const followsListSize of [0, 4, -5, 7.5, Number.NaN, "15", true, null]) {
		expect(sanitizeGlobalSettings({ followsListSize })).toEqual({});
	}
});
