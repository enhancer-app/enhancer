import KickModule from "$kick/kick.module.ts";
import { CrossPlatformFollowsComponent } from "$shared/components/cross-platform-follows/cross-platform-follows.component.tsx";
import type { KickModuleConfig } from "$types/shared/module/module.types.ts";
import type {
	FollowsPlatformFilter,
	FollowsSortOrder,
} from "$types/shared/worker/cross-platform-follows-worker.types.ts";
import { render } from "preact";

const HIDDEN_ATTRIBUTE = "data-enhancer-merged-follows";

export default class CrossPlatformFollowsModule extends KickModule {
	readonly config: KickModuleConfig = {
		name: "cross-platform-follows",
		appliers: [
			{
				type: "selector",
				selectors: ["#sidebar-wrapper section"],
				callback: this.mount.bind(this),
				key: "cross-platform-follows",
			},
			{
				type: "event",
				event: "extension:settings-refresh",
				callback: this.handleSettingsRefresh.bind(this),
				key: "cross-platform-follows-settings",
			},
		],
		enabled: () => this.isEnabled(),
	};

	private container: HTMLElement | null = null;
	private title: string | null | undefined;
	private pinsEnabled: boolean | undefined;
	private sort: FollowsSortOrder | undefined;
	private platformFilter: FollowsPlatformFilter | undefined;
	private hidePlatformDotsEnabled: boolean | undefined;
	private previewEnabled: boolean | undefined;
	private crossPlatformPreviewEnabled: boolean | undefined;
	private native: Element[] = [];

	initialize(): void {
		this.commonUtils().createGlobalStyle(`[${HIDDEN_ATTRIBUTE}] { display: none !important; }`);
	}

	private mount(sections: Element[]): void {
		const following = sections.find((section) => section.querySelector('[data-testid^="sidebar-following-channel"]'));
		const toggle = following?.nextElementSibling;
		const native = following
			? [following, ...(toggle?.querySelector('[data-testid="sidebar-show-more-following"]') ? [toggle] : [])]
			: [];
		const anchor = following ?? sections[0];
		if (!anchor?.parentElement) return;

		if (!this.container?.isConnected || this.container.parentElement !== anchor.parentElement) {
			this.unmount();
			this.container = document.createElement("div");
			this.container.id = this.getId();
			this.title = undefined;
		}

		if (native.length !== this.native.length || native.some((element, index) => element !== this.native[index])) {
			this.native.forEach((element) => element.removeAttribute(HIDDEN_ATTRIBUTE));
			this.native = native;
		}
		if (this.container.nextElementSibling !== anchor) anchor.before(this.container);
		this.renderComponent();
		this.native.forEach((element) => element.toggleAttribute(HIDDEN_ATTRIBUTE, true));
	}

	private renderComponent(): void {
		const title = this.readTitle();
		const {
			pinnedStreamersEnabled: pinsEnabled,
			followsSort: sort,
			followsPlatformFilter: platformFilter,
			crossPlatformFollowsHidePlatformDotsEnabled: hidePlatformDotsEnabled,
			crossPlatformFollowsPreviewKickEnabled: previewEnabled,
			crossPlatformFollowsPreviewTwitchOnKickEnabled: crossPlatformPreviewEnabled,
		} = this.globalSettings();
		if (
			!this.container ||
			(title === this.title &&
				pinsEnabled === this.pinsEnabled &&
				sort === this.sort &&
				platformFilter === this.platformFilter &&
				hidePlatformDotsEnabled === this.hidePlatformDotsEnabled &&
				previewEnabled === this.previewEnabled &&
				crossPlatformPreviewEnabled === this.crossPlatformPreviewEnabled)
		)
			return;
		this.title = title;
		this.pinsEnabled = pinsEnabled;
		this.sort = sort;
		this.platformFilter = platformFilter;
		this.hidePlatformDotsEnabled = hidePlatformDotsEnabled;
		this.previewEnabled = previewEnabled;
		this.crossPlatformPreviewEnabled = crossPlatformPreviewEnabled;
		render(
			<CrossPlatformFollowsComponent
				hostPlatform="kick"
				workerService={this.workerService()}
				title={title}
				pinsEnabled={pinsEnabled}
				sort={sort}
				onSortChange={(next) => void this.updateGlobalSetting("followsSort", next)}
				platformFilter={platformFilter}
				onPlatformFilterChange={(next) => void this.updateGlobalSetting("followsPlatformFilter", next)}
				onNavigate={(url) => this.kickUtils().navigate(url)}
				hidePlatformDotsEnabled={hidePlatformDotsEnabled}
				previewEnabled={previewEnabled}
				crossPlatformPreviewEnabled={crossPlatformPreviewEnabled}
			/>,
			this.container,
		);
	}

	private readTitle(): string | null {
		return this.native[0]?.firstElementChild?.textContent?.trim() || null;
	}

	private unmount(): void {
		this.native.forEach((element) => element.removeAttribute(HIDDEN_ATTRIBUTE));
		this.native = [];
		if (!this.container) return;
		render(null, this.container);
		this.container.remove();
		this.container = null;
	}

	private handleSettingsRefresh(): void {
		if (!this.isEnabled()) this.unmount();
		else this.renderComponent();
	}

	private isEnabled(): boolean {
		const settings = this.globalSettings();
		return settings.crossPlatformFollowsSyncEnabled && settings.crossPlatformFollowsDisplayEnabled;
	}
}
