import { expect, test } from "bun:test";
import { followsSettings } from "$shared/module/helpers/common-setting-definitions.ts";
import { GLOBAL_DEFAULT_SETTINGS } from "$shared/settings/global-settings.constants.ts";
import { groupSettings, isSettingDisabled } from "$shared/utils/setting-dependencies.utils.ts";
import type { GlobalSettings } from "$types/shared/settings/global-settings.types.ts";

const definitions = followsSettings<GlobalSettings>("follows");

function isSiteDisabled(sync: boolean, display: boolean) {
	const site = definitions.find(({ id }) => id === "followsDisplayPlatform")!;
	return isSettingDisabled(site, definitions, {
		...GLOBAL_DEFAULT_SETTINGS,
		crossPlatformFollowsSyncEnabled: sync,
		crossPlatformFollowsDisplayEnabled: display,
	});
}

test("keeps a setting that depends on a nested toggle in the same group, below that toggle", () => {
	const groups = groupSettings(definitions, true).map((group) =>
		group.kind === "card"
			? group.items.map(({ setting, children }) => [setting.id, children.map(({ id }) => id)])
			: group.item.id,
	);
	expect(groups).toEqual([
		[
			[
				"crossPlatformFollowsSyncEnabled",
				["crossPlatformFollowsDisplayEnabled", "followsDisplayPlatform", "followsHomeEnabled"],
			],
		],
	]);
});

test("disables a setting when any toggle above it is off", () => {
	expect(isSiteDisabled(true, true)).toBe(false);
	expect(isSiteDisabled(true, false)).toBe(true);
	expect(isSiteDisabled(false, true)).toBe(true);
});
