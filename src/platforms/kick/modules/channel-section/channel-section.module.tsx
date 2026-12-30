import KickModule from "$kick/kick.module.ts";
import { ChannelPinsHelper } from "$shared/module/helpers/channel-pins.helper.ts";
import { ChannelSectionComponent } from "$shared/components/channel-section/channel-section.component.tsx";
import type { KickChannelPanel } from "$types/platforms/kick/kick.channel-section.types.ts";
import type { QuickAccessLink } from "$types/shared/components/settings.component.types.ts";
import type { KickModuleConfig } from "$types/shared/module/module.types.ts";
import { type Signal, signal } from "@preact/signals";
import { render } from "preact";

export default class ChannelSectionModule extends KickModule {
	private quickAccessLinks = {} as Signal<QuickAccessLink[]>;
	private readonly panels = new Map<Element, KickChannelPanel>();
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

	private run(elements: Element[]) {
		for (const content of elements) {
			const panel = this.panels.get(content);
			if (panel) {
				const slug = this.kickUtils().getChannelInfo(content)?.slug;
				if (!slug || slug.toLowerCase() === panel.login) {
					this.placeWrapper(content, panel.wrapper);
					continue;
				}
				this.unmountPanel(content, panel);
			}
			if (this.getMountableChannel(content)) void this.mountPanel(content);
		}
	}

	private async mountPanel(content: Element) {
		const logo = await this.commonUtils().getAssetFile(
			this.workerService(),
			"enhancer/logo-mark.svg",
			"https://enhancer.at/assets/brand/logo.png",
		);
		const slug = this.getMountableChannel(content)?.slug;
		if (!slug) return;
		const wrapper = document.createElement("div");
		wrapper.classList.add(this.getId());
		this.placeWrapper(content, wrapper);
		const username = signal(slug);
		const panel: KickChannelPanel = { wrapper, login: slug.toLowerCase(), watchTime: signal(undefined) };
		this.panels.set(content, panel);
		render(
			<ChannelSectionComponent
				displayName={username}
				login={username}
				sites={this.quickAccessLinks}
				watchTime={panel.watchTime}
				logoUrl={logo}
				pins={this.pins}
				pinningEnabled={this.pinnedStreamersEnabled}
				onOpenSettings={() => this.emitter.emit("extension:settings-open")}
			/>,
			wrapper,
		);
		void this.updateWatchtime(panel);
		if (!this.watchtimeInterval) {
			this.watchtimeInterval = setInterval(() => this.refreshPanels(), 5000);
		}
	}

	private placeWrapper(content: Element, wrapper: HTMLElement) {
		const about = content
			.closest("main")
			?.querySelector('[data-testid="channel-about-description"], [data-testid^="channel-about-social-link-"]')
			?.closest("section");
		if (about) {
			const row = about.closest('.gap-3[class~="xl:flex-row"]') ?? about;
			if (row.nextElementSibling !== wrapper) row.after(wrapper);
			return;
		}

		if (content.contains(wrapper)) return;
		const tabs = [...content.children].find((child) => child.querySelector('[data-slot="tabs-nav"]'));
		const legacyParent = content.querySelector("section.rounded-lg")?.parentElement;
		if (tabs) tabs.before(wrapper);
		else if (legacyParent) {
			legacyParent.style.flexDirection = "column";
			legacyParent.append(wrapper);
		} else content.append(wrapper);
	}

	private unmountPanel(content: Element, panel: KickChannelPanel) {
		render(null, panel.wrapper);
		panel.wrapper.remove();
		this.panels.delete(content);
	}

	private refreshPanels() {
		const activeLogin = window.location.pathname.split("/")[1]?.toLowerCase();
		for (const [content, panel] of this.panels) {
			if (!content.isConnected || !panel.wrapper.isConnected) {
				this.unmountPanel(content, panel);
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
			if (!watchtime) throw new Error("The background worker did not respond");
			panel.watchTime.value = watchtime.time;
		} catch (error) {
			this.logger.error("Failed to fetch watch time:", error);
			panel.watchTime.value ??= null;
		}
	}
}
