import { ChangelogNotifier } from "$shared/changelog/changelog.notifier.ts";
import { ChangelogDot, changelogButtonLabel } from "$shared/components/changelog/changelog-dot.component.tsx";
import { EXTENSION_NAME } from "$shared/extension.constants.ts";
import { TooltipComponent } from "$shared/components/tooltip/tooltip.component.tsx";
import { t } from "$shared/i18n/i18n.ts";
import type { SettingsButtonComponentProps } from "$types/shared/components/changelog.component.types.ts";
import type { TwitchModuleConfig } from "$types/shared/module/module.types.ts";
import { render } from "preact";
import styled from "styled-components";
import TwitchModule from "../../twitch.module.ts";

export default class SettingsButtonModule extends TwitchModule {
	readonly config: TwitchModuleConfig = {
		name: "settings-button",
		appliers: [
			{
				type: "selector",
				selectors: [".top-nav__menu"],
				callback: this.run.bind(this),
				key: "settings-button-main",
				validateUrl: (url) => !url.includes("/stream-manager"),
				once: true,
			},
			{
				type: "selector",
				selectors: ["nav.sunlight-top-nav"],
				callback: this.runStreamManager.bind(this),
				key: "settings-button-stream-manager",
				validateUrl: (url) => url.includes("/stream-manager"),
				once: true,
			},
		],
	};

	private async run(elements: Element[], _key: string) {
		const properElements = elements
			.filter((element) => element.children.length > 0)
			.map((element) => [...element.children].at(-1))
			.filter((element) => element !== undefined) as Element[];
		const wrappers = this.commonUtils().createEmptyElements(this.getId(), properElements, "span");
		const logo = await this.commonUtils().getAssetFile(this.workerService(), "enhancer/logo-gray.svg");
		wrappers.forEach((element) => {
			render(
				<TooltipComponent content={t("stream.openSettings", { extension: EXTENSION_NAME })} position="bottom">
					<SettingsButtonComponent
						onClick={this.openSettings.bind(this)}
						logoUrl={logo}
						notifier={this.changelogNotifier()}
					/>
				</TooltipComponent>,
				element,
			);
		});
	}

	private async runStreamManager(elements: Element[]) {
		const logo = await this.commonUtils().getAssetFile(this.workerService(), "enhancer/logo-gray.svg");
		elements.forEach((element) => {
			const target = element.querySelector(".tw-col:last-child > div");
			if (!target || target.querySelector(`.${this.getId()}`)) return;
			const wrapper = document.createElement("span");
			wrapper.classList.add(this.getId());
			target.prepend(wrapper);
			render(
				<TooltipComponent content={t("stream.openSettings", { extension: EXTENSION_NAME })} position="bottom">
					<SettingsButtonComponent
						onClick={this.openSettings.bind(this)}
						logoUrl={logo}
						notifier={this.changelogNotifier()}
					/>
				</TooltipComponent>,
				wrapper,
			);
		});
	}

	private openSettings() {
		this.emitter.emit("extension:settings-open");
	}

	private changelogNotifier() {
		return ChangelogNotifier.for(this.workerService(), this.settingsCache(), this.emitter);
	}

	async initialize() {
		void this.changelogNotifier().load();
		this.commonUtils().createGlobalStyle(`
			.top-nav__menu .enhancer-settings-button { order: -5 !important; }
		    .top-nav__menu .ffz-top-nav { order: -4 !important; }
		    .top-nav__menu #seventv-settings-button { order: -3 !important; }
		    .top-nav__menu .seventv-settings-module-root { display: flex; order: -3 !important; }
		`);
	}
}

const StyledSettingsButton = styled.button`
	display: flex;
	align-items: center;
	justify-content: center;
	border-radius: var(--border-radius-medium);
	width: 30px;
	height: 30px;
	cursor: pointer;
	position: relative;
	margin-top: 4px;
	--enhancer-changelog-dot-ring: var(--color-background-base);

	border: none;
	background: transparent;
	padding: 0;
	color: inherit;

	img {
		filter: none;
	}

	html.tw-root--theme-light & img {
		filter: brightness(0);
	}

	&:hover {
		background: var(--color-background-button-text-hover);
	}

	&:focus-visible {
		outline: 2px solid var(--color-focus, #007bff);
		outline-offset: 2px;
	}
`;

function SettingsButtonComponent({ onClick, logoUrl, notifier }: SettingsButtonComponentProps) {
	return (
		<StyledSettingsButton onClick={onClick}>
			<img
				src={logoUrl}
				alt={changelogButtonLabel(notifier, t("stream.settingsButton.alt", { extension: EXTENSION_NAME }))}
			/>
			<ChangelogDot notifier={notifier} />
		</StyledSettingsButton>
	);
}
