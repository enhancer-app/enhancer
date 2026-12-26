import { t } from "$shared/i18n/i18n.ts";
import { loadPageLanguage } from "$shared/i18n/page-language.ts";
import { RuntimeWorkerClient } from "$shared/worker/runtime-worker.client.ts";
import type { DiagnosticTabLogs } from "$types/shared/worker/worker.types.ts";

async function download({ platform, hostname, logs }: DiagnosticTabLogs) {
	const background = await new RuntimeWorkerClient().send("getLogs");
	if (!background) throw new Error("Background logs unavailable");

	const exportedAt = new Date().toISOString();
	const report = {
		meta: {
			version: __version__,
			environment: __environment__,
			channel: __channel__,
			platform,
			hostname,
			exportedAt,
			sources: { main: true, bridge: true, background: true },
		},
		logs: [...logs, ...background].sort((a, b) => a.timestamp - b.timestamp),
	};
	const blob = new Blob([JSON.stringify(report, null, 2)], { type: "application/json" });
	const link = document.createElement("a");
	link.href = URL.createObjectURL(blob);
	link.download = `enhancer-logs-${platform}-${exportedAt.slice(0, 10)}.json`;
	link.click();
	await new Promise((resolve) => setTimeout(resolve, 250));
	URL.revokeObjectURL(link.href);
}

async function translatePage() {
	await loadPageLanguage();
	document.title = t("welcome.logs.pageTitle");
	const status = document.querySelector("p");
	if (status) status.textContent = t("welcome.logs.preparing");
}

const port = chrome.runtime.connect();
port.onMessage.addListener((tabLogs: DiagnosticTabLogs) => {
	void download(tabLogs).then(
		() => port.postMessage({ success: true }),
		() => port.postMessage({ success: false }),
	);
});

void translatePage().catch(() => {});
