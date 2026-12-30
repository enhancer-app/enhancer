import type WorkerService from "$shared/worker/worker.service.ts";
import type { PlatformType } from "$types/shared/platform.types.ts";
import type {
	CrossPlatformChannel,
	FollowsPlatformFilter,
	FollowsSortOrder,
} from "$types/shared/worker/cross-platform-follows-worker.types.ts";
import type { ComponentChildren } from "preact";

export type CrossPlatformFollowsComponentProps = {
	hostPlatform: PlatformType;
	workerService: WorkerService;
	title: string | null;
	pinsEnabled: boolean;
	sort: FollowsSortOrder;
	onSortChange: (sort: FollowsSortOrder) => void;
	platformFilter: FollowsPlatformFilter;
	onPlatformFilterChange: (filter: FollowsPlatformFilter) => void;
	listSize: number;
	onListSizeChange: (size: number) => void;
	onNavigate: (url: string) => void;
};

export type SidebarChannel = CrossPlatformChannel & {
	platform: PlatformType;
	linked?: LinkedChannels;
	stale?: boolean;
};

export type LinkedChannels = {
	channels: Record<PlatformType, SidebarChannel>;
	primary: PlatformType;
};

export type ChannelMenuState = { channel: SidebarChannel; anchor: Element; x: number; y: number };

export type ChannelMenuProps = Omit<ChannelMenuState, "channel"> & {
	title: string;
	host: PlatformType;
	onClose: () => void;
	children: ComponentChildren;
};

export type ChannelContextMenuProps = ChannelMenuState & {
	host: PlatformType;
	pinsEnabled: boolean;
	onTogglePin: (channel: SidebarChannel) => void;
	onLink: (channel: SidebarChannel) => void;
	onPrefer: (channel: SidebarChannel, primary: PlatformType) => void;
	onUnlink: (channel: SidebarChannel) => void;
	onClose: () => void;
};

export type LinkChannelDialogProps = {
	channel: SidebarChannel;
	channels: SidebarChannel[];
	host: PlatformType;
	onLink: (target: SidebarChannel, primary: PlatformType) => void;
	onClose: () => void;
};

export type ChannelTooltipContentProps = {
	channel: SidebarChannel;
	now: number;
	resolvePreviewUrl: (platform: PlatformType, login: string) => Promise<string | null>;
};

export type SidebarChannelHoverProps = {
	rowSelector: string;
	readChannel: (row: HTMLElement) => SidebarChannel | null;
	resolvePreviewUrl: (platform: PlatformType, login: string) => Promise<string | null>;
};

export type SidebarChannelRowProps = {
	channel: SidebarChannel;
	host: PlatformType;
	compact: boolean;
	now: number;
	onTogglePin?: (channel: SidebarChannel) => void;
	onContextMenu?: (event: MouseEvent, channel: SidebarChannel) => void;
	onNavigate: (url: string) => void;
	resolvePreviewUrl: (platform: PlatformType, login: string) => Promise<string | null>;
};
