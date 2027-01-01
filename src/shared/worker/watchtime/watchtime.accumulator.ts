import { Logger } from "$shared/logger/logger.ts";
import type { WatchtimeDatabase } from "$shared/worker/watchtime/watchtime.database.ts";
import { createWatchtimeId } from "$shared/worker/watchtime/watchtime.utils.ts";
import type { PlatformType, WatchtimeBatch } from "$types/shared/worker/worker.types.ts";

const UPDATE_INTERVAL_SECONDS = 5;

export class WatchtimeAccumulator {
	private readonly logger = new Logger({ context: "watchtime-accumulator", source: "background" });
	private watchedChannels = new Set<string>();
	private unsavedSeconds = new Map<string, number>();
	private batch: WatchtimeBatch | null = null;
	private lastBatchAt = 0;
	private saving = false;
	private updateInterval: ReturnType<typeof setInterval> | null = null;

	constructor(private readonly database: WatchtimeDatabase) {}

	initialize(): void {
		this.startUpdateInterval();
		this.logger.info("Watchtime accumulator initialized");
	}

	watchChannel(platform: PlatformType, channel: string): void {
		const channelKey = createWatchtimeId(platform, channel);
		if (!this.watchedChannels.has(channelKey)) {
			this.watchedChannels.add(channelKey);
			this.logger.debug(`Started watching channel: ${channelKey}`);
		}
	}

	stop(): void {
		if (this.updateInterval) {
			clearInterval(this.updateInterval);
			this.updateInterval = null;
		}
		this.logger.info("Watchtime accumulator stopped");
	}

	private startUpdateInterval(): void {
		this.updateInterval = setInterval(async () => {
			for (const channelKey of this.watchedChannels) {
				this.unsavedSeconds.set(channelKey, (this.unsavedSeconds.get(channelKey) ?? 0) + UPDATE_INTERVAL_SECONDS);
			}
			this.watchedChannels.clear();
			await this.save();
		}, UPDATE_INTERVAL_SECONDS * 1000);
	}

	// A failed batch may still have been saved, so it is repeated unchanged before any newer time is added.
	private async save(): Promise<void> {
		if (this.saving) return;
		this.saving = true;
		try {
			for (this.batch ??= this.takeBatch(); this.batch; this.batch = this.takeBatch()) {
				await this.database.addWatchtime(this.batch);
			}
		} catch (error) {
			this.logger.error("Failed to update watchtime:", error);
		} finally {
			this.saving = false;
		}
	}

	private takeBatch(): WatchtimeBatch | null {
		if (this.unsavedSeconds.size === 0) return null;
		const entries = [...this.unsavedSeconds].map(([channelKey, seconds]) => {
			const [platform, username] = channelKey.split(":");
			return { platform: platform as PlatformType, username, seconds };
		});
		this.unsavedSeconds.clear();
		this.logger.debug(`Adding watchtime for: ${entries.map((entry) => entry.username).join(", ")}`);
		this.lastBatchAt = Math.max(Date.now(), this.lastBatchAt + 1);
		return { at: this.lastBatchAt, entries };
	}
}
