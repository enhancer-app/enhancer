import type { WatchTimeValue } from "$types/shared/components/channel-section.component.types.ts";
import type { Signal } from "@preact/signals";

export type KickChannelPanel = {
	wrapper: HTMLElement;
	login: string;
	watchTime: Signal<WatchTimeValue>;
};
