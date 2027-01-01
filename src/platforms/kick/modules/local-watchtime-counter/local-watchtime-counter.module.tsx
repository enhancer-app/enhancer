import KickModule from "$kick/kick.module.ts";
import type { KickModuleConfig } from "$types/shared/module/module.types.ts";

export default class LocalWatchtimeCounterModule extends KickModule {
	config: KickModuleConfig = {
		name: "local-watchtme-counter",
		appliers: [
			{
				type: "selector",
				selectors: ["video"],
				callback: this.startWatchingChecker.bind(this),
				key: "real-video-time",
				validateUrl: (url) => !url.endsWith("kick.com/"), // Main page
				once: true,
			},
		],
	};

	private watchingCheckerInterval: NodeJS.Timeout | undefined;

	private startWatchingChecker() {
		if (this.watchingCheckerInterval) {
			clearInterval(this.watchingCheckerInterval);
		}
		this.watchingCheckerInterval = setInterval(async () => {
			if (!this.workerService().isConnected) return;
			const channelName = this.kickUtils().getChannelInfo()?.slug.toLowerCase();
			if (!channelName) return;
			const video = document.querySelector<HTMLVideoElement>("video");
			if (!video) return;
			if (!this.kickUtils().isLiveVideo(video)) return;
			if (video.paused) return;
			await this.addWatchtime(channelName);
		}, 5000);
	}

	private async addWatchtime(channel: string): Promise<void> {
		try {
			await this.workerService().send("addWatchtime", { platform: "kick", channel });
		} catch (error) {
			if (this.workerService().isConnected) this.logger.error("Failed to add watch time:", error);
		}
	}
}
