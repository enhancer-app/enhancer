import type { Signal } from "@preact/signals";

export type KickChannelPanel = {
	wrapper: HTMLElement;
	login: string;
	watchTime: Signal<number>;
};
