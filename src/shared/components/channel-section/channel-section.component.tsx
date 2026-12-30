import { PinIcon } from "$shared/components/cross-platform-follows/platform.shared.tsx";
import { SETTINGS_CARD, SETTINGS_FONT, SETTINGS_THEME } from "$shared/components/settings/settings-theme.ts";
import { TooltipComponent } from "$shared/components/tooltip/tooltip.component.tsx";
import { EXTENSION_NAME } from "$shared/extension.constants.ts";
import { t, textDirection } from "$shared/i18n/i18n.ts";
import { formatWatchTime } from "$shared/utils/watchtime.utils.ts";
import type {
	ChannelSectionComponentProps,
	WatchTimeValue,
} from "$types/shared/components/channel-section.component.types.ts";
import styled, { css } from "styled-components";

export function ChannelSectionComponent({
	displayName,
	login,
	sites,
	watchTime,
	logoUrl,
	pins,
	pinningEnabled,
	onOpenSettings,
}: ChannelSectionComponentProps) {
	const showPin = pinningEnabled.value && !!login.value;
	const pinned = showPin && pins.isPinned(login.value);
	const pinLabel = pinned ? t("stream.channel.unpin") : t("stream.channel.pin");
	const settingsLabel = t("stream.openSettings", { extension: EXTENSION_NAME });

	return (
		<Container dir={textDirection()}>
			<ChannelInfo>
				<Logo src={logoUrl} alt={EXTENSION_NAME} />
				<Details>
					<Name dir="auto" title={displayName.value}>
						{displayName.value}
					</Name>
					<WatchTime>
						<svg
							width="13"
							height="13"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="2"
							aria-hidden="true"
						>
							<circle cx="12" cy="12" r="9" />
							<path d="M12 7v5l3 2" stroke-linecap="round" stroke-linejoin="round" />
						</svg>
						{getWatchTimeText(watchTime.value)}
					</WatchTime>
				</Details>
			</ChannelInfo>
			{sites.value.length > 0 && (
				<Links $single={sites.value.length === 1} $grid={sites.value.length > 3}>
					{sites.value.map((site) => (
						<QuickLink
							key={`${site.title}:${site.url}`}
							href={site.url.replace("%username%", login.value)}
							target="_blank"
							rel="noopener noreferrer"
							title={site.title}
						>
							<span dir="auto">{site.title}</span>
							<svg
								width="14"
								height="14"
								viewBox="0 0 24 24"
								fill="none"
								stroke="currentColor"
								stroke-width="2"
								aria-hidden="true"
							>
								<path d="M6 18 18 6M6 6h12v12" stroke-linecap="round" stroke-linejoin="round" />
							</svg>
						</QuickLink>
					))}
				</Links>
			)}
			<Actions>
				{showPin && (
					<TooltipComponent content={pinLabel}>
						<Action
							type="button"
							aria-label={t("stream.channel.pin")}
							aria-pressed={pinned}
							onClick={() => void pins.setPinned(login.value, !pinned)}
						>
							<PinIcon filled={pinned} size={18} />
						</Action>
					</TooltipComponent>
				)}
				<TooltipComponent content={settingsLabel}>
					<Action type="button" aria-label={settingsLabel} onClick={onOpenSettings}>
						<svg
							width="18"
							height="18"
							viewBox="0 0 24 24"
							fill="none"
							stroke="currentColor"
							stroke-width="1.8"
							aria-hidden="true"
						>
							<circle cx="12" cy="12" r="3.25" />
							<path
								d="m10 2-.7 2.5L7 5.8l-2.5-.6-2 3.5L4.3 11v2l-1.8 2.3 2 3.5 2.5-.6 2.3 1.3L10 22h4l.7-2.5 2.3-1.3 2.5.6 2-3.5-1.8-2.3v-2l1.8-2.3-2-3.5-2.5.6-2.3-1.3L14 2z"
								stroke-linejoin="round"
							/>
						</svg>
					</Action>
				</TooltipComponent>
			</Actions>
		</Container>
	);
}

function getWatchTimeText(watchTime: WatchTimeValue): string {
	if (watchTime === undefined) return "";
	if (watchTime === null) return t("stream.channel.watchTimeUnavailable");
	return t("stream.channel.watched", { duration: formatWatchTime(Math.floor(watchTime / 60)) });
}

const Container = styled.div`
	${SETTINGS_THEME}
	${SETTINGS_CARD}
	--settings-card-glow: radial-gradient(380px 112px at 32px 0, var(--settings-glow), transparent);
	container-type: inline-size;
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 12px;
	margin: 12px 0;
	padding: 14px 16px;
	font-family: ${SETTINGS_FONT};
	color: var(--settings-text-primary);
	-webkit-font-smoothing: antialiased;
`;

const ChannelInfo = styled.div`
	display: flex;
	align-items: center;
	flex: 1;
	min-width: 0;
	gap: 12px;
`;

const Logo = styled.img`
	width: 32px;
	height: 32px;
	flex-shrink: 0;
`;

const Details = styled.div`
	min-width: 0;
`;

const Name = styled.div`
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
	font-size: 14px;
	font-weight: 600;
	line-height: 20px;
	letter-spacing: -0.01em;

	[dir="rtl"] & {
		text-align: right;
	}
`;

const WatchTime = styled.div`
	display: flex;
	align-items: center;
	gap: 5px;
	min-height: 16px;
	margin-top: 2px;
	color: var(--settings-text-secondary);
	font-size: 12px;
	line-height: 16px;
	font-variant-numeric: tabular-nums;

	svg {
		flex-shrink: 0;
		color: var(--settings-text-muted);
	}
`;

const Links = styled.div<{ $single: boolean; $grid: boolean }>`
	box-sizing: border-box;
	gap: 8px;
	min-width: 0;
	order: 1;
	flex-basis: 100%;
	${({ $grid, $single }) =>
		$grid
			? css`
					display: grid;
					grid-template-columns: repeat(auto-fit, minmax(min(100%, max(144px, 18%)), 1fr));

					a {
						justify-content: space-between;
					}
				`
			: css`
					display: flex;
					flex-wrap: wrap;

					@container (min-width: ${$single ? 427 : 641}px) {
						order: 0;
						flex-basis: auto;
						max-width: calc(100% - 276px);
						justify-content: flex-end;
						padding-inline-end: 12px;
						border-inline-end: 1px solid var(--settings-control-border);
					}
				`}
`;

const control = css`
	box-sizing: border-box;
	display: flex;
	align-items: center;
	justify-content: center;
	height: 34px;
	border: none;
	border-radius: 8px;
	cursor: pointer;
	transition:
		color 0.12s ease-out,
		background-color 0.12s ease-out;

	&:focus-visible {
		outline: 2px solid var(--settings-accent);
		outline-offset: 2px;
	}
`;

const QuickLink = styled.a`
	${control}
	gap: 6px;
	max-width: 100%;
	padding: 0 11px;
	background: var(--settings-control-background);
	box-shadow: inset 0 0 0 1px var(--settings-control-border);
	font-size: 13px;
	font-weight: 500;

	&&,
	&&:visited {
		color: var(--settings-text);
		text-decoration: none;
	}

	span {
		overflow: hidden;
		white-space: nowrap;
		text-overflow: ellipsis;
	}

	svg {
		flex-shrink: 0;
		color: var(--settings-text-muted);
	}

	&&:hover,
	&&:focus-visible {
		background: var(--settings-control-hover);
		color: var(--settings-text-primary);
		text-decoration: none;

		svg {
			color: var(--settings-accent-text);
		}
	}
`;

const Actions = styled.div`
	display: flex;
	align-items: center;
	gap: 2px;
`;

const Action = styled.button`
	${control}
	width: 34px;
	padding: 0;
	background: transparent;
	color: var(--settings-text-secondary);

	&:hover {
		background: var(--settings-surface-hover);
		color: var(--settings-text-primary);
	}

	&[aria-pressed="true"],
	&:active {
		background: var(--settings-accent-soft);
		color: var(--settings-accent-text);
	}
`;
