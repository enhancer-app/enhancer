import Platform from "$shared/platform/platform.ts";
import TwitchApi from "$twitch/apis/twitch.api.ts";
import AdditionalFontsModule from "$twitch/modules/additional-fonts/additional-fonts.module.tsx";
import ChatAttachmentsModule from "$twitch/modules/chat-attachments/chat-attachments.module.ts";
import ChatBadgesModule from "$twitch/modules/chat-badges/chat-badges.module.tsx";
import ChatJoinLeaveModule from "$twitch/modules/chat-join-leave/chat-join-leave.module.tsx";
import ChatMentionSoundModule from "$twitch/modules/chat-mention-sound/chat-mention-sound.module.tsx";
import ChatMessageGroupingModule from "$twitch/modules/chat-message-grouping/chat-message-grouping.module.ts";
import ChatMessageMenuModule from "$twitch/modules/chat-message-menu/chat-message-menu.module.tsx";
import MessageMenuModule from "$twitch/modules/chat-message-menu/message-menu.module.tsx";
import ChatNicknameCustomizationModule from "$twitch/modules/chat-nickname-customization/chat-nickname-customization.module.tsx";
import ChattersModule from "$twitch/modules/chatters/chatters.module.tsx";
import CrossPlatformFollowsSyncModule from "$twitch/modules/cross-platform-follows/cross-platform-follows-sync.module.ts";
import CrossPlatformFollowsModule from "$twitch/modules/cross-platform-follows/cross-platform-follows.module.tsx";
import SidebarChannelHoverModule from "$twitch/modules/cross-platform-follows/sidebar-channel-hover.module.tsx";
import EmoteBarModule from "$twitch/modules/emote-bar/emote-bar.module.tsx";
import FollowsHomeModule from "$twitch/modules/follows-home/follows-home.module.ts";
import LocalWatchtimeCounterModule from "$twitch/modules/local-watchtime-counter/local-watchtime-counter.module.tsx";
import NotInterestedModule from "$twitch/modules/not-interested/not-interested.module.tsx";
import PerformancePatchesModule from "$twitch/modules/performance-patches/performance-patches.module.ts";
import PinStreamerModule from "$twitch/modules/pin-streamer/pin-streamer.module.tsx";
import PinnedChannelsModule from "$twitch/modules/pinned-channels/pinned-channels.module.tsx";
import RealVideoTimeModule from "$twitch/modules/real-video-time/real-video-time.module.tsx";
import SettingsButtonModule from "$twitch/modules/settings-button/settings-button.module.tsx";
import SettingsModule from "$twitch/modules/settings/settings.module.tsx";
import WatchTimeModule from "$twitch/modules/watchtime/watchtime.module.tsx";
import type { TwitchEvents } from "$types/platforms/twitch/twitch.events.types.ts";
import type { TwitchSettings } from "$types/platforms/twitch/twitch.settings.types.ts";
import type { TwitchStorage } from "$types/platforms/twitch/twitch.storage.types.ts";
import ChannelSectionModule from "./modules/channel-section/channel-section.module.tsx";
import ChatCopyEmoteModule from "./modules/chat-copy-emote/chat-copy-emote.module.tsx";
import ChatHighlightUserModule from "./modules/chat-highlight-user/chat-highlight-user.module.tsx";
import ChatMessageHideGiphy from "./modules/chat-message-hide-giphy/chat-message-hide-giphy.module.tsx";
import ChatMessagePopupModule from "./modules/chat-message-popup/chat-message-popup.module.tsx";
import ChatModule from "./modules/chat/chat.module.tsx";
import ClipDownloadModule from "./modules/clip-download/clip-download.module.tsx";
import HideStoriesModule from "./modules/hide-stories/hide-stories.module.ts";
import StreamLatencyReducerModule from "./modules/stream-latency-reducer/stream-latency-reducer.module.tsx";
import StreamLatencyModule from "./modules/stream-latency/stream-latency.module.tsx";
import type TwitchModule from "./twitch.module.ts";
import TwitchUtils from "./twitch.utils.ts";

export default class TwitchPlatform extends Platform<TwitchModule, TwitchEvents, TwitchStorage, TwitchSettings> {
	constructor() {
		super({
			type: "twitch",
			ignoredMutationSelectors: [
				ChatModule.TWITCHTV_CHAT_SELECTOR,
				".seventv-chat-list",
				"#enhancer-cross-platform-follows",
				"#enhancer-follows-home",
			],
		});
	}

	protected readonly twitchUtils = new TwitchUtils(this.utilsRepository.reactUtils);
	protected readonly twitchApi = new TwitchApi();

	protected getModules(): TwitchModule[] {
		const dependencies = [
			this.emitter,
			this.storageRepository,
			this.settingsCache,
			this.utilsRepository,
			this.enhancerApi,
			this.workerApi,
			this.emotesApi,
			this.twitchUtils,
			this.twitchApi,
		] as const;
		return [
			new StreamLatencyModule(...dependencies),
			new StreamLatencyReducerModule(...dependencies),
			new ClipDownloadModule(...dependencies),
			new ChatModule(...dependencies),
			new ChatCopyEmoteModule(...dependencies),
			new ChatMessageHideGiphy(...dependencies),
			new ChatHighlightUserModule(...dependencies),
			new ChannelSectionModule(...dependencies),
			new ChatAttachmentsModule(...dependencies),
			new ChatBadgesModule(...dependencies),
			new PinStreamerModule(...dependencies),
			new PinnedChannelsModule(...dependencies),
			new ChattersModule(...dependencies),
			new HideStoriesModule(...dependencies),
			new NotInterestedModule(...dependencies),
			new WatchTimeModule(...dependencies),
			new ChatMessagePopupModule(...dependencies),
			new RealVideoTimeModule(...dependencies),
			new SettingsButtonModule(...dependencies),
			new LocalWatchtimeCounterModule(...dependencies),
			new PerformancePatchesModule(...dependencies),
			new SettingsModule(...dependencies),
			new ChatNicknameCustomizationModule(...dependencies),
			new MessageMenuModule(...dependencies),
			new ChatMessageMenuModule(...dependencies),
			new ChatMentionSoundModule(...dependencies),
			new ChatMessageGroupingModule(...dependencies),
			new ChatJoinLeaveModule(...dependencies),
			new EmoteBarModule(...dependencies),
			new AdditionalFontsModule(...dependencies),
			new CrossPlatformFollowsSyncModule(...dependencies),
			new CrossPlatformFollowsModule(...dependencies),
			new SidebarChannelHoverModule(...dependencies),
			new FollowsHomeModule(...dependencies),
		];
	}

	shouldStart(): boolean {
		return true;
	}
}
