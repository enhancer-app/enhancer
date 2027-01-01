import { mountNicknameTooltip } from "$shared/components/nickname-tooltip/nickname-tooltip.component.tsx";
import {
	mountPaintGlowFilter,
	PAINT_DETECTION_ANIMATION,
	PAINT_GLOW_FILTER_ID,
} from "$shared/components/paint-glow-filter/paint-glow-filter.component.tsx";
import { realNameLabel } from "$shared/utils/nickname.utils.ts";
import type { EnhancerAccount } from "$types/apis/enhancer.apis.ts";

const PAINTED = ':is([data-seventv-painted-text="true"], [seventv-paint-id])';
const GLOW = "[data-enhancer-nickname-glow]";

export class ChatNicknameCustomizationHelper {
	private readonly vodNames = new WeakMap<HTMLElement, () => void>();

	// A paused replay can outlive both a settings change and a channel data refresh.
	prepareVodName(element: HTMLElement, account: EnhancerAccount | null): void {
		this.vodNames.get(element)?.();
		this.vodNames.delete(element);
		if (!account) return;
		const { customNickname } = account;
		const texts = customNickname ? this.findTextNodes(element).map((text) => ({ text, value: text.data })) : [];
		const font = element.style.fontFamily;
		this.vodNames.set(element, () => {
			if (customNickname && element.textContent === customNickname) {
				for (const { text, value } of texts) text.data = value;
			}
			element.style.fontFamily = font;
			element.style.removeProperty("--enhancer-nickname-glow");
			delete element.dataset.enhancerNicknameGlow;
			delete element.dataset.enhancerRealName;
			delete element.dataset.enhancerUsername;
			for (const painted of [element, ...element.querySelectorAll<HTMLElement>("[data-enhancer-paint-glow]")]) {
				delete painted.dataset.enhancerPaintGlow;
				painted.style.removeProperty("--enhancer-paint-filter");
			}
		});
	}

	static readonly GLOW_STYLES = `
		${GLOW}:not(${PAINTED}, :has(${PAINTED})) {
			color: var(--enhancer-nickname-glow);
			font-weight: bold;
			text-shadow: var(--enhancer-nickname-glow) 0 0 10px;
		}
		${GLOW}${PAINTED}, ${GLOW} ${PAINTED} {
			animation: ${PAINT_DETECTION_ANIMATION} 0s;
			transition: background-image 1ms allow-discrete;
		}
		${PAINTED}[data-enhancer-paint-glow] {
			filter: var(--enhancer-paint-filter) url("#${PAINT_GLOW_FILTER_ID}") !important;
		}
		@keyframes ${PAINT_DETECTION_ANIMATION} {
			to { --enhancer-paint-detected: 1; }
		}
	`;

	applyNickname(usernameElement: HTMLElement, nickname: string, displayName: string): void {
		const texts = this.findTextNodes(usernameElement);
		const name = displayName.trim().toLowerCase();
		const target =
			texts.find((text) => text.data.trim().toLowerCase() === name) ??
			texts.find((text) => !["", "@"].includes(text.data.trim())) ??
			texts[0];
		if (!target) {
			usernameElement.textContent = nickname;
			return;
		}
		for (const text of texts) text.data = text === target ? nickname : "";
	}

	private findTextNodes(node: Node): Text[] {
		return [...node.childNodes].flatMap((child) =>
			child.nodeType === 3 ? [child as Text] : this.findTextNodes(child),
		);
	}

	applyRealName(usernameElement: HTMLElement, displayName: string, login: string): void {
		usernameElement.dataset.enhancerRealName = realNameLabel(displayName, login);
		mountNicknameTooltip();
	}

	applyGlowEffect(usernameElement: HTMLElement, fallbackColor: string | undefined): void {
		const nestedElement = usernameElement.firstChild?.firstChild as HTMLElement | null | undefined;
		const color = usernameElement.style.color || nestedElement?.style?.color || fallbackColor || "white";
		usernameElement.style.setProperty("--enhancer-nickname-glow", color);
		usernameElement.dataset.enhancerNicknameGlow = "";
		mountPaintGlowFilter();
	}

	applyCustomFont(usernameElement: HTMLElement, customFont: string, defaultFont: string): void {
		if (!customFont || customFont.trim() === "") {
			usernameElement.style.fontFamily = defaultFont;
			return;
		}

		const fontStack = customFont
			.split(",")
			.map((font) => `'${font.trim()}'`)
			.join(", ");

		usernameElement.style.fontFamily = `${fontStack}, ${defaultFont}`;
	}
}
