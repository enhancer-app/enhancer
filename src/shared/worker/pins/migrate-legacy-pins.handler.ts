import type { Logger } from "$shared/logger/logger.ts";
import { isChannelLogin } from "$shared/utils/channel-login.utils.ts";
import type { SharedDatabase } from "$shared/worker/database/shared.database.ts";
import { MessageHandler } from "$shared/worker/message.handler.ts";
import { broadcastChannelPins } from "$shared/worker/pins/channel-pins.handler.ts";
import type { SettingsDatabase } from "$shared/worker/settings/settings.database.ts";
import { broadcastSettings } from "$shared/worker/settings/update-settings.handler.ts";
import type { TwitchSettings } from "$types/platforms/twitch/twitch.settings.types.ts";
import type {
	LegacyPin,
	MigrateLegacyPinsPayload,
	MigrateLegacyPinsResponse,
} from "$types/shared/worker/pins-worker.types.ts";

/** Moves pins saved as Twitch IDs in the settings (before 5.4.0) to the shared database. */
export class MigrateLegacyPinsHandler extends MessageHandler {
	private queue: Promise<unknown> = Promise.resolve();

	constructor(
		logger: Logger,
		private readonly database: SharedDatabase,
		private readonly settingsDatabase: SettingsDatabase,
	) {
		super(logger);
	}

	async handle(payload: MigrateLegacyPinsPayload): Promise<MigrateLegacyPinsResponse> {
		if (payload?.platform !== "twitch" || !Array.isArray(payload.pins)) {
			throw new Error("Invalid payload for migrateLegacyPins action. 'platform' and 'pins' are required.");
		}
		const pins = payload.pins.filter((pin) => typeof pin?.id === "string" && isChannelLogin(pin.login));
		const migration = this.queue.then(() => this.migrate(pins));
		this.queue = migration.catch(() => {});
		return migration;
	}

	// Another tab may have moved an ID already, and the user may have unpinned that channel since then.
	private async migrate(pins: LegacyPin[]): Promise<MigrateLegacyPinsResponse> {
		const waiting = new Set((await this.settingsDatabase.getSettings<TwitchSettings>("twitch")).pinnedStreamers);
		const moved = new Map(pins.filter((pin) => waiting.has(pin.id)).map((pin) => [pin.id, pin.login]));
		if (moved.size === 0) return { migrated: 0 };

		await this.database.addPins("twitch", [...moved.values()]);
		await broadcastChannelPins(this.database, "twitch");
		const settings = await this.settingsDatabase.patchSettings("twitch", (current) => ({
			pinnedStreamers: (current as TwitchSettings).pinnedStreamers.filter((id) => !moved.has(id)),
		}));
		await broadcastSettings("twitch", settings);
		this.logger.info(`Migrated ${moved.size} pinned streamers`);
		return { migrated: moved.size };
	}
}
