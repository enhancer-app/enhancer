import { accountErrorText } from "$shared/enhancer-account/account-error.ts";
import { buildSlotRequest } from "$shared/enhancer-account/badge-slots.ts";
import { t } from "$shared/i18n/i18n.ts";
import type {
	EnhancerViewerBadges,
	EnhancerViewerBilling,
	EnhancerViewerSummary,
	SaveChatStyleRequest,
} from "$types/apis/enhancer-account.apis.ts";
import type { BadgeSlotGroup } from "$types/shared/components/enhancer-account.component.types.ts";
import type {
	EnhancerAccountBroadcastPayload,
	EnhancerAccountState,
	GetEnhancerBillingResponse,
} from "$types/shared/worker/enhancer-account-worker.types.ts";
import type { WorkerClient } from "$types/shared/worker/worker-client.types.ts";
import { computed, signal } from "@preact/signals";

export class EnhancerAccountStore {
	readonly account = signal<EnhancerAccountState>({ loggedIn: false, environment: "production" });
	readonly profile = signal<EnhancerViewerSummary | null>(null);
	readonly badges = signal<EnhancerViewerBadges | null>(null);
	readonly badgesFailed = signal(false);
	readonly billing = signal<EnhancerViewerBilling | null>(null);
	readonly billingFailed = signal(false);
	readonly error = signal<string | null>(null);
	readonly busy = signal(false);
	readonly ready = signal(false);
	readonly legalPending = computed(() => this.profile.value?.legal?.pending ?? []);

	private started = false;

	constructor(private readonly workerService: WorkerClient) {}

	start(): void {
		if (this.started) return;
		this.started = true;
		void this.workerService.send("getEnhancerAccountCache").then((snapshot) => {
			if (!snapshot) return;
			this.profile.value ??= snapshot.profile ?? null;
			this.badges.value ??= snapshot.badges ?? null;
			this.billing.value ??= snapshot.billing ?? null;
		});
		void this.workerService.send("getEnhancerAccount").then((state) => {
			if (state) this.setAccount(state);
		});
		this.workerService.onBroadcast("enhancer-account-updated", (payload: EnhancerAccountBroadcastPayload) => {
			this.setAccount(payload.account);
			if (payload.error) this.error.value = accountErrorText(payload.error);
		});
	}

	async refresh(): Promise<void> {
		if (!this.account.value.loggedIn) return;
		await Promise.all([this.loadProfile(), this.loadBadges(), this.loadBilling()]);
	}

	async loadBadges(): Promise<void> {
		const result = await this.workerService.send("getEnhancerBadges");
		this.badgesFailed.value = result?.kind !== "ok";
		if (result?.kind === "ok") this.badges.value = result.data;
		else if (result?.kind === "error") this.error.value = accountErrorText(result.message);
	}

	async loadBilling(): Promise<void> {
		const result = await this.workerService.send("getEnhancerBilling");
		this.billingFailed.value = result?.kind !== "ok";
		if (result?.kind === "ok") this.billing.value = result.data;
	}

	saveChatStyle(style: SaveChatStyleRequest): Promise<string | null> {
		return this.applyBilling(this.workerService.send("saveEnhancerChatStyle", style));
	}

	submitNickname(accountId: string, nickname: string): Promise<string | null> {
		return this.applyBilling(this.workerService.send("submitEnhancerNickname", { accountId, nickname }));
	}

	clearNickname(accountId: string): Promise<string | null> {
		return this.applyBilling(this.workerService.send("clearEnhancerNickname", { accountId }));
	}

	async acceptLegal(): Promise<string | null> {
		const result = await this.workerService.send("acceptEnhancerLegal", { documents: this.legalPending.value });
		if (!result) return t("account.error.timeout");
		if (result.kind === "unauthenticated") return t("account.error.sessionExpired");
		if (result.kind === "error") return accountErrorText(result.message);
		await this.refresh();
		return null;
	}

	async login(): Promise<void> {
		this.busy.value = true;
		this.error.value = null;
		try {
			const response = await this.workerService.send("loginEnhancerAccount");
			if (!response) return;
			if (response.success) this.setAccount(response.account);
			else if (response.reason === "failed") this.error.value = accountErrorText(response.message);
		} finally {
			this.busy.value = false;
		}
	}

	async logout(): Promise<void> {
		this.busy.value = true;
		this.error.value = null;
		try {
			await this.workerService.send("logoutEnhancerAccount");
			this.setAccount({ loggedIn: false, environment: this.account.value.environment });
		} finally {
			this.busy.value = false;
		}
	}

	async saveSlot(group: BadgeSlotGroup, visibleAssignmentIds: string[]): Promise<string | null> {
		const result = await this.workerService.send(
			"saveEnhancerBadgeSlot",
			buildSlotRequest(group, visibleAssignmentIds),
		);
		if (!result) return t("account.error.timeout");
		if (result.kind === "unauthenticated") return t("account.error.sessionExpired");
		if (result.kind === "error") return accountErrorText(result.message);
		await this.loadBadges();
		return null;
	}

	private setAccount(state: EnhancerAccountState): void {
		const previous = this.account.value;
		const firstState = !this.ready.value;
		this.account.value = state;
		this.ready.value = true;
		if (!state.loggedIn) {
			this.profile.value = null;
			this.badges.value = null;
			this.badgesFailed.value = false;
			this.billing.value = null;
			this.billingFailed.value = false;
			return;
		}
		const changed = firstState || !previous.loggedIn || previous.environment !== state.environment;
		if (changed || !this.profile.value) void this.refresh();
	}

	private async applyBilling(request: Promise<GetEnhancerBillingResponse | null>): Promise<string | null> {
		const result = await request;
		if (result?.kind === "unauthenticated") return t("account.error.sessionExpired");
		if (!result || result.kind === "error") {
			void this.loadBilling();
			return result ? accountErrorText(result.message) : t("account.error.timeout");
		}
		this.billing.value = result.data;
		return null;
	}

	private async loadProfile(): Promise<void> {
		const result = await this.workerService.send("getEnhancerProfile");
		if (result?.kind === "ok") this.profile.value = result.data;
		else if (result?.kind === "error") this.error.value = accountErrorText(result.message);
	}
}

const stores = new WeakMap<WorkerClient, EnhancerAccountStore>();

export function getEnhancerAccountStore(workerService: WorkerClient): EnhancerAccountStore {
	let store = stores.get(workerService);
	if (!store) {
		store = new EnhancerAccountStore(workerService);
		stores.set(workerService, store);
	}
	return store;
}
