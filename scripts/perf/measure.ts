import { Browser, type Page, waitFor } from "./browser.ts";
import { scriptTime } from "./profile.ts";
import type { Metric } from "./verdict.ts";

export type Sample = { channel: string } & Record<string, number | string | null>;

export const METRICS: Metric[] = [
	{ key: "switchScripts", label: "Channel switch: Enhancer scripts in 5 s", unit: "ms", tolerance: 15 },
	{ key: "switchLayout", label: "Channel switch: style and layout in 5 s", unit: "ms", tolerance: 75 },
	{ key: "watchScripts", label: "Watching: Enhancer scripts per second", unit: "ms/s", tolerance: 2 },
	{ key: "switchWork", label: "Channel switch: main thread in 5 s", unit: "ms" },
	{ key: "longTasks", label: "Channel switch: long tasks in 5 s", unit: "ms" },
	{ key: "playback", label: "Channel switch: click to playback", unit: "ms" },
	{ key: "watchLayout", label: "Watching: style and layout per second", unit: "ms/s" },
	{ key: "watchWork", label: "Watching: main thread per second", unit: "ms/s" },
];

const START_PAGE = "https://www.twitch.tv/directory/all";
const SIDEBAR_ROWS = "nav a.side-nav-card__link, nav a.side-nav-card";
const SWITCH_WINDOW = 5_000;
const WATCH_WINDOW = 6_000;
const PLAYER_CENTER = { x: 760, y: 400 };

type Probe = { longTasks: { start: number; duration: number }[]; clickedAt: number; playedAt: number | null };
type SiteWindow = Window & { enhancer?: object; enhancerPerf: Probe };

function installProbe() {
	const probe: Probe = { longTasks: [], clickedAt: 0, playedAt: null };
	(window as unknown as SiteWindow).enhancerPerf = probe;
	new PerformanceObserver((list) => {
		for (const { startTime, duration } of list.getEntries()) probe.longTasks.push({ start: startTime, duration });
	}).observe({ type: "longtask" });

	const isPlayer = (target: EventTarget | null): target is HTMLVideoElement =>
		target instanceof HTMLVideoElement && target.clientWidth > 300;
	let sourceChanged = false;
	const listen = (type: string, listener: (event: Event) => void) => document.addEventListener(type, listener, true);
	listen("click", ({ isTrusted, timeStamp }) => {
		if (!isTrusted) return;
		probe.clickedAt = timeStamp;
		probe.playedAt = null;
		sourceChanged = false;
	});
	listen("loadstart", ({ target }) => {
		sourceChanged ||= isPlayer(target);
	});
	listen("timeupdate", ({ target }) => {
		if (sourceChanged && isPlayer(target) && target.currentTime > 0) probe.playedAt ??= performance.now();
	});
}

function rejectCookies(): boolean {
	const button = [...document.querySelectorAll("button")].find((item) => item.textContent?.trim() === "Reject");
	button?.click();
	return !!button;
}

function locateRow(selector: string, index: number) {
	const rows = [...document.querySelectorAll<HTMLAnchorElement>(selector)].filter(
		(link) => link.checkVisibility() && link.hostname === location.hostname && link.target !== "_blank",
	);
	const row = rows[index];
	if (!row) return null;
	row.scrollIntoView({ block: "nearest" });
	const { x, y, width, height } = row.getBoundingClientRect();
	return { path: row.pathname, x: x + width / 2, y: y + height / 2 };
}

function readProbe(windowSize: number) {
	const probe = (window as unknown as SiteWindow).enhancerPerf;
	if (!probe) return null;
	const { longTasks, clickedAt, playedAt } = probe;
	const inWindow = longTasks.filter(
		({ start, duration }) => start + duration > clickedAt && start < clickedAt + windowSize,
	);
	return {
		path: location.pathname,
		visible: document.visibilityState === "visible",
		longTasks: inWindow.reduce((sum, { duration }) => sum + duration, 0),
		playback: playedAt === null ? null : playedAt - clickedAt,
	};
}

async function readWork(page: Page) {
	const { Timestamp, TaskDuration, LayoutDuration, RecalcStyleDuration } = await page.metrics();
	return { at: Timestamp, total: TaskDuration * 1000, layout: (LayoutDuration + RecalcStyleDuration) * 1000 };
}

async function record(page: Page, extensionOrigin: string, action: () => Promise<void>) {
	const start = await readWork(page);
	await page.send("Profiler.start");
	await action();
	const { profile } = await page.send("Profiler.stop");
	const end = await readWork(page);
	return {
		seconds: end.at - start.at,
		scripts: scriptTime(profile, extensionOrigin),
		layout: end.layout - start.layout,
		work: end.total - start.total,
	};
}

async function saveSettings(changes: Record<string, unknown>) {
	const send = (action: string, payload: object) => chrome.runtime.sendMessage({ action, payload });
	const scopes = [
		{
			current: await send("getGlobalSettings", {}),
			save: (settings: object) => send("updateGlobalSettings", { settings }),
		},
		{
			current: await send("getSettings", { platform: "twitch" }),
			save: (settings: object) => send("updateSettings", { platform: "twitch", changes: settings }),
		},
	];
	const result = { unknown: [] as string[], rejected: [] as string[] };
	for (const [key, value] of Object.entries(changes)) {
		const scope = scopes.find(({ current }) => Object.hasOwn(current, key));
		if (!scope) {
			result.unknown.push(key);
			continue;
		}
		if (scope.current[key] !== null && typeof scope.current[key] !== typeof value) {
			result.rejected.push(key);
			continue;
		}
		const response = await scope.save({ [key]: value });
		const saved = (response?.settings ?? response)?.[key];
		if (JSON.stringify(saved) !== JSON.stringify(value)) result.rejected.push(key);
	}
	return result;
}

async function applySettings(browser: Browser, changes: Record<string, unknown>, ignoreUnknown: boolean) {
	const page = await browser.openExtensionPage("home.html");
	await Bun.sleep(1_000);
	const { unknown, rejected } = await page.run(saveSettings, changes);
	if (unknown.length && !ignoreUnknown) throw new Error(`Enhancer has no setting ${unknown.join(", ")}.`);
	if (rejected.length) throw new Error(`Enhancer did not accept the value of ${rejected.join(", ")}.`);
	page.close();
}

async function switchChannel(page: Page, extensionOrigin: string, index: number): Promise<Sample | null> {
	const row = await page.run(locateRow, SIDEBAR_ROWS, index);
	if (!row) throw new Error(`The sidebar has no channel ${index}.`);

	await page.mouse("mouseMoved", row.x, row.y);
	await Bun.sleep(300);
	const switching = await record(page, extensionOrigin, async () => {
		await page.mouse("mousePressed", row.x, row.y);
		await page.mouse("mouseReleased", row.x, row.y);
		await Bun.sleep(SWITCH_WINDOW);
	});
	await page.mouse("mouseMoved", PLAYER_CENTER.x, PLAYER_CENTER.y);
	await Bun.sleep(1_500);
	const watching = await record(page, extensionOrigin, () => Bun.sleep(WATCH_WINDOW));

	const probe = await page.run(readProbe, SWITCH_WINDOW);
	if (!probe) throw new Error("Twitch reloaded or blocked the page. Do not retry in a loop.");
	const { path, visible, longTasks, playback } = probe;
	if (!visible || path !== row.path) return null;
	return {
		channel: path.slice(1),
		longTasks,
		playback,
		switchScripts: switching.scripts,
		switchLayout: switching.layout,
		switchWork: switching.work,
		watchScripts: watching.scripts / watching.seconds,
		watchLayout: watching.layout / watching.seconds,
		watchWork: watching.work / watching.seconds,
	};
}

export async function measureBuild(options: {
	dist: string;
	settings: Record<string, unknown>;
	/** The older build does not know a setting that the branch adds. */
	ignoreUnknownSettings: boolean;
	switches: number;
	screenshot: string;
}): Promise<Sample[]> {
	const browser = await Browser.launch(options.dist);
	try {
		if (Object.keys(options.settings).length) {
			await applySettings(browser, options.settings, options.ignoreUnknownSettings);
		}
		const page = await browser.open(START_PAGE);
		await page.send("Performance.enable");
		await page.send("Profiler.enable");
		await page.send("Page.bringToFront");
		const started = await waitFor(() => page.run(() => "enhancer" in window), 30_000);
		if (!started) throw new Error(`Enhancer did not start on ${START_PAGE}`);
		await waitFor(() => page.run(rejectCookies), 15_000);
		await Bun.sleep(3_000);
		await page.run(installProbe);

		const samples: Sample[] = [];
		await switchChannel(page, browser.extensionOrigin, 0);
		for (let index = 1; index <= options.switches; index++) {
			const sample = await switchChannel(page, browser.extensionOrigin, index);
			if (sample) samples.push(sample);
		}
		const { data } = await page.send("Page.captureScreenshot", { format: "jpeg", quality: 60 });
		await Bun.write(options.screenshot, Buffer.from(data, "base64"));
		return samples;
	} finally {
		await browser.close();
	}
}
