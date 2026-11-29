import type { Logger } from "$shared/logger/logger.ts";
import { MessageHandler } from "$shared/worker/message.handler.ts";

export const WELCOME_PAGE_PATH = "welcome.html";
export const LOGS_PAGE_PATH = "logs.html";

export class OpenExtensionPageHandler extends MessageHandler {
	constructor(
		logger: Logger,
		private readonly path: string,
	) {
		super(logger);
	}

	async handle(_payload: unknown, sender?: chrome.runtime.MessageSender): Promise<{ success: true }> {
		const tab = sender?.tab;
		await chrome.tabs.create({
			url: chrome.runtime.getURL(this.path),
			...(tab?.id !== undefined && { openerTabId: tab.id, index: tab.index + 1 }),
		});
		return { success: true };
	}
}
