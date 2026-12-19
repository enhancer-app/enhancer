import { MessageHandler } from "$shared/worker/message.handler.ts";

export const FOLLOWS_CONSENT_PAGE_PATH = "consent.html";
const WINDOW_SIZE = { width: 460, height: 640 };

export class OpenFollowsConsentHandler extends MessageHandler {
	private windowId: number | null = null;

	async handle(): Promise<{ success: true }> {
		const url = chrome.runtime.getURL(FOLLOWS_CONSENT_PAGE_PATH);
		// Firefox for Android has no windows API.
		if (!chrome.windows?.create) {
			await chrome.tabs.create({ url });
			return { success: true };
		}
		if (this.windowId !== null) {
			const focused = await chrome.windows.update(this.windowId, { focused: true }).catch(() => null);
			if (focused) return { success: true };
		}
		const window = await chrome.windows.create({ type: "popup", url, focused: true, ...WINDOW_SIZE });
		this.windowId = window?.id ?? null;
		return { success: true };
	}
}
