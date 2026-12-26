import { ChatMessageGroupingHelper } from "$shared/module/helpers/chat-message-grouping.helper.ts";
import ChatModule from "$twitch/modules/chat/chat.module.tsx";
import TwitchModule from "$twitch/twitch.module.ts";
import type { TwitchChatMessageEvent } from "$types/platforms/twitch/twitch.events.types.ts";
import type {
	ChatMessageGroupingData,
	ChatMessageGroupingSelectors,
} from "$types/shared/module/chat-message-grouping.types.ts";
import type { TwitchModuleConfig } from "$types/shared/module/module.types.ts";

export default class ChatMessageGroupingModule extends TwitchModule {
	private static readonly LIST_SELECTOR = `${ChatModule.TWITCHTV_CHAT_SELECTOR}, ${ChatModule.SEVENTV_CHAT_SELECTOR}`;
	private static readonly NOTICE_SELECTOR = "[data-test-selector='user-notice-line'], .chat-line--inline";
	private static readonly SEVENTV_NOTICE_SELECTOR = ".message-part";
	private static readonly SELECTORS: ChatMessageGroupingSelectors = {
		header: [
			".chat-line__timestamp",
			".chat-line__username-container",
			".chat-line__message--badges",
			".chat-line__username",
			".seventv-chat-message-timestamp",
			".seventv-chat-user",
		],
		separator: [
			".chat-line__username-container + span[aria-hidden='true']",
			".chat-line__username + span[aria-hidden='true']",
			".chat-line__message-container > .chat-line__username + span",
			".seventv-chat-user + span",
		],
		body: [
			"[data-a-target='chat-line-message-body']",
			"[data-a-target='chat-deleted-message-placeholder']",
			".chat-line__message > .message",
			".chat-line__message-container > .message",
			".chat-line__message > .chat-line__message--deleted",
			".chat-line__message-container > .chat-line__message--deleted",
			".seventv-chat-message-body",
		],
		line: [".chat-line__message", ".seventv-chat-message-background"],
	};

	private readonly helper = new ChatMessageGroupingHelper(ChatMessageGroupingModule.SELECTORS, this.group.bind(this));
	private scrollFrame: number | undefined;

	readonly config: TwitchModuleConfig = {
		name: "chat-message-grouping",
		appliers: [
			{
				type: "event",
				key: "chat-message-grouping",
				event: "twitch:chatMessage",
				callback: this.handleMessage.bind(this),
			},
			{
				type: "event",
				key: "chat-message-grouping-setting",
				event: "twitch:settings:chatMessageGroupingEnabled",
				callback: (enabled: boolean) => this.helper.setEnabled(enabled),
			},
			{
				type: "event",
				key: "chat-message-grouping-refresh",
				event: "extension:settings-refresh",
				callback: () => this.helper.setEnabled(this.settings().chatMessageGroupingEnabled),
			},
		],
	};

	initialize() {
		this.helper.setEnabled(this.settings().chatMessageGroupingEnabled);
	}

	private handleMessage({ element, message }: TwitchChatMessageEvent) {
		this.helper.trackMessage(element, {
			author: message.user?.userID,
			canGroup: !message.reply && !message.isFirstMsg,
		});
	}

	private group(element: Element, { author, canGroup }: ChatMessageGroupingData) {
		const row = this.findRow(element);
		if (!row) return;
		if (this.isNotice(element)) this.helper.unmarkRow(row);
		else this.helper.markRow(row, author, canGroup);
		this.helper.updateRow(row, row.previousElementSibling);
		this.helper.updateRow(row.nextElementSibling, row);
		this.keepChatAtBottom(row.parentElement);
	}

	private keepChatAtBottom(messageList: Element | null) {
		if (this.scrollFrame !== undefined) return;
		this.scrollFrame = requestAnimationFrame(() => {
			this.scrollFrame = undefined;
			this.twitchUtils().getChatScroller(messageList)?.maybeScrollToBottom();
		});
	}

	private isNotice(element: Element) {
		return (
			!!element.closest(ChatMessageGroupingModule.NOTICE_SELECTOR) ||
			!!element.querySelector(ChatMessageGroupingModule.SEVENTV_NOTICE_SELECTOR)
		);
	}

	private findRow(element: Element): Element | null {
		let row = element;
		while (row.parentElement) {
			if (row.parentElement.matches(ChatMessageGroupingModule.LIST_SELECTOR)) return row;
			row = row.parentElement;
		}
		return null;
	}
}
