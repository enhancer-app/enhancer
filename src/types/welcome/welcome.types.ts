import type { ToggleSettingDefinition } from "$types/shared/components/settings.component.types.ts";
import type { Language, TranslationKey } from "$types/shared/i18n/i18n.types.ts";
import type { GlobalSettings } from "$types/shared/settings/global-settings.types.ts";
import type { PlatformType } from "$types/shared/platform.types.ts";

export type WelcomePlatform = "Twitch" | "Kick";

export type WelcomeFeatureId = "follows" | "home" | "attachments" | "latency" | "emotebar" | "grouping";

export type WelcomeSetting =
	| { scope: "global"; key: keyof Pick<GlobalSettings, "crossPlatformFollowsDisplayEnabled" | "followsHomeEnabled"> }
	| {
			scope: "platform";
			key: "chatImagesEnabled" | "streamLatencyReducerEnabled" | "emoteBarEnabled" | "chatMessageGroupingEnabled";
			platforms: PlatformType[];
	  };

export type WelcomeConfirmation = Pick<
	ToggleSettingDefinition,
	"confirmationTitle" | "confirmationMessage" | "confirmText" | "confirmationFacts" | "confirmationNote"
>;

export type WelcomeFeature = {
	id: WelcomeFeatureId;
	platforms: WelcomePlatform[];
	setting: WelcomeSetting;
	needsFollowsSync?: boolean;
	titleKey: TranslationKey;
	descriptionKey: TranslationKey;
	noteKey?: TranslationKey;
	warning?: boolean;
};

export type WelcomeFeatureState = Partial<Record<WelcomeFeatureId, boolean>>;

export type WelcomeSettingsSnapshot = {
	state: WelcomeFeatureState;
	followsSync: boolean;
};

export type LocalizedFixtures<T> = Partial<Record<Language, T>> & { en: T };

export type WelcomeSceneFilter = "all" | PlatformType;
