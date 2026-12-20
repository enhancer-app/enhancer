import type { PerformancePatch } from "$types/shared/module/performance-patch.types.ts";

const PANEL =
	'html[data-theme="next"] #channel-chatroom #chatroom-footer > div#chat-emotes-picker-panel[data-card="true"]';
const CLOSED = 'div:only-child[inert][style^="max-height: 0vh;"].overflow-hidden';
const CONTENT = "div:only-child.opacity-0.overflow-y-auto";
const ATTRIBUTE = "data-enhancer-idle-picker";

export const emotePicker: PerformancePatch = {
	reapplyOnNavigation: true,
	attribute: ATTRIBUTE,
	css: `${PANEL}[${ATTRIBUTE}] > ${CLOSED} > ${CONTENT} { content-visibility: hidden; }`,
	findTarget() {
		const panels = [...document.querySelectorAll(PANEL)].filter((panel) => panel.clientWidth > 0);
		if (panels.length !== 1) return null;
		const channel = panels[0].closest(".under-header");
		const links = channel?.querySelectorAll<HTMLAnchorElement>(
			'main[data-page-scroll] a[data-testid="channel-home-tab"]',
		);
		if (links?.length !== 1 || links[0].pathname !== window.location.pathname) return null;
		return panels[0];
	},
	prepare(panel) {
		const footer = panel.parentElement;
		const wrapper = panel.firstElementChild;
		const content = wrapper?.firstElementChild;
		if (!footer || !wrapper || !content) return null;
		const closed = () =>
			panel.parentElement === footer &&
			panel.matches(PANEL) &&
			panel.firstElementChild === wrapper &&
			wrapper.matches(CLOSED) &&
			wrapper.firstElementChild === content &&
			content.matches(CONTENT);
		if (!closed() || !content.querySelector('[id^="emote-picker-section"] img')) return null;
		const style = getComputedStyle(content);
		const collapsed = () =>
			panel.clientHeight === 0 && wrapper.clientHeight === 0 && content.scrollTop === 0 && style.opacity === "0";
		if (!collapsed() || style.contentVisibility !== "visible") return null;
		return {
			measure: [footer, panel, wrapper, content],
			read: () => (closed() ? "" : null),
			observe(observer) {
				observer.observe(panel, { childList: true, attributeFilter: ["id", "data-card"] });
				observer.observe(wrapper, { childList: true, attributeFilter: ["class", "style", "inert"] });
				observer.observe(content, { attributeFilter: ["class", "style"] });
			},
			applied: () => collapsed() && style.contentVisibility === "hidden",
		};
	},
};
