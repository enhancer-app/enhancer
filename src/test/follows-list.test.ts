import { expect, test } from "bun:test";
import { GLOBAL_DEFAULT_SETTINGS, sanitizeGlobalSettings } from "$shared/settings/global-settings.constants.ts";
import { getFollowsListView } from "$shared/utils/follows-list.utils.ts";

const START = GLOBAL_DEFAULT_SETTINGS.followsListSize;

test("starts with 5 channels and collapses back to them after expanding", () => {
	const start = getFollowsListView(34, 0, START);
	expect(start).toMatchObject({ visible: 5, canExpand: true, canCollapse: false });
	const expanded = getFollowsListView(34, 0, start.expandedSize);
	expect(expanded).toMatchObject({ visible: 10, canExpand: true, canCollapse: true });
	expect(getFollowsListView(34, 0, expanded.collapsedSize)).toEqual(start);
});

test("offers no buttons when every channel already fits", () => {
	expect(getFollowsListView(5, 0, START)).toMatchObject({ visible: 5, canExpand: false, canCollapse: false });
	expect(getFollowsListView(0, 0, START)).toMatchObject({ visible: 0, canExpand: false, canCollapse: false });
});

test("only offers to collapse once the whole list is shown", () => {
	expect(getFollowsListView(8, 0, 20)).toMatchObject({ visible: 8, canExpand: false, canCollapse: true });
});

test("shows more channels on every click when many are pinned, and never offers to hide pinned ones", () => {
	const start = getFollowsListView(34, 22, START);
	expect(start).toMatchObject({ visible: 22, canExpand: true, canCollapse: false });
	expect(getFollowsListView(34, 22, start.expandedSize)).toMatchObject({ visible: 27, canCollapse: true });
	expect(getFollowsListView(22, 22, 40)).toMatchObject({ visible: 22, canExpand: false, canCollapse: false });
});

test("accepts only whole list sizes of at least 5 from saved or imported settings", () => {
	expect(sanitizeGlobalSettings({ followsListSize: 15 })).toEqual({ followsListSize: 15 });
	for (const followsListSize of [0, 4, -5, 7.5, Number.NaN, "15", true, null]) {
		expect(sanitizeGlobalSettings({ followsListSize })).toEqual({});
	}
});
