import { expect, test } from "bun:test";
import { GLOBAL_DEFAULT_SETTINGS, sanitizeGlobalSettings } from "$shared/settings/global-settings.constants.ts";
import { getFollowsListView } from "$shared/utils/follows-list.utils.ts";

const START = GLOBAL_DEFAULT_SETTINGS.followsListSize;

function channels(...groups: [count: number, pinned: boolean][]) {
	return groups.flatMap(([count, pinned]) => Array.from({ length: count }, () => ({ pinned })));
}

function view(list: { pinned: boolean }[], size: number) {
	const { visible, ...rest } = getFollowsListView(list, size);
	return { ...rest, shown: visible.map((channel) => list.indexOf(channel)) };
}

const range = (from: number, to: number) => Array.from({ length: to - from }, (_, index) => from + index);

test("starts with 5 channels and collapses back to them after expanding", () => {
	const list = channels([34, false]);
	const start = view(list, START);
	expect(start).toMatchObject({ shown: range(0, 5), canExpand: true, canCollapse: false });
	const expanded = view(list, start.expandedSize);
	expect(expanded).toMatchObject({ shown: range(0, 10), canExpand: true, canCollapse: true });
	expect(view(list, expanded.collapsedSize)).toEqual(start);
});

test("offers no buttons when every channel already fits", () => {
	expect(view(channels([5, false]), START)).toMatchObject({ canExpand: false, canCollapse: false });
	expect(view([], START)).toMatchObject({ shown: [], canExpand: false, canCollapse: false });
});

test("only offers to collapse once the whole list is shown", () => {
	expect(view(channels([8, false]), 20)).toMatchObject({ shown: range(0, 8), canExpand: false, canCollapse: true });
});

test("keeps pinned channels visible when they are offline and sorted below live ones", () => {
	const list = channels([20, false], [5, true], [10, false]);
	const start = view(list, START);
	expect(start).toMatchObject({ shown: [...range(0, 5), ...range(20, 25)], canExpand: true, canCollapse: false });
	expect(view(list, start.expandedSize).shown).toEqual([...range(0, 10), ...range(20, 25)]);
});

test("reveals 5 more channels on every click when many are pinned, and never offers to hide pinned ones", () => {
	const list = channels([22, true], [12, false]);
	const start = view(list, START);
	expect(start).toMatchObject({ shown: range(0, 22), canExpand: true, canCollapse: false });
	const expanded = view(list, start.expandedSize);
	expect(expanded).toMatchObject({ shown: range(0, 27), canExpand: true, canCollapse: true });
	const more = view(list, expanded.expandedSize);
	expect(more.shown).toEqual(range(0, 32));
	expect(view(list, more.expandedSize)).toMatchObject({ shown: range(0, 34), canExpand: false });
	expect(view(channels([22, true]), 40)).toMatchObject({ canExpand: false, canCollapse: false });
});

test("accepts only whole list sizes of at least 5 from saved or imported settings", () => {
	expect(sanitizeGlobalSettings({ followsListSize: 15 })).toEqual({ followsListSize: 15 });
	for (const followsListSize of [0, 4, -5, 7.5, Number.NaN, "15", true, null]) {
		expect(sanitizeGlobalSettings({ followsListSize })).toEqual({});
	}
});
