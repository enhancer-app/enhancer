import { Database } from "$shared/worker/database/database.ts";
import { WatchtimeDatabaseMigrator } from "$shared/worker/watchtime/watchtime.database-migrator.ts";
import { createWatchtimeId } from "$shared/worker/watchtime/watchtime.utils.ts";
import type { PlatformType } from "$types/shared/platform.types.ts";
import type { WatchtimeBatch, WatchtimeRecord } from "$types/shared/worker/worker.types.ts";

export class WatchtimeDatabase extends Database {
	protected readonly dbName = "enhancer_watchtime";
	protected readonly dbVersion = 4;
	private readonly storeName = "watchtime";

	private readonly migrator = new WatchtimeDatabaseMigrator(this.storeName, this.logger);

	constructor() {
		super("watchtime-db");
	}

	protected onUpgrade(event: IDBVersionChangeEvent, db: IDBDatabase): void {
		this.migrator.migrate(event, db, this.dbVersion);
	}

	async getWatchtime(platform: PlatformType, username: string): Promise<WatchtimeRecord | null> {
		const id = createWatchtimeId(platform, username);
		const result = await this.request<WatchtimeRecord | undefined>(this.storeName, "readonly", (store) =>
			store.get(id),
		);
		return result ?? null;
	}

	async addWatchtime({ at, entries }: WatchtimeBatch): Promise<void> {
		await this.transaction(this.storeName, "readwrite", (tx) => {
			const store = tx.objectStore(this.storeName);
			for (const { platform, username, seconds } of entries) {
				const normalizedUsername = username.toLowerCase();
				const id = createWatchtimeId(platform, normalizedUsername);
				const request = store.get(id);
				request.onsuccess = () => {
					const existing = request.result as WatchtimeRecord | undefined;
					// An earlier try of this batch was saved, although its connection was lost.
					if (existing?.lastUpdate === at) return;
					const watchtime: WatchtimeRecord = existing
						? { ...existing, time: existing.time + seconds, lastUpdate: at }
						: { id, platform, username: normalizedUsername, time: seconds, firstUpdate: at, lastUpdate: at };
					store.put(watchtime);
				};
			}
		});
	}

	async getAllWatchtimePaginated(platform: PlatformType, page: number, pageSize: number): Promise<WatchtimeRecord[]> {
		if (pageSize <= 0) {
			throw new Error("Page size must be a positive number");
		}

		const range = IDBKeyRange.bound([platform, 0], [platform, Number.POSITIVE_INFINITY]);
		return this.readRange<WatchtimeRecord>(this.storeName, "by_platform_time", range, "prev", {
			offset: (page - 1) * pageSize,
			limit: pageSize,
		});
	}

	async countWatchtime(platform: PlatformType): Promise<number> {
		const range = IDBKeyRange.bound([platform, 0], [platform, Number.POSITIVE_INFINITY]);
		return this.request<number>(this.storeName, "readonly", (store) => store.index("by_platform_time").count(range));
	}

	async getPlatformWatchtime(platform: PlatformType): Promise<WatchtimeRecord[]> {
		const range = IDBKeyRange.bound([platform, 0], [platform, Number.POSITIVE_INFINITY]);
		return this.request<WatchtimeRecord[]>(this.storeName, "readonly", (store) =>
			store.index("by_platform_time").getAll(range),
		);
	}

	async setWatchtime(watchtime: WatchtimeRecord): Promise<void> {
		await this.request<void>(this.storeName, "readwrite", (store) => store.put(watchtime));
	}
}
