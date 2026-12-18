import KickModule from "$kick/kick.module.ts";
import { ChannelPinsHelper } from "$shared/module/helpers/channel-pins.helper.ts";
import {
	type ChannelSectionAction,
	ChannelSectionComponent,
} from "$shared/components/channel-section/channel-section.component.tsx";
import type { QuickAccessLink } from "$types/shared/components/settings.component.types.ts";
import type { KickModuleConfig } from "$types/shared/module/module.types.ts";
import { type Signal, computed, signal } from "@preact/signals";
import { render } from "preact";

export default class ChannelSectionModule extends KickModule {
	private quickAccessLinks = {} as Signal<QuickAccessLink[]>;
	private watchtimeCounter = {} as Signal<number>;
	private currentUsername = signal("");
	private readonly settingsActionIcon = "⚙";
	private watchtimeInterval: NodeJS.Timeout | undefined;
	private pins!: ChannelPinsHelper;
	private pinnedStreamersEnabled = signal(false);
	private headerActions = computed(() => this.getHeaderActions());

	readonly config: KickModuleConfig = {
		name: "channel-info",
		enabled: () => this.settings().channelSection,
		appliers: [
			{
				type: "selector",
				key: "channel-info",
				selectors: ["#channel-content"],
				callback: this.run.bind(this),
				once: true,
			},
			{
				type: "event",
				key: "settings-quick-access-links",
				event: "kick:settings:quickAccessLinks",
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

	async initialize() {
		const quickAccessLinks = this.settings().quickAccessLinks;
		this.quickAccessLinks = signal(quickAccessLinks);
		this.pinnedStreamersEnabled.value = this.globalSettings().pinnedStreamersEnabled;
		this.pins = new ChannelPinsHelper("kick", this.workerService());
		void this.pins.load();
	}

	private async run(elements: Element[]) {
		// The applier can win the race against Kick's React tree, and `once` means there is no second attempt.
		const channelName = await this.resolveChannelName();
		if (!channelName) {
			this.logger.warn("Channel name not found");
			return;
		}
		const wrappers = elements.filter((element) => element.isConnected).map((element) => this.createWrapper(element));
		for (const wrapper of wrappers) {
			this.currentUsername.value = channelName;
			await this.startWatchtimeUpdates();
			const logo = await this.commonUtils().getAssetFile(
				this.workerService(),
				"enhancer/logo-mark.svg",
				"https://enhancer.at/assets/brand/logo.png",
			);
			render(
				<ChannelSectionComponent
					displayName={this.currentUsername}
					login={this.currentUsername}
					sites={this.quickAccessLinks}
					watchTime={this.watchtimeCounter}
					logoUrl={logo}
					actions={this.headerActions}
				/>,
				wrapper,
			);
		}
	}

	private createWrapper(content: Element): HTMLElement {
		const wrapper = document.createElement("div");
		wrapper.classList.add(this.getId());
		const tabs = [...content.children].find((child) => child.querySelector('[data-slot="tabs-nav"]'));
		const legacyParent = content.querySelector("section.rounded-lg")?.parentElement;
		if (tabs) tabs.before(wrapper);
		else if (legacyParent) {
			legacyParent.style.flexDirection = "column";
			legacyParent.append(wrapper);
		} else content.append(wrapper);
		return wrapper;
	}

	private async resolveChannelName(): Promise<string | undefined> {
		let channelName: string | undefined;
		await this.commonUtils().waitFor(
			() => this.kickUtils().getChannelInfo()?.slug,
			(slug) => {
				channelName = slug;
				return true;
			},
			{ maxRetries: 10, delay: 200 },
		);
		return channelName;
	}

	private getHeaderActions(): ChannelSectionAction[] {
		const login = this.currentUsername.value.toLowerCase();
		const pinned = !!login && this.pins.pins.value.has(login);
		const pinAction: ChannelSectionAction[] =
			this.pinnedStreamersEnabled.value && login
				? [
						{
							key: "pin-streamer",
							icon: pinned ? "★" : "☆",
							tooltip: pinned ? "Unpin streamer" : "Pin streamer",
							onClick: () => void this.pins.setPinned(login, !pinned),
						},
					]
				: [];
		return [
			...pinAction,
			{
				key: "open-settings",
				icon: this.settingsActionIcon,
				tooltip: "Open Enhancer settings",
				onClick: () => {
					this.emitter.emit("extension:settings-open");
				},
			},
		];
	}

	private async updateWatchtime() {
		if (this.currentUsername.value.length < 1) return;
		try {
			this.watchtimeCounter.value = await this.getWatchTime(this.currentUsername.value);
		} catch (error) {
			this.logger.error("Failed to fetch watch time:", error);
		}
	}

	public async startWatchtimeUpdates() {
		if (!("value" in this.watchtimeCounter)) {
			this.watchtimeCounter = signal(0);
		}
		if (this.watchtimeInterval) {
			clearInterval(this.watchtimeInterval);
		}
		await this.updateWatchtime();
		// Background accumulator persists watchtime every 5s, so polling faster returns identical values.
		this.watchtimeInterval = setInterval(async () => {
			await this.updateWatchtime();
		}, 5000);
	}

	private async getWatchTime(channelName: string): Promise<number> {
		const watchtime = await this.workerService().send("getWatchtime", {
			platform: "kick",
			channel: channelName.toLowerCase(),
		});
		return watchtime?.time ?? 0;
	}
}
