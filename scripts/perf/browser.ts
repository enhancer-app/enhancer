import { existsSync } from "node:fs";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

type Target = { type: string; url: string; webSocketDebuggerUrl: string };

// Branded Google Chrome ignores --load-extension, so it is not a candidate.
const BROWSERS = [
	"C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
	"C:/Program Files/BraveSoftware/Brave-Browser/Application/brave.exe",
	"/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
	"/Applications/Brave Browser.app/Contents/MacOS/Brave Browser",
	"/usr/bin/microsoft-edge",
	"/usr/bin/chromium",
	"/usr/bin/brave-browser",
];

export async function waitFor<T>(read: () => Promise<T>, timeout: number, step = 250): Promise<T | null> {
	const deadline = Date.now() + timeout;
	while (Date.now() < deadline) {
		const value = await read().catch(() => null);
		if (value) return value;
		await Bun.sleep(step);
	}
	return null;
}

/** The browser's child processes keep files open for a moment after it exits. */
async function removeProfile(profile: string) {
	await rm(profile, { recursive: true, force: true, maxRetries: 10, retryDelay: 300 }).catch(() => {});
}

export class Page {
	private lastId = 0;
	private readonly pending = new Map<
		number,
		{ resolve: (value: any) => void; reject: (error: Error) => void; timer: Timer }
	>();

	private constructor(private readonly socket: WebSocket) {
		socket.onmessage = ({ data }) => {
			const message = JSON.parse(String(data));
			const request = this.pending.get(message.id);
			if (!request) return;
			this.pending.delete(message.id);
			clearTimeout(request.timer);
			if (message.error) request.reject(new Error(message.error.message));
			else request.resolve(message.result);
		};
	}

	static async connect(url: string): Promise<Page> {
		const socket = new WebSocket(url);
		await new Promise((resolve, reject) => {
			socket.onopen = resolve;
			socket.onerror = () => reject(new Error(`Cannot connect to ${url}`));
		});
		return new Page(socket);
	}

	send(method: string, params: object = {}, timeout = 30_000): Promise<any> {
		const id = ++this.lastId;
		return new Promise((resolve, reject) => {
			const timer = setTimeout(() => {
				this.pending.delete(id);
				reject(new Error(`${method} timed out after ${timeout} ms`));
			}, timeout);
			this.pending.set(id, { resolve, reject, timer });
			this.socket.send(JSON.stringify({ id, method, params }));
		});
	}

	async run<Args extends unknown[], Result>(fn: (...args: Args) => Result, ...args: Args): Promise<Awaited<Result>> {
		const expression = `(${fn})(...${JSON.stringify(args)})`;
		const response = await this.send("Runtime.evaluate", { expression, awaitPromise: true, returnByValue: true });
		if (response.exceptionDetails) {
			throw new Error(response.exceptionDetails.exception?.description ?? response.exceptionDetails.text);
		}
		return response.result.value;
	}

	async metrics(): Promise<Record<string, number>> {
		const { metrics } = await this.send("Performance.getMetrics");
		return Object.fromEntries(metrics.map(({ name, value }: { name: string; value: number }) => [name, value]));
	}

	mouse(type: "mouseMoved" | "mousePressed" | "mouseReleased", x: number, y: number) {
		const button = type === "mouseMoved" ? "none" : "left";
		return this.send("Input.dispatchMouseEvent", { type, x, y, button, clickCount: button === "left" ? 1 : 0 });
	}

	close() {
		this.socket.close();
	}
}

export class Browser {
	private constructor(
		private readonly process: Bun.Subprocess,
		private readonly profile: string,
		private readonly origin: string,
		readonly extensionOrigin: string,
	) {}

	static async launch(extension: string): Promise<Browser> {
		const executable = process.env.PERF_BROWSER ?? BROWSERS.find((path) => existsSync(path));
		if (!executable) throw new Error("No Edge, Brave or Chromium found. Set PERF_BROWSER to its executable.");

		const profile = await mkdtemp(join(tmpdir(), "enhancer-perf-profile-"));
		const child = Bun.spawn(
			[
				executable,
				"--headless=new",
				"--remote-debugging-port=0",
				`--user-data-dir=${profile}`,
				`--load-extension=${extension}`,
				`--disable-extensions-except=${extension}`,
				"--mute-audio",
				"--window-size=1600,1000",
				"--no-first-run",
				"--no-default-browser-check",
				"about:blank",
			],
			{ stdout: "ignore", stderr: "ignore" },
		);
		try {
			const port = await waitFor(
				async () => (await readFile(join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0],
				15_000,
			);
			if (!port) throw new Error("The browser did not open a debugging port.");
			const origin = `http://127.0.0.1:${port}`;
			// The welcome tab opens on install and would hide a tab opened before it.
			const welcome = await waitFor(async () => {
				const targets = (await (await fetch(`${origin}/json/list`)).json()) as Target[];
				return targets.find(({ url }) => url.startsWith("chrome-extension://") && url.endsWith("/welcome.html"));
			}, 15_000);
			if (!welcome) throw new Error(`The browser did not load Enhancer from ${extension}`);
			return new Browser(child, profile, origin, welcome.url.replace("/welcome.html", ""));
		} catch (error) {
			child.kill();
			await child.exited;
			await removeProfile(profile);
			throw error;
		}
	}

	async open(url: string): Promise<Page> {
		const response = await fetch(`${this.origin}/json/new?${encodeURIComponent(url)}`, { method: "PUT" });
		return Page.connect(((await response.json()) as Target).webSocketDebuggerUrl);
	}

	openExtensionPage(name: string): Promise<Page> {
		return this.open(`${this.extensionOrigin}/${name}`);
	}

	async close() {
		const { webSocketDebuggerUrl } = (await (await fetch(`${this.origin}/json/version`)).json()) as Target;
		const connection = await Page.connect(webSocketDebuggerUrl);
		await connection.send("Browser.close", {}, 5_000).catch(() => this.process.kill());
		await this.process.exited;
		await removeProfile(this.profile);
	}
}
