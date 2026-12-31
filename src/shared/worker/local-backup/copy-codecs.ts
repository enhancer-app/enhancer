import { getChannelLinkId } from "$shared/utils/follows-links.utils.ts";
import type { CopyCodec } from "$shared/worker/local-backup/copy-store.ts";
import { createWatchtimeId } from "$shared/worker/watchtime/watchtime.utils.ts";
import type { PlatformType } from "$types/shared/platform.types.ts";
import type { ChannelLinkRecord } from "$types/shared/worker/channel-links-worker.types.ts";
import type { ChannelPinRecord } from "$types/shared/worker/pins-worker.types.ts";
import type { WatchtimeRecord } from "$types/shared/worker/worker.types.ts";

export interface SharedContent {
	pins: ChannelPinRecord[];
	links: ChannelLinkRecord[];
}

export interface WatchtimeSummary {
	records: number;
	/** Total watch time in seconds. */
	time: number;
}

export interface SharedSummary {
	pins: number;
	links: number;
}

type WatchtimeRow = [username: string, time: number, firstUpdate: number, lastUpdate: number];
type PinRow = [platform: PlatformType, login: string, pinnedAt: number];
type LinkRow = [twitch: string, kick: string, primary: PlatformType, updatedAt: number];

const PLATFORMS: PlatformType[] = ["twitch", "kick"];

export const watchtimeCodec: CopyCodec<WatchtimeRecord[], WatchtimeSummary> = {
	encode(records) {
		const rows: Record<PlatformType, WatchtimeRow[]> = { twitch: [], kick: [] };
		for (const { platform, username, time, firstUpdate, lastUpdate } of records) {
			const row: WatchtimeRow = [username, time, toTimestamp(firstUpdate), toTimestamp(lastUpdate)];
			if (isPlatform(platform) && isWatchtimeRow(row)) rows[platform].push(row);
		}
		return JSON.stringify(rows);
	},
	decode(data) {
		const parsed = parseObject(data);
		const records = new Map<string, WatchtimeRecord>();
		for (const platform of PLATFORMS) {
			const rows = parsed?.[platform];
			if (!Array.isArray(rows) || !rows.every(isWatchtimeRow)) return null;
			for (const [username, time, firstUpdate, lastUpdate] of rows) {
				const id = createWatchtimeId(platform, username);
				records.set(id, { id, platform, username, time, firstUpdate, lastUpdate });
			}
		}
		return [...records.values()];
	},
	summarize(records) {
		return { records: records.length, time: records.reduce((total, { time }) => total + time, 0) };
	},
};

export const sharedCodec: CopyCodec<SharedContent, SharedSummary> = {
	encode({ pins, links }) {
		const pinRows = pins.map(({ platform, login, pinnedAt }) => [platform, login, toTimestamp(pinnedAt)]);
		const linkRows = links.map(({ twitch, kick, primary, updatedAt }) => [
			twitch,
			kick,
			primary === "kick" ? "kick" : "twitch",
			toTimestamp(updatedAt),
		]);
		return JSON.stringify({ pins: pinRows.filter(isPinRow), links: linkRows.filter(isLinkRow) });
	},
	decode(data) {
		const parsed = parseObject(data);
		const pins = parsed?.pins;
		const links = parsed?.links;
		if (!Array.isArray(pins) || !pins.every(isPinRow)) return null;
		if (!Array.isArray(links) || !links.every(isLinkRow)) return null;
		return {
			pins: pins.map(([platform, login, pinnedAt]) => ({ id: `${platform}:${login}`, platform, login, pinnedAt })),
			links: links.map(([twitch, kick, primary, updatedAt]) => ({
				id: getChannelLinkId(twitch, kick),
				twitch,
				kick,
				primary,
				updatedAt,
			})),
		};
	},
	summarize({ pins, links }) {
		return { pins: pins.length, links: links.length };
	},
};

function parseObject(data: string): Record<string, unknown> | null {
	try {
		const parsed: unknown = JSON.parse(data);
		return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : null;
	} catch {
		return null;
	}
}

// One odd record from an old version or an import must not make the whole copy unreadable.
function toTimestamp(value: unknown): number {
	return isNumber(value) ? value : 0;
}

function isNumber(value: unknown): value is number {
	return Number.isFinite(value);
}

function isPlatform(value: unknown): value is PlatformType {
	return value === "twitch" || value === "kick";
}

function isName(value: unknown): value is string {
	return typeof value === "string" && value !== "";
}

function isWatchtimeRow(row: unknown): row is WatchtimeRow {
	if (!Array.isArray(row) || row.length !== 4) return false;
	const [username, time, firstUpdate, lastUpdate] = row;
	return isName(username) && isNumber(time) && time >= 0 && isNumber(firstUpdate) && isNumber(lastUpdate);
}

function isPinRow(row: unknown): row is PinRow {
	if (!Array.isArray(row) || row.length !== 3) return false;
	const [platform, login, pinnedAt] = row;
	return isPlatform(platform) && isName(login) && isNumber(pinnedAt);
}

function isLinkRow(row: unknown): row is LinkRow {
	if (!Array.isArray(row) || row.length !== 4) return false;
	const [twitch, kick, primary, updatedAt] = row;
	return isName(twitch) && isName(kick) && isPlatform(primary) && isNumber(updatedAt);
}
