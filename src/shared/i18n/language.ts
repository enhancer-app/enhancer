import arabic from "./ar.json";

export type EnhancerLanguage = "en" | "ar";

const translations = arabic as Record<string, string>;
const ROOT_SELECTOR = '[id^="enhancer-"]';
const ATTRIBUTES = ["aria-label", "title", "placeholder"] as const;

let currentLanguage: EnhancerLanguage = "en";
let observer: MutationObserver | null = null;
let translating = false;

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

function translateRoots(): void {
	if (currentLanguage !== "ar" || translating) return;
	translating = true;
	try {
		const roots = document.querySelectorAll(ROOT_SELECTOR);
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
		for (const root of document.querySelectorAll(ROOT_SELECTOR)) {
			root.removeAttribute("dir");
			root.removeAttribute("lang");
		}
		return;
	}
	translateRoots();
	if (!observer) {
		observer = new MutationObserver(() => translateRoots());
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
