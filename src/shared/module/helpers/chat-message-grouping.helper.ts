import type {
	ChatMessageGroupingData,
	ChatMessageGroupingSelectors,
} from "$types/shared/module/chat-message-grouping.types.ts";

export class ChatMessageGroupingHelper {
	static readonly AUTHOR_ATTRIBUTE = "enhancer-group-author";
	static readonly MESSAGE_CLASS = "enhancer-chat-group-message";
	static readonly GROUPED_CLASS = "enhancer-chat-grouped";

	private style?: HTMLStyleElement;
	private enabled = false;
	private readonly messages = new WeakMap<Element, ChatMessageGroupingData>();

	constructor(
		private readonly selectors: ChatMessageGroupingSelectors,
		private readonly group: (element: Element, data: ChatMessageGroupingData) => void,
	) {}

	trackMessage(element: Element, data: ChatMessageGroupingData) {
		this.messages.set(element, data);
		if (this.enabled) this.group(element, data);
	}

	setEnabled(enabled: boolean) {
		if (this.enabled === enabled) return;
		this.enabled = enabled;
		if (!enabled) {
			this.style?.remove();
			for (const row of document.querySelectorAll(`.${ChatMessageGroupingHelper.MESSAGE_CLASS}`)) this.unmarkRow(row);
			return;
		}
		this.style ??= this.createStyle();
		document.head.appendChild(this.style);
		for (const element of document.querySelectorAll("[enhancer-message-handled]")) {
			const data = this.messages.get(element);
			if (data) this.group(element, data);
		}
	}

	markRow(row: Element, author: string | undefined, canGroup: boolean) {
		if (!author) return this.unmarkRow(row);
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
		// Kick has one inline-flex header. Give it its own line so 7TV can keep the original message hidden.
		const layout = body
			? `${message} :is(${body.join(", ")}) { display: block !important; }`
			: `${message} :is(${header.join(", ")}) { display: flex; }`;
		const style = document.createElement("style");
		style.id = "enhancer-chat-message-grouping";
		style.textContent = `
			${message} :is(${separator.join(", ")}) { display: none !important; }
			${layout}
			${grouped} :is(${header.join(", ")}) { display: none !important; }
			${grouped}:is(${line.join(", ")}), ${grouped} :is(${line.join(", ")}) { padding-top: 0 !important; }
		`;
		return style;
	}
}
