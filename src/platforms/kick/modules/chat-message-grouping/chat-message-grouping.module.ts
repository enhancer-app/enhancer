import KickModule from "$kick/kick.module.ts";
import { ChatMessageGroupingHelper } from "$shared/module/helpers/chat-message-grouping.helper.ts";
import type { KickChatMessageEvent } from "$types/platforms/kick/kick.events.types.ts";
import type { ChatMessageGroupingSelectors } from "$types/shared/module/chat-message-grouping.types.ts";
import type { KickModuleConfig } from "$types/shared/module/module.types.ts";

export default class ChatMessageGroupingModule extends KickModule {
	private static readonly USERNAME_SELECTOR = "button[data-prevent-expand='true']";
	private static readonly HEADER_SELECTOR = `div:has(> div > ${ChatMessageGroupingModule.USERNAME_SELECTOR})`;
	private static readonly SELECTORS: ChatMessageGroupingSelectors = {
		header: [ChatMessageGroupingModule.HEADER_SELECTOR],
		separator: [`${ChatMessageGroupingModule.HEADER_SELECTOR} > div + span`],
		body: [`${ChatMessageGroupingModule.HEADER_SELECTOR} + span`],
		line: ["div[style*='padding-block']"],
	};

	private helper?: ChatMessageGroupingHelper;

	readonly config: KickModuleConfig = {
		name: "chat-message-grouping",
		appliers: [
			{
				type: "event",
				key: "chat-message-grouping",
				event: "kick:chatMessage",
				callback: this.handleMessage.bind(this),
			},
			{
				type: "event",
				key: "chat-message-grouping-setting",
				event: "kick:settings:chatMessageGroupingEnabled",
				callback: (enabled: boolean) => this.helper?.setEnabled(enabled),
			},
		],
	};

	initialize() {
		this.helper = new ChatMessageGroupingHelper(ChatMessageGroupingModule.SELECTORS);
		this.helper.setEnabled(this.settings().chatMessageGroupingEnabled);
	}

	private handleMessage({ element, message }: KickChatMessageEvent) {
		if (!this.helper || !element.parentElement || !element.hasAttribute("data-index")) return;
		this.helper.markRow(element, message.sender.id.toString(), message.type === "message");
		this.updateRows(this.helper, element.parentElement);
	}

	private updateRows(helper: ChatMessageGroupingHelper, list: Element) {
		const rows = new Map<number, Element>();
		for (const row of list.querySelectorAll(":scope > [data-index]")) {
			if (!row.querySelector(ChatMessageGroupingModule.USERNAME_SELECTOR)) helper.unmarkRow(row);
			rows.set(Number(row.getAttribute("data-index")), row);
		}
		for (const [index, row] of rows) if (rows.has(index - 1)) helper.updateRow(row, rows.get(index - 1));
	}
}
