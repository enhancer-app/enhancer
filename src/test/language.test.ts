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

test("applyLanguage translates class-based roots and sets RTL", async () => {
	const { applyLanguage } = await import("$shared/i18n/language.ts");
	class FakeElement {
		nodeType = 1;
		isConnected = true;
		parentElement: FakeElement | null = null;
		childNodes: any[] = [];
		attributes = new Map<string, string>();
		constructor(public classList: string[] = []) {}
		getAttribute(name: string) {
			return this.attributes.get(name) ?? null;
		}
		setAttribute(name: string, value: string) {
			this.attributes.set(name, value);
		}
		removeAttribute(name: string) {
			this.attributes.delete(name);
		}
		closest() {
			return null;
		}
		contains(other: any) {
			return this.childNodes.includes(other);
		}
		matches() {
			return this.classList.some((name) => name.startsWith("enhancer-"));
		}
		querySelectorAll() {
			return [];
		}
	}
	const root = new FakeElement(["enhancer-settings"]);
	const label = new FakeElement([]);
	label.parentElement = root;
	label.attributes.set("aria-label", "Settings");
	const text = { nodeType: 3, textContent: "Settings", parentElement: root };
	root.childNodes = [text, label];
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
		observe() {}
		disconnect() {}
	};
	globals.location = { protocol: "https:" };
	globals.document = {
		body: new FakeElement([]),
		documentElement: new FakeElement([]),
		querySelectorAll: () => [root],
	};
	try {
		applyLanguage("ar");
		expect(text.textContent).toBe("الإعدادات");
		expect(label.getAttribute("aria-label")).toBe("الإعدادات");
		expect(root.getAttribute("dir")).toBe("rtl");
		expect(root.getAttribute("lang")).toBe("ar");
		applyLanguage("en");
		expect(root.getAttribute("dir")).toBeNull();
	} finally {
		Object.assign(globals, previous);
	}
});
