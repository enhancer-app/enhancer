import { ChannelMenu, MenuItem } from "$shared/components/cross-platform-follows/link-channel.component.tsx";
import { SETTINGS_FONT } from "$shared/components/settings/settings-theme.ts";
import { t, textDirection } from "$shared/i18n/i18n.ts";
import { ACCENT } from "$shared/theme/accent.ts";
import type { DismissalNotice } from "$types/platforms/twitch/not-interested.types.ts";
import type { ChannelMenuProps } from "$types/shared/components/cross-platform-follows.component.types.ts";
import styled, { keyframes } from "styled-components";

type RecommendationMenuProps = Omit<ChannelMenuProps, "host" | "children"> & {
	onNotInterested: () => void;
	onOpenInNewTab: () => void;
};

export function RecommendationMenu({ onNotInterested, onOpenInNewTab, ...menu }: RecommendationMenuProps) {
	const run = (action: () => void) => {
		menu.onClose();
		action();
	};

	return (
		<ChannelMenu {...menu} host="twitch">
			<MenuItem type="button" role="menuitem" $theme="twitch" onClick={() => run(onNotInterested)}>
				{t("recommendations.menu.notInterested")}
			</MenuItem>
			<MenuItem type="button" role="menuitem" $theme="twitch" onClick={() => run(onOpenInNewTab)}>
				{t("recommendations.menu.openInNewTab")}
			</MenuItem>
		</ChannelMenu>
	);
}

export function DismissalToast({ kind, channel, onUndo }: DismissalNotice) {
	const values = { channel: channel.displayName };
	const text = {
		hidden: () => t("recommendations.toast.hidden", values),
		saveFailed: () => t("recommendations.toast.saveFailed", values),
		undoFailed: () => t("recommendations.toast.undoFailed", values),
	}[kind]();

	return (
		<Toast role={kind === "hidden" ? "status" : "alert"} dir={textDirection()}>
			<span>{text}</span>
			{onUndo && (
				<UndoButton type="button" onClick={onUndo}>
					{t("recommendations.toast.undo")}
				</UndoButton>
			)}
		</Toast>
	);
}

const slideIn = keyframes`
	from { opacity: 0; transform: translateY(8px); }
	to { opacity: 1; transform: none; }
`;

const Toast = styled.div`
	position: fixed;
	bottom: 16px;
	/* Next to the sidebar, which Twitch keeps on the left. On the right it would cover the chat input. */
	left: 16px;
	z-index: 10000;
	display: flex;
	align-items: center;
	gap: 12px;
	box-sizing: border-box;
	max-width: min(380px, calc(100vw - 32px));
	padding: 10px 14px;
	border: 1px solid rgba(255, 255, 255, 0.1);
	border-radius: 8px;
	background: #1f1f23;
	box-shadow: 0 4px 12px rgba(0, 0, 0, 0.4);
	color: #efeff1;
	font-family: ${SETTINGS_FONT};
	font-size: 13px;
	line-height: 1.4;
	animation: ${slideIn} 0.15s ease-out;

	@media (prefers-reduced-motion: reduce) {
		animation: none;
	}
`;

const UndoButton = styled.button`
	flex-shrink: 0;
	padding: 4px 8px;
	border: none;
	border-radius: 5px;
	background: transparent;
	color: ${ACCENT.textOnDark};
	font: inherit;
	font-weight: 600;
	cursor: pointer;

	&:hover {
		background: rgba(255, 255, 255, 0.08);
	}

	&:focus-visible {
		outline: 2px solid ${ACCENT.textOnDark};
	}
`;
