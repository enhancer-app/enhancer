import { ChannelSectionComponent } from "$shared/components/channel-section/channel-section.component.tsx";
import { ChannelPinsHelper } from "$shared/module/helpers/channel-pins.helper.ts";
import type { WatchTimeValue } from "$types/shared/components/channel-section.component.types.ts";
import type { QuickAccessLink } from "$types/shared/components/settings.component.types.ts";
import type { TwitchModuleConfig } from "$types/shared/module/module.types.ts";
import { type Signal, signal } from "@preact/signals";
import { render } from "preact";
import TwitchModule from "../../twitch.module.ts";

export default class ChannelSectionModule extends TwitchModule {
	private quickAccessLinks = {} as Signal<QuickAccessLink[]>;
	private readonly watchtimeCounter: Signal<WatchTimeValue> = signal(undefined);
	private currentDisplayName = signal("");
	private currentLogin = signal("");
	private watchtimeInterval: NodeJS.Timeout | undefined;
	private watchtimeLogin = "";
	private watchtimeFetchedAt = 0;
	private static readonly WATCHTIME_REFRESH_MS = 5000;
	private pins!: ChannelPinsHelper;
	private pinnedStreamersEnabled = signal(false);

	readonly config: TwitchModuleConfig = {
		name: "channel-info",
		enabled: () => this.settings().channelSection,
		appliers: [
			{
				type: "selector",
				key: "channel-info",
				selectors: [".about-section__panel"],
				callback: this.run.bind(this),
				once: true,
			},
			{
				type: "event",
				key: "settings-quick-access-links",
				event: "twitch:settings:quickAccessLinks",
				callback: (quickAccessLinks) => {
					this.quickAccessLinks.value = quickAccessLinks;
				},
			},
			{
				type: "event",
				key: "pin-streamer-enabled-sync",
				event: "global:settings:pinnedStreamersEnabled",
				callback: (enabled) => {
					this.pinnedStreamersEnabled.value = enabled;
				},
			},
			{
				type: "event",
				key: "pin-streamer-settings-refresh",
				event: "extension:settings-refresh",
				callback: () => {
					this.pinnedStreamersEnabled.value = this.globalSettings().pinnedStreamersEnabled;
				},
			},
		],
	};

	initialize() {
		const quickAccessLinks = this.settings().quickAccessLinks;
		this.quickAccessLinks = signal(quickAccessLinks);
		this.pinnedStreamersEnabled.value = this.globalSettings().pinnedStreamersEnabled;
		this.pins = new ChannelPinsHelper("twitch", this.workerService());
		void this.pins.load();
	}

	private async run(elements: Element[]) {
		const wrappers = this.commonUtils().createEmptyElements(this.getId(), elements, "div");
		for (const wrapper of wrappers) {
			if (this.updateNames()) continue;
			await this.startWatchtimeUpdates();
			const logo = await this.commonUtils().getAssetFile(
				this.workerService(),
				"enhancer/logo-mark.svg",
				"https://enhancer.at/assets/brand/logo.png",
			);
			render(
				<ChannelSectionComponent
					displayName={this.currentDisplayName}
					login={this.currentLogin}
					sites={this.quickAccessLinks}
					watchTime={this.watchtimeCounter}
					logoUrl={logo}
					pins={this.pins}
					pinningEnabled={this.pinnedStreamersEnabled}
					onOpenSettings={() => this.emitter.emit("extension:settings-open")}
				/>,
				wrapper,
			);
		}
	}

	private getCurrentChannelByUrl() {
		const name = this.twitchUtils().getCurrentChannelByUrl();
		return { displayName: name, channelLogin: name };
	}

	private updateNames() {
		const channelInfo =
			this.twitchUtils().getChannelInfo() ||
			this.twitchUtils().getChannelInfoFromHomeLowerContent() ||
			this.getCurrentChannelByUrl();
		if (!channelInfo) {
			this.logger.warn("Channel name not found");
			return true;
		}
		this.currentDisplayName.value = channelInfo.displayName;
		this.currentLogin.value = channelInfo.channelLogin;
		return false;
	}

	private async updateWatchtime() {
		if (this.updateNames()) return;
		const login = this.currentLogin.value;
		if (login.length < 1) return;
		const now = Date.now();
		if (login === this.watchtimeLogin && now - this.watchtimeFetchedAt < ChannelSectionModule.WATCHTIME_REFRESH_MS) {
			return;
		}
		if (login !== this.watchtimeLogin) this.watchtimeCounter.value = undefined;
		this.watchtimeLogin = login;
		this.watchtimeFetchedAt = now;
		try {
			const time = await this.getWatchTime(login);
			if (login === this.watchtimeLogin) this.watchtimeCounter.value = time;
		} catch (error) {
			this.logger.error("Failed to fetch watch time:", error);
			if (login === this.watchtimeLogin) this.watchtimeCounter.value ??= null;
		}
	}

	public async startWatchtimeUpdates() {
		clearInterval(this.watchtimeInterval);
		await this.updateWatchtime();
		clearInterval(this.watchtimeInterval);
		this.watchtimeInterval = setInterval(async () => {
			if (document.hidden) return;
			await this.updateWatchtime();
		}, 1000);
	}

	private async getWatchTime(channelName: string): Promise<number> {
		const watchtime = await this.workerService().send("getWatchtime", {
			platform: "twitch",
			channel: channelName.toLowerCase(),
		});
		if (!watchtime) throw new Error("The background worker did not respond");
		return watchtime.time;
	}
}
