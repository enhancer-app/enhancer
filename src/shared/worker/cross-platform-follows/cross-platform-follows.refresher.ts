import type { Logger } from "$shared/logger/logger.ts";
import type { CredentialVault } from "$shared/worker/credentials/credential.vault.ts";
import type { SharedDatabase } from "$shared/worker/database/shared.database.ts";
import {
	fetchKickAccountId,
	fetchKickFollows,
	fetchKickStatuses,
	fetchTwitchStatuses,
} from "$shared/worker/cross-platform-follows/cross-platform-follows.fetchers.ts";
import { FollowsRequests } from "$shared/worker/cross-platform-follows/follows-requests.ts";
import type { WatchtimeDatabase } from "$shared/worker/watchtime/watchtime.database.ts";
import { isStatusRefreshDue } from "$shared/utils/follows-freshness.utils.ts";
import type { PlatformType } from "$types/shared/platform.types.ts";
import type {
	ChannelStatusRecord,
	CrossPlatformChannel,
	CrossPlatformFollowsRecord,
	CrossPlatformFollowsSnapshot,
	FollowedChannel,
} from "$types/shared/worker/cross-platform-follows-worker.types.ts";
import type { WorkerBroadcast } from "$types/shared/worker/worker.types.ts";

const KICK_FOLLOWS_MAX_AGE_MS = 10 * 60_000;
const KICK_FOLLOWS_RETRY_MS = 5 * 60_000;

export class CrossPlatformFollowsRefresher {
	private readonly inFlight = new Map<PlatformType, Promise<void>>();
	private readonly attemptedAt = new Map<PlatformType, number>();
	private readonly generations = new Map<PlatformType, number>();
	private kickFollowsAttemptAt = 0;
	private kickList?: Promise<void>;
	private readonly requests: Record<PlatformType, FollowsRequests>;

	constructor(
		private readonly logger: Logger,
		private readonly database: SharedDatabase,
		private readonly watchtimeDatabase: WatchtimeDatabase,
		private readonly vault: CredentialVault,
	) {
		this.requests = { kick: new FollowsRequests("kick", logger), twitch: new FollowsRequests("twitch", logger) };
	}

	async snapshot(platform: PlatformType): Promise<CrossPlatformFollowsSnapshot> {
		if (platform === "kick" && (await this.vault.pendingAccount("kick"))) {
			return {
				platform,
				synced: false,
				syncedAt: null,
				checkedAt: null,
				problem: null,
				problemSince: null,
				refreshing: this.inFlight.has(platform),
				channels: [],
			};
		}
		const [record, statuses, pins, watchtime] = await Promise.all([
			this.database.getFollows(platform),
			this.database.getStatuses(platform),
			this.database.getPins(platform),
			this.watchtimeDatabase.getPlatformWatchtime(platform).catch(() => []),
		]);
		const pinned = new Set(pins.map((pin) => pin.login));
		const watched = new Map(watchtime.map((entry) => [entry.username, entry]));
		const watchFields = (login: string) => ({
			watchtime: watched.get(login)?.time ?? 0,
			watchedAt: watched.get(login)?.lastUpdate ?? null,
		});

		const statusByLogin = new Map(statuses.map((status) => [status.login, status]));
		const channels: CrossPlatformChannel[] = [];

		for (const channel of record?.channels ?? []) {
			const status = statusByLogin.get(channel.login);
			statusByLogin.delete(channel.login);
			channels.push({
				login: channel.login,
				displayName:
					status?.displayName ?? (typeof channel.displayName === "string" ? channel.displayName : channel.login),
				avatarUrl: status?.avatarUrl ?? channel.avatarUrl,
				live: status?.live ?? false,
				viewers: status?.viewers ?? 0,
				title: status?.title ?? null,
				category: status?.category ?? null,
				thumbnailUrl: status?.thumbnailUrl ?? null,
				startedAt: status?.startedAt ?? null,
				lastLiveAt: status?.lastLiveAt ?? null,
				checked: !!status,
				pinned: pinned.has(channel.login),
				...watchFields(channel.login),
			});
		}
		for (const status of statusByLogin.values()) {
			if (!status.live) continue;
			channels.push({
				login: status.login,
				displayName: status.displayName ?? status.login,
				avatarUrl: status.avatarUrl,
				live: true,
				viewers: status.viewers,
				title: status.title,
				category: status.category,
				thumbnailUrl: status.thumbnailUrl ?? null,
				startedAt: status.startedAt,
				lastLiveAt: status.lastLiveAt,
				checked: true,
				pinned: pinned.has(status.login),
				...watchFields(status.login),
			});
		}

		channels.sort(
			(a, b) =>
				Number(b.live) - Number(a.live) ||
				b.viewers - a.viewers ||
				(b.lastLiveAt ?? 0) - (a.lastLiveAt ?? 0) ||
				String(a.displayName).localeCompare(String(b.displayName)),
		);

		return {
			platform,
			synced: !!record,
			syncedAt: record?.syncedAt ?? null,
			checkedAt: record?.statusCheckedAt ?? null,
			problem: record?.statusProblem ?? null,
			problemSince: record?.statusProblem ? (record.statusProblemSince ?? record.statusCheckedAt) : null,
			refreshing: this.inFlight.has(platform),
			channels,
		};
	}

	async refreshIfStale(platform: PlatformType, force = false): Promise<void> {
		if (this.inFlight.has(platform) || (await this.requests[platform].paused())) return;

		const record = await this.database.getFollows(platform);
		if (this.inFlight.has(platform)) return;
		if (platform === "kick" && (await this.vault.pendingAccount("kick"))) {
			if (!force && Date.now() - (this.attemptedAt.get("kick") ?? 0) < 60_000) return;
			this.startRefresh(platform);
			return;
		}
		if (!record) {
			if (platform === "kick" && (await this.isKickFollowsSyncDue(record))) this.startRefresh(platform);
			return;
		}
		if (!isStatusRefreshDue(record, this.attemptedAt.get(platform) ?? 0, Date.now(), force)) return;
		this.startRefresh(platform);
	}

	invalidate(platform: PlatformType): void {
		this.generations.set(platform, this.generation(platform) + 1);
	}

	async kickSessionChanged(): Promise<void> {
		this.invalidate("kick");
		this.kickFollowsAttemptAt = 0;
		await this.broadcast("kick");
		await Promise.all([this.inFlight.get("kick"), this.kickList]);
		await this.refreshIfStale("kick", true);
	}

	async refreshNow(platform: PlatformType): Promise<void> {
		await this.inFlight.get(platform);
		if (await this.requests[platform].paused()) return;
		this.startRefresh(platform);
	}

	private startRefresh(platform: PlatformType): void {
		if (this.inFlight.has(platform)) return;
		const start = Date.now();
		const requests = this.requests[platform];
		const before = requests.checks;
		this.attemptedAt.set(platform, start);
		const promise = this.refresh(platform)
			.catch(() => this.logger.error(`Failed to refresh ${platform} follows status`))
			.finally(() => {
				const count = requests.checks - before;
				if (count)
					this.logger.debug(`${platform} account/status refresh: ${count} requests in ${Date.now() - start}ms`);
				this.inFlight.delete(platform);
				void this.broadcast(platform);
			});
		this.inFlight.set(platform, promise);
	}

	async broadcast(platform: PlatformType): Promise<void> {
		const broadcast: WorkerBroadcast = {
			type: "cross-platform-follows-updated",
			payload: await this.snapshot(platform),
		};
		chrome.runtime.sendMessage(broadcast).catch(() => {});
		const tabs = await chrome.tabs.query({});
		for (const tab of tabs) {
			if (tab.id) chrome.tabs.sendMessage(tab.id, broadcast).catch(() => {});
		}
	}

	private async isKickFollowsSyncDue(record: CrossPlatformFollowsRecord | null | undefined): Promise<boolean> {
		if (this.kickList) return false;
		if (record && Date.now() - record.syncedAt < KICK_FOLLOWS_MAX_AGE_MS) return false;
		if (Date.now() - this.kickFollowsAttemptAt < KICK_FOLLOWS_RETRY_MS) return false;
		return this.vault.hasCredential("kick");
	}

	private generation(platform: PlatformType): number {
		return this.generations.get(platform) ?? 0;
	}

	private async syncKickFollows(generation: number, background: boolean): Promise<void> {
		const startedAt = Date.now();
		this.kickFollowsAttemptAt = startedAt;
		const start = this.requests.kick.pages;
		const result = await fetchKickFollows(this.vault, this.requests.kick, () => this.generation("kick") !== generation);
		const pages = this.requests.kick.pages - start;
		if (this.generation("kick") !== generation) return;
		const stats = `${pages} pages in ${Date.now() - startedAt}ms`;
		if (!result.ok) {
			this.logger.warn(`Kick follows sync failed: ${result.problem} after ${stats}`);
			return;
		}
		if (background) await this.inFlight.get("kick");
		const current = await this.database.getFollows("kick");
		if (this.generation("kick") !== generation) return;
		await this.database.putFollows({
			platform: "kick",
			channels: result.channels,
			syncedAt: startedAt,
			statusCheckedAt: current?.statusCheckedAt ?? null,
			statusProblem: current?.statusProblem ?? null,
			statusProblemSince: current?.statusProblemSince ?? null,
		});
		this.logger.info(`Synced ${result.channels.length} Kick follows: ${stats}`);
		if (background) await this.broadcast("kick");
	}

	private async checkKickAccount(generation: number): Promise<boolean> {
		const pending = await this.vault.pendingAccount("kick");
		if (!pending) return true;
		const result = await fetchKickAccountId(this.vault, this.requests.kick);
		if (this.generation("kick") !== generation) return false;
		if (!result.ok) {
			if (result.problem === "session-missing") {
				await this.database.clear("kick");
				return false;
			}
			await this.updateRecordStatus(
				"kick",
				generation,
				(await this.database.getFollows("kick"))?.statusCheckedAt ?? null,
				result.problem,
			);
			return false;
		}
		if (pending.accountId !== result.body) {
			this.kickFollowsAttemptAt = 0;
			if (await this.database.clear("kick")) this.logger.info("Cleared follows before syncing a new Kick account");
		}
		await this.vault.setAccountId("kick", result.body, pending.savedAt);
		return true;
	}

	private async refresh(platform: PlatformType): Promise<void> {
		const generation = this.generation(platform);
		const cancelled = () => this.generation(platform) !== generation;
		if (platform === "kick" && !(await this.checkKickAccount(generation))) return;
		let record = await this.database.getFollows(platform);
		const cached = !!record;
		if (!record && platform === "kick" && (await this.isKickFollowsSyncDue(record))) {
			await this.syncKickFollows(generation, false);
			record = await this.database.getFollows(platform);
		}
		if (!record || cancelled()) return;
		if (await this.requests[platform].paused()) {
			await this.updateRecordStatus(platform, generation, record.statusCheckedAt, "request-failed");
			return;
		}

		const checkedAt = Date.now();
		const result =
			platform === "kick"
				? await fetchKickStatuses(this.vault, record.channels, this.requests.kick)
				: await fetchTwitchStatuses(record.channels, this.requests.twitch, cancelled);
		const now = Date.now();

		if (!result.ok) {
			this.logger.warn(`Status refresh for ${platform} failed: ${result.problem}`);
			await this.updateRecordStatus(platform, generation, record.statusCheckedAt, result.problem);
			return;
		}

		const previous = new Map(
			(await this.database.getStatuses(platform)).map((status) => [status.login, status] as const),
		);
		const followed = new Set(record.channels.map((channel) => channel.login));
		const next = new Map<string, ChannelStatusRecord>();

		for (const update of result.statuses) {
			const prev = previous.get(update.login);
			const lastLiveAt = update.live
				? now
				: (update.lastLiveAt ?? (prev?.live ? prev.checkedAt : (prev?.lastLiveAt ?? null)));
			next.set(update.login, {
				...update,
				id: `${platform}:${update.login}`,
				platform,
				lastLiveAt,
				checkedAt: now,
			});
		}
		for (const [login, status] of previous) {
			if (!next.has(login) && followed.has(login)) next.set(login, status);
		}

		if (this.generation(platform) !== generation) return;
		await this.database.replaceStatuses(platform, [...next.values()]);
		const newFollows: FollowedChannel[] =
			platform === "kick"
				? result.statuses
						.filter((status) => status.live && !followed.has(status.login))
						.map((status) => ({
							login: status.login,
							displayName: status.displayName ?? status.login,
							avatarUrl: status.avatarUrl,
						}))
				: [];
		const updated = await this.updateRecordStatus(
			platform,
			generation,
			checkedAt,
			result.partial ? "request-failed" : null,
			newFollows,
		);
		// Once we have a list, paging must not hold up the next minute's live check.
		if (cached && updated && platform === "kick" && !cancelled() && (await this.isKickFollowsSyncDue(updated))) {
			this.kickList = this.syncKickFollows(generation, true)
				.catch(() => this.logger.error("Failed to sync Kick follows"))
				.finally(() => {
					this.kickList = undefined;
				});
		}
	}

	private async updateRecordStatus(
		platform: PlatformType,
		generation: number,
		checkedAt: number | null,
		problem: CrossPlatformFollowsSnapshot["problem"],
		newFollows: FollowedChannel[] = [],
	): Promise<CrossPlatformFollowsRecord | undefined> {
		const current = await this.database.getFollows(platform);
		if (!current || this.generation(platform) !== generation) return;
		if (newFollows.length > 0) this.logger.debug(`Found ${newFollows.length} new ${platform} follows`);
		const now = Date.now();
		const problemSince = problem ? (current.statusProblem ? (current.statusProblemSince ?? now) : now) : null;
		const updated = {
			...current,
			channels: newFollows.length > 0 ? [...current.channels, ...newFollows] : current.channels,
			statusCheckedAt: checkedAt,
			statusProblem: problem,
			statusProblemSince: problemSince,
		};
		await this.database.putFollows(updated);
		return updated;
	}
}
