import { MessageHandler } from "$shared/worker/message.handler.ts";

export const WELCOME_PAGE_PATH = "welcome.html";

export class OpenWelcomePageHandler extends MessageHandler {
	async handle(_payload: unknown, sender?: chrome.runtime.MessageSender): Promise<{ success: true }> {
		const tab = sender?.tab;
		await chrome.tabs.create({
			url: chrome.runtime.getURL(WELCOME_PAGE_PATH),
			...(tab?.id !== undefined && { openerTabId: tab.id, index: tab.index + 1 }),
		});
		return { success: true };
	}
}
