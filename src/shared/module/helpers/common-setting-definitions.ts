import { TrustedImageSites } from "$shared/components/trusted-image-sites/trusted-image-sites.component.tsx";
import { t } from "$shared/i18n/i18n.ts";
import type SettingsCache from "$shared/settings/settings.service.ts";
import type {
	PairSettingDefinition,
	QuickAccessLink,
	SettingDefinition,
} from "$types/shared/components/settings.component.types.ts";
import type { TranslationKey } from "$types/shared/i18n/i18n.types.ts";
import type { PlatformSettings } from "$types/shared/worker/settings-worker.types.ts";
import { h } from "preact";

export const SETTING_SECTION = {
	STREAM: "settings.section.stream",
	SIDEBAR: "settings.section.sidebar",
	CHANNEL: "settings.section.channel",
	ADVANCED: "settings.section.advanced",
	MESSAGES: "settings.section.messages",
	COSMETICS: "settings.section.cosmetics",
	NOTIFICATIONS: "settings.section.notifications",
	UPDATES: "settings.section.updates",
} as const satisfies Record<string, TranslationKey>;

export function watchtimePeriodOptions() {
	return [
		{ value: "30d", label: t("settings.watchtimePeriod.last30Days") },
		{ value: "365d", label: t("settings.watchtimePeriod.lastYear") },
		{ value: "all", label: t("settings.watchtimePeriod.allTime") },
	];
}

export function realVideoTimeSettings<T>(categoryId: string): SettingDefinition<T>[] {
	return [
		{
			id: "realVideoTimeEnabled",
			title: t("settings.realVideoTime.title"),
			description: t("settings.realVideoTime.description"),
			type: "toggle",
			categoryId,
			section: t(SETTING_SECTION.STREAM),
			tags: ["Enable Real Video Time"],
			requiresRefreshToDisable: true,
		},
		{
			id: "realVideoTimeFormat12h",
			title: t("settings.realVideoTimeClock.title"),
			description: t("settings.realVideoTimeClock.description"),
			type: "toggle",
			categoryId,
			tags: ["12-Hour Time Format"],
			dependsOn: { key: "realVideoTimeEnabled" },
		},
		{
			id: "realVideoTimeDateMode",
			title: t("settings.realVideoTimeDate.title"),
			description: t("settings.realVideoTimeDate.description"),
			type: "select",
			categoryId,
			tags: ["Real Video Time Date Display"],
			dependsOn: { key: "realVideoTimeEnabled" },
			options: [
				{ value: "hover", label: t("settings.realVideoTimeDate.optionOnHover") },
				{ value: "always", label: t("settings.realVideoTimeDate.optionAlways") },
				{ value: "never", label: t("settings.realVideoTimeDate.optionNever") },
			],
		},
	];
}

export function performancePatchesSetting<T>(categoryId: string, description: string): SettingDefinition<T> {
	return {
		id: "performancePatchesEnabled",
		title: t("settings.performancePatches.title"),
		description,
		hint: t("settings.performancePatches.hint"),
		type: "toggle",
		categoryId,
		tags: ["optimization", "performance"],
	};
}

export function pinnedStreamersSetting<T>(categoryId: string): SettingDefinition<T> {
	return {
		id: "pinnedStreamersEnabled",
		title: t("settings.pinStreamers.title"),
		description: t("settings.pinStreamers.description"),
		hint: t("settings.pinStreamers.hint"),
		type: "toggle",
		categoryId,
		section: t(SETTING_SECTION.SIDEBAR),
		tags: ["Enable Pinning Streamers"],
	};
}

export function channelSectionSetting<T>(categoryId: string): SettingDefinition<T> {
	return {
		id: "channelSection",
		title: t("settings.channelSection.title"),
		description: t("settings.channelSection.description"),
		type: "toggle",
		categoryId,
		section: t(SETTING_SECTION.CHANNEL),
		requiresRefreshToDisable: true,
	};
}

export function chatImagesSettings<T, S extends PlatformSettings>(
	categoryId: string,
	settingsCache: SettingsCache<S>,
): SettingDefinition<T>[] {
	return [
		{
			id: "chatImagesEnabled",
			title: t("settings.chatImages.title"),
			description: t("settings.chatImages.description"),
			type: "toggle",
			categoryId,
			section: t(SETTING_SECTION.MESSAGES),
			tags: ["Enable Chat Images"],
			confirmOnEnable: true,
			confirmationTitle: t("settings.chatImages.confirmTitle"),
			confirmationMessage: t("settings.chatImages.confirmMessage"),
			confirmText: t("settings.chatImages.confirmButton"),
		},
		{
			id: "chatImagesOnHover",
			title: t("settings.chatImagesOnHover.title"),
			description: t("settings.chatImagesOnHover.description"),
			type: "toggle",
			categoryId,
			tags: ["Show Images on Hover"],
			dependsOn: { key: "chatImagesEnabled" },
		},
		{
			id: "chatImagesSize",
			title: t("settings.chatImagesSize.title"),
			description: t("settings.chatImagesSize.description"),
			type: "number",
			categoryId,
			tags: ["Chat Image Size"],
			min: 1,
			step: 1,
			unit: "MB",
			dependsOn: { key: "chatImagesEnabled" },
		},
		{
			id: "trustedImageSites",
			title: t("settings.trustedImageSites.title"),
			description: t("settings.trustedImageSites.description"),
			type: "text",
			foldLabel: (open) =>
				open
					? t("settings.trustedImageSites.hide")
					: t("settings.trustedImageSites.show", { count: settingsCache.getGlobal().trustedImageSites.length }),
			categoryId,
			content: () =>
				h(TrustedImageSites, {
					initialSites: settingsCache.getGlobal().trustedImageSites,
					onChange: (sites) => settingsCache.updateGlobal({ trustedImageSites: sites }),
				}),
			dependsOn: { key: "chatImagesEnabled" },
		},
	];
}

export function chatMessageGroupingSetting<T>(categoryId: string): SettingDefinition<T> {
	return {
		id: "chatMessageGroupingEnabled",
		title: t("settings.messageGrouping.title"),
		description: t("settings.messageGrouping.description"),
		type: "toggle",
		categoryId,
		section: t(SETTING_SECTION.MESSAGES),
		tags: ["Group Consecutive Messages", "Compact chat"],
	};
}

export function cosmeticsSettings<T>(categoryId: string): SettingDefinition<T>[] {
	return [
		{
			id: "chatBadgesEnabled",
			title: t("settings.chatBadges.title"),
			description: t("settings.chatBadges.description"),
			type: "toggle",
			categoryId,
			section: t(SETTING_SECTION.COSMETICS),
			tags: ["Enable Chat Badges"],
		},
		{
			id: "chatNicknameCustomizationEnabled",
			title: t("settings.customNicknames.title"),
			description: t("settings.customNicknames.description"),
			type: "toggle",
			categoryId,
			section: t(SETTING_SECTION.COSMETICS),
			tags: ["Enable Nickname Customization"],
		},
		{
			id: "loadAdditionalFonts",
			title: t("settings.nicknameFonts.title"),
			description: t("settings.nicknameFonts.description"),
			type: "toggle",
			categoryId,
			tags: ["Additional fonts", "Enable Loading Additional Fonts"],
			dependsOn: { key: "chatNicknameCustomizationEnabled" },
			requiresRefreshToDisable: true,
		},
	];
}

export function quickAccessLinksSetting<T>(categoryId: string, defaultValue: QuickAccessLink[]): SettingDefinition<T> {
	return {
		id: "quickAccessLinks",
		title: t("settings.quickAccessLinks.title"),
		description: t("settings.quickAccessLinks.description"),
		hint: t("settings.quickAccessLinks.hint"),
		type: "array",
		categoryId,
		arrayItemFields: [
			{ name: "title", placeholder: t("settings.quickAccessLinks.namePlaceholder"), width: "narrow" },
			{ name: "url", placeholder: "https://example.com/%username%", validate: "url" },
		],
		confirmOnRemove: true,
		reorderable: true,
		defaultValue,
		variables: ["%username%"],
		addLabel: t("settings.quickAccessLinks.addButton"),
		emptyLabel: t("settings.quickAccessLinks.empty"),
		removeLabel: t("settings.quickAccessLinks.removeButton"),
		removeTitle: t("settings.quickAccessLinks.removeTitle"),
		removeMessage: (itemTitle) => t("settings.quickAccessLinks.removeMessage", { title: itemTitle }),
		resetTitle: t("settings.quickAccessLinks.resetTitle"),
	};
}

export function latencySettings<T>(
	categoryId: string,
	options: { reducerHint?: string; thresholdStep: number },
): SettingDefinition<T>[] {
	return [
		{
			id: "streamLatencyEnabled",
			title: t("settings.streamDelay.title"),
			description: t("settings.streamDelay.description"),
			type: "toggle",
			categoryId,
			tags: ["Enable Stream Latency"],
			requiresRefreshToDisable: true,
		},
		{
			id: "streamLatencyReducerEnabled",
			title: t("settings.latencyReducer.title"),
			description: t("settings.latencyReducer.description"),
			hint: options.reducerHint,
			type: "toggle",
			categoryId,
			tags: ["Enable Stream Latency Reducer"],
			requiresRefreshToDisable: true,
		},
		{
			id: "streamLatencyReducerRate",
			title: t("settings.latencyReducerSpeed.title"),
			description: t("settings.latencyReducerSpeed.description"),
			type: "pair",
			keys: ["streamLatencyReducerMinRate", "streamLatencyReducerMaxRate"] as PairSettingDefinition<T>["keys"],
			categoryId,
			tags: ["Minimum Playback Rate", "Maximum Playback Rate"],
			dependsOn: { key: "streamLatencyReducerEnabled" },
			min: 1,
			max: 2,
			step: 0.01,
			unit: "×",
			orderError: t("settings.latencyReducerSpeed.orderError"),
		},
		{
			id: "streamLatencyReducerThreshold",
			title: t("settings.latencyReducerThreshold.title"),
			description: t("settings.latencyReducerThreshold.description"),
			type: "pair",
			keys: [
				"streamLatencyReducerMinThreshold",
				"streamLatencyReducerMaxThreshold",
			] as PairSettingDefinition<T>["keys"],
			categoryId,
			tags: ["Minimum Latency Threshold", "Maximum Latency Threshold"],
			dependsOn: { key: "streamLatencyReducerEnabled" },
			min: 0,
			step: options.thresholdStep,
			unit: t("settings.latencyReducerThreshold.secondsUnit"),
			orderError: t("settings.latencyReducerThreshold.orderError"),
		},
	];
}

export function followsSettings<T>(categoryId: string, openConfirmation?: () => void): SettingDefinition<T>[] {
	return [
		{
			id: "crossPlatformFollowsSyncEnabled",
			title: t("settings.followsSync.title"),
			description: t("settings.followsSync.description"),
			hint: t("settings.followsSync.hint"),
			type: "toggle",
			categoryId,
			confirmOnEnable: true,
			openConfirmation,
			confirmationTitle: t("settings.followsSync.confirmTitle"),
			confirmationMessage: t("settings.followsSync.confirmMessage"),
			confirmationFacts: [
				{
					term: t("settings.followsSync.usesTerm"),
					detail: t("settings.followsSync.usesDetail"),
				},
				{
					term: t("settings.followsSync.purposeTerm"),
					detail: t("settings.followsSync.purposeDetail"),
				},
				{
					term: t("settings.followsSync.storageTerm"),
					detail: t("settings.followsSync.storageDetail"),
				},
				{ term: t("settings.followsSync.sharingTerm"), detail: t("settings.followsSync.sharingDetail") },
				{
					term: t("settings.followsSync.removalTerm"),
					detail: t("settings.followsSync.removalDetail"),
				},
			],
			confirmationNote: t("settings.followsSync.confirmNote"),
			confirmText: t("settings.followsSync.confirmButton"),
		},
		{
			id: "crossPlatformFollowsDisplayEnabled",
			title: t("settings.mergedFollows.title"),
			description: t("settings.mergedFollows.description"),
			hint: t("settings.mergedFollows.pinHint"),
			type: "toggle",
			categoryId,
			dependsOn: { key: "crossPlatformFollowsSyncEnabled" },
		},
		{
			id: "followsDisplayPlatform",
			title: t("settings.mergedFollowsSite.title"),
			description: t("settings.mergedFollowsSite.description"),
			type: "select",
			categoryId,
			dependsOn: { key: "crossPlatformFollowsDisplayEnabled" },
			options: [
				{ value: "both", label: t("settings.mergedFollowsSite.optionBoth") },
				{ value: "twitch", label: "Twitch" },
				{ value: "kick", label: "Kick" },
			],
		},
		{
			id: "followsHomeEnabled",
			title: t("settings.followsHome.title"),
			description: t("settings.followsHome.description"),
			hint: t("settings.followsHome.hint"),
			type: "toggle",
			categoryId,
			dependsOn: { key: "crossPlatformFollowsSyncEnabled" },
		},
	];
}
