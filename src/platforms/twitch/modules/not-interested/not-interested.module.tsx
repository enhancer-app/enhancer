import {
	AddRecommendationFeedbackMutation,
	DeleteRecommendationFeedbackMutation,
} from "$twitch/apis/twitch-queries.ts";
import { ChannelDismissal } from "$twitch/modules/not-interested/channel-dismissal.ts";
import { DismissalToast, RecommendationMenu } from "$twitch/modules/not-interested/not-interested.component.tsx";
import TwitchModule from "$twitch/twitch.module.ts";
import type { DismissalNotice, RecommendedChannel } from "$types/platforms/twitch/not-interested.types.ts";
import type {
	AddRecommendationFeedbackResponse,
	DeleteRecommendationFeedbackResponse,
} from "$types/platforms/twitch/twitch.api.types.ts";
import type { TwitchModuleConfig } from "$types/shared/module/module.types.ts";
import gql from "graphql-tag";
import { render } from "preact";

const CHANNEL_LINK_SELECTOR = "a.side-nav-card__link[href], a.side-nav-card[href]";
const SECTION_ATTRIBUTE = "data-enhancer-recommendations";
const TOAST_MS = 8_000;

export default class NotInterestedModule extends TwitchModule {
	readonly config: TwitchModuleConfig = {
		name: "not-interested",
		appliers: [
			{
				type: "selector",
				selectors: ["#side-nav"],
				callback: ([sidebar]) => this.attach(sidebar),
				key: "not-interested",
			},
			{
				type: "event",
				event: "extension:settings-refresh",
				callback: () => {
					if (!this.settings().sidebarNotInterestedEnabled) this.detach();
				},
				key: "not-interested-settings",
			},
		],
		enabled: () => this.settings().sidebarNotInterestedEnabled && !this.sidebar?.isConnected,
	};

	private sidebar: Element | null = null;
	private menuRoot: HTMLElement | null = null;
	private toastRoot: HTMLElement | null = null;
	private toastTimer: ReturnType<typeof setTimeout> | undefined;
	private hiddenStyle: HTMLStyleElement | null = null;
	private readonly hiddenLogins = new Set<string>();
	private readonly dismissal = new ChannelDismissal({
		save: this.saveFeedback.bind(this),
		remove: this.removeFeedback.bind(this),
		setHidden: this.setHidden.bind(this),
		refresh: () => this.twitchUtils().refetchSidebarSections(),
		notify: this.showToast.bind(this),
	});

	private attach(sidebar: Element): void {
		this.detachListener();
		this.sidebar = sidebar;
		sidebar.addEventListener("contextmenu", this.handleContextMenu);
	}

	private detachListener(): void {
		this.sidebar?.removeEventListener("contextmenu", this.handleContextMenu);
		this.sidebar = null;
	}

	private detach(): void {
		this.detachListener();
		this.dismissal.stop();
		this.closeMenu();
		this.closeToast();
		this.hiddenLogins.clear();
		this.hiddenStyle?.remove();
		this.hiddenStyle = null;
	}

	private readonly handleContextMenu = (event: Event): void => {
		const { shiftKey, clientX, clientY, target } = event as MouseEvent;
		if (shiftKey || !(target instanceof Element) || !this.isSignedIn()) return;
		const link = target.closest<HTMLAnchorElement>(CHANNEL_LINK_SELECTOR);
		const channel = link && this.readChannel(link);
		if (!channel) return;
		event.preventDefault();
		this.openMenu(channel, link, clientX, clientY);
	};

	private isSignedIn(): boolean {
		return /(?:^|;\s*)login=[^;]/.test(document.cookie);
	}

	private readChannel(link: Element): RecommendedChannel | null {
		const stream = this.twitchUtils().getSidebarRecommendation(link);
		if (!stream) return null;
		const { id, login, displayName } = stream.user;
		return { id, login, displayName: displayName || login, trackingId: stream.modelTrackingID ?? "" };
	}

	private openMenu(channel: RecommendedChannel, link: HTMLAnchorElement, x: number, y: number): void {
		this.closeMenu();
		this.menuRoot = document.createElement("div");
		document.body.append(this.menuRoot);
		const { href } = link;
		render(
			<RecommendationMenu
				title={channel.displayName}
				anchor={link}
				x={x}
				y={y}
				onNotInterested={() => {
					link.closest(".side-nav-section")?.setAttribute(SECTION_ATTRIBUTE, "");
					void this.dismissal.dismiss(channel);
				}}
				onOpenInNewTab={() => window.open(href, "_blank", "noopener")}
				onClose={this.closeMenu}
			/>,
			this.menuRoot,
		);
	}

	private readonly closeMenu = (): void => {
		if (!this.menuRoot) return;
		render(null, this.menuRoot);
		this.menuRoot.remove();
		this.menuRoot = null;
	};

	private showToast(notice: DismissalNotice): () => void {
		this.closeToast();
		const root = document.createElement("div");
		document.body.append(root);
		render(<DismissalToast {...notice} />, root);
		this.toastRoot = root;
		this.toastTimer = setTimeout(() => this.closeToast(), TOAST_MS);
		return () => {
			if (this.toastRoot === root) this.closeToast();
		};
	}

	private closeToast(): void {
		clearTimeout(this.toastTimer);
		if (!this.toastRoot) return;
		render(null, this.toastRoot);
		this.toastRoot.remove();
		this.toastRoot = null;
	}

	private setHidden(login: string, hidden: boolean): void {
		if (hidden) this.hiddenLogins.add(login);
		else this.hiddenLogins.delete(login);
		if (!this.hiddenStyle) {
			this.hiddenStyle = document.createElement("style");
			document.head.append(this.hiddenStyle);
		}
		// Twitch replaces the rows when the sidebar collapses, but it keeps the section.
		this.hiddenStyle.textContent = [...this.hiddenLogins]
			.map((name) => `#side-nav [${SECTION_ATTRIBUTE}] a[href="/${CSS.escape(name)}" i] { display: none !important; }`)
			.join("\n");
	}

	private async saveFeedback(channel: RecommendedChannel): Promise<string | null> {
		const response = await this.mutate<AddRecommendationFeedbackResponse>(AddRecommendationFeedbackMutation, {
			category: "NOT_INTERESTED",
			itemID: channel.id,
			itemType: "CHANNEL",
			sourceItemPage: "twitch_home",
			sourceItemRequestID: "",
			sourceItemTrackingID: channel.trackingId,
		});
		return response?.addRecommendationFeedback?.recommendationFeedback?.id ?? null;
	}

	private async removeFeedback(feedbackID: string): Promise<boolean> {
		const response = await this.mutate<DeleteRecommendationFeedbackResponse>(DeleteRecommendationFeedbackMutation, {
			feedbackID,
			sourceItemPage: "settings",
		});
		return !!response?.deleteRecommendationFeedback;
	}

	private async mutate<T>(mutation: string, input: Record<string, string>): Promise<T | null> {
		try {
			const response = await this.twitchUtils()
				.getApolloClient()
				?.mutate({ mutation: gql(mutation), variables: { input } });
			return (response?.data as T | undefined) ?? null;
		} catch (error) {
			this.logger.warn("Failed to change recommendation feedback:", error);
			return null;
		}
	}
}
