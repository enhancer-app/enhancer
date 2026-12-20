import { performancePatchesConfig } from "$shared/module/helpers/performance-patches.helper.ts";
import TwitchModule from "$twitch/twitch.module.ts";
import type { TwitchModuleConfig } from "$types/shared/module/module.types.ts";
import type { PerformancePatch } from "$types/shared/module/performance-patch.types.ts";

const COUNTER = '.channel-info-content strong[data-a-target="animated-channel-viewers-count"][aria-hidden="true"]';
const ATTRIBUTE = "data-enhancer-viewers";
const PATCHED = `${COUNTER}[${ATTRIBUTE}]`;

function findLiveCounter() {
	const counters = document.querySelectorAll(COUNTER);
	if (counters.length !== 1) return null;
	const counter = counters[0];
	const links = counter.closest(".channel-info-content")?.querySelectorAll<HTMLAnchorElement>("a[href]:has(> h1)");
	if (links?.length !== 1 || links[0].pathname !== window.location.pathname) return null;
	return counter;
}

const viewerCount: PerformancePatch = {
	attribute: ATTRIBUTE,
	css: `
		${PATCHED} > span:only-child { display: none !important; }
		${PATCHED}::before { font-feature-settings: "tnum"; content: attr(${ATTRIBUTE}) !important; }
	`,
	findTarget: findLiveCounter,
	prepare(counter) {
		const parent = counter.parentElement;
		const digits = counter.firstElementChild;
		const label = counter.nextElementSibling;
		if (!parent || !digits?.matches("span") || !label?.matches("p")) return null;
		const selected = () => {
			const selection = window.getSelection();
			return selection && !selection.isCollapsed && selection.containsNode(counter, true);
		};
		if (counter.matches(":hover") || selected()) return null;
		if (
			!counter.clientWidth ||
			!counter.clientHeight ||
			getComputedStyle(digits).display !== "inline" ||
			getComputedStyle(counter, "::before").content !== "none"
		) {
			return null;
		}
		const hasLabel = () =>
			label.clientWidth === 1 && label.clientHeight === 1 && getComputedStyle(label).position === "absolute";
		if (!hasLabel()) return null;
		return {
			measure: [counter, parent],
			read() {
				if (
					counter.parentElement !== parent ||
					counter.firstChild !== digits ||
					counter.childNodes.length !== 1 ||
					counter.nextElementSibling !== label ||
					label.childElementCount ||
					!label.textContent?.trim() ||
					digits.childNodes.length !== 1 ||
					digits.firstChild?.nodeType !== Node.TEXT_NODE ||
					!counter.matches(COUNTER)
				)
					return null;
				const value = digits.textContent;
				return value && /^(?:\d{1,7}|\d{1,3}(?:\u00a0\d{3}){1,2})$/.test(value) ? value : null;
			},
			observe(observer, suspend, signal) {
				const text = { childList: true, characterData: true, subtree: true };
				observer.observe(counter, { ...text, attributeFilter: ["aria-hidden", "data-a-target"] });
				observer.observe(label, text);
				observer.observe(parent, { childList: true });
				counter.addEventListener("pointerenter", suspend, { signal });
				document.addEventListener(
					"selectionchange",
					() => {
						if (selected()) suspend();
					},
					{ signal },
				);
			},
			applied: () =>
				hasLabel() &&
				getComputedStyle(digits).display === "none" &&
				getComputedStyle(counter, "::before").content === JSON.stringify(digits.textContent),
		};
	},
};

const SCROLLER =
	'section.chat-room[data-test-selector="chat-room-component-layout"] .chat-list--default > div > div.scrollable-area[data-a-target="chat-scroller"]';
const LOG =
	'div.chat-scrollable-area__message-container[data-test-selector="chat-scrollable-area__message-container"][role="log"]';
const CHAT_ATTRIBUTE = "data-enhancer-chat-size";

const chatSize: PerformancePatch = {
	attribute: CHAT_ATTRIBUTE,
	css: `${SCROLLER}[${CHAT_ATTRIBUTE}]:has(> ${LOG}:only-child) { contain: size; }`,
	findTarget() {
		const scrollers = document.querySelectorAll(SCROLLER);
		if (scrollers.length !== 1 || !findLiveCounter()) return null;
		const scroller = scrollers[0];
		if (!scroller.clientWidth || !scroller.clientHeight) return null;
		return scroller.querySelector('.chat-line__message[data-a-target="chat-line-message"]') ? scroller : null;
	},
	prepare(scroller) {
		const parent = scroller.parentElement;
		const log = scroller.firstElementChild;
		if (!parent || !log?.matches(LOG)) return null;
		const box = getComputedStyle(scroller);
		const wrapper = getComputedStyle(parent);
		const fillsChat = () =>
			wrapper.display === "flex" &&
			wrapper.flexDirection === "column" &&
			box.position === "relative" &&
			box.overflowY === "auto" &&
			box.overflowX === "hidden" &&
			scroller instanceof HTMLElement &&
			scroller.clientHeight > 0 &&
			scroller.clientWidth > 0 &&
			scroller.offsetHeight === parent.clientHeight &&
			scroller.offsetWidth === parent.clientWidth;
		if (box.contain !== "none" || !fillsChat()) return null;
		return {
			measure: [parent, scroller, log],
			scrollContainer: scroller,
			read: () =>
				scroller.parentElement === parent &&
				scroller.matches(SCROLLER) &&
				scroller.childNodes.length === 1 &&
				scroller.firstChild === log &&
				log.matches(LOG)
					? ""
					: null,
			observe(observer) {
				observer.observe(parent, { childList: true });
				observer.observe(scroller, { childList: true, attributeFilter: ["class", "data-a-target"] });
				observer.observe(log, { attributeFilter: ["class", "role", "data-test-selector"] });
			},
			applied: () => box.contain === "size" && fillsChat(),
		};
	},
};

export default class PerformancePatchesModule extends TwitchModule {
	readonly config: TwitchModuleConfig = performancePatchesConfig({
		host: "www.twitch.tv",
		buildKey: "__twilightBuildID",
		enabled: () => this.settings().performancePatchesEnabled === true,
		patches: [viewerCount, chatSize],
		onError: (message, error) => this.logger.warn(message, error),
	});
}
