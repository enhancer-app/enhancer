import arabic from "./ar.json";

export type EnhancerLanguage = "en" | "ar";

const translations = arabic as Record<string, string>;
export const ROOT_SELECTOR = '[id^="enhancer-"], [class*="enhancer-"]';
const EXCLUDED_CLASS_PREFIXES = [
	"enhancer-badges",
	"enhancer-chat-",
	"enhancer-giphy-",
	"enhancer-highlighted-",
	"enhancer-mention-",
	"enhancer-message",
	"enhancer-nickname-",
	"enhancer-paint-",
];
const ATTRIBUTES = ["aria-label", "title", "placeholder"] as const;

let currentLanguage: EnhancerLanguage = "en";
let observer: MutationObserver | null = null;
let translating = false;
let scheduled: ReturnType<typeof setTimeout> | null = null;
const dirtyRoots = new Set<Element>();

export function isEnhancerLanguage(value: unknown): value is EnhancerLanguage {
	return value === "en" || value === "ar";
}

const PATTERNS: Array<[RegExp, string]> = [
	[/^What's new in (.+)$/, "الجديد في $1"],
	[/^Nickname must be at most (\d+) characters$/, "يجب ألا يتجاوز الاسم المستعار $1 حرفًا"],
];

export function translateText(text: string, language: EnhancerLanguage = currentLanguage): string {
	if (language !== "ar") return text;
	const trimmed = text.trim();
	const translated = translations[trimmed];
	if (translated) return text.replace(trimmed, translated);
	for (const [pattern, replacement] of PATTERNS) {
		if (pattern.test(trimmed)) return text.replace(trimmed, trimmed.replace(pattern, replacement));
	}
	return text;
}

function translateNode(node: Node): void {
	if (node.nodeType === Node.TEXT_NODE) {
		const parent = node.parentElement;
		if (!parent || parent.closest("script, style, textarea")) return;
		const translated = translateText(node.textContent ?? "");
		if (translated !== node.textContent) node.textContent = translated;
		return;
	}
	if (!(node instanceof Element)) return;
	for (const attribute of ATTRIBUTES) {
		const value = node.getAttribute(attribute);
		if (value) {
			const translated = translateText(value);
			if (translated !== value) node.setAttribute(attribute, translated);
		}
	}
	for (const child of node.childNodes) translateNode(child);
}

function isExcluded(element: Element): boolean {
	for (const className of element.classList ?? []) {
		if (EXCLUDED_CLASS_PREFIXES.some((prefix) => className.startsWith(prefix))) return true;
	}
	return false;
}

export function findRoots(scope: ParentNode = document): Element[] {
	const matches = [...scope.querySelectorAll(ROOT_SELECTOR)].filter((element) => !isExcluded(element));
	return matches.filter((element) => !matches.some((other) => other !== element && other.contains(element)));
}

function translateRoots(only?: Iterable<Element>): void {
	if (currentLanguage !== "ar" || translating) return;
	translating = true;
	try {
		const roots = only ? [...only].filter((root) => root.isConnected !== false) : findRoots();
		if (roots.length === 0 && location.protocol === "chrome-extension:") {
			document.documentElement.setAttribute("dir", "rtl");
			document.documentElement.setAttribute("lang", "ar");
			translateNode(document.body);
		}
		for (const root of roots) {
			root.setAttribute("dir", "rtl");
			root.setAttribute("lang", "ar");
			translateNode(root);
		}
	} finally {
		translating = false;
	}
}

export function applyLanguage(language: EnhancerLanguage): void {
	currentLanguage = language;
	if (language !== "ar") {
		observer?.disconnect();
		observer = null;
		if (scheduled) clearTimeout(scheduled);
		scheduled = null;
		dirtyRoots.clear();
		for (const root of findRoots()) {
			root.removeAttribute("dir");
			root.removeAttribute("lang");
		}
		if (location.protocol === "chrome-extension:") {
			document.documentElement.removeAttribute("dir");
			document.documentElement.setAttribute("lang", "en");
		}
		return;
	}
	translateRoots();
	if (!observer) {
		observer = new MutationObserver((mutations) => {
			for (const mutation of mutations) {
				const target = mutation.target instanceof Element ? mutation.target : mutation.target.parentElement;
				const containing = target?.closest(ROOT_SELECTOR);
				if (containing && !isExcluded(containing)) dirtyRoots.add(containing);
				for (const node of mutation.addedNodes) {
					if (!(node instanceof Element)) continue;
					if (node.matches(ROOT_SELECTOR) && !isExcluded(node)) dirtyRoots.add(node);
					for (const root of findRoots(node)) dirtyRoots.add(root);
				}
			}
			if ((dirtyRoots.size === 0 && location.protocol !== "chrome-extension:") || scheduled) return;
			scheduled = setTimeout(() => {
				scheduled = null;
				const roots = [...dirtyRoots];
				dirtyRoots.clear();
				translateRoots(roots);
			}, 50);
		});
		observer.observe(document.body, { childList: true, subtree: true, characterData: true });
	}
}

export async function applyStoredLanguage(): Promise<void> {
	try {
		const stored = await chrome.storage.local.get("enhancer.settings.global");
		const settings = stored["enhancer.settings.global"] as { language?: unknown } | undefined;
		if (isEnhancerLanguage(settings?.language)) applyLanguage(settings.language);
	} catch {
		// Extension pages keep the English default when storage is unavailable.
	}
}
