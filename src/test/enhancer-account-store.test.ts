import { expect, test } from "bun:test";
import { EnhancerAccountStore } from "$shared/enhancer-account/enhancer-account.store.ts";
import type { EnhancerViewerBilling } from "$types/apis/enhancer-account.apis.ts";
import type { GetEnhancerBillingResponse } from "$types/shared/worker/enhancer-account-worker.types.ts";
import type { WorkerClient } from "$types/shared/worker/worker-client.types.ts";

const LOCKED_UNTIL = "2026-01-01T00:05:00.000Z";
const STYLE = { accountId: "acc-1", hasGlow: true, customFont: null };

const billing = (styleCooldownUntil: string | null): EnhancerViewerBilling => ({
	enabled: true,
	style: {
		glowAllowed: true,
		fontAllowed: true,
		nicknameAllowed: false,
		nicknameCooldownDays: 30,
		styleCooldownMinutes: 5,
		fonts: [],
	},
	accounts: [
		{
			accountId: "acc-1",
			platform: "TWITCH",
			login: "viewer",
			displayName: "Viewer",
			hasGlow: false,
			customFont: null,
			styleCooldownUntil,
			nickname: null,
			nicknameCooldownUntil: null,
			nicknamePending: null,
			nicknameRejected: null,
		},
	],
});

function createStore(saveResponse: GetEnhancerBillingResponse | null) {
	const actions: string[] = [];
	const worker = {
		send: async (action: string) => {
			actions.push(action);
			return action === "saveEnhancerChatStyle" ? saveResponse : { kind: "ok", data: billing(LOCKED_UNTIL) };
		},
		onBroadcast: () => {},
	} as unknown as WorkerClient;
	const store = new EnhancerAccountStore(worker);
	store.billing.value = billing(null);
	return { store, actions };
}

const lockedUntil = (store: EnhancerAccountStore) => store.billing.value?.accounts[0]?.styleCooldownUntil;

test("a refused save shows the cooldown that was started elsewhere", async () => {
	const { store } = createStore({ kind: "error", message: "You can change your style again soon" });
	expect(await store.saveChatStyle(STYLE)).toBe("You can change your style again soon");
	await Bun.sleep(0);
	expect(lockedUntil(store)).toBe(LOCKED_UNTIL);
});

test("a timed-out save reloads, because the change may have been applied", async () => {
	const { store } = createStore(null);
	expect(await store.saveChatStyle(STYLE)).toBe("Request timed out.");
	await Bun.sleep(0);
	expect(lockedUntil(store)).toBe(LOCKED_UNTIL);
});

test("a successful save uses its own response without another request", async () => {
	const { store, actions } = createStore({ kind: "ok", data: billing(LOCKED_UNTIL) });
	expect(await store.saveChatStyle(STYLE)).toBeNull();
	await Bun.sleep(0);
	expect(lockedUntil(store)).toBe(LOCKED_UNTIL);
	expect(actions).toEqual(["saveEnhancerChatStyle"]);
});
