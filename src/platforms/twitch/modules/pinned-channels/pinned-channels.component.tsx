import { FollowsHomeOfflineComponent } from "$shared/components/follows-home/follows-home-offline.component.tsx";
import { FollowsHomeTileComponent } from "$shared/components/follows-home/follows-home-tile.component.tsx";
import { t, textDirection } from "$shared/i18n/i18n.ts";
import { ACCENT } from "$shared/theme/accent.ts";
import type { ChannelPinsHelper } from "$shared/module/helpers/channel-pins.helper.ts";
import { formatViewerCount } from "$twitch/modules/pinned-channels/pinned-channels.data.ts";
import type {
	FollowsHomeChannel,
	FollowsHomeTileProps,
} from "$types/shared/components/follows-home.component.types.ts";
import { useEffect, useState } from "preact/hooks";
import styled from "styled-components";

const REFRESH_INTERVAL_MS = 60_000;
const TITLE_ID = "enhancer-pinned-channels-title";

interface PinnedChannelsComponentProps {
	pins: ChannelPinsHelper;
	loadChannels: (logins: string[]) => Promise<FollowsHomeChannel[] | null>;
	resolvePreviewUrl: FollowsHomeTileProps["resolvePreviewUrl"];
	onNavigate: (url: string) => void;
}

export function PinnedChannelsComponent({
	pins,
	loadChannels,
	resolvePreviewUrl,
	onNavigate,
}: PinnedChannelsComponentProps) {
	const [channels, setChannels] = useState<FollowsHomeChannel[]>([]);
	const [now, setNow] = useState(() => Date.now());
	const logins = pins.pins.value;

	useEffect(() => {
		let disposed = false;
		let attemptedAt = 0;
		const refresh = async () => {
			if (document.visibilityState !== "visible") return;
			attemptedAt = Date.now();
			const loaded = await loadChannels([...logins]);
			if (disposed || !loaded) return;
			setChannels(loaded);
			setNow(Date.now());
		};
		const handleVisibility = () => {
			if (Date.now() - attemptedAt >= REFRESH_INTERVAL_MS) void refresh();
		};
		void refresh();
		const interval = window.setInterval(() => void refresh(), REFRESH_INTERVAL_MS);
		document.addEventListener("visibilitychange", handleVisibility);
		return () => {
			disposed = true;
			window.clearInterval(interval);
			document.removeEventListener("visibilitychange", handleVisibility);
		};
	}, [logins, loadChannels]);

	const pinned = channels.filter((channel) => logins.has(channel.login));
	if (pinned.length === 0) return null;
	const live = pinned.filter((channel) => channel.live);
	const offline = pinned.filter((channel) => !channel.live);

	const handleNavigate = (url: string, event: MouseEvent) => {
		if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
		event.preventDefault();
		onNavigate(url);
	};
	const shared = {
		now,
		hidePlatform: true,
		onNavigate: handleNavigate,
		onTogglePin: (channel: FollowsHomeChannel) => void pins.setPinned(channel.login, false),
	};

	return (
		<Row aria-labelledby={TITLE_ID} dir={textDirection()}>
			<Heading id={TITLE_ID}>{t("follows.pinnedRow.title")}</Heading>
			{live.length > 0 && (
				<LiveGrid>
					{live.map((channel) => (
						<FollowsHomeTileComponent
							key={channel.login}
							channel={channel}
							resolvePreviewUrl={resolvePreviewUrl}
							formatViewerCount={formatViewerCount}
							{...shared}
						/>
					))}
				</LiveGrid>
			)}
			{offline.length > 0 && (
				<OfflineGrid>
					{offline.map((channel) => (
						<FollowsHomeOfflineComponent key={channel.login} channel={channel} {...shared} />
					))}
				</OfflineGrid>
			)}
		</Row>
	);
}

// The sizes are those of Twitch's own tiles, which stand right above and below this row.
const Row = styled.section`
	--tile-title: var(--color-text-base);
	--tile-name: var(--color-text-alt-2);
	--tile-muted: var(--color-text-alt-2);
	--tile-subtle: var(--color-text-alt-2);
	--tile-hover: var(--color-background-interactable-hover);
	--tile-gap: 8px;
	--tile-radius: 0;
	--tile-shade: none;
	--tile-live-top: 10px;
	--tile-live-padding: 1px 5px;
	--tile-live-weight: 600;
	--tile-live-spacing: normal;
	--tile-stat-size: 14px;
	--tile-stat-numbers: normal;
	--tile-stat-padding: 0 4px;
	--tile-stat-radius: 2px;
	--tile-stat-background: rgba(0, 0, 0, 0.6);
	--tile-text-size: 14px;
	--tile-text-gap: 0;
	--tile-title-height: 1.4;
	display: flex;
	flex-direction: column;
	gap: 20px;
	margin-block: 20px;
	padding-bottom: 25px;
	border-bottom: 1px solid var(--color-border-base);

	html.tw-root--theme-light & {
		--tile-pin: ${ACCENT.textOnLight};
	}
`;

const Heading = styled.h3`
	margin: 0 0 -12px;
	color: var(--color-text-base);
	font-family: var(--font-display);
	font-size: 18px;
	font-weight: 500;
	line-height: 1.1;
`;

// Twitch counts the 10px gap as part of its 300px columns.
const LiveGrid = styled.div`
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(min(290px, 100%), 1fr));
	gap: 20px 10px;
`;

const OfflineGrid = styled.div`
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(200px, 1fr));
	gap: 4px;
`;
