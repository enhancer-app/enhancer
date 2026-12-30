import type { PlatformType } from "$types/shared/platform.types.ts";

export type ChannelPinRecord = {
	id: string;
	platform: PlatformType;
	login: string;
	pinnedAt: number;
};

export interface SetChannelPinnedPayload {
	platform: PlatformType;
	login: string;
	pinned: boolean;
}

export interface AddChannelPinsPayload {
	platform: PlatformType;
	logins: string[];
}

export type LegacyPin = { id: string; login: string };

export interface MigrateLegacyPinsPayload {
	platform: PlatformType;
	pins: LegacyPin[];
}

export interface MigrateLegacyPinsResponse {
	migrated: number;
}

export interface GetChannelPinsPayload {
	platform: PlatformType;
}

export interface ChannelPinsPayload {
	platform: PlatformType;
	logins: string[];
}
