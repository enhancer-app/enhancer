import { getLanguage, loadLanguage, textDirection } from "$shared/i18n/i18n.ts";
import { RuntimeWorkerClient } from "$shared/worker/runtime-worker.client.ts";

export async function loadPageLanguage(): Promise<void> {
	const settings = await new RuntimeWorkerClient().send("getGlobalSettings", {}).catch(() => null);
	await loadLanguage(settings?.language ?? "auto");
	document.documentElement.lang = getLanguage();
	document.documentElement.dir = textDirection();
}
