import { Logger } from "$shared/logger/logger.ts";

/** Writes a saved copy in the transaction that creates the database. */
export type RestoreCopy = (tx: IDBTransaction) => void;

export abstract class Database {
	protected readonly logger: Logger;
	private database: IDBDatabase | null = null;
	private loadCopy: (() => Promise<RestoreCopy | null>) | null = null;
	private readonly changeListeners: (() => void)[] = [];

	protected abstract readonly dbName: string;
	protected abstract readonly dbVersion: number;

	protected constructor(context: string) {
		this.logger = new Logger({ context, source: "background" });
	}

	protected abstract onUpgrade(event: IDBVersionChangeEvent, db: IDBDatabase): void;

	/** Used only when the browser created the database from scratch, before anything else can write to it. */
	restoreNewDatabaseFrom(loadCopy: () => Promise<RestoreCopy | null>): void {
		this.loadCopy = loadCopy;
	}

	onChange(listener: () => void): void {
		this.changeListeners.push(listener);
	}

	protected notifyChange(): void {
		for (const listener of this.changeListeners) listener();
	}

	async initialize(): Promise<void> {
		if (this.database) return;
		return this.open();
	}

	private open(loaded?: { restore: RestoreCopy | null }): Promise<void> {
		return new Promise((resolve, reject) => {
			let loadCopyFirst: typeof this.loadCopy = null;
			const request = indexedDB.open(this.dbName, this.dbVersion);

			request.onerror = () => {
				if (loadCopyFirst) {
					resolve(loadCopyFirst().then((restore) => this.open({ restore })));
					return;
				}
				this.logger.error("Failed to open database:", request.error);
				reject(request.error);
			};

			request.onsuccess = () => {
				this.database = request.result;
				this.logger.info("Database loaded successfully");
				resolve();
			};

			request.onupgradeneeded = (event) => {
				const isNew = event.oldVersion === 0;
				if (isNew && !loaded && this.loadCopy) {
					// This transaction cannot wait for extension storage, so undo the creation and read the copy first.
					loadCopyFirst = this.loadCopy;
					request.transaction?.abort();
					return;
				}
				this.onUpgrade(event, request.result);
				if (isNew && request.transaction) loaded?.restore?.(request.transaction);
			};
		});
	}

	protected requireDatabase(): IDBDatabase {
		if (!this.database) {
			throw new Error("Database not initialized");
		}
		return this.database;
	}

	protected async request<T>(
		storeName: string,
		mode: IDBTransactionMode,
		fn: (store: IDBObjectStore) => IDBRequest,
	): Promise<T> {
		const db = this.requireDatabase();
		return new Promise((resolve, reject) => {
			const tx = db.transaction(storeName, mode);
			const store = tx.objectStore(storeName);
			const request = fn(store);
			request.onsuccess = () => resolve(request.result as T);
			request.onerror = () => {
				this.logger.error("Database request failed:", request.error);
				reject(request.error);
			};
		});
	}

	protected async forEachCursor<T>(
		storeName: string,
		indexName: string,
		range: IDBKeyRange,
		direction: IDBCursorDirection,
		callback: (value: T) => boolean | undefined,
	): Promise<void> {
		const db = this.requireDatabase();
		return new Promise((resolve, reject) => {
			const tx = db.transaction(storeName, "readonly");
			const store = tx.objectStore(storeName);
			const index = store.index(indexName);
			const request = index.openCursor(range, direction);
			request.onsuccess = (event) => {
				const cursor = (event.target as IDBRequest<IDBCursorWithValue>).result;
				if (!cursor) {
					resolve();
					return;
				}
				const shouldContinue = callback(cursor.value as T);
				if (shouldContinue === false) {
					resolve();
				} else {
					cursor.continue();
				}
			};
			request.onerror = () => {
				this.logger.error("Database cursor failed:", request.error);
				reject(request.error);
			};
		});
	}
}
