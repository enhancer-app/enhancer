import { ChangelogNotifier } from "$shared/changelog/changelog.notifier.ts";
import { ChangelogDot, changelogButtonLabel } from "$shared/components/changelog/changelog-dot.component.tsx";
import { TooltipComponent } from "$shared/components/tooltip/tooltip.component.tsx";
import { EXTENSION_NAME } from "$shared/extension.constants.ts";
import KickModule from "$kick/kick.module.ts";
import { t } from "$shared/i18n/i18n.ts";
import type { SettingsButtonComponentProps } from "$types/shared/components/changelog.component.types.ts";
import type { KickModuleConfig } from "$types/shared/module/module.types.ts";
import { render } from "preact";
import styled from "styled-components";

export default class SettingsButtonModule extends KickModule {
	private static readonly MAIN_MENU = "div.group\\/main > nav > div:last-child, div.group\\/main header > nav + div";

	readonly config: KickModuleConfig = {
		name: "settings-button",
		appliers: [
			{
				type: "selector",
				selectors: [SettingsButtonModule.MAIN_MENU],
				validateElement: (menu) => this.isReady(menu),
				callback: (elements) => this.run(elements, true),
				key: "settings-button-main",
				once: true,
			},
			{
				type: "selector",
				selectors: ['nav a[href^="https://live.kick.com"]'],
				callback: (elements) => this.run(elements, false),
				key: "settings-button-dashboard",
				useParent: true,
				once: true,
			},
		],
	};

	private isReady(menu: Element) {
		return this.reactUtils().getReactInstance(menu)?.stateNode === menu && !!menu.querySelector("button");
	}

	private async run(elements: Element[], main: boolean) {
		const logo = await this.commonUtils().getAssetFile(this.workerService(), "enhancer/logo-gray.svg");
		const menus = elements
			.map((element) => (element.tagName === "NAV" ? element.lastElementChild : element))
			.filter((menu): menu is Element => {
				if (!menu?.isConnected || menu.querySelector(`.${this.getId()}`)) return false;
				return !main || (menu.matches(SettingsButtonModule.MAIN_MENU) && this.isReady(menu));
			});
		const wrappers = this.commonUtils().createEmptyElements(this.getId(), menus, "span");
		wrappers.forEach((element) => {
			element.style.order = "-1";
			element.style.display = "flex";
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

	private openSettings() {
		this.emitter.emit("extension:settings-open");
	}

	private changelogNotifier() {
		return ChangelogNotifier.for(this.workerService(), this.settingsCache(), this.emitter);
	}

	initialize() {
		void this.changelogNotifier().load();
	}
}

const StyledSettingsButton = styled.button`
	display: flex;
	align-items: center;
	justify-content: center;
	border-radius: 8px;
	width: 30px;
	height: 30px;
	cursor: pointer;
	position: relative;
	--enhancer-changelog-dot-ring: var(--color-surface-bg-lowest);

	border: none;
	background: transparent;
	padding: 0;
	color: inherit;

	&:hover {
		background: #36393f;
	}

	&:focus-visible {
		outline: 2px solid #007bff;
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
