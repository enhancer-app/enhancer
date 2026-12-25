import { KICK_DEFAULT_SETTINGS } from "$kick/kick.constants.ts";
import KickModule from "$kick/kick.module.ts";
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
import type { KickSettings } from "$types/platforms/kick/kick.settings.types.ts";
import type { SettingCategory, SettingDefinition } from "$types/shared/components/settings.component.types.ts";
import type { KickModuleConfig } from "$types/shared/module/module.types.ts";
import type { Signal } from "@preact/signals";

const CATEGORY = {
	GENERAL: "general",
	CHAT: "chat",
	FOLLOWS: "follows",
	CHANNEL: "channel",
	PLAYER: "player",
	LATENCY: "latency",
	EXPERIMENTAL: "experimental",
	DATA: "data",
	ABOUT: "about",
} as const;

export default class SettingsModule extends KickModule {
	config: KickModuleConfig = {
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
			{
				type: "event",
				event: "kick:settings:_disableExtensionOnDashboard",
				callback: (value: boolean) => {
					if (value) {
						document.cookie = "_enhancer_disable_dashboard=true; domain=.kick.com; path=/; max-age=315360000";
					} else {
						document.cookie = "_enhancer_disable_dashboard=; domain=.kick.com; path=/; max-age=0";
					}
				},
				key: "_disableExtensionOnDashboard",
			},
		],
	};

	private settingsHelper: SettingsHelper<KickSettings> | null = null;
	private SETTINGS_CATEGORIES: SettingCategory[] = [];
	private SETTING_DEFINITIONS: SettingDefinition<KickSettings>[] = [];
	private settingsSignal: Signal<KickSettings> | null = null;
	private openSettingsFn: (() => void) | null = null;

	async initialize() {
		this.settingsHelper = new SettingsHelper<KickSettings>(
			"kick",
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
			{ id: CATEGORY.FOLLOWS, title: t("settings.category.follows"), order: 2 },
			{ id: CATEGORY.CHANNEL, title: t("settings.category.channel"), order: 3 },
			{ id: CATEGORY.PLAYER, title: t("settings.category.player"), order: 4 },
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
			...createAccountSettings("kick", enhancerLogo),
			...realVideoTimeSettings(CATEGORY.GENERAL),
			pinnedStreamersSetting(CATEGORY.GENERAL),
			channelSectionSetting(CATEGORY.GENERAL),
			{
				id: "xayoWatchtimeEnabled",
				title: t("settings.xayoWatchtime.kickTitle"),
				description: t("settings.xayoWatchtime.kickDescription"),
				type: "toggle",
				categoryId: CATEGORY.GENERAL,
				section: t(SETTING_SECTION.CHANNEL),
				tags: ["Enable Usercard Watchtime", "xayo"],
				requiresRefreshToDisable: true,
			},
			{
				id: "xayoWatchtimePeriod",
				title: t("settings.xayoWatchtimePeriod.title"),
				description: t("settings.xayoWatchtimePeriod.kickDescription"),
				type: "select",
				categoryId: CATEGORY.GENERAL,
				tags: ["Xayo Watchtime Period"],
				dependsOn: { key: "xayoWatchtimeEnabled" },
				options: watchtimePeriodOptions(),
			},
			{
				id: "_disableExtensionOnDashboard",
				title: t("settings.disableOnDashboard.title"),
				description: t("settings.disableOnDashboard.description"),
				type: "toggle",
				categoryId: CATEGORY.GENERAL,
				section: t(SETTING_SECTION.ADVANCED),
				tags: ["Disable Enhancer on Dashboard"],
				requiresRefreshToDisable: true,
			},
			performancePatchesSetting(CATEGORY.EXPERIMENTAL, t("settings.performancePatches.kickDescription")),
			...chatImagesSettings(CATEGORY.CHAT),
			chatMessageGroupingSetting(CATEGORY.CHAT),
			{
				id: "messageMenuEnabled",
				title: t("settings.messageMenu.title"),
				description: t("settings.messageMenu.description"),
				type: "toggle",
				categoryId: CATEGORY.CHAT,
				section: t(SETTING_SECTION.MESSAGES),
				tags: ["Enable Chat Message Menu"],
			},
			...cosmeticsSettings(CATEGORY.CHAT),
			...createCosmeticsLink(CATEGORY.CHAT),
			quickAccessLinksSetting(CATEGORY.CHANNEL, KICK_DEFAULT_SETTINGS.quickAccessLinks),
			{
				id: "forceQualityEnabled",
				title: t("settings.forceQuality.title"),
				description: t("settings.forceQuality.description"),
				hint: t("settings.forceQuality.hint"),
				type: "toggle",
				categoryId: CATEGORY.PLAYER,
				requiresRefreshToDisable: true,
			},
			{
				id: "forceQualityPreferred",
				title: t("settings.preferredQuality.title"),
				description: t("settings.preferredQuality.description"),
				hint: t("settings.preferredQuality.hint"),
				type: "select",
				categoryId: CATEGORY.PLAYER,
				dependsOn: { key: "forceQualityEnabled" },
				options: [
					{ value: "highest", label: t("settings.preferredQuality.optionHighest") },
					{ value: "1080", label: "1080p" },
					{ value: "720", label: "720p" },
					{ value: "480", label: "480p" },
					{ value: "360", label: "360p" },
					{ value: "160", label: "160p" },
				],
			},
			...latencySettings(CATEGORY.LATENCY, { thresholdStep: 0.5 }),
			...followsSettings(CATEGORY.FOLLOWS, () => void this.workerService().send("openFollowsConsent", {})),
			{
				id: "watchtime-list",
				title: t("settings.watchtimeList.title"),
				description: t("settings.watchtimeList.description"),
				type: "text",
				categoryId: CATEGORY.DATA,
				content: () => {
					return <WatchtimeListComponent platform="kick" workerService={workerService} emitter={this.emitter} />;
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
					return <ExportImportComponent platform="kick" workerService={workerService} emitter={this.emitter} />;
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
					return <EnhancerAboutComponent logoUrl={enhancerMark} platform="kick" workerService={workerService} />;
				},
				hideInfo: true,
			},
			...createChangelogSettings<KickSettings>(
				CATEGORY.ABOUT,
				ChangelogNotifier.for(workerService, this.settingsCache(), this.emitter),
			),
			...createOnboardingSettings<KickSettings>(
				CATEGORY.ABOUT,
				OnboardingNotifier.for(workerService, this.settingsCache(), this.emitter),
			),
			...createDeveloperSettings<KickSettings>(CATEGORY.ABOUT),
		];
	}

	private async run() {
		if (!this.settingsHelper) return;
		const settings = this.settingsHelper.loadSettings(KICK_DEFAULT_SETTINGS);
		const result = await this.settingsHelper.createSettingsContainer({
			defaults: settings,
			categories: this.SETTINGS_CATEGORIES,
			definitions: this.SETTING_DEFINITIONS,
			eventPrefix: "kick:settings:",
			identity: createAccountIdentity(this.workerService(), "kick"),
			identityCategoryId: ACCOUNT_CATEGORY_ID,
		});
		this.settingsSignal = result.settingsSignal;
		this.openSettingsFn = result.openSettings;
	}

	private loadSettings() {
		if (!this.settingsHelper) return;
		this.settingsHelper.loadSettings(KICK_DEFAULT_SETTINGS);
	}

	private openSettings() {
		this.openSettingsFn?.();
	}
}
