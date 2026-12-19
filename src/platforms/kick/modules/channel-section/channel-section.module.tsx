import KickModule from "$kick/kick.module.ts";
import { ChannelPinsHelper } from "$shared/module/helpers/channel-pins.helper.ts";
import {
	type ChannelSectionAction,
	ChannelSectionComponent,
} from "$shared/components/channel-section/channel-section.component.tsx";
import type { KickChannelPanel } from "$types/platforms/kick/kick.channel-section.types.ts";
import type { QuickAccessLink } from "$types/shared/components/settings.component.types.ts";
import type { KickModuleConfig } from "$types/shared/module/module.types.ts";
import { type Signal, computed, signal } from "@preact/signals";
import { render } from "preact";

export default class ChannelSectionModule extends KickModule {
	private quickAccessLinks = {} as Signal<QuickAccessLink[]>;
	private readonly panels = new Map<Element, KickChannelPanel>();
	private readonly settingsActionIcon = "⚙";
	private watchtimeInterval: NodeJS.Timeout | undefined;
	private pins!: ChannelPinsHelper;
	private pinnedStreamersEnabled = signal(false);

	readonly config: KickModuleConfig = {
		name: "channel-info",
		enabled: () => this.settings().channelSection,
		appliers: [
			{
				type: "selector",
				key: "channel-info",
				selectors: ["#channel-content"],
				validateElement: (content) => !!this.getMountableChannel(content),
				callback: this.run.bind(this),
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

	private getMountableChannel(content: Element) {
		if (!content.isConnected || this.panels.has(content) || content.querySelector(`.${this.getId()}`)) return;
		return this.kickUtils().getChannelInfo(content);
	}

	private async run(elements: Element[]) {
		const logo = await this.commonUtils().getAssetFile(
			this.workerService(),
			"enhancer/logo-mark.svg",
			"https://enhancer.at/assets/brand/logo.png",
		);
		for (const content of elements) {
			const slug = this.getMountableChannel(content)?.slug;
			if (!slug) continue;
			const wrapper = this.createWrapper(content);
			const username = signal(slug);
			const panel = { wrapper, login: slug.toLowerCase(), watchTime: signal(0) };
			this.panels.set(content, panel);
			render(
				<ChannelSectionComponent
					displayName={username}
					login={username}
					sites={this.quickAccessLinks}
					watchTime={panel.watchTime}
					logoUrl={logo}
					actions={computed(() => this.getHeaderActions(panel.login))}
				/>,
				wrapper,
			);
			void this.updateWatchtime(panel);
		}
		if (this.panels.size && !this.watchtimeInterval) {
			this.watchtimeInterval = setInterval(() => this.refreshPanels(), 5000);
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

	private getHeaderActions(login: string): ChannelSectionAction[] {
		const pinned = this.pins.isPinned(login);
		const pinAction: ChannelSectionAction[] = this.pinnedStreamersEnabled.value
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

	private refreshPanels() {
		const activeLogin = window.location.pathname.split("/")[1]?.toLowerCase();
		for (const [content, panel] of this.panels) {
			if (!panel.wrapper.isConnected) {
				render(null, panel.wrapper);
				panel.wrapper.remove();
				this.panels.delete(content);
			} else if (panel.login === activeLogin) {
				void this.updateWatchtime(panel);
			}
		}
		if (!this.panels.size) {
			clearInterval(this.watchtimeInterval);
			this.watchtimeInterval = undefined;
		}
	}

	private async updateWatchtime(panel: KickChannelPanel) {
		try {
			const watchtime = await this.workerService().send("getWatchtime", {
				platform: "kick",
				channel: panel.login,
			});
			panel.watchTime.value = watchtime?.time ?? 0;
		} catch (error) {
			this.logger.error("Failed to fetch watch time:", error);
		}
	}
}
