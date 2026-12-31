/** A stand-in for `chrome.storage.local` that keeps JSON, like the browser does. */
export function createExtensionStorage() {
	const values = new Map<string, string>();
	const storage = {
		values,
		reads: [] as string[],
		writes: [] as string[],
		readFails: false,
		/** Number of successful writes left, to stop the background in the middle of a copy. */
		writesLeft: Number.POSITIVE_INFINITY,
		area: {
			get: async (key: string) => {
				if (storage.readFails) throw new Error("storage unavailable");
				storage.reads.push(key);
				const value = values.get(key);
				return value === undefined ? {} : { [key]: JSON.parse(value) };
			},
			set: async (entries: Record<string, unknown>) => {
				if (storage.writesLeft-- <= 0) throw new Error("background stopped");
				for (const [key, value] of Object.entries(entries)) {
					values.set(key, JSON.stringify(value));
					storage.writes.push(key);
				}
			},
		},
		/** Cuts the end of a stored copy off. */
		damage: (key: string) => {
			const copy = JSON.parse(values.get(key) as string);
			values.set(key, JSON.stringify({ ...copy, data: copy.data.slice(0, -10) }));
		},
	};
	return storage;
}
