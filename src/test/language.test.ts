import { expect, test } from "bun:test";
import { isEnhancerLanguage, translateText } from "$shared/i18n/language.ts";
import { GLOBAL_DEFAULT_SETTINGS, sanitizeGlobalSettings } from "$shared/settings/global-settings.constants.ts";

test("English is the default language", () => {
	expect(GLOBAL_DEFAULT_SETTINGS.language).toBe("en");
	expect(translateText("Settings", "en")).toBe("Settings");
});

test("Arabic translates known interface text and keeps unknown text", () => {
	expect(translateText("Settings", "ar")).toBe("الإعدادات");
	expect(translateText("Something new", "ar")).toBe("Something new");
	expect(translateText("What's new in 5.5.0", "ar")).toBe("الجديد في 5.5.0");
	expect(translateText("Live", "ar")).toBe("Live");
});

test("only supported languages are accepted from stored settings", () => {
	expect(isEnhancerLanguage("ar")).toBe(true);
	expect(sanitizeGlobalSettings({ language: "ar" })).toEqual({ language: "ar" });
	expect(sanitizeGlobalSettings({ language: "fr" })).toEqual({});
});

test("applyLanguage translates class-based roots, observer additions and extension pages", async () => {
	const { applyLanguage } = await import("$shared/i18n/language.ts");
	class FakeElement {
		nodeType = 1;
		isConnected = true;
		parentElement: FakeElement | null = null;
		childNodes: any[] = [];
		attributes = new Map<string, string>();
		constructor(
			public classList: string[] = [],
			public id = "",
		) {}
		getAttribute(name: string) {
			return this.attributes.get(name) ?? null;
		}
		setAttribute(name: string, value: string) {
			this.attributes.set(name, value);
		}
		removeAttribute(name: string) {
			this.attributes.delete(name);
		}
		matches(selector: string) {
			return selector.split(",").some((part) => {
				const trimmed = part.trim();
				if (trimmed === '[id^="enhancer-"]') return this.id.startsWith("enhancer-");
				if (trimmed === '[class*="enhancer-"]') return this.classList.some((name) => name.includes("enhancer-"));
				return this.classList.includes(trimmed.replace(".", ""));
			});
		}
		closest(selector: string) {
			let current: FakeElement | null = this;
			while (current) {
				if (current.matches(selector)) return current;
				current = current.parentElement;
			}
			return null;
		}
		contains(other: any): boolean {
			return this.childNodes.some((child) => child === other || child.contains?.(other));
		}
		querySelectorAll(selector: string): FakeElement[] {
			const found: FakeElement[] = [];
			for (const child of this.childNodes) {
				if (!(child instanceof FakeElement)) continue;
				if (child.matches(selector)) found.push(child);
				found.push(...child.querySelectorAll(selector));
			}
			return found;
		}
	}
	const makeText = (parent: FakeElement, textContent: string) => {
		const text = { nodeType: 3, textContent, parentElement: parent };
		parent.childNodes.push(text);
		return text;
	};
	const root = new FakeElement(["enhancer-settings"]);
	const label = new FakeElement([]);
	label.parentElement = root;
	label.attributes.set("aria-label", "Settings");
	root.childNodes.push(label);
	const text = makeText(root, "Settings");
	let observerCallback: ((mutations: any[]) => void) | null = null;
	const globals = globalThis as any;
	const previous = {
		document: globals.document,
		Element: globals.Element,
		Node: globals.Node,
		MutationObserver: globals.MutationObserver,
		location: globals.location,
	};
	globals.Element = FakeElement;
	globals.Node = { TEXT_NODE: 3 };
	globals.MutationObserver = class {
		constructor(callback: (mutations: any[]) => void) {
			observerCallback = callback;
		}
		observe() {}
		disconnect() {}
	};
	globals.location = { protocol: "https:" };
	const page = new FakeElement([]);
	page.childNodes.push(root);
	root.parentElement = page;
	globals.document = {
		body: page,
		documentElement: new FakeElement([]),
		querySelectorAll: (selector: string) => page.querySelectorAll(selector),
	};
	try {
		applyLanguage("ar");
		expect(text.textContent).toBe("الإعدادات");
		expect(label.getAttribute("aria-label")).toBe("الإعدادات");
		expect(root.getAttribute("dir")).toBe("rtl");
		expect(root.getAttribute("lang")).toBe("ar");
		const lateRoot = new FakeElement(["enhancer-watchtime"]);
		lateRoot.parentElement = page;
		const lateText = makeText(lateRoot, "Settings");
		page.childNodes.push(lateRoot);
		(observerCallback as ((mutations: any[]) => void) | null)?.([{ target: page, addedNodes: [lateRoot] }]);
		await new Promise((resolve) => setTimeout(resolve, 70));
		expect(lateText.textContent).toBe("الإعدادات");
		expect(lateRoot.getAttribute("dir")).toBe("rtl");
		applyLanguage("en");
		expect(root.getAttribute("dir")).toBeNull();
		globals.location = { protocol: "chrome-extension:" };
		const extensionBody = new FakeElement([]);
		const extensionPage = new FakeElement([]);
		extensionPage.childNodes.push(extensionBody);
		extensionBody.parentElement = extensionPage;
		globals.document = {
			body: extensionBody,
			documentElement: new FakeElement([]),
			querySelectorAll: (selector: string) => extensionPage.querySelectorAll(selector),
		};
		applyLanguage("ar");
		const lateExtensionText = makeText(extensionBody, "Settings");
		(observerCallback as ((mutations: any[]) => void) | null)?.([
			{ target: extensionBody, addedNodes: [lateExtensionText] },
		]);
		await new Promise((resolve) => setTimeout(resolve, 70));
		expect(lateExtensionText.textContent).toBe("الإعدادات");
		expect(globals.document.documentElement.getAttribute("dir")).toBe("rtl");
		expect(globals.document.documentElement.getAttribute("lang")).toBe("ar");
		applyLanguage("en");
		expect(globals.document.documentElement.getAttribute("dir")).toBeNull();
		expect(globals.document.documentElement.getAttribute("lang")).toBe("en");
	} finally {
		Object.assign(globals, previous);
	}
});
