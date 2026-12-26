import { followsSettings } from "$shared/module/helpers/common-setting-definitions.ts";
import type { GlobalSettings } from "$types/shared/settings/global-settings.types.ts";
import type { WelcomeConfirmation, WelcomeFeature } from "$types/welcome/welcome.types.ts";

export const links = {
	twitch: "https://www.twitch.tv/",
	kick: "https://kick.com/",
};

export function followsSyncConfirmation(): WelcomeConfirmation | undefined {
	const followsSharing = followsSettings<GlobalSettings>("").find(
		(definition) => definition.id === "crossPlatformFollowsSyncEnabled",
	);
	return followsSharing?.type === "toggle" ? followsSharing : undefined;
}

export const features: WelcomeFeature[] = [
	{
		id: "follows",
		platforms: ["Twitch", "Kick"],
		setting: { scope: "global", key: "crossPlatformFollowsDisplayEnabled" },
		needsFollowsSync: true,
		titleKey: "welcome.follows.title",
		descriptionKey: "welcome.follows.description",
	},
	{
		id: "home",
		platforms: ["Twitch", "Kick"],
		setting: { scope: "global", key: "followsHomeEnabled" },
		needsFollowsSync: true,
		titleKey: "welcome.home.title",
		descriptionKey: "welcome.home.description",
	},
	{
		id: "attachments",
		platforms: ["Twitch", "Kick"],
		setting: { scope: "platform", key: "chatImagesEnabled", platforms: ["twitch", "kick"] },
		titleKey: "welcome.attachments.title",
		descriptionKey: "welcome.attachments.description",
		noteKey: "welcome.attachments.warning",
		warning: true,
	},
	{
		id: "latency",
		platforms: ["Twitch", "Kick"],
		setting: { scope: "platform", key: "streamLatencyReducerEnabled", platforms: ["twitch", "kick"] },
		titleKey: "welcome.latency.title",
		descriptionKey: "welcome.latency.description",
		noteKey: "welcome.latency.note",
	},
	{
		id: "emotebar",
		platforms: ["Twitch"],
		setting: { scope: "platform", key: "emoteBarEnabled", platforms: ["twitch"] },
		titleKey: "welcome.emoteBar.title",
		descriptionKey: "welcome.emoteBar.description",
	},
	{
		id: "grouping",
		platforms: ["Twitch", "Kick"],
		setting: { scope: "platform", key: "chatMessageGroupingEnabled", platforms: ["twitch", "kick"] },
		titleKey: "welcome.grouping.title",
		descriptionKey: "welcome.grouping.description",
	},
];
