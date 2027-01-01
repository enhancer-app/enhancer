import type { ChannelPinsHelper } from "$shared/module/helpers/channel-pins.helper.ts";
import type { QuickAccessLink } from "$types/shared/components/settings.component.types.ts";
import type { Signal } from "@preact/signals";

/** Seconds. `undefined` before the first answer, `null` when it cannot be read. */
export type WatchTimeValue = number | null | undefined;

export interface ChannelSectionComponentProps {
	displayName: Signal<string>;
	login: Signal<string>;
	sites: Signal<QuickAccessLink[]>;
	watchTime: Signal<WatchTimeValue>;
	logoUrl: string;
	pins: ChannelPinsHelper;
	pinningEnabled: Signal<boolean>;
	onOpenSettings: () => void;
}
