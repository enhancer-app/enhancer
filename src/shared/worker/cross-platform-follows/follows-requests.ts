import type { Logger } from "$shared/logger/logger.ts";
import type { PlatformType } from "$types/shared/platform.types.ts";

const MINUTE = 60_000;

function retryDelay(value: string | null): number {
	if (!value) return 0;
	const delay = /^\d+$/.test(value) ? Number(value) * 1000 : Date.parse(value) - Date.now();
	return Number.isSafeInteger(delay) && delay > 0 ? delay : 0;
}

export class FollowsRequests {
	checks = 0;
	pages = 0;
	private retryAt = 0;
	private failures = 0;
	private loaded?: Promise<void>;
	private readonly key: string;

	constructor(
		private readonly platform: PlatformType,
		private readonly logger: Logger,
	) {
		this.key = `followsRetryAt:${platform}`;
	}

	async paused(): Promise<boolean> {
		this.loaded ??= this.load();
		await this.loaded;
		return this.retryAt > Date.now();
	}

	private async load(): Promise<void> {
		const stored = await globalThis.chrome?.storage?.session?.get(this.key).catch(() => undefined);
		const retryAt = stored?.[this.key];
		if (typeof retryAt === "number") this.retryAt = Math.max(this.retryAt, retryAt);
	}

	async record(operation: "account" | "list" | "statuses", status: number, headers?: Headers): Promise<void> {
		if (operation === "list") this.pages++;
		else this.checks++;
		if (status >= 200 && status < 300) {
			this.failures = 0;
			return;
		}
		const challenge = headers?.has("cf-mitigated") ?? false;
		const delay = retryDelay(headers?.get("retry-after") ?? null);
		const message = `${this.platform} ${operation}: ${status ? `HTTP ${status}` : "network error"}`;
		if (status !== 429 && !challenge && !delay) {
			this.logger.warn(message);
			return;
		}
		const wait = Math.max(delay, Math.min(2 ** this.failures++, 5) * MINUTE);
		this.retryAt = Math.max(this.retryAt, Date.now() + wait);
		this.logger.warn(`${message}${challenge ? " (challenge)" : ""}, retry in ${Math.ceil(wait / 1000)}s`);
		await globalThis.chrome?.storage?.session?.set({ [this.key]: this.retryAt }).catch(() => {});
	}
}
