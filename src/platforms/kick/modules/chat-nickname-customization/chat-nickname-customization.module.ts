import KickModule from "$kick/kick.module.ts";
import { ChatNicknameCustomizationHelper } from "$shared/module/helpers/chat-nickname-customization.helper.ts";
import type { KickChatMessageEvent } from "$types/platforms/kick/kick.events.types.ts";
import type { KickModuleConfig } from "$types/shared/module/module.types.ts";

export default class ChatNicknameCustomizationModule extends KickModule {
	private readonly chatNicknameCustomizationHelper = new ChatNicknameCustomizationHelper();

	config: KickModuleConfig = {
		name: "chat-nickname-customization",
		appliers: [
			{
				type: "event",
				key: "chat-nickname-customization",
				event: "kick:chatMessage",
				callback: this.handleMessage.bind(this),
			},
			{
				type: "event",
				key: "vod-nickname",
				event: "kick:vodCosmeticsRefresh",
				callback: (event) => this.handleMessage(event, true),
			},
		],
		enabled: () => this.settings().chatNicknameCustomizationEnabled,
	};

	private static DEFAULT_FONT = "Inter, Inter Fallback";

	initialize() {
		this.commonUtils().createGlobalStyle(ChatNicknameCustomizationHelper.GLOW_STYLES);
	}

	private handleMessage({ message, element }: KickChatMessageEvent, refresh = false) {
		const enabled = this.isModuleEnabled();
		if ((!enabled && !refresh) || !message.sender?.id) return;
		const userCustomization = enabled
			? this.enhancerApi().findUserForCurrentChannel(message.sender.id.toString())
			: null;
		if (!userCustomization && !refresh && !element.querySelector("[data-enhancer-username]")) return;
		const usernameElements = [
			...element.querySelectorAll<HTMLElement>(".ntv__chat-message__username"),
			...element.querySelectorAll<HTMLElement>('button[data-prevent-expand="true"]'),
		];
		if (usernameElements.length < 1) return;

		const vod = refresh || location.pathname.includes("/videos/");
		usernameElements.forEach((usernameElement) => {
			if (vod) this.chatNicknameCustomizationHelper.prepareVodName(usernameElement, userCustomization);
			if (!userCustomization) return;
			usernameElement.dataset.enhancerUsername = message.sender.slug.toLowerCase();
			if (userCustomization.customNickname) {
				this.chatNicknameCustomizationHelper.applyNickname(
					usernameElement,
					userCustomization.customNickname,
					message.sender.username,
				);
				this.chatNicknameCustomizationHelper.applyRealName(
					usernameElement,
					message.sender.username,
					message.sender.username,
				);
			}
			if (userCustomization.hasGlow) {
				this.chatNicknameCustomizationHelper.applyGlowEffect(usernameElement, message.sender.identity.color);
			}
			if (userCustomization.customFont) {
				this.chatNicknameCustomizationHelper.applyCustomFont(
					usernameElement,
					userCustomization.customFont,
					ChatNicknameCustomizationModule.DEFAULT_FONT,
				);
			}
		});
	}
}
