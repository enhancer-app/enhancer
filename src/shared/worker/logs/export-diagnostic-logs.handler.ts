import { MessageHandler } from "$shared/worker/message.handler.ts";
import type { DiagnosticTabLogs, WorkerApiActions } from "$types/shared/worker/worker.types.ts";

export class ExportDiagnosticLogsHandler extends MessageHandler {
	async handle(
		{ platform, logs }: WorkerApiActions["exportDiagnosticLogs"]["payload"],
		sender: chrome.runtime.MessageSender,
	): Promise<{ success: true }> {
		if (!sender.url || !sender.tab || !Array.isArray(logs)) throw new Error("Missing tab logs");
		const hostname = new URL(sender.url).hostname;
		const url = chrome.runtime.getURL(`logs.html?export=${crypto.randomUUID()}`);
		const download = Promise.withResolvers<void>();
		const onConnect = (port: chrome.runtime.Port) => {
			if (port.sender?.url !== url) return;
			chrome.runtime.onConnect.removeListener(onConnect);
			port.onDisconnect.addListener(() => download.reject(new Error("Export interrupted")));
			port.onMessage.addListener((message) => {
				if (message?.success) download.resolve();
				else download.reject(new Error("Failed to export logs"));
			});
			port.postMessage({ platform, hostname, logs } satisfies DiagnosticTabLogs);
		};

		chrome.runtime.onConnect.addListener(onConnect);
		let tabId: number | undefined;
		const timeout = setTimeout(() => download.reject(new Error("Export timed out")), 8000);
		try {
			await Promise.all([
				chrome.tabs.create({ url, active: false, windowId: sender.tab.windowId }).then((tab) => {
					tabId = tab.id;
				}),
				download.promise,
			]);
			return { success: true };
		} finally {
			clearTimeout(timeout);
			chrome.runtime.onConnect.removeListener(onConnect);
			if (tabId !== undefined) await chrome.tabs.remove(tabId).catch(() => {});
		}
	}
}
