import { t } from "$shared/i18n/i18n.ts";
import type {
	EmoteBarClickAction,
	EmoteBarPointerEvent,
	EmoteBarSentMessage,
} from "$types/platforms/twitch/twitch.emote-bar.types.ts";

export const EMOTE_BAR_DUPLICATE_WINDOW = 30_000;
export const EMOTE_BAR_DUPLICATE_SUFFIX = " \u034F";

export function isMacPlatform(platform = globalThis.navigator?.platform ?? ""): boolean {
	return /Mac|iPhone|iPad|iPod/i.test(platform);
}

export function getEmoteClickAction(
	event: EmoteBarPointerEvent,
	isMac: boolean,
	sendOnClick = false,
): EmoteBarClickAction {
	const plainAction = sendOnClick ? "send" : "insert";
	const modifierAction = sendOnClick ? "insert" : "send";
	if (event.type === "contextmenu") return isMac && event.ctrlKey ? modifierAction : "remove";
	if (isMac) {
		if (event.metaKey) return modifierAction;
		return event.ctrlKey ? "none" : plainAction;
	}
	return event.ctrlKey ? modifierAction : plainAction;
}

export function getEmoteClickHint(isMac: boolean, sendOnClick: boolean): string {
	const modifier = isMac ? "Cmd" : "Ctrl";
	return sendOnClick
		? t("stream.emoteBar.clickSendsHint", { modifier })
		: t("stream.emoteBar.modifierSendsHint", { modifier });
}

export function condenseWhitespace(message: string): string {
	return message.replace(/\s+/g, " ").trim();
}

export function buildEmoteMessage(
	name: string,
	previous: EmoteBarSentMessage | null,
	now: number,
	emoteOnly: boolean,
): string {
	if (emoteOnly || !previous || now - previous.at >= EMOTE_BAR_DUPLICATE_WINDOW) return name;
	return condenseWhitespace(previous.message) === name ? `${name}${EMOTE_BAR_DUPLICATE_SUFFIX}` : name;
}
