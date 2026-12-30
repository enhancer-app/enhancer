import { isChannelLogin } from "$shared/utils/channel-login.utils.ts";
import type { BackupPage, BackupPins, BatchImportResult } from "$types/shared/utils/backup.types.ts";

export async function fetchAllPages<T>(
	fetchPage: (page: number) => Promise<BackupPage<T> | null>,
	pageSize: number,
): Promise<T[]> {
	const items: T[] = [];
	for (let page = 1; ; page++) {
		const response = await fetchPage(page);
		if (!response) throw new Error("Watchtime export incomplete");
		items.push(...response.data);
		if (response.data.length < pageSize) return items;
	}
}

export async function importInBatches<T>(
	items: T[],
	batchSize: number,
	run: (item: T) => Promise<unknown>,
): Promise<BatchImportResult> {
	let imported = 0;
	let failed = 0;
	for (let start = 0; start < items.length; start += batchSize) {
		const results = await Promise.allSettled(items.slice(start, start + batchSize).map(run));
		for (const result of results) {
			if (result.status === "fulfilled" && result.value !== null && result.value !== undefined) imported++;
			else failed++;
		}
	}
	return { imported, failed };
}

export function readBackupPins(pins: unknown[]): BackupPins {
	const valid = pins.filter(isChannelLogin);
	return { logins: [...new Set(valid.map((login) => login.toLowerCase()))], invalid: pins.length - valid.length };
}

/** Pins that still wait for the migration must survive an import, which replaces all settings. */
export function keepLegacyPins(
	imported: Record<string, unknown>,
	current: { pinnedStreamers: string[] },
): Record<string, unknown> {
	const fromFile = Array.isArray(imported.pinnedStreamers) ? imported.pinnedStreamers : [];
	const ids = fromFile.filter((id): id is string => typeof id === "string");
	return { ...imported, pinnedStreamers: [...new Set([...current.pinnedStreamers, ...ids])] };
}

export function isPlainObject(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null && !Array.isArray(value);
}
