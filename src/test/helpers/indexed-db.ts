import { forceCloseDatabase, IDBFactory, IDBKeyRange } from "fake-indexeddb";

const GLOBALS = ["indexedDB", "IDBKeyRange", "__environment__"] as const;

/** Installs an empty IndexedDB whose connections can fail the way a browser makes them fail. */
export function installIndexedDb() {
	const originals = GLOBALS.map((name) => [name, Object.getOwnPropertyDescriptor(globalThis, name)] as const);
	const factory = new IDBFactory();
	const connections: IDBDatabase[] = [];
	const opened: string[] = [];
	const unavailable = new Set<string>();
	const open = factory.open.bind(factory);

	factory.open = (name: string, version?: number) => {
		opened.push(name);
		if (unavailable.has(name)) {
			const request = { error: new DOMException("Internal error opening backing store.", "UnknownError") };
			queueMicrotask(() => (request as unknown as IDBOpenDBRequest).onerror?.({} as Event));
			return request as never;
		}
		const request = open(name, version);
		request.addEventListener("success", () => connections.push(request.result as unknown as IDBDatabase));
		return request;
	};

	for (const [name, value] of [
		["indexedDB", factory],
		["IDBKeyRange", IDBKeyRange],
		["__environment__", "test"],
	] as const) {
		Object.defineProperty(globalThis, name, { configurable: true, writable: true, value });
	}

	const interceptNextTransaction = (change: (tx: IDBTransaction, db: IDBDatabase) => void) => {
		for (const db of connections) {
			const original = db.transaction.bind(db);
			db.transaction = ((...args: Parameters<IDBDatabase["transaction"]>) => {
				Reflect.deleteProperty(db, "transaction");
				const tx = original(...args);
				change(tx, db);
				return tx;
			}) as IDBDatabase["transaction"];
		}
	};

	return {
		opened,
		unavailable,
		closeAll() {
			for (const db of connections.splice(0)) forceCloseDatabase(db as never);
		},
		/** Closes the connections without a `close` event, so only the next transaction can notice it. */
		closeAllSilently() {
			for (const db of connections.splice(0)) db.close();
		},
		/** The next transaction on each connection is undone after its first request. */
		abortNextTransaction() {
			interceptNextTransaction((tx) => {
				let done = false;
				tx.objectStore = new Proxy(tx.objectStore, {
					apply(target, _this, args) {
						const store = Reflect.apply(target, tx, args) as IDBObjectStore;
						if (!done) store.count().addEventListener("success", () => tx.abort());
						done = true;
						return store;
					},
				});
			});
		},
		/** The next transaction on each connection is saved, but its connection is lost before the answer. */
		loseNextCommitAnswer() {
			interceptNextTransaction((tx) => {
				let onabort: (() => void) | undefined;
				Object.defineProperty(tx, "oncomplete", { set() {} });
				Object.defineProperty(tx, "onabort", {
					set(handler: () => void) {
						onabort = handler;
					},
				});
				tx.addEventListener("complete", () => onabort?.());
			});
		},
		restore() {
			for (const [name, descriptor] of originals) {
				if (descriptor) Object.defineProperty(globalThis, name, descriptor);
				else Reflect.deleteProperty(globalThis, name);
			}
		},
	};
}
