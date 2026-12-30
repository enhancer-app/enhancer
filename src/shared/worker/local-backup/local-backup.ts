import { Logger } from "$shared/logger/logger.ts";
import type { RestoreCopy } from "$shared/worker/database/database.ts";
import type { SharedDatabase } from "$shared/worker/database/shared.database.ts";
import { type SharedContent, sharedCodec, watchtimeCodec } from "$shared/worker/local-backup/copy-codecs.ts";
import { CopyStore } from "$shared/worker/local-backup/copy-store.ts";
import type { WatchtimeDatabase } from "$shared/worker/watchtime/watchtime.database.ts";
import type { WatchtimeRecord } from "$types/shared/worker/worker.types.ts";

export const WATCHTIME_COPY_INTERVAL = 10 * 60 * 1000;
export const WATCHTIME_RETRY_DELAY = 60 * 1000;
export const SHARED_COPY_DELAY = 1000;

/** Copies watch time, pins and links to extension storage, which survives when the browser deletes IndexedDB. */
export class LocalBackup {
	private readonly logger = new Logger({ context: "local-backup", source: "background" });
	private readonly watchtimeCopies = new CopyStore<WatchtimeRecord[]>("watchtime", watchtimeCodec, this.logger);
	private readonly sharedCopies = new CopyStore<SharedContent>("shared", sharedCodec, this.logger);
	private queue: Promise<void> = Promise.resolve();
	private sharedCopyPlanned = false;
	private watchtimePause = { since: 0, duration: 0 };

	constructor(
		private readonly watchtimeDatabase: WatchtimeDatabase,
		private readonly sharedDatabase: SharedDatabase,
	) {
		watchtimeDatabase.restoreNewDatabaseFrom(() => this.loadWatchtime());
		sharedDatabase.restoreNewDatabaseFrom(() => this.loadShared());
		watchtimeDatabase.onChange(() => this.copyWatchtimeWhenDue());
		sharedDatabase.onChange(() => this.planSharedCopy());
	}

	/** Catches up on changes the previous background had no time to copy. */
	start(): void {
		this.planSharedCopy();
		this.copyWatchtimeWhenDue();
	}

	private planSharedCopy(): void {
		if (this.sharedCopyPlanned) return;
		this.sharedCopyPlanned = true;
		setTimeout(() => {
			this.sharedCopyPlanned = false;
			this.enqueue("pins and links", () => this.copyShared());
		}, SHARED_COPY_DELAY);
	}

	// Checked on every write instead of with a timer, because the browser can stop the background at any time.
	private copyWatchtimeWhenDue(): void {
		if (isWithin(this.watchtimePause.since, this.watchtimePause.duration)) return;
		this.watchtimePause = { since: Date.now(), duration: WATCHTIME_RETRY_DELAY };
		this.enqueue("watch time", () => this.copyWatchtime());
	}

	private enqueue(name: string, copy: () => Promise<void>): void {
		this.queue = this.queue
			.then(copy)
			.catch((error) => this.logger.warn(`Failed to copy ${name}, keeping the previous copy:`, error));
	}

	private async copyShared(): Promise<void> {
		const [twitchPins, kickPins, links] = await Promise.all([
			this.sharedDatabase.getPins("twitch"),
			this.sharedDatabase.getPins("kick"),
			this.sharedDatabase.getLinks(),
		]);
		await this.sharedCopies.save({ pins: [...twitchPins, ...kickPins], links });
	}

	private async copyWatchtime(): Promise<void> {
		const newest = await this.watchtimeCopies.readNewest();
		if (newest && isWithin(newest.savedAt, WATCHTIME_COPY_INTERVAL)) {
			this.watchtimePause = { since: newest.savedAt, duration: WATCHTIME_COPY_INTERVAL };
			return;
		}
		const [twitch, kick] = await Promise.all([
			this.watchtimeDatabase.getPlatformWatchtime("twitch"),
			this.watchtimeDatabase.getPlatformWatchtime("kick"),
		]);
		await this.watchtimeCopies.save([...twitch, ...kick]);
		this.watchtimePause = { since: Date.now(), duration: WATCHTIME_COPY_INTERVAL };
	}

	private async loadWatchtime(): Promise<RestoreCopy | null> {
		const copy = await this.watchtimeCopies.readNewest();
		if (!copy || copy.content.length === 0) return null;
		return (tx) => {
			const store = tx.objectStore(this.watchtimeDatabase.storeName);
			for (const record of copy.content) store.put(record);
			this.logWhenRestored(tx, `${copy.content.length} watch time records`, copy.savedAt);
		};
	}

	private async loadShared(): Promise<RestoreCopy | null> {
		const copy = await this.sharedCopies.readNewest();
		if (!copy) return null;
		const { pins, links } = copy.content;
		if (pins.length === 0 && links.length === 0) return null;
		return (tx) => {
			for (const pin of pins) tx.objectStore(this.sharedDatabase.pinsStore).put(pin);
			for (const link of links) tx.objectStore(this.sharedDatabase.linksStore).put(link);
			this.logWhenRestored(tx, `${pins.length} pins and ${links.length} channel links`, copy.savedAt);
		};
	}

	private logWhenRestored(tx: IDBTransaction, content: string, savedAt: number): void {
		tx.addEventListener("complete", () => {
			const date = new Date(savedAt).toISOString();
			this.logger.warn(`A database was missing. Restored ${content} from the local copy of ${date}`);
		});
	}
}

/** False for a time in the future, so a corrected system clock cannot stop the copies. */
function isWithin(since: number, duration: number): boolean {
	const age = Date.now() - since;
	return age >= 0 && age < duration;
}
