import type { CommonEvents } from "$types/platforms/common.events.ts";
import type { ModuleConfig } from "$types/shared/module/module.types.ts";
import type {
	ActivePatch,
	PerformancePatch,
	PerformancePatchesOptions,
} from "$types/shared/module/performance-patch.types.ts";

function bounds(element: Element) {
	const { x, y, width, height } = element.getBoundingClientRect();
	return `${x},${y},${width},${height}`;
}

class PatchRunner {
	private active?: ActivePatch;
	private failed = false;
	private path = "";

	constructor(
		private readonly patch: PerformancePatch,
		private readonly options: PerformancePatchesOptions,
	) {}

	reset() {
		this.remove();
		this.failed = false;
		this.path = window.location.pathname;
	}

	checkPath() {
		if (this.path === window.location.pathname) return false;
		this.reset();
		return this.patch.reapplyOnNavigation;
	}

	private remove() {
		if (!this.active) return;
		const { observer, controller, style, target } = this.active;
		this.active = undefined;
		observer.disconnect();
		controller.abort();
		style.remove();
		target.removeAttribute(this.patch.attribute);
	}

	private supported() {
		return (
			window.location.hostname === this.options.host &&
			window.location.pathname === this.path &&
			/^\/[\w-]+\/?$/.test(this.path)
		);
	}

	private fail(error: unknown) {
		this.failed = true;
		this.remove();
		const build = Object.getOwnPropertyDescriptor(window, this.options.buildKey)?.value;
		const version = typeof build === "string" && /^[\w-]{1,64}$/.test(build) ? ` (site build ${build})` : "";
		this.options.onError(`Disabled ${this.patch.attribute} on this page${version}`, error);
	}

	private update() {
		if (!this.active) return;
		const { target, binding, style } = this.active;
		if (!target.isConnected || !this.supported()) return this.remove();
		if (!style.isConnected || !target.hasAttribute(this.patch.attribute)) return this.fail("Patch was removed");
		const value = binding.read();
		if (value === null) return this.remove();
		if (target.getAttribute(this.patch.attribute) !== value) target.setAttribute(this.patch.attribute, value);
	}

	sync() {
		let scroll: Element | undefined;
		let top: number | undefined;
		try {
			this.checkPath();
			if (this.failed || !this.supported()) return this.remove();
			const target = this.patch.findTarget();
			if (this.active && this.active.target !== target) this.remove();
			if (!target || !target.isConnected) return this.remove();
			if (this.active) {
				this.update();
				if (this.active && !this.active.binding.applied()) this.fail("Styles no longer match");
				return;
			}
			if (target.hasAttribute(this.patch.attribute)) return;
			const binding = this.patch.prepare(target);
			if (!binding) return;
			const value = binding.read();
			if (value === null) return;
			const before = binding.measure.map(bounds);
			scroll = binding.scrollContainer;
			top = scroll?.scrollTop;
			const height = scroll?.scrollHeight;
			const style = document.createElement("style");
			style.textContent = this.patch.css;
			const observer = new MutationObserver(() => {
				try {
					this.update();
				} catch (error) {
					this.fail(error);
				}
			});
			const controller = new AbortController();
			this.active = { target, style, binding, observer, controller };
			target.setAttribute(this.patch.attribute, value);
			document.head.append(style);
			if (
				!binding.applied() ||
				binding.measure.some((element, index) => bounds(element) !== before[index]) ||
				scroll?.scrollHeight !== height ||
				scroll?.scrollTop !== top
			) {
				throw new Error("Unexpected styles or layout change");
			}
			binding.observe(observer, () => this.remove(), controller.signal);
		} catch (error) {
			this.fail(error);
			if (scroll && top !== undefined && scroll.scrollTop !== top) scroll.scrollTop = top;
		}
	}
}

export function performancePatchesConfig(options: PerformancePatchesOptions): ModuleConfig<CommonEvents> {
	const runners = options.patches.map((patch) => new PatchRunner(patch, options));
	let interval: ReturnType<typeof setInterval> | undefined;
	const sync = () => runners.forEach((runner) => runner.sync());
	const checkPath = () => {
		for (const runner of runners) {
			if (!runner.checkPath()) continue;
			queueMicrotask(() => {
				if (interval !== undefined && options.enabled()) runner.sync();
			});
		}
	};
	const navigation = "navigation" in window && window.navigation instanceof EventTarget ? window.navigation : null;
	const stop = () => {
		clearInterval(interval);
		interval = undefined;
		navigation?.removeEventListener("currententrychange", checkPath);
		window.removeEventListener("popstate", checkPath);
		window.removeEventListener("pagehide", stop);
		runners.forEach((runner) => runner.reset());
	};
	const refresh = () => {
		if (!options.enabled()) {
			window.removeEventListener("pageshow", refresh);
			if (interval !== undefined) stop();
			return;
		}
		if (interval !== undefined) return;
		navigation?.addEventListener("currententrychange", checkPath);
		window.addEventListener("popstate", checkPath);
		window.addEventListener("pagehide", stop);
		window.addEventListener("pageshow", refresh);
		interval = setInterval(sync, 2000);
		sync();
	};
	return {
		name: "performance-patches",
		appliers: [
			{ type: "event", event: "extension:start", key: "patches-start", callback: refresh },
			{ type: "event", event: "extension:settings-refresh", key: "patches-refresh", callback: refresh },
		],
	};
}
