import { Logger } from "$shared/logger/logger.ts";

const CONNECTION_ERRORS = new Set(["InvalidStateError", "AbortError", "UnknownError"]);

export abstract class Database {
	protected readonly logger: Logger;
	private database: IDBDatabase | null = null;
	private opening: Promise<IDBDatabase> | null = null;

	protected abstract readonly dbName: string;
	protected abstract readonly dbVersion: number;

	protected constructor(context: string) {
		this.logger = new Logger({ context, source: "background" });
	}

	protected abstract onUpgrade(event: IDBVersionChangeEvent, db: IDBDatabase): void;

	async initialize(): Promise<void> {
		await this.connect();
	}

	private async connect(): Promise<IDBDatabase> {
		if (this.database) return this.database;
		this.opening ??= this.open().finally(() => {
			this.opening = null;
		});
		return this.opening;
	}

	private open(): Promise<IDBDatabase> {
		return new Promise((resolve, reject) => {
			const request = indexedDB.open(this.dbName, this.dbVersion);

			request.onerror = () => {
				this.logger.error("Failed to open database:", request.error);
				reject(request.error);
			};

			request.onsuccess = () => {
				const db = request.result;
				db.onclose = () => {
					this.logger.warn("Database closed by the browser");
					this.disconnect(db);
				};
				db.onversionchange = () => this.disconnect(db);
				this.database = db;
				this.logger.info("Database loaded successfully");
				resolve(db);
			};

			request.onupgradeneeded = (event) => {
				this.onUpgrade(event, request.result);
			};
		});
	}

	private disconnect(db: IDBDatabase): void {
		db.close();
		if (this.database === db) this.database = null;
	}

	/**
	 * Resolves after the commit. A lost connection repeats `fn` once, and the first try may have been saved:
	 * `fn` must give the same result when it runs twice, and must not keep state outside of itself.
	 */
	protected async transaction<T = void>(
		storeNames: string | string[],
		mode: IDBTransactionMode,
		fn: (tx: IDBTransaction) => IDBRequest | void,
		options?: IDBTransactionOptions,
	): Promise<T> {
		const db = await this.connect();
		try {
			return await this.runTransaction<T>(db, storeNames, mode, fn, options);
		} catch (error) {
			if (!isConnectionError(error)) {
				this.logger.error("Database transaction failed:", error);
				throw error;
			}
			this.logger.warn("Database connection lost, opening it again:", error);
			this.disconnect(db);
		}

		const reopened = await this.connect();
		try {
			return await this.runTransaction<T>(reopened, storeNames, mode, fn, options);
		} catch (error) {
			this.logger.error("Database transaction failed again:", error);
			if (isConnectionError(error)) this.disconnect(reopened);
			throw error;
		}
	}

	private runTransaction<T>(
		db: IDBDatabase,
		storeNames: string | string[],
		mode: IDBTransactionMode,
		fn: (tx: IDBTransaction) => IDBRequest | void,
		options?: IDBTransactionOptions,
	): Promise<T> {
		return new Promise((resolve, reject) => {
			const tx = db.transaction(storeNames, mode, options);
			let request: IDBRequest | void;
			tx.oncomplete = () => resolve(request?.result as T);
			tx.onabort = () => reject(tx.error ?? new DOMException("The transaction was aborted", "AbortError"));
			try {
				request = fn(tx);
			} catch (error) {
				reject(error);
				tx.abort();
			}
		});
	}

	protected request<T>(
		storeName: string,
		mode: IDBTransactionMode,
		fn: (store: IDBObjectStore) => IDBRequest,
	): Promise<T> {
		return this.transaction<T>(storeName, mode, (tx) => fn(tx.objectStore(storeName)));
	}

	protected async readRange<T>(
		storeName: string,
		indexName: string,
		range: IDBKeyRange,
		direction: IDBCursorDirection,
		{ offset = 0, limit = Number.POSITIVE_INFINITY }: { offset?: number; limit?: number } = {},
	): Promise<T[]> {
		let items: T[] = [];
		await this.transaction(storeName, "readonly", (tx) => {
			items = [];
			let skipped = offset <= 0;
			const request = tx.objectStore(storeName).index(indexName).openCursor(range, direction);
			request.onsuccess = () => {
				const cursor = request.result;
				if (!cursor) return;
				if (!skipped) {
					skipped = true;
					cursor.advance(offset);
					return;
				}
				items.push(cursor.value as T);
				if (items.length < limit) cursor.continue();
			};
		});
		return items;
	}
}

function isConnectionError(error: unknown): boolean {
	return CONNECTION_ERRORS.has((error as { name?: string } | null)?.name ?? "");
}
