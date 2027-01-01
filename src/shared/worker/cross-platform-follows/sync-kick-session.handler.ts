import type { Logger } from "$shared/logger/logger.ts";
import type { CredentialVault } from "$shared/worker/credentials/credential.vault.ts";
import type { CrossPlatformFollowsRefresher } from "$shared/worker/cross-platform-follows/cross-platform-follows.refresher.ts";
import type { SharedDatabase } from "$shared/worker/database/shared.database.ts";
import { MessageHandler } from "$shared/worker/message.handler.ts";
import type { SyncKickSessionPayload } from "$types/shared/worker/cross-platform-follows-worker.types.ts";

export class SyncKickSessionHandler extends MessageHandler {
	constructor(
		logger: Logger,
		private readonly vault: CredentialVault,
		private readonly database: SharedDatabase,
		private readonly refresher: CrossPlatformFollowsRefresher,
	) {
		super(logger);
	}

	async handle(payload: SyncKickSessionPayload): Promise<{ success: true }> {
		const token = typeof payload?.token === "string" && payload.token ? payload.token : null;
		const result = await this.vault.save("kick", token);

		if (result === "removed") {
			this.logger.info("Kick session ended, removed saved login and follows");
			await this.clearFollows();
		}
		if (result === "saved") await this.refresher.kickSessionChanged();
		return { success: true };
	}

	private async clearFollows(): Promise<void> {
		this.refresher.invalidate("kick");
		if (await this.database.clear("kick")) await this.refresher.broadcast("kick");
	}
}
