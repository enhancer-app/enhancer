import { EXTENSION_NAME } from "$shared/extension.constants.ts";
import KickModule from "$kick/kick.module.ts";
import type { KickModuleConfig } from "$types/shared/module/module.types.ts";
import { render } from "preact";
import styled from "styled-components";

export default class SettingsButtonModule extends KickModule {
	readonly config: KickModuleConfig = {
		name: "settings-button",
		appliers: [
			{
				type: "selector",
				selectors: ["div.group\\/main > nav", "div.group\\/main header > nav + div"],
				callback: this.run.bind(this),
				key: "settings-button-main",
				once: true,
			},
			{
				type: "selector",
				selectors: ['nav a[href^="https://live.kick.com"]'],
				callback: this.run.bind(this),
				key: "settings-button-dashboard",
				useParent: true,
				once: true,
			},
		],
	};

	private async run(elements: Element[]) {
		const menus = elements
			.map((element) => (element.tagName === "NAV" ? element.lastElementChild : element))
			.filter((menu): menu is Element => menu !== null && !menu.querySelector(`.${this.getId()}`));
		if (menus.length < 1) return;

		const logo = await this.commonUtils().getAssetFile(this.workerService(), "enhancer/logo-gray.svg");
		const wrappers = this.commonUtils().createEmptyElements(this.getId(), menus, "span");
		wrappers.forEach((element) => {
			element.style.order = "-1";
			render(<SettingsButtonComponent onClick={this.openSettings.bind(this)} logoUrl={logo} />, element);
		});
	}

	private openSettings() {
		this.emitter.emit("extension:settings-open");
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

interface SettingsButtonComponentProps {
	onClick: () => void;
	logoUrl: string;
}

function SettingsButtonComponent({ onClick, logoUrl }: SettingsButtonComponentProps) {
	return (
		<StyledSettingsButton onClick={onClick}>
			<img src={logoUrl} alt={`${EXTENSION_NAME} Settings`} />
		</StyledSettingsButton>
	);
}
