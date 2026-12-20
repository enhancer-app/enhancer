import { afterEach, expect, jest, test } from "bun:test";
import { performancePatchesConfig } from "$shared/module/helpers/performance-patches.helper.ts";
import type { PerformancePatch } from "$types/shared/module/performance-patch.types.ts";

const globals = ["window", "document", "MutationObserver"].map(
	(key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)] as const,
);

afterEach(() => {
	jest.useRealTimers();
	for (const [key, descriptor] of globals) {
		if (descriptor) Object.defineProperty(globalThis, key, descriptor);
		else Reflect.deleteProperty(globalThis, key);
	}
});

class Target {
	isConnected = true;
	attributes = new Map<string, string>();
	writes = 0;
	width = 100;
	scrollTop = 320;
	hasAttribute = (key: string) => this.attributes.has(key);
	getAttribute = (key: string) => this.attributes.get(key) ?? null;
	removeAttribute = (key: string) => this.attributes.delete(key);
	getBoundingClientRect = () => ({ width: this.width });
	setAttribute(key: string, value: string) {
		this.attributes.set(key, value);
		this.writes++;
	}
}

function setup() {
	jest.useFakeTimers();
	const location = { hostname: "live.test", pathname: "/first" };
	const navigation = new EventTarget();
	const page = Object.assign(new EventTarget(), { location, navigation, build: "tested" as string | undefined });
	const styles = new Set<object>();
	const observers = new Set<() => void>();
	class Observer {
		constructor(private callback: () => void) {}
		observe() {
			observers.add(this.callback);
		}
		disconnect() {
			observers.delete(this.callback);
		}
	}
	const document = {
		head: { append: (style: object) => styles.add(style) },
		createElement: () => ({
			get isConnected() {
				return styles.has(this);
			},
			remove() {
				styles.delete(this);
			},
		}),
	};
	for (const [key, value] of Object.entries({ window: page, document, MutationObserver: Observer })) {
		Object.defineProperty(globalThis, key, { configurable: true, value });
	}
	const state = { enabled: false, text: "10" as string | null, target: new Target() };
	const failures: unknown[] = [];
	const patch: PerformancePatch = {
		attribute: "count",
		css: "[count]::before { content: attr(count) }",
		findTarget: () => state.target as unknown as Element,
		prepare: (target) => ({
			measure: [target],
			read: () => state.text,
			observe: (observer) => observer.observe(target, { childList: true }),
			applied: () => true,
		}),
	};
	const patches = [patch];
	const start = () => {
		const config = performancePatchesConfig({
			host: "live.test",
			buildKey: "build",
			enabled: () => state.enabled,
			patches,
			onError: (message, error) => failures.push({ message, error }),
		});
		const refresh = () => {
			for (const applier of config.appliers) {
				if (applier.type === "event" && applier.event === "extension:settings-refresh") applier.callback();
			}
		};
		for (const applier of config.appliers) {
			if (applier.type === "event" && applier.event === "extension:start") applier.callback();
		}
		return refresh;
	};
	const mutate = () => observers.forEach((notify) => notify());
	return { state, page, styles, observers, failures, patches, start, mutate };
}

test("uses compatible markup on new or missing builds and removes the patch when the markup changes", () => {
	const { state, page, start, styles, observers } = setup();
	const refresh = start();
	page.build = "future";
	state.enabled = true;
	refresh();
	expect(state.target.getAttribute("count")).toBe("10");
	page.build = undefined;
	jest.advanceTimersByTime(2000);
	expect(state.target.writes).toBe(1);
	expect(styles.size).toBe(1);
	state.text = null;
	jest.advanceTimersByTime(2000);
	expect(state.target.hasAttribute("count")).toBe(false);
	expect(styles.size).toBe(0);
	expect(observers.size).toBe(0);
	state.text = "20";
	jest.advanceTimersByTime(2000);
	expect(state.target.getAttribute("count")).toBe("20");
});

test("rejects a matching target outside the platform or channel route", () => {
	const { state, start, page, styles } = setup();
	state.enabled = true;
	page.location.hostname = "other.test";
	start();
	expect(styles.size).toBe(0);
	page.location.hostname = "live.test";
	page.location.pathname = "/first/videos";
	jest.advanceTimersByTime(2000);
	expect(styles.size).toBe(0);
	page.location.pathname = "/first";
	jest.advanceTimersByTime(2000);
	expect(styles.size).toBe(1);
});

test("rolls back a CSS conflict even if the build and DOM stay the same", () => {
	const { state, patches, start, styles, observers, failures } = setup();
	let compatible = true;
	const prepare = patches[0].prepare;
	patches[0].prepare = (target) => ({ ...prepare(target)!, applied: () => compatible });
	state.enabled = true;
	start();
	expect(styles.size).toBe(1);
	compatible = false;
	jest.advanceTimersByTime(2000);
	expect(styles.size).toBe(0);
	expect(observers.size).toBe(0);
	expect(state.target.hasAttribute("count")).toBe(false);
	compatible = true;
	jest.advanceTimersByTime(6000);
	expect(styles.size).toBe(0);
	expect(failures).toHaveLength(1);
});

test("leaves existing markers alone and does not fight the site when it removes a patch", () => {
	const { state, page, start, styles, failures } = setup();
	state.enabled = true;
	state.target.setAttribute("count", "existing");
	start();
	expect(styles.size).toBe(0);
	expect(state.target.getAttribute("count")).toBe("existing");
	state.target = new Target();
	jest.advanceTimersByTime(2000);
	expect(styles.size).toBe(1);
	page.build = "release-42";
	styles.clear();
	jest.advanceTimersByTime(6000);
	expect(state.target.hasAttribute("count")).toBe(false);
	expect(styles.size).toBe(0);
	expect(failures).toEqual([expect.objectContaining({ message: expect.stringContaining("release-42") })]);
	page.location.pathname = "/another";
	jest.advanceTimersByTime(2000);
	expect(styles.size).toBe(1);
});

test("updates only changed values, rolls back invalid markup and stops on disable", () => {
	const { state, start, styles, observers, mutate } = setup();
	const refresh = start();
	expect(state.target.writes).toBe(0);
	state.enabled = true;
	refresh();
	mutate();
	mutate();
	expect(state.target.writes).toBe(1);
	state.text = "11";
	mutate();
	expect(state.target.getAttribute("count")).toBe("11");
	state.text = null;
	mutate();
	expect(styles.size).toBe(0);
	expect(state.target.hasAttribute("count")).toBe(false);
	state.text = "12";
	jest.advanceTimersByTime(2000);
	expect(state.target.getAttribute("count")).toBe("12");
	state.enabled = false;
	refresh();
	jest.advanceTimersByTime(6000);
	expect(styles.size).toBe(0);
	expect(observers.size).toBe(0);
	expect(state.target.hasAttribute("count")).toBe(false);
});

test("cleans up on navigation and rechecks the returned page after a history restore", () => {
	const { state, start, page, styles } = setup();
	state.enabled = true;
	start();
	const previous = state.target;
	page.location.pathname = "/second";
	page.navigation.dispatchEvent(new Event("currententrychange"));
	expect(previous.hasAttribute("count")).toBe(false);
	state.target = new Target();
	jest.advanceTimersByTime(2000);
	expect(state.target.hasAttribute("count")).toBe(true);
	page.dispatchEvent(new Event("pagehide"));
	jest.advanceTimersByTime(6000);
	expect(styles.size).toBe(0);
	state.text = null;
	page.dispatchEvent(new Event("pageshow"));
	expect(styles.size).toBe(0);
	state.text = "15";
	jest.advanceTimersByTime(2000);
	expect(state.target.hasAttribute("count")).toBe(true);
});

test("rechecks a navigation patch before the next timer without reviving it after disable", async () => {
	const { state, start, page, patches, styles } = setup();
	patches[0].reapplyOnNavigation = true;
	state.enabled = true;
	const refresh = start();
	const first = state.target;
	page.location.pathname = "/second";
	page.navigation.dispatchEvent(new Event("currententrychange"));
	expect(first.hasAttribute("count")).toBe(false);
	state.target = new Target();
	await Promise.resolve();
	expect(state.target.hasAttribute("count")).toBe(true);

	page.location.pathname = "/third";
	page.navigation.dispatchEvent(new Event("currententrychange"));
	state.enabled = false;
	refresh();
	await Promise.resolve();
	expect(styles.size).toBe(0);
	expect(state.target.hasAttribute("count")).toBe(false);
});

test("restores native interaction and ignores events from a replaced counter", () => {
	const { state, start, patches, styles } = setup();
	const first = new EventTarget();
	const second = new EventTarget();
	let counter = first;
	const prepare = patches[0].prepare;
	patches[0].prepare = (target) => ({
		...prepare(target)!,
		observe: (_, suspend, signal) => counter.addEventListener("pointerenter", suspend, { signal }),
	});
	state.enabled = true;
	start();
	expect(styles.size).toBe(1);
	first.dispatchEvent(new Event("pointerenter"));
	expect(state.target.hasAttribute("count")).toBe(false);
	expect(styles.size).toBe(0);
	counter = second;
	state.target = new Target();
	jest.advanceTimersByTime(2000);
	first.dispatchEvent(new Event("pointerenter"));
	expect(state.target.hasAttribute("count")).toBe(true);
	second.dispatchEvent(new Event("pointerenter"));
	expect(state.target.hasAttribute("count")).toBe(false);
});

test("isolates failed patches and never loops on a layout change or exception", () => {
	const { state, start, patches, styles, observers, failures } = setup();
	const base = patches[0];
	for (const attribute of ["shift", "throw"]) {
		patches.unshift({
			...base,
			attribute,
			prepare: (target) => ({
				...base.prepare(target)!,
				applied: () => {
					if (attribute === "throw") throw new Error("site changed");
					state.target.width++;
					return true;
				},
			}),
		});
	}
	state.enabled = true;
	start();
	jest.advanceTimersByTime(6000);
	expect(failures).toHaveLength(2);
	expect([...state.target.attributes]).toEqual([["count", "10"]]);
	expect(styles.size).toBe(1);
	expect(observers.size).toBe(1);
});

test.each(["moved", "threw"])("restores chat history when a patch %s during activation", (mode) => {
	const { state, start, patches, failures, styles, observers } = setup();
	const prepare = patches[0].prepare;
	patches[0].prepare = (target) => ({
		...prepare(target)!,
		scrollContainer: target,
		applied: () => {
			state.target.scrollTop = 0;
			if (mode === "threw") throw new Error("Chat was replaced");
			return true;
		},
	});
	state.enabled = true;
	start();
	jest.advanceTimersByTime(6000);
	expect(state.target.hasAttribute("count")).toBe(false);
	expect(state.target.scrollTop).toBe(320);
	expect(styles.size).toBe(0);
	expect(observers.size).toBe(0);
	expect(failures).toHaveLength(1);
});
