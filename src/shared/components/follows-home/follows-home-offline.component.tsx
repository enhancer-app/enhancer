import {
	AvatarPlatformDot,
	formatLastLive,
	interfaceTextAlign,
	LinkedPlatformIcon,
	PinIcon,
	PLATFORM_NAMES,
	PLATFORM_URLS,
} from "$shared/components/cross-platform-follows/platform.shared.tsx";
import { t } from "$shared/i18n/i18n.ts";
import { ACCENT, accentAlpha } from "$shared/theme/accent.ts";
import { HOME_ANIMATION_KEY } from "$shared/utils/follows-home-animation.utils.ts";
import { getFollowEntryKey } from "$shared/utils/follows-links.utils.ts";
import type { FollowsHomeOfflineProps } from "$types/shared/components/follows-home.component.types.ts";
import styled from "styled-components";

export function FollowsHomeOfflineComponent({
	channel,
	now,
	onNavigate,
	onTogglePin,
	onContextMenu,
	hidePlatform = false,
}: FollowsHomeOfflineProps) {
	const url = PLATFORM_URLS[channel.platform](channel.login);
	return (
		<OfflineRow
			{...{ [HOME_ANIMATION_KEY]: `offline:${getFollowEntryKey(channel)}` }}
			href={url}
			target="_top"
			onClick={(event) => onNavigate(url, event)}
			onContextMenu={(event: MouseEvent) => {
				if (event.shiftKey || !onContextMenu) return;
				event.preventDefault();
				onContextMenu(event, channel);
			}}
		>
			<OfflineAvatar>
				{channel.avatarUrl && <img src={channel.avatarUrl} alt="" />}
				{!hidePlatform && (
					<AvatarPlatformDot
						$platform={channel.platform}
						$linked={!!channel.linked}
						$size={12}
						$border="var(--page-background)"
						title={channel.linked ? t("follows.link.linkedBadge") : PLATFORM_NAMES[channel.platform]}
					>
						{channel.linked && <LinkedPlatformIcon />}
					</AvatarPlatformDot>
				)}
			</OfflineAvatar>
			<OfflineText>
				<OfflineName>
					<strong dir="auto">{channel.displayName}</strong>
				</OfflineName>
				<small>{channel.lastLiveAt ? formatLastLive(channel.lastLiveAt, now) : t("follows.status.offline")}</small>
			</OfflineText>
			{onTogglePin && (
				<OfflinePin
					type="button"
					$pinned={channel.pinned}
					aria-label={channel.pinned ? t("follows.pin.unpinChannel") : t("follows.pin.pinChannel")}
					title={channel.pinned ? t("follows.pin.unpinChannel") : t("follows.pin.pinChannel")}
					onClick={(event) => {
						event.preventDefault();
						event.stopPropagation();
						onTogglePin(channel);
					}}
				>
					<PinIcon filled={channel.pinned} size={12} />
				</OfflinePin>
			)}
		</OfflineRow>
	);
}

const OfflineRow = styled.a`
	display: flex;
	align-items: center;
	gap: 10px;
	padding: 6px 8px;
	border-radius: 6px;
	color: inherit;
	text-decoration: none;

	&:hover {
		background: var(--tile-hover, #161616);
	}

	&:hover button {
		opacity: 1;
	}
`;

const OfflineAvatar = styled.span`
	position: relative;
	flex-shrink: 0;
	width: 32px;
	height: 32px;
	border-radius: 50%;
	background: #232323;

	img {
		width: 100%;
		height: 100%;
		border-radius: 50%;
		filter: grayscale(1);
		opacity: 0.7;
	}
`;

const OfflineText = styled.span`
	display: flex;
	flex-direction: column;
	min-width: 0;

	svg {
		flex-shrink: 0;
	}

	strong {
		overflow: hidden;
		color: var(--tile-title, #ccc);
		font-size: 13px;
		font-weight: 600;
		text-align: ${interfaceTextAlign};
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	small {
		color: var(--tile-subtle, #565656);
		font-size: 12px;
		white-space: nowrap;
	}
`;

const OfflinePin = styled.button<{ $pinned: boolean }>`
	display: flex;
	align-items: center;
	justify-content: center;
	flex-shrink: 0;
	width: 24px;
	height: 24px;
	margin-inline-start: auto;
	padding: 0;
	border: none;
	border-radius: 6px;
	cursor: pointer;
	background: ${(props) => (props.$pinned ? accentAlpha(0.2) : "transparent")};
	color: ${(props) => (props.$pinned ? `var(--tile-pin, ${ACCENT.textOnDark})` : "#8a8a8a")};
	opacity: ${(props) => (props.$pinned ? 1 : 0)};

	&:hover {
		color: var(--tile-title, white);
		background: var(--tile-hover, #232323);
	}
`;

const OfflineName = styled.span`
	display: flex;
	align-items: center;
	gap: 6px;
	min-width: 0;
`;
