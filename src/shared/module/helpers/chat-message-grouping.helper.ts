import type { ChatMessageGroupingSelectors } from "$types/shared/module/chat-message-grouping.types.ts";

export class ChatMessageGroupingHelper {
	static readonly AUTHOR_ATTRIBUTE = "enhancer-group-author";
	static readonly MESSAGE_CLASS = "enhancer-chat-group-message";
	static readonly GROUPED_CLASS = "enhancer-chat-grouped";

	private style?: HTMLStyleElement;

	constructor(private readonly selectors: ChatMessageGroupingSelectors) {}

	setEnabled(enabled: boolean) {
		if (!enabled) {
			this.style?.remove();
			return;
		}
		this.style ??= this.createStyle();
		document.head.appendChild(this.style);
	}

	markRow(row: Element, author: string, canGroup: boolean) {
		row.setAttribute(ChatMessageGroupingHelper.AUTHOR_ATTRIBUTE, canGroup ? author : `${author}:solo`);
		row.classList.add(ChatMessageGroupingHelper.MESSAGE_CLASS);
	}

	unmarkRow(row: Element) {
		row.removeAttribute(ChatMessageGroupingHelper.AUTHOR_ATTRIBUTE);
		row.classList.remove(ChatMessageGroupingHelper.MESSAGE_CLASS, ChatMessageGroupingHelper.GROUPED_CLASS);
	}

	updateRow(row: Element | null | undefined, previous: Element | null | undefined) {
		if (!row) return;
		const author = row.getAttribute(ChatMessageGroupingHelper.AUTHOR_ATTRIBUTE);
		const previousAuthor = previous?.getAttribute(ChatMessageGroupingHelper.AUTHOR_ATTRIBUTE)?.replace(/:solo$/, "");
		const grouped = !!author && !author.endsWith(":solo") && author === previousAuthor;
		row.classList.toggle(ChatMessageGroupingHelper.GROUPED_CLASS, grouped);
	}

	private createStyle() {
		const { header, separator, body, line } = this.selectors;
		const message = `.${ChatMessageGroupingHelper.MESSAGE_CLASS}`;
		const grouped = `.${ChatMessageGroupingHelper.GROUPED_CLASS}`;
		const style = document.createElement("style");
		style.id = "enhancer-chat-message-grouping";
		style.textContent = `
			${message} :is(${separator.join(", ")}) { display: none !important; }
			${message} :is(${body.join(", ")}) { display: block !important; }
			${grouped} :is(${header.join(", ")}) { display: none !important; }
			${grouped}:is(${line.join(", ")}), ${grouped} :is(${line.join(", ")}) { padding-top: 0 !important; }
		`;
		return style;
	}
}
