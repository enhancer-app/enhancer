import { afterEach, expect, jest, test } from "bun:test";
import { ExportDiagnosticLogsHandler } from "$shared/worker/logs/export-diagnostic-logs.handler.ts";
import type { LogEntry } from "$types/shared/logger.types.ts";
import type { DiagnosticTabLogs } from "$types/shared/worker/worker.types.ts";

const main: LogEntry = { timestamp: 30, source: "main", level: "info", data: ["main"] };
const bridge: LogEntry = { timestamp: 10, source: "bridge", level: "info", data: ["bridge"] };
const background: LogEntry = { timestamp: 20, source: "background", level: "warn", data: ["background"] };
const tabLogs: DiagnosticTabLogs = { platform: "twitch", hostname: "www.twitch.tv", logs: [main, bridge] };
const restore: Array<() => void> = [];

function setGlobal(key: string, value: unknown) {
	const original = Object.getOwnPropertyDescriptor(globalThis, key);
	Object.defineProperty(globalThis, key, { configurable: true, writable: true, value });
	restore.push(() => {
		if (original) Object.defineProperty(globalThis, key, original);
		else Reflect.deleteProperty(globalThis, key);
	});
}

afterEach(() => {
	jest.useRealTimers();
	for (const reset of restore.splice(0)) reset();
});

function chromeEvent<T>() {
	const listeners = new Set<(value: T) => void>();
	return {
		listeners,
		addListener: (listener: (value: T) => void) => listeners.add(listener),
		removeListener: (listener: (value: T) => void) => listeners.delete(listener),
		emit: (value: T) => {
			for (const listener of listeners) listener(value);
		},
	};
}

function startExport(created = Promise.resolve({ id: 42 })) {
	const onConnect = chromeEvent<chrome.runtime.Port>();
	const removed: number[] = [];
	let options!: chrome.tabs.CreateProperties;
	setGlobal("chrome", {
		runtime: { getURL: (path: string) => `chrome-extension://abc/${path}`, onConnect },
		tabs: {
			create: (properties: chrome.tabs.CreateProperties) => {
				options = properties;
				return created;
			},
			remove: async (id: number) => removed.push(id),
		},
	});
	const handler = new ExportDiagnosticLogsHandler({} as never);
	const result = handler.handle(
		{ platform: tabLogs.platform, logs: tabLogs.logs },
		{ url: "https://www.twitch.tv/channel", tab: { id: 11, windowId: 7 } as chrome.tabs.Tab },
	);
	function connect(url = options.url) {
		const messages: DiagnosticTabLogs[] = [];
		const onMessage = chromeEvent<{ success: boolean }>();
		const onDisconnect = chromeEvent<void>();
		onConnect.emit({
			sender: { url },
			onMessage,
			onDisconnect,
			postMessage: (data: DiagnosticTabLogs) => messages.push(data),
		} as unknown as chrome.runtime.Port);
		return { messages, onMessage, onDisconnect };
	}
	return { result, options, removed, onConnect, connect };
}

test("only the matching export page receives tab logs and acknowledges the download", async () => {
	const { result, options, removed, connect, onConnect } = startExport();
	expect(options).toMatchObject({ active: false, windowId: 7 });
	expect(options.url).toStartWith("chrome-extension://abc/logs.html?export=");
	expect(connect("chrome-extension://abc/logs.html?export=other").messages).toEqual([]);
	const port = connect();
	expect(port.messages).toEqual([tabLogs]);
	expect(connect().messages).toEqual([]);
	expect(removed).toEqual([]);
	port.onMessage.emit({ success: true });
	expect(await result).toEqual({ success: true });
	expect(removed).toEqual([42]);
	expect(onConnect.listeners.size).toBe(0);
});

test("a disconnected export page fails the request and closes the temporary tab", async () => {
	const { result, connect, removed } = startExport();
	connect().onDisconnect.emit();
	await expect(result).rejects.toThrow("Export interrupted");
	expect(removed).toEqual([42]);
});

test("a failed download is not reported as a successful export", async () => {
	const { result, connect, removed } = startExport();
	connect().onMessage.emit({ success: false });
	await expect(result).rejects.toThrow("Failed to export logs");
	expect(removed).toEqual([42]);
});

test("an export that never connects times out and releases its listener and tab", async () => {
	jest.useFakeTimers();
	const { result, onConnect, removed } = startExport();
	jest.advanceTimersByTime(8000);
	await expect(result).rejects.toThrow("Export timed out");
	expect(onConnect.listeners.size).toBe(0);
	expect(removed).toEqual([42]);
});

test("a tab that finishes opening after the timeout is still closed", async () => {
	jest.useFakeTimers();
	const created = Promise.withResolvers<{ id: number }>();
	const { result, removed } = startExport(created.promise);
	jest.advanceTimersByTime(8000);
	await expect(result).rejects.toThrow("Export timed out");
	created.resolve({ id: 43 });
	await created.promise;
	expect(removed).toEqual([43]);
});

test("the bridge accepts one export during a trusted click on the export button", async () => {
	const element = new EventTarget();
	const clicks = chromeEvent<{ isTrusted: boolean; target: object; eventPhase: number }>();
	const forwarded: Array<{ action: string; payload: { logs: LogEntry[] } }> = [];
	class Button {
		closest(selector: string) {
			return selector === "[data-enhancer-export-logs]" ? this : null;
		}
	}
	setGlobal("__channel__", "stable");
	setGlobal("Element", Button);
	setGlobal("MutationObserver", function MutationObserver() {});
	setGlobal("document", { querySelector: () => element });
	setGlobal("window", {
		addEventListener: (_name: string, listener: Parameters<typeof clicks.addListener>[0]) =>
			clicks.addListener(listener),
	});
	setGlobal("chrome", {
		runtime: {
			onMessage: chromeEvent(),
			sendMessage: async (message: (typeof forwarded)[number]) => forwarded.push(message),
		},
	});
	await import("$shared/worker/worker.bridge.ts");
	const request = () =>
		element.dispatchEvent(
			new CustomEvent("enhancer-message", {
				detail: JSON.stringify({ action: "exportDiagnosticLogs", payload: { platform: "twitch", logs: [main] } }),
			}),
		);
	const click = { isTrusted: true, target: new Button(), eventPhase: 2 };
	request();
	clicks.emit({ ...click, isTrusted: false });
	request();
	clicks.emit({ ...click, target: {} });
	request();
	clicks.emit(click);
	click.eventPhase = 0;
	request();
	expect(forwarded).toEqual([]);
	clicks.emit({ ...click, eventPhase: 2 });
	request();
	request();
	expect(forwarded).toHaveLength(1);
	expect(forwarded[0].action).toBe("exportDiagnosticLogs");
	expect(forwarded[0].payload.logs).toContainEqual(main);
	expect(forwarded[0].payload.logs.some((entry) => entry.source === "bridge")).toBe(true);
});

test("the export page downloads one chronological report with all three sources", async () => {
	const onMessage = chromeEvent<DiagnosticTabLogs>();
	const ack = Promise.withResolvers<{ success: boolean }>();
	const downloads: Promise<unknown>[] = [];
	const link = {
		href: "",
		download: "",
		click: () => downloads.push(fetch(link.href).then((response) => response.json())),
	};
	setGlobal("__version__", "5.3.5");
	setGlobal("__channel__", "stable");
	setGlobal("__environment__", "production");
	setGlobal("document", { createElement: () => link });
	setGlobal("chrome", {
		runtime: {
			connect: () => ({ onMessage, postMessage: ack.resolve }),
			sendMessage: async ({ action }: { action: string }) => (action === "getLogs" ? [background] : null),
		},
	});
	await import("../pages/logs/logs.ts");
	onMessage.emit(tabLogs);
	expect(await ack.promise).toEqual({ success: true });
	expect(link.download).toMatch(/^enhancer-logs-twitch-\d{4}-\d{2}-\d{2}\.json$/);
	expect(downloads).toHaveLength(1);
	expect(await downloads[0]).toMatchObject({
		meta: { platform: "twitch", hostname: "www.twitch.tv", sources: { main: true, bridge: true, background: true } },
		logs: [bridge, background, main],
	});
});
