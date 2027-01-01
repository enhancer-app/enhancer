import type { XayoWatchtimePeriod } from "$types/apis/enhancer.apis.ts";
import type { RealVideoTimeDateMode } from "$types/shared/components/real-video-time.component.types.ts";
import type { QuickAccessLink } from "$types/shared/components/settings.component.types.ts";

export type TwitchSettings = {
	chatImagesEnabled: boolean;
	chatImagesOnHover: boolean;
	chatImagesSize: number;
	chatHideGiphyMessages: boolean;
	chatGiphyMessageMode: "hide" | "link";
	chatBadgesEnabled: boolean;
	chatNicknameCustomizationEnabled: boolean;
	loadAdditionalFonts: boolean;
	chatMessageMenuEnabled: boolean;
	chatMessageMenuUseAddInsteadOfSet: boolean;
	chatMentionSoundEnabled: boolean;
	chatMessageGroupingEnabled: boolean;
	chatJoinLeaveEnabled: boolean;
	chatJoinLeaveShowLeaves: boolean;
	chatJoinLeaveShowNames: boolean;
	emoteBarEnabled: boolean;
	emoteBarSendOnClick: boolean;
	/**
	 * @deprecated Use chatMentionSoundFile instead. This field is kept for backward compatibility only.
	 */
	chatMentionSoundSource: string;
	chatMentionSoundFile: string;
	chatMentionSoundFileName: string;
	chatMentionSoundVolume: number;
	quickAccessLinks: QuickAccessLink[];
	pinnedStreamers: string[];
	streamLatencyEnabled: boolean;
	streamLatencyReducerEnabled: boolean;
	streamLatencyReducerMinRate: number;
	streamLatencyReducerMaxRate: number;
	streamLatencyReducerMinThreshold: number;
	streamLatencyReducerMaxThreshold: number;
	realVideoTimeEnabled: boolean;
	realVideoTimeFormat12h: boolean;
	realVideoTimeDateMode: RealVideoTimeDateMode;
	xayoWatchtimeEnabled: boolean;
	xayoWatchtimePeriod: XayoWatchtimePeriod;
	channelSection: boolean;
	chattersEnabled: boolean;
	performancePatchesEnabled: boolean;
	hideStories: boolean;
	sidebarNotInterestedEnabled: boolean;
	followingHoverPreviewEnabled: boolean;
};

export type TwitchSettingsEvents = {
	[K in keyof TwitchSettings as `twitch:settings:${K & string}`]: (value: TwitchSettings[K]) => void | Promise<void>;
};
