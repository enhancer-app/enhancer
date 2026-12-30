import type { Logger } from "$shared/logger/logger.ts";

const COPY_VERSION = 1;
const SLOTS = [0, 1] as const;

type Slot = (typeof SLOTS)[number];

interface StoredCopy {
	version: number;
	sequence: number;
	savedAt: number;
	data: string;
}

export interface CopyCodec<T> {
	encode(content: T): string;
	/** Returns null when the text is not a complete, valid copy. */
	decode(data: string): T | null;
}

export interface LocalCopy<T> {
	slot: Slot;
	sequence: number;
	savedAt: number;
	data: string;
	content: T;
}

/** Keeps the last two copies of one kind of data in extension storage. */
export class CopyStore<T> {
	private readonly keys: Record<Slot, string>;

	constructor(
		private readonly name: string,
		private readonly codec: CopyCodec<T>,
		private readonly logger: Logger,
	) {
		this.keys = { 0: `enhancer.backup.${name}.0`, 1: `enhancer.backup.${name}.1` };
	}

	/** Returns the newest valid copy. Throws when the storage cannot be read, which is not the same as no copy. */
	async readNewest(): Promise<LocalCopy<T> | null> {
		const stored = await chrome.storage.local.get(Object.values(this.keys));
		const copies = SLOTS.flatMap((slot) => {
			const copy = stored[this.keys[slot]];
			return isStoredCopy(copy) ? [{ slot, copy }] : [];
		}).sort((a, b) => b.copy.sequence - a.copy.sequence);

		for (const { slot, copy } of copies) {
			const content = this.codec.decode(copy.data);
			if (content !== null) {
				return { slot, sequence: copy.sequence, savedAt: copy.savedAt, data: copy.data, content };
			}
			this.logger.warn(`Skipping a damaged local copy of ${this.name}`);
		}
		return null;
	}

	/** Never writes over the newest valid copy. Returns false when the content did not change. */
	async save(content: T): Promise<boolean> {
		const data = this.codec.encode(content);
		const newest = await this.readNewest();
		if (newest?.data === data) return false;

		const slot: Slot = newest?.slot === 0 ? 1 : 0;
		const copy: StoredCopy = {
			version: COPY_VERSION,
			sequence: (newest?.sequence ?? 0) + 1,
			savedAt: Date.now(),
			data,
		};
		await chrome.storage.local.set({ [this.keys[slot]]: copy });
		return true;
	}
}

function isStoredCopy(value: unknown): value is StoredCopy {
	if (typeof value !== "object" || value === null) return false;
	const copy = value as Partial<StoredCopy>;
	return (
		copy.version === COPY_VERSION &&
		Number.isSafeInteger(copy.sequence) &&
		Number.isFinite(copy.savedAt) &&
		typeof copy.data === "string"
	);
}
