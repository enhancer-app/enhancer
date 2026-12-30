import type { ChannelDismissalDependencies, RecommendedChannel } from "$types/platforms/twitch/not-interested.types.ts";

/** Twitch keeps serving the old recommendations for up to about 30 seconds after the feedback. */
export const REFRESH_DELAY_MS = 32_000;

/** Hides a channel at once, saves the feedback on Twitch and lets the user undo it. */
export class ChannelDismissal {
	private refreshTimer: ReturnType<typeof setTimeout> | undefined;
	private session = 0;

	constructor(private readonly dependencies: ChannelDismissalDependencies) {}

	async dismiss(channel: RecommendedChannel): Promise<void> {
		const { save, setHidden, notify } = this.dependencies;
		const session = this.session;
		let undone = false;
		setHidden(channel.login, true);
		const feedback = save(channel).catch(() => null);

		const closeNotice = notify({
			kind: "hidden",
			channel,
			onUndo: () => {
				undone = true;
				closeNotice();
				setHidden(channel.login, false);
				void this.undo(channel, feedback);
			},
		});

		const saved = await feedback;
		if (undone || session !== this.session) return;
		if (saved) {
			this.scheduleRefresh();
			return;
		}
		closeNotice();
		setHidden(channel.login, false);
		notify({ kind: "saveFailed", channel });
	}

	stop(): void {
		this.session++;
		clearTimeout(this.refreshTimer);
	}

	private async undo(channel: RecommendedChannel, feedback: Promise<string | null>): Promise<void> {
		const session = this.session;
		const id = await feedback;
		if (!id) return;
		const removed = await this.dependencies.remove(id).catch(() => false);
		if (!removed && session === this.session) this.dependencies.notify({ kind: "undoFailed", channel });
	}

	private scheduleRefresh(): void {
		clearTimeout(this.refreshTimer);
		this.refreshTimer = setTimeout(() => this.dependencies.refresh(), REFRESH_DELAY_MS);
	}
}
