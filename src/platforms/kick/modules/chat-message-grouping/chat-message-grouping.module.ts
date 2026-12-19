import KickModule from "$kick/kick.module.ts";
import { ChatMessageGroupingHelper } from "$shared/module/helpers/chat-message-grouping.helper.ts";
import type { KickChatMessageEvent } from "$types/platforms/kick/kick.events.types.ts";
import type {
	ChatMessageGroupingData,
	ChatMessageGroupingSelectors,
} from "$types/shared/module/chat-message-grouping.types.ts";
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

	private readonly helper = new ChatMessageGroupingHelper(ChatMessageGroupingModule.SELECTORS, this.group.bind(this));
	private readonly pendingLists = new WeakSet<Element>();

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

	private handleMessage({ element, message }: KickChatMessageEvent) {
		this.helper.trackMessage(element, { author: message.sender?.id?.toString(), canGroup: message.type === "message" });
	}

	private group(element: Element, { author, canGroup }: ChatMessageGroupingData) {
		const list = element.parentElement;
		if (!list) return;
		if (this.getIndex(element) === undefined) this.helper.unmarkRow(element);
		else this.helper.markRow(element, author, canGroup);
		if (this.pendingLists.has(list)) return;
		this.pendingLists.add(list);
		queueMicrotask(() => {
			this.pendingLists.delete(list);
			if (list.isConnected && this.settings().chatMessageGroupingEnabled) this.updateRows(list);
		});
	}

	private getIndex(row: Element) {
		const value = row.getAttribute("data-index");
		if (!value || !/^\d+$/.test(value)) return;
		const index = Number(value);
		return Number.isSafeInteger(index) ? index : undefined;
	}

	private updateRows(list: Element) {
		const rows = new Map<number, Element>();
		for (const row of list.querySelectorAll(":scope > [data-index]")) {
			const index = this.getIndex(row);
			if (index === undefined || !row.querySelector(ChatMessageGroupingModule.USERNAME_SELECTOR)) {
				this.helper.unmarkRow(row);
				continue;
			}
			rows.set(index, row);
		}
		for (const [index, row] of rows) this.helper.updateRow(row, rows.get(index - 1));
	}
}
