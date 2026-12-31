import type { Logger } from "$shared/logger/logger.ts";
import { packText, unpackText } from "$shared/worker/local-backup/packed-text.ts";

const COPY_VERSION = 1;
const DAY = 24 * 60 * 60 * 1000;
export const PERIODIC_COPY_INTERVAL = 3 * DAY;
const MAX_TIME_ZONE_SHIFT = 2 * DAY;

/** In the order an automatic restore tries them. */
const KINDS = ["latest", "periodic", "monthly"] as const;
const SLOTS = ["latest", "periodic.0", "periodic.1", "periodic.2", "periodic.3", "monthly.0", "monthly.1", "monthly.2"];

export type CopyKind = (typeof KINDS)[number];

interface CopyDetails<S> {
	/** Grows with every new copy, so the order does not depend on the clock. */
	sequence: number;
	savedAt: number;
	/** The user's local month when the copy was made, like 2026-01. */
	month: string;
	summary: S;
}

export interface CopyInfo<S> extends CopyDetails<S> {
	slot: string;
	kind: CopyKind;
}

interface StoredCopy<S> extends CopyDetails<S> {
	version: number;
	/** The encoded content, packed with gzip. */
	data: string;
}

export interface CopyCodec<T, S> {
	encode(content: T): string;
	/** Returns null when the text is not a complete, valid copy. */
	decode(text: string): T | null;
	summarize(content: T): S;
}

type LocalCopy<T, S> = CopyInfo<S> & { data: string; text: string; content: T };

/**
 * Keeps copies of one kind of data in extension storage: the latest one, which is overwritten, and a history that
 * never changes. The history has a copy every few days and the last copy of each finished month.
 */
export class CopyStore<T, S extends object> {
	constructor(
		private readonly name: string,
		private readonly codec: CopyCodec<T, S>,
		private readonly logger: Logger,
	) {}

	/** The latest copy, then periodic and monthly ones from the newest. Does not read the copies themselves. */
	async list(): Promise<CopyInfo<S>[]> {
		const index = await this.get("index");
		return sortCopies(isStoredIndex<S>(index) ? index.copies : await this.rebuildIndex());
	}

	/** Returns null when the copy is damaged or was replaced in the meantime. */
	async read(info: CopyInfo<S>): Promise<T | null> {
		return (await this.readCopy(info))?.content ?? null;
	}

	/** Returns the first valid copy. Throws when the storage cannot be read, which is not the same as no copy. */
	async readNewest(): Promise<{ content: T; savedAt: number } | null> {
		return this.findNewest(await this.list());
	}

	/** Returns false when there is nothing new to save. */
	async save(content: T): Promise<boolean> {
		const text = this.codec.encode(content);
		const summary = this.codec.summarize(content);
		const copies = await this.list();
		const newest = await this.findNewest(copies);
		if (newest?.text === text) return false;
		if (!newest && Object.values(summary).every((count) => count === 0)) return false;

		const savedAt = Date.now();
		const month = getCurrentMonth(savedAt, newest?.month);
		const sequence = Math.max(0, ...copies.map((copy) => copy.sequence)) + 1;
		const copy = { sequence, savedAt, month, summary, data: await packText(text) };

		const history: (CopyInfo<S> & { data: string })[] = [];
		const lastMonthly = copies.find(({ kind }) => kind === "monthly");
		if (newest && newest.month !== month && newest.sequence > (lastMonthly?.sequence ?? 0)) {
			history.push({ ...newest, kind: "monthly", slot: pickSlot("monthly", copies) });
		}
		const lastPeriodic = copies.find(({ kind }) => kind === "periodic");
		if (!lastPeriodic || Math.abs(savedAt - lastPeriodic.savedAt) >= PERIODIC_COPY_INTERVAL) {
			history.push({ ...copy, kind: "periodic", slot: pickSlot("periodic", copies) });
		}
		// The history goes first: the finished month must be safe before its last copy is overwritten.
		const updated = history.length > 0 ? await this.write(copies, history) : copies;
		await this.write(updated, [{ ...copy, kind: "latest", slot: "latest" }]);
		return true;
	}

	private async write(copies: CopyInfo<S>[], added: (CopyInfo<S> & { data: string })[]): Promise<CopyInfo<S>[]> {
		const entries: Record<string, StoredCopy<S>> = {};
		const slots = new Set(added.map(({ slot }) => slot));
		const updated = copies.filter(({ slot }) => !slots.has(slot));
		for (const { slot, kind, sequence, savedAt, month, summary, data } of added) {
			entries[this.key(slot)] = { version: COPY_VERSION, sequence, savedAt, month, summary, data };
			updated.push({ slot, kind, sequence, savedAt, month, summary });
		}
		await chrome.storage.local.set({ ...entries, [this.key("index")]: { version: COPY_VERSION, copies: updated } });
		return updated;
	}

	private async findNewest(copies: CopyInfo<S>[]): Promise<LocalCopy<T, S> | null> {
		for (const info of copies) {
			const copy = await this.readCopy(info);
			if (copy) return copy;
			this.logger.warn(`Skipping a damaged ${info.kind} copy of ${this.name}`);
		}
		return null;
	}

	private async readCopy(info: CopyInfo<S>): Promise<LocalCopy<T, S> | null> {
		const stored = await this.get(info.slot);
		if (!isStoredCopy(stored) || stored.sequence !== info.sequence) return null;
		const text = await unpackText(stored.data);
		const content = text === null ? null : this.codec.decode(text);
		return text === null || content === null ? null : { ...info, data: stored.data, text, content };
	}

	private async rebuildIndex(): Promise<CopyInfo<S>[]> {
		const copies: CopyInfo<S>[] = [];
		for (const slot of SLOTS) {
			const stored = await this.get(slot);
			if (!isStoredCopy<S>(stored)) continue;
			const { sequence, savedAt, month, summary } = stored;
			copies.push({ slot, kind: getKind(slot), sequence, savedAt, month, summary });
		}
		return copies;
	}

	private async get(slot: string): Promise<unknown> {
		const key = this.key(slot);
		return (await chrome.storage.local.get(key))[key];
	}

	private key(slot: string): string {
		return `enhancer.backup.${this.name}.${slot}`;
	}
}

function getKind(slot: string): CopyKind {
	return slot.split(".")[0] as CopyKind;
}

/** Returns an unused slot, or the one with the oldest copy. */
function pickSlot(kind: CopyKind, copies: CopyInfo<unknown>[]): string {
	const sequences = new Map(copies.map((copy) => [copy.slot, copy.sequence]));
	const [oldest] = SLOTS.filter((slot) => getKind(slot) === kind).sort(
		(a, b) => (sequences.get(a) ?? 0) - (sequences.get(b) ?? 0),
	);
	return oldest;
}

function sortCopies<S>(copies: CopyInfo<S>[]): CopyInfo<S>[] {
	return [...copies].sort((a, b) => KINDS.indexOf(a.kind) - KINDS.indexOf(b.kind) || b.sequence - a.sequence);
}

// Travelling west can set the date back to the last month. The new month then stays open, so none finishes twice.
function getCurrentMonth(now: number, newestMonth?: string): string {
	const month = getLocalMonth(now);
	const isJustAhead = newestMonth === getLocalMonth(now + MAX_TIME_ZONE_SHIFT);
	return isJustAhead ? newestMonth : month;
}

function getLocalMonth(time: number): string {
	const date = new Date(time);
	return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
	return typeof value === "object" && value !== null;
}

function hasCopyDetails(value: Record<string, unknown>): boolean {
	return (
		Number.isSafeInteger(value.sequence) &&
		Number.isFinite(value.savedAt) &&
		typeof value.month === "string" &&
		isRecord(value.summary) &&
		Object.values(value.summary).every(Number.isFinite)
	);
}

function isStoredCopy<S>(value: unknown): value is StoredCopy<S> {
	return isRecord(value) && value.version === COPY_VERSION && typeof value.data === "string" && hasCopyDetails(value);
}

function isStoredIndex<S>(value: unknown): value is { copies: CopyInfo<S>[] } {
	if (!isRecord(value) || value.version !== COPY_VERSION || !Array.isArray(value.copies)) return false;
	return value.copies.every(
		(copy: unknown) =>
			isRecord(copy) &&
			hasCopyDetails(copy) &&
			SLOTS.includes(copy.slot as string) &&
			copy.kind === getKind(copy.slot as string),
	);
}
