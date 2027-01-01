import { afterEach, expect, test } from "bun:test";
import { FollowsSyncHelper } from "$shared/module/helpers/follows-sync.helper.ts";
import type { FollowsSyncCollection } from "$types/shared/module/follows-sync.helper.types.ts";

const globals = globalThis as Record<string, unknown>;
const originalDocument = globals.document;
const originalLocks = Object.getOwnPropertyDescriptor(navigator, "locks");

afterEach(() => {
	globals.document = originalDocument;
	if (originalLocks) Object.defineProperty(navigator, "locks", originalLocks);
	else Reflect.deleteProperty(navigator, "locks");
});

function tab(send: (action: string) => Promise<unknown>, collect: () => Promise<FollowsSyncCollection>) {
	globals.document = { addEventListener() {} };
	return new FollowsSyncHelper("twitch", { send } as never, { info() {}, warn() {} } as never, {
		isEnabled: () => true,
		collect: { maxAgeMs: 600_000, run: collect },
	});
}

test("a second Twitch tab does not query Apollo while the first tab is saving the list", async () => {
	const held = new Set<string>();
	Object.defineProperty(navigator, "locks", {
		configurable: true,
		value: {
			async request(name: string, _options: unknown, run: (lock: object | null) => Promise<void>) {
				if (held.has(name)) return run(null);
				held.add(name);
				try {
					await run({ name });
				} finally {
					held.delete(name);
				}
			},
		},
	});
	const writing = Promise.withResolvers<void>();
	const release = Promise.withResolvers<void>();
	let syncedAt: number | null = null;
	let pulls = 0;
	const send = async (action: string) => {
		if (action === "getFollowsStatus") return { syncedAt };
		writing.resolve();
		if (pulls === 1) await release.promise;
		syncedAt = Date.now();
		return { success: true };
	};
	const collect = async () => {
		pulls++;
		return { channels: [] };
	};
	const first = tab(send, collect);
	const second = tab(send, collect);
	const pending = first["tick"]();
	await writing.promise;
	await second["tick"]();
	release.resolve();
	await pending;
	await second["tick"]();
	expect(syncedAt).not.toBeNull();
	expect(pulls).toBe(1);
});

test("a browser without Web Locks can still save the Twitch list", async () => {
	Object.defineProperty(navigator, "locks", { configurable: true, value: undefined });
	const actions: string[] = [];
	const helper = tab(
		async (action) => {
			actions.push(action);
			return { syncedAt: null };
		},
		async () => ({ channels: [] }),
	);
	await helper["tick"]();
	expect(actions).toEqual(["getFollowsStatus", "syncFollows"]);
});
