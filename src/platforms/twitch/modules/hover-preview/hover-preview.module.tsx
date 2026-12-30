import { getLoginFromHref } from "$shared/utils/sidebar-channel.utils.ts";
import { HoverPreviewComponent } from "$twitch/modules/hover-preview/hover-preview.component.tsx";
import TwitchModule from "$twitch/twitch.module.ts";
import type { TwitchModuleConfig } from "$types/shared/module/module.types.ts";
import type { PlatformType } from "$types/shared/platform.types.ts";
import { render } from "preact";

const FOLLOWING_PATH = /^\/directory\/following(\/|$)/;
const THUMBNAIL_SELECTOR = 'a[data-a-target="preview-card-image-link"]';
const LIVE_BADGE_SELECTOR = ".tw-channel-status-text-indicator";
// Twitch blurs thumbnails with sexual themes. A preview would show what the blur hides.
// The class is on a wrapper around the link, not on something inside it.
const BLURRED_SELECTOR = ".blurred-preview-card-image";
// Longer than the 250 ms of Twitch, so that its own preview goes first.
const HOVER_DELAY_MS = 300;

export default class HoverPreviewModule extends TwitchModule {
	readonly config: TwitchModuleConfig = {
		name: "hover-preview",
		appliers: [
			{
				type: "selector",
				selectors: ["#root"],
				callback: this.update.bind(this),
				key: "hover-preview",
			},
			{
				type: "event",
				event: "extension:settings-refresh",
				callback: () => {
					if (!this.isEnabled()) this.detach();
				},
				key: "hover-preview-settings",
			},
		],
		enabled: () => this.isEnabled(),
	};

	private attached = false;
	private hovered: Element | null = null;
	private timer: ReturnType<typeof setTimeout> | undefined;
	private preview: { host: HTMLElement; login: string } | null = null;

	private isEnabled(): boolean {
		return this.settings().followingHoverPreviewEnabled;
	}

	private update(): void {
		if (!FOLLOWING_PATH.test(window.location.pathname)) {
			this.detach();
			return;
		}
		this.attach();
		if (this.preview && !this.isPreviewCurrent()) this.stop();
	}

	private attach(): void {
		if (this.attached) return;
		this.attached = true;
		document.addEventListener("mouseover", this.handleOver);
		document.addEventListener("mouseout", this.handleOut);
	}

	private detach(): void {
		if (!this.attached) return;
		this.attached = false;
		document.removeEventListener("mouseover", this.handleOver);
		document.removeEventListener("mouseout", this.handleOut);
		this.hover(null);
	}

	private readonly handleOver = ({ target }: MouseEvent): void => {
		this.hover(target instanceof Element ? target.closest(THUMBNAIL_SELECTOR) : null);
	};

	private readonly handleOut = ({ relatedTarget }: MouseEvent): void => {
		if (!relatedTarget) this.hover(null);
	};

	private hover(thumbnail: Element | null): void {
		if (thumbnail === this.hovered) return;
		clearTimeout(this.timer);
		this.stop();
		this.hovered = thumbnail;
		if (thumbnail) this.timer = setTimeout(() => this.start(thumbnail), HOVER_DELAY_MS);
	}

	private start(thumbnail: Element): void {
		const login = this.readLiveLogin(thumbnail);
		const image = thumbnail.querySelector(".tw-aspect");
		if (!login || !image?.isConnected) return;
		const host = document.createElement("div");
		host.id = this.getId();
		host.style.cssText = "position: absolute; inset: 0; pointer-events: none;";
		image.append(host);
		this.preview = { host, login };
		render(<HoverPreviewComponent login={login} resolveUrl={this.resolveUrl} />, host);
	}

	private stop(): void {
		if (!this.preview) return;
		const { host } = this.preview;
		this.preview = null;
		render(null, host);
		host.remove();
	}

	// Twitch can remove or reuse the tile below a resting pointer.
	private isPreviewCurrent(): boolean {
		const { hovered, preview } = this;
		return !!hovered && !!preview?.host.isConnected && this.readLiveLogin(hovered) === preview.login;
	}

	private readLiveLogin(thumbnail: Element): string | null {
		if (!thumbnail.querySelector(LIVE_BADGE_SELECTOR) || thumbnail.closest(BLURRED_SELECTOR)) return null;
		if (this.hasTwitchPreview(thumbnail)) return null;
		return getLoginFromHref(thumbnail.getAttribute("href"));
	}

	private hasTwitchPreview(thumbnail: Element): boolean {
		// The video check still works when Twitch renames its internal state.
		return (
			this.twitchUtils().isPlayingOwnPreview(thumbnail) ||
			!!thumbnail.querySelector(`video:not(#${this.getId()} video)`)
		);
	}

	private readonly resolveUrl = async (platform: PlatformType, login: string): Promise<string | null> =>
		(await this.workerService().send("getStreamPlaybackUrl", { platform, login }))?.url ?? null;
}
