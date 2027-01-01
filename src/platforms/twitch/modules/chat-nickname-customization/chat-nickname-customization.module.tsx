import { ChatNicknameCustomizationHelper } from "$shared/module/helpers/chat-nickname-customization.helper.ts";
import TwitchModule from "$twitch/twitch.module.ts";
import type { TwitchChatMessageEvent, TwitchVodMessageEvent } from "$types/platforms/twitch/twitch.events.types.ts";
import type { TwitchModuleConfig } from "$types/shared/module/module.types.ts";

export default class ChatNicknameCustomizationModule extends TwitchModule {
	private readonly chatNicknameCustomizationHelper = new ChatNicknameCustomizationHelper();

	config: TwitchModuleConfig = {
		name: "chat-nickname-customization",
		appliers: [
			{
				type: "event",
				key: "chat-nickname-customization",
				event: "twitch:chatMessage",
				callback: this.handleMessage.bind(this),
			},
			{
				type: "event",
				key: "vod-nickname",
				event: "twitch:vodMessage",
				callback: this.handleMessage.bind(this),
			},
		],
		enabled: () => this.settings().chatNicknameCustomizationEnabled,
	};

	private static DEFAULT_FONT = "var(--font-base)";

	initialize() {
		this.commonUtils().createGlobalStyle(ChatNicknameCustomizationHelper.GLOW_STYLES);
	}

	private handleMessage({ message, element, type }: TwitchChatMessageEvent | TwitchVodMessageEvent) {
		const enabled = this.isModuleEnabled();
		if (!enabled && type !== "VOD") return;
		const usernameElement =
			element.querySelector<HTMLElement>(".chat-author__display-name") ||
			element.querySelector<HTMLElement>(".seventv-chat-user-username");
		if (!usernameElement) return;

		const userCustomization = enabled ? this.enhancerApi().findUserForCurrentChannel(message.user.userID) : null;
		if (type === "VOD") this.chatNicknameCustomizationHelper.prepareVodName(usernameElement, userCustomization);
		if (!userCustomization) return;

		if (userCustomization.customNickname) {
			this.chatNicknameCustomizationHelper.applyNickname(
				usernameElement,
				userCustomization.customNickname,
				message.user.userDisplayName,
			);
			this.chatNicknameCustomizationHelper.applyRealName(
				usernameElement,
				message.user.userDisplayName,
				message.user.userLogin,
			);
		}

		if (userCustomization.hasGlow) {
			this.chatNicknameCustomizationHelper.applyGlowEffect(usernameElement, message.user.color);
		}
		if (userCustomization.customFont) {
			this.chatNicknameCustomizationHelper.applyCustomFont(
				usernameElement,
				userCustomization.customFont,
				ChatNicknameCustomizationModule.DEFAULT_FONT,
			);
		}
	}
}
