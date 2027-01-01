import { ChannelPinsHelper } from "$shared/module/helpers/channel-pins.helper.ts";
import { loadInChunks } from "$shared/utils/chunk.utils.ts";
import { LOGINS_PER_REQUEST, PinnedChannelsQuery } from "$twitch/apis/twitch-queries.ts";
import { PinnedChannelsComponent } from "$twitch/modules/pinned-channels/pinned-channels.component.tsx";
import { getUnfollowedChannels } from "$twitch/modules/pinned-channels/pinned-channels.data.ts";
import TwitchModule from "$twitch/twitch.module.ts";
import type { PinnedChannelsResponse } from "$types/platforms/twitch/twitch.api.types.ts";
import type { FollowsHomeChannel } from "$types/shared/components/follows-home.component.types.ts";
import type { TwitchModuleConfig } from "$types/shared/module/module.types.ts";
import type { PlatformType } from "$types/shared/platform.types.ts";
import gql from "graphql-tag";
import { render } from "preact";

const OVERVIEW_PATH = /^\/directory\/following\/?$/;
// Twitch replaces the whole page with its error box when it cannot load the channels.
const CONTENT_SELECTOR = "#following-page-main-content > div:not(.core-error)";
const LIVE_HEADER_SELECTOR = 'header [data-a-target="live-channels-header"]';

export default class PinnedChannelsModule extends TwitchModule {
	readonly config: TwitchModuleConfig = {
		name: "pinned-channels",
		appliers: [
			{
				type: "selector",
				selectors: ["#root"],
				callback: this.update.bind(this),
				key: "pinned-channels",
			},
			{
				type: "event",
				event: "extension:settings-refresh",
				callback: () => {
					if (!this.isEnabled()) this.unmount();
				},
				key: "pinned-channels-settings",
			},
		],
		enabled: () => this.isEnabled(),
	};

	private container: HTMLElement | null = null;
	private pins!: ChannelPinsHelper;
	private readonly query = gql(PinnedChannelsQuery);
	private readonly loadChannels = this.fetchChannels.bind(this);
	private readonly resolvePreviewUrl = this.fetchPreviewUrl.bind(this);

	initialize(): void {
		this.pins = new ChannelPinsHelper("twitch", this.workerService());
	}

	private isEnabled(): boolean {
		return this.globalSettings().pinnedStreamersEnabled;
	}

	private update(): void {
		const content = OVERVIEW_PATH.test(window.location.pathname) ? document.querySelector(CONTENT_SELECTOR) : null;
		if (!content || (this.container && !this.container.isConnected)) this.unmount();
		if (!content) return;
		if (!this.container) this.mount();
		this.place(content, this.container!);
	}

	private mount(): void {
		this.container = document.createElement("div");
		this.container.id = this.getId();
		void this.pins.load();
		render(
			<PinnedChannelsComponent
				pins={this.pins}
				loadChannels={this.loadChannels}
				resolvePreviewUrl={this.resolvePreviewUrl}
				onNavigate={(url) => this.twitchUtils().navigate(url)}
			/>,
			this.container,
		);
	}

	private place(content: Element, container: HTMLElement): void {
		// Twitch can leave out the live row when nobody is live. The pinned row then comes first.
		const liveRow = content.querySelector(LIVE_HEADER_SELECTOR)?.closest("header")?.parentElement;
		if (liveRow) {
			if (liveRow.nextElementSibling !== container) liveRow.after(container);
		} else if (content.firstElementChild !== container) {
			content.prepend(container);
		}
	}

	private unmount(): void {
		if (!this.container) return;
		render(null, this.container);
		this.container.remove();
		this.container = null;
	}

	private async fetchChannels(logins: string[]): Promise<FollowsHomeChannel[] | null> {
		if (logins.length === 0) return [];
		try {
			const client = this.twitchUtils().getApolloClient();
			if (!client) throw new Error("Apollo client not found");
			const users = await loadInChunks(logins, LOGINS_PER_REQUEST, async (chunk) => {
				const response = (await client.query({
					query: this.query,
					variables: { logins: chunk },
					fetchPolicy: "no-cache",
				})) as { data?: PinnedChannelsResponse };
				if (!response.data?.users) throw new Error("Invalid response");
				return response.data.users;
			});
			return getUnfollowedChannels(users, Date.now());
		} catch (error) {
			this.logger.warn("Failed to load pinned channels:", error);
			return null;
		}
	}

	private async fetchPreviewUrl(platform: PlatformType, login: string): Promise<string | null> {
		return (await this.workerService().send("getStreamPlaybackUrl", { platform, login }))?.url ?? null;
	}
}
