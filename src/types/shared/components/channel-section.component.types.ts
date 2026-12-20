import type { ChannelPinsHelper } from "$shared/module/helpers/channel-pins.helper.ts";
import type { QuickAccessLink } from "$types/shared/components/settings.component.types.ts";
import type { Signal } from "@preact/signals";

export interface ChannelSectionComponentProps {
	displayName: Signal<string>;
	login: Signal<string>;
	sites: Signal<QuickAccessLink[]>;
	watchTime: Signal<number>;
	logoUrl: string;
	pins: ChannelPinsHelper;
	pinningEnabled: Signal<boolean>;
	onOpenSettings: () => void;
}
