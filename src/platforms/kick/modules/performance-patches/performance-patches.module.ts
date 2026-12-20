import KickModule from "$kick/kick.module.ts";
import { performancePatchesConfig } from "$shared/module/helpers/performance-patches.helper.ts";
import type { KickModuleConfig } from "$types/shared/module/module.types.ts";
import type { PerformancePatch } from "$types/shared/module/performance-patch.types.ts";
import { emotePicker } from "./emote-picker.patch.ts";

const GLOW =
	'html[data-theme="next"] [data-theatre="false"] main[data-page-scroll][data-theatre-mode-container="true"] > div[data-page-background][data-theatre-glow][aria-hidden="true"]';
const CANVASES =
	' > div:only-child > div:only-child > div:only-child > div:only-child > canvas[data-canvas-filtered][width="32"][height="18"]:empty';
const ATTRIBUTE = "data-enhancer-no-glow";

export default class PerformancePatchesModule extends KickModule {
	private readonly glow: PerformancePatch = {
		attribute: ATTRIBUTE,
		css: `${GLOW}[${ATTRIBUTE}]${CANVASES} { display: none !important; }`,
		findTarget: () => {
			const backgrounds = [...document.querySelectorAll(GLOW)].filter((element) => element.clientWidth > 0);
			return backgrounds.length === 1 ? backgrounds[0] : null;
		},
		prepare: (background) => {
			const main = background.parentElement;
			const theatre = main?.closest("[data-theatre]");
			const video = main?.querySelector<HTMLVideoElement>("video#video-player");
			const home = main?.querySelector<HTMLAnchorElement>('a[data-testid="channel-home-tab"]');
			if (!main || !theatre || !video?.clientWidth || !home || !this.kickUtils().isLiveVideo(video)) return null;
			const style = getComputedStyle(background);
			const isDecoration = () => style.pointerEvents === "none" && style.position === "fixed";
			if (!isDecoration()) return null;
			const canvases = [...background.querySelectorAll(`:scope${CANVASES}`)];
			if (canvases.length !== 2 || canvases.some((canvas) => !canvas.clientWidth)) return null;
			return {
				measure: [video, main],
				read: () =>
					background.matches(GLOW) &&
					background.parentElement === main &&
					main.contains(video) &&
					main.contains(home) &&
					home.pathname === window.location.pathname &&
					this.kickUtils().isLiveVideo(video) &&
					!background.textContent &&
					background.querySelectorAll("*").length === 6 &&
					canvases.every((canvas) => background.contains(canvas) && canvas.matches(`${GLOW}${CANVASES}`))
						? ""
						: null,
				observe(observer) {
					observer.observe(background, {
						subtree: true,
						childList: true,
						characterData: true,
						attributeFilter: [
							"aria-hidden",
							"width",
							"height",
							"data-page-background",
							"data-theatre-glow",
							"data-canvas-filtered",
						],
					});
					observer.observe(main, {
						childList: true,
						attributeFilter: ["data-page-scroll", "data-theatre-mode-container"],
					});
					observer.observe(theatre, { attributeFilter: ["data-theatre"] });
					observer.observe(home, { attributeFilter: ["href"] });
					observer.observe(document.documentElement, { attributeFilter: ["data-theme"] });
				},
				applied: () => isDecoration() && canvases.every((canvas) => getComputedStyle(canvas).display === "none"),
			};
		},
	};

	readonly config: KickModuleConfig = performancePatchesConfig({
		host: "kick.com",
		buildKey: "NEXT_DEPLOYMENT_ID",
		enabled: () => this.settings().performancePatchesEnabled === true,
		patches: [this.glow, emotePicker],
		onError: (message, error) => this.logger.warn(message, error),
	});
}
