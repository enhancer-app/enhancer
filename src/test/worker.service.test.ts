import { afterEach, beforeEach, expect, jest, spyOn, test } from "bun:test";

const globals = globalThis as Record<string, unknown>;
const NAMES = ["__channel__", "__environment__", "document", "window"] as const;
const originals = NAMES.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);

let bridge: EventTarget;
let actions: string[];
let reply: (action: string) => object;

beforeEach(() => {
	bridge = new EventTarget();
	actions = [];
	const define = (name: string, value: unknown) =>
		Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
	define("__channel__", "stable");
	define("__environment__", "production");
	define("document", { createElement: () => bridge, body: { appendChild() {} } });
	define("window", globalThis);
	jest.useFakeTimers();
	for (const level of ["info", "error"] as const) spyOn(console, level).mockImplementation(() => {});
	bridge.addEventListener("enhancer-message", (event) => {
		const { messageId, action } = JSON.parse((event as CustomEvent<string>).detail);
		actions.push(action);
		bridge.dispatchEvent(
			new CustomEvent("enhancer-response", { detail: JSON.stringify({ messageId, ...reply(action) }) }),
		);
	});
});

afterEach(() => {
	jest.useRealTimers();
	jest.restoreAllMocks();
	for (const [name, descriptor] of originals) {
		if (descriptor) Object.defineProperty(globalThis, name, descriptor);
		else delete globals[name];
	}
});

async function startService() {
	const { default: WorkerService } = await import("$shared/worker/worker.service.ts");
	const service = new WorkerService();
	const started = service.start();
	bridge.dispatchEvent(new CustomEvent("enhancer-bridge-ready"));
	await started;
	return service;
}

test("stops the ping without an error once the extension was reloaded", async () => {
	reply = () => ({ data: { instanceId: "a" } });
	const service = await startService();
	expect(actions).toEqual(["ping"]);

	reply = () => ({ error: "Extension context invalidated." });
	jest.advanceTimersByTime(5000);
	await Promise.resolve();
	jest.advanceTimersByTime(60_000);

	expect(actions).toEqual(["ping", "ping"]);
	expect(service.isConnected).toBe(false);
	expect(console.error).not.toHaveBeenCalled();
	service.stop();
});

test("sends nothing to the bridge anymore once the extension was reloaded", async () => {
	reply = () => ({ error: "Extension context invalidated." });
	const service = await startService();
	expect(actions).toEqual(["ping"]);

	await expect(service.send("getGlobalSettings", {})).rejects.toThrow("Extension context invalidated");

	expect(actions).toEqual(["ping"]);
	service.stop();
});

test("still reports other worker errors and keeps the connection", async () => {
	reply = (action) => (action === "ping" ? { data: { instanceId: "a" } } : { error: "Database is broken" });
	const service = await startService();

	await expect(service.send("getGlobalSettings", {})).rejects.toThrow("Database is broken");
	jest.advanceTimersByTime(5000);

	expect(actions).toEqual(["ping", "getGlobalSettings", "ping"]);
	expect(service.isConnected).toBe(true);
	service.stop();
});
