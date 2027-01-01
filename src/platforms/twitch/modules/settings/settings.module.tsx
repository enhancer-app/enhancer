import {
	ACCOUNT_CATEGORY_ID,
	createAccountCategories,
	createAccountIdentity,
	createAccountSettings,
	createCosmeticsLink,
	createDeveloperCategories,
	createDeveloperSettings,
} from "$shared/module/helpers/enhancer-account-settings.tsx";
import { ChangelogNotifier } from "$shared/changelog/changelog.notifier.ts";
import { t } from "$shared/i18n/i18n.ts";
import { createChangelogSettings } from "$shared/module/helpers/changelog-settings.tsx";
import { languageSetting } from "$shared/module/helpers/language-settings.ts";
import { createOnboardingSettings } from "$shared/module/helpers/onboarding-settings.tsx";
import { OnboardingNotifier } from "$shared/onboarding/onboarding.notifier.ts";
import { ExportImportComponent } from "$shared/components/export-import/export-import.component.tsx";
import { EnhancerAboutComponent } from "$shared/components/settings/about.component.tsx";
import { WatchtimeListComponent } from "$shared/components/watchtime-list/watchtime-list.component.tsx";
import {
	SETTING_SECTION,
	watchtimePeriodOptions,
	channelSectionSetting,
	cosmeticsSettings,
	chatImagesSettings,
	chatMessageGroupingSetting,
	followsSettings,
	latencySettings,
	performancePatchesSetting,
	pinnedStreamersSetting,
	quickAccessLinksSetting,
	realVideoTimeSettings,
} from "$shared/module/helpers/common-setting-definitions.ts";
import { SettingsHelper } from "$shared/module/helpers/settings.helper.tsx";
import { TWITCH_DEFAULT_SETTINGS } from "$twitch/twitch.constants.ts";
import TwitchModule from "$twitch/twitch.module.ts";
import type { TwitchSettings } from "$types/platforms/twitch/twitch.settings.types.ts";
import type { SettingCategory, SettingDefinition } from "$types/shared/components/settings.component.types.ts";
import type { TwitchModuleConfig } from "$types/shared/module/module.types.ts";

const CATEGORY = {
	GENERAL: "general",
	CHAT: "chat",
	EMOTES: "emotes",
	FOLLOWS: "follows",
	CHANNEL: "channel",
	LATENCY: "latency",
	EXPERIMENTAL: "experimental",
	DATA: "data",
	ABOUT: "about",
} as const;

export default class SettingsModule extends TwitchModule {
	config: TwitchModuleConfig = {
		name: "settings",
		appliers: [
			{
				type: "event",
				event: "extension:start",
				callback: this.run.bind(this),
				key: "settings",
			},
			{
				type: "event",
				event: "extension:settings-open",
				callback: () => this.openSettings(),
				key: "settings-open",
			},
			{
				type: "event",
				event: "extension:settings-refresh",
				callback: () => this.loadSettings(),
				key: "settings-refresh",
			},
		],
	};

	private settingsHelper: SettingsHelper<TwitchSettings> | null = null;
	private SETTINGS_CATEGORIES: SettingCategory[] = [];
	private SETTING_DEFINITIONS: SettingDefinition<TwitchSettings>[] = [];
	private openSettingsFn: (() => void) | null = null;
	private previewAudio: HTMLAudioElement | null = null;

	async initialize() {
		this.settingsHelper = new SettingsHelper<TwitchSettings>(
			"twitch",
			this.settingsCache(),
			this.workerService(),
			this.emitter,
			this.logger,
			this.commonUtils(),
		);

		const workerService = this.workerService();
		this.SETTINGS_CATEGORIES = [
			{ id: CATEGORY.GENERAL, title: t("settings.category.general"), order: 0 },
			{ id: CATEGORY.CHAT, title: t("settings.category.chat"), order: 1 },
			{ id: CATEGORY.EMOTES, title: t("settings.category.emotes"), order: 2 },
			{ id: CATEGORY.FOLLOWS, title: t("settings.category.follows"), order: 3 },
			{ id: CATEGORY.CHANNEL, title: t("settings.category.channel"), order: 4 },
			{ id: CATEGORY.LATENCY, title: t("settings.category.latency"), order: 5 },
			{ id: CATEGORY.EXPERIMENTAL, title: t("settings.category.experimental"), order: 6 },
			{ id: CATEGORY.DATA, title: t("settings.category.data"), order: 7, placement: "utility" },
			{ id: CATEGORY.ABOUT, title: t("settings.category.about"), order: 8, placement: "utility" },
			...createDeveloperCategories(9),
			...createAccountCategories(10),
		];

		const enhancerLogo = await this.commonUtils().getAssetFile(this.workerService(), "enhancer/logo.svg");
		const enhancerMark = await this.commonUtils().getAssetFile(this.workerService(), "enhancer/logo-mark.svg");

		this.SETTING_DEFINITIONS = [
			languageSetting(CATEGORY.GENERAL),
			...createAccountSettings("twitch", enhancerLogo),
			{
				id: "chattersEnabled",
				title: t("settings.chatters.title"),
				description: t("settings.chatters.description"),
				type: "toggle",
				categoryId: CATEGORY.GENERAL,
				section: t(SETTING_SECTION.STREAM),
				tags: ["Enable Chatters Counter"],
				requiresRefreshToDisable: true,
			},
			...realVideoTimeSettings(CATEGORY.GENERAL),
			pinnedStreamersSetting(CATEGORY.GENERAL),
			{
				id: "hideStories",
				title: t("settings.hideStories.title"),
				description: t("settings.hideStories.description"),
				type: "toggle",
				categoryId: CATEGORY.GENERAL,
				section: t(SETTING_SECTION.SIDEBAR),
			},
			{
				id: "sidebarNotInterestedEnabled",
				title: t("settings.sidebarNotInterested.title"),
				description: t("settings.sidebarNotInterested.description"),
				hint: t("settings.sidebarNotInterested.hint"),
				type: "toggle",
				categoryId: CATEGORY.GENERAL,
				section: t(SETTING_SECTION.SIDEBAR),
				tags: ["Hide recommended channels", "Right-click menu"],
			},
			channelSectionSetting(CATEGORY.GENERAL),
			{
				id: "xayoWatchtimeEnabled",
				title: t("settings.xayoWatchtime.twitchTitle"),
				description: t("settings.xayoWatchtime.twitchDescription"),
				hint: t("settings.xayoWatchtime.hint"),
				type: "toggle",
				categoryId: CATEGORY.GENERAL,
				section: t(SETTING_SECTION.CHANNEL),
				tags: ["Enabled Usercard Watchtime", "xayo"],
				requiresRefreshToDisable: true,
			},
			{
				id: "xayoWatchtimePeriod",
				title: t("settings.xayoWatchtimePeriod.title"),
				description: t("settings.xayoWatchtimePeriod.twitchDescription"),
				type: "select",
				categoryId: CATEGORY.GENERAL,
				tags: ["Xayo Watchtime Period"],
				dependsOn: { key: "xayoWatchtimeEnabled" },
				options: watchtimePeriodOptions(),
			},
			performancePatchesSetting(CATEGORY.EXPERIMENTAL, t("settings.performancePatches.twitchDescription")),
			...chatImagesSettings(CATEGORY.CHAT, this.settingsCache()),
			chatMessageGroupingSetting(CATEGORY.CHAT),
			{
				id: "chatJoinLeaveEnabled",
				title: t("settings.joinLeave.title"),
				description: t("settings.joinLeave.description"),
				hint: t("settings.joinLeave.hint"),
				type: "toggle",
				categoryId: CATEGORY.CHAT,
				section: t(SETTING_SECTION.MESSAGES),
				tags: ["Chat Join Leave", "Joins", "Parts"],
			},
			{
				id: "chatJoinLeaveDisplay",
				title: t("settings.joinLeaveDisplay.title"),
				description: t("settings.joinLeaveDisplay.description"),
				type: "choice",
				categoryId: CATEGORY.CHAT,
				dependsOn: { key: "chatJoinLeaveEnabled" },
				options: [
					{ label: t("settings.joinLeaveDisplay.optionCounts"), value: { chatJoinLeaveShowNames: false } },
					{ label: t("settings.joinLeaveDisplay.optionNames"), value: { chatJoinLeaveShowNames: true } },
				],
			},
			{
				id: "chatJoinLeaveShowLeaves",
				title: t("settings.joinLeaveShowLeaves.title"),
				description: t("settings.joinLeaveShowLeaves.description"),
				type: "toggle",
				categoryId: CATEGORY.CHAT,
				dependsOn: { key: "chatJoinLeaveEnabled" },
			},
			{
				id: "chatMessageMenuEnabled",
				title: t("settings.messageMenu.title"),
				description: t("settings.messageMenu.description"),
				type: "toggle",
				categoryId: CATEGORY.CHAT,
				section: t(SETTING_SECTION.MESSAGES),
				tags: ["Enable Chat Message Menu"],
			},
			{
				id: "chatMessageMenuUseAddInsteadOfSet",
				title: t("settings.messageMenuAppend.title"),
				description: t("settings.messageMenuAppend.description"),
				type: "toggle",
				categoryId: CATEGORY.CHAT,
				tags: ["Appending Content via Chat Message Menu"],
				dependsOn: { key: "chatMessageMenuEnabled" },
			},
			{
				id: "chatGiphyMessages",
				title: t("settings.giphyMessages.title"),
				description: t("settings.giphyMessages.description"),
				hint: t("settings.giphyMessages.hint"),
				type: "choice",
				categoryId: CATEGORY.CHAT,
				section: t(SETTING_SECTION.MESSAGES),
				tags: ["Filter Giphy Messages", "Giphy Message Behavior", "gif"],
				options: [
					{ label: t("settings.giphyMessages.optionShow"), value: { chatHideGiphyMessages: false } },
					{
						label: t("settings.giphyMessages.optionHide"),
						value: { chatHideGiphyMessages: true, chatGiphyMessageMode: "hide" },
					},
					{
						label: t("settings.giphyMessages.optionAsLink"),
						value: { chatHideGiphyMessages: true, chatGiphyMessageMode: "link" },
					},
				],
			},
			...cosmeticsSettings(CATEGORY.CHAT),
			...createCosmeticsLink(CATEGORY.CHAT),
			{
				id: "chatMentionSoundEnabled",
				title: t("settings.mentionSound.title"),
				description: t("settings.mentionSound.description"),
				type: "toggle",
				categoryId: CATEGORY.CHAT,
				section: t(SETTING_SECTION.NOTIFICATIONS),
				tags: ["Enable Chat Mention Sound"],
			},
			{
				id: "chatMentionSoundFile",
				title: t("settings.mentionSoundFile.title"),
				description: t("settings.mentionSoundFile.description"),
				type: "file",
				categoryId: CATEGORY.CHAT,
				tags: ["Custom Mention Sound File"],
				validTypes: ["audio/mpeg", "audio/mp3", "audio/ogg", "audio/wav", "audio/webm", "audio/aac", "audio/flac"],
				fileNameKey: "chatMentionSoundFileName",
				uploadedLabel: t("settings.mentionSoundFile.uploadedFile"),
				dependsOn: { key: "chatMentionSoundEnabled" },
			},
			{
				id: "chatMentionSoundVolume",
				title: t("settings.mentionSoundVolume.title"),
				description: t("settings.mentionSoundVolume.description"),
				type: "number",
				min: 0,
				max: 100,
				step: 1,
				unit: "%",
				slider: true,
				onPreview: (settings) => void this.previewMentionSound(settings),
				previewLabel: t("settings.mentionSoundVolume.previewButton"),
				categoryId: CATEGORY.CHAT,
				tags: ["Mention Sound Volume"],
				dependsOn: { key: "chatMentionSoundEnabled" },
			},
			quickAccessLinksSetting(CATEGORY.CHANNEL, TWITCH_DEFAULT_SETTINGS.quickAccessLinks),
			...latencySettings(CATEGORY.LATENCY, {
				reducerHint: t("settings.latencyReducer.twitchHint"),
				thresholdStep: 1,
			}),
			...followsSettings(CATEGORY.FOLLOWS, () => void this.workerService().send("openFollowsConsent", {})),
			{
				id: "followingHoverPreviewEnabled",
				title: t("settings.followingHoverPreview.title"),
				description: t("settings.followingHoverPreview.description"),
				hint: t("settings.followingHoverPreview.hint"),
				type: "toggle",
				categoryId: CATEGORY.FOLLOWS,
				tags: ["Hover preview", "Live thumbnails", "Video preview"],
			},
			{
				id: "emoteBarEnabled",
				title: t("settings.emoteBar.title"),
				description: t("settings.emoteBar.description"),
				hint: t("settings.emoteBar.hint"),
				type: "toggle",
				categoryId: CATEGORY.EMOTES,
				tags: ["Enable Emote Bar"],
				requiresRefreshToDisable: true,
			},
			{
				id: "emoteBarSendOnClick",
				title: t("settings.emoteBarSendOnClick.title"),
				description: t("settings.emoteBarSendOnClick.description"),
				hint: t("settings.emoteBarSendOnClick.hint"),
				type: "toggle",
				categoryId: CATEGORY.EMOTES,
				tags: ["veniakk"],
				dependsOn: { key: "emoteBarEnabled" },
			},
			{
				id: "watchtime-list",
				title: t("settings.watchtimeList.title"),
				description: t("settings.watchtimeList.description"),
				type: "text",
				categoryId: CATEGORY.DATA,
				content: () => {
					return <WatchtimeListComponent platform="twitch" workerService={workerService} emitter={this.emitter} />;
				},
				hideInfo: true,
			},
			{
				id: "export-import",
				title: t("settings.backup.title"),
				description: t("settings.backup.description"),
				type: "text",
				categoryId: CATEGORY.DATA,
				tags: ["Export/Import Data"],
				content: () => {
					return <ExportImportComponent platform="twitch" workerService={workerService} emitter={this.emitter} />;
				},
				hideInfo: true,
			},
			{
				id: "about",
				title: t("settings.about.title"),
				description: t("settings.about.description"),
				type: "text",
				categoryId: CATEGORY.ABOUT,
				content: () => {
					return <EnhancerAboutComponent logoUrl={enhancerMark} platform="twitch" workerService={workerService} />;
				},
				hideInfo: true,
			},
			...createChangelogSettings<TwitchSettings>(
				CATEGORY.ABOUT,
				ChangelogNotifier.for(workerService, this.settingsCache(), this.emitter),
			),
			...createOnboardingSettings<TwitchSettings>(
				CATEGORY.ABOUT,
				OnboardingNotifier.for(workerService, this.settingsCache(), this.emitter),
			),
			...createDeveloperSettings<TwitchSettings>(CATEGORY.ABOUT),
		];
	}

	private async previewMentionSound(settings: TwitchSettings) {
		const file = settings.chatMentionSoundFile;
		const legacyUrl = settings.chatMentionSoundSource;
		const source = file?.startsWith("data:")
			? file
			: legacyUrl && legacyUrl.length > 3 && this.commonUtils().isValidUrl(legacyUrl)
				? legacyUrl
				: await this.commonUtils().getAssetFile(this.workerService(), "modules/mention-sound.ogg", "");
		if (!source) return;
		this.previewAudio?.pause();
		this.previewAudio = new Audio(source);
		this.previewAudio.volume = (settings.chatMentionSoundVolume ?? 50) / 100;
		this.previewAudio.play().catch((error) => this.logger.warn("Failed to preview mention sound:", error));
	}

	private async run() {
		if (!this.settingsHelper) return;
		const settings = this.settingsHelper.loadSettings(TWITCH_DEFAULT_SETTINGS);
		const result = await this.settingsHelper.createSettingsContainer({
			defaults: settings,
			categories: this.SETTINGS_CATEGORIES,
			definitions: this.SETTING_DEFINITIONS,
			eventPrefix: "twitch:settings:",
			identity: createAccountIdentity(this.workerService(), "twitch"),
			identityCategoryId: ACCOUNT_CATEGORY_ID,
		});
		this.openSettingsFn = result.openSettings;
	}

	private loadSettings() {
		if (!this.settingsHelper) return;
		this.settingsHelper.loadSettings(TWITCH_DEFAULT_SETTINGS);
	}
	private openSettings() {
		this.openSettingsFn?.();
	}
}
