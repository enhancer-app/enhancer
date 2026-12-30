import { LoadingComponent } from "$shared/components/loading/loading.component.tsx";
import { SETTINGS_FONT } from "$shared/components/settings/settings-theme.ts";
import { rich, t, textDirection } from "$shared/i18n/i18n.ts";
import { formatWatchTime } from "$shared/utils/watchtime.utils.ts";
import type { EnhancerStreamerWatchTimeData, XayoWatchtimePeriod } from "$types/apis/enhancer.apis.ts";
import type { TranslationKey } from "$types/shared/i18n/i18n.types.ts";
import type { PlatformType } from "$types/shared/platform.types.ts";
import type { Signal } from "@preact/signals";
import styled from "styled-components";

interface PlatformStyleProps {
	$platform: PlatformType;
}

const PERIOD_OPTIONS: { value: XayoWatchtimePeriod; labelKey: TranslationKey }[] = [
	{ value: "30d", labelKey: "stream.watchtime.period.days30" },
	{ value: "365d", labelKey: "stream.watchtime.period.year" },
	{ value: "all", labelKey: "stream.watchtime.period.allTime" },
];

const WatchTimeItem = styled.a<PlatformStyleProps>`
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: 6px;
	border-bottom: 1px solid
		${({ $platform }) => ($platform === "kick" ? "#2b2b2b" : "var(--color-border-base, #303032)")};
	transition: background-color 0.2s ease;
	text-decoration: none;
	color: inherit;
	cursor: pointer;

	&:hover {
		background-color: ${({ $platform }) =>
			$platform === "kick" ? "#1d2b1b" : "var(--color-background-button-text-hover, #232326)"};
		text-decoration: none;
	}

	&:last-child {
		border-bottom: none;
	}
`;

const TotalWatchTimeItem = styled(WatchTimeItem)<PlatformStyleProps>`
	margin-top: 8px;
	font-weight: 600;
	color: ${({ $platform }) => ($platform === "kick" ? "#53fc18" : "#bf94ff")};
	border-bottom: none;
	padding-inline-start: 4px;

	&:hover {
		text-decoration: none;
	}
`;

interface WatchTimeDisplayProps {
	watchTime: EnhancerStreamerWatchTimeData[];
	username: string;
	platform: PlatformType;
}

const WatchTimeDisplay = ({ watchTime, username, platform }: WatchTimeDisplayProps) => {
	const topFive = watchTime.slice(0, 5);
	const totalCount = watchTime.reduce((acc, item) => acc + item.minutes, 0);
	const streamerUrl = platform === "kick" ? "https://kick.com" : "https://twitch.tv";
	const profileUrl = platform === "kick" ? `https://xayo.pl/kick/${username}` : `https://xayo.pl/${username}`;

	return (
		<>
			{topFive.map((item) => (
				<WatchTimeItem
					key={item.streamerName}
					href={`${streamerUrl}/${item.streamerName}`}
					$platform={platform}
					target="_blank"
					rel="noopener noreferrer"
				>
					<span dir="auto">{item.streamerName}</span>
					<span>{formatWatchTime(item.minutes)}</span>
				</WatchTimeItem>
			))}
			<TotalWatchTimeItem href={profileUrl} $platform={platform} target="_blank" rel="noopener noreferrer">
				{t("stream.watchtime.total", { duration: formatWatchTime(totalCount) })}
			</TotalWatchTimeItem>
		</>
	);
};

const UserCardWrapper = styled.div<PlatformStyleProps>`
	font-family: ${SETTINGS_FONT};
	background-color: ${({ $platform }) => ($platform === "kick" ? "transparent" : "var(--color-background-base, #18181b)")};
	border: none;
	border-radius: 4px;
	padding: 12px 16px;
	color: ${({ $platform }) => ($platform === "kick" ? "#efeff1" : "var(--color-text-base, #efeff1)")};
	--main-color: ${({ $platform }) => ($platform === "kick" ? "#53fc18" : "#bf94ff")};
`;

const WatchTimeHeader = styled.div`
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
`;

const HeaderTitle = styled.strong`
	min-width: 0;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
`;

const NoDataMessage = styled.div`
	color: #8e8e8e;
	padding: 10px 0;
`;

const HeaderControlsWrapper = styled.div`
	display: flex;
	align-items: center;
	gap: 4px;
	margin-inline-start: auto;
	flex-shrink: 0;
`;

const PeriodSelect = styled.select<PlatformStyleProps>`
	height: 22px;
	padding: 0 4px;
	border-radius: 4px;
	border: 1px solid ${({ $platform }) => ($platform === "kick" ? "#2b2b2b" : "var(--color-border-base, #303032)")};
	background: transparent;
	color: ${({ $platform }) => ($platform === "kick" ? "#53fc18" : "#bf94ff")};
	font-size: 11px;
	font-weight: 600;
	line-height: 1;
	cursor: pointer;
	outline: none;

	&:focus {
		border-color: ${({ $platform }) => ($platform === "kick" ? "#53fc18" : "#bf94ff")};
	}

	option {
		background: ${({ $platform }) => ($platform === "kick" ? "#0d0d0d" : "var(--color-background-base, #18181b)")};
		color: ${({ $platform }) => ($platform === "kick" ? "#efeff1" : "var(--color-text-base, #efeff1)")};
	}
`;

const CollapseButton = styled.button<PlatformStyleProps>`
	width: 22px;
	height: 22px;
	flex-shrink: 0;
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 0;
	border: none;
	border-radius: 4px;
	background: transparent;
	color: ${({ $platform }) => ($platform === "kick" ? "#53fc18" : "#bf94ff")};
	font-size: 18px;
	line-height: 1;
	cursor: pointer;

	&:hover {
		background: ${({ $platform }) =>
			$platform === "kick" ? "#1d2b1b" : "var(--color-background-button-text-hover, #232326)"};
	}
`;

const Actions = styled.div`
	display: block;
	width: 100%;
`;

const ActionButton = styled.button<PlatformStyleProps>`
	background-color: ${({ $platform }) =>
		$platform === "kick" ? "#53fc18" : "var(--color-background-button-primary-default, #9147ff)"};
	color: ${({ $platform }) => ($platform === "kick" ? "#0d0d0d" : "var(--color-text-button-primary, #ffffff)")};
	border: none;
	border-radius: 4px;
	padding: 6px 12px;
	cursor: pointer;
	font-size: 14px;
	font-weight: 700;
	line-height: 1;
	width: 100%;
	display: block;
	text-align: center;

	&:hover {
		background-color: ${({ $platform }) =>
			$platform === "kick" ? "#6cff3a" : "var(--color-background-button-primary-hover, #772ce8)"};
	}
`;

interface UserCardProps {
	username: string;
	platform: PlatformType;
	data: Signal<undefined | EnhancerStreamerWatchTimeData[]>;
	isLoading: Signal<boolean>;
	isError: Signal<boolean>;
	isCollapsed: Signal<boolean>;
	period: Signal<XayoWatchtimePeriod>;
	onPeriodChange: (period: XayoWatchtimePeriod) => void;
	onFetch?: () => void;
	onToggleCollapse: () => void;
}

export const WatchTimeUserCard = ({
	username,
	platform,
	data,
	isLoading,
	isError,
	isCollapsed,
	period,
	onPeriodChange,
	onFetch,
	onToggleCollapse,
}: UserCardProps) => {
	const headerControls = (
		<HeaderControlsWrapper>
			<PeriodSelect
				$platform={platform}
				value={period.value}
				disabled={isLoading.value}
				aria-label={t("stream.watchtime.period.label")}
				onMouseDown={(event) => event.stopPropagation()}
				onChange={(event) => onPeriodChange((event.target as HTMLSelectElement).value as XayoWatchtimePeriod)}
			>
				{PERIOD_OPTIONS.map((option) => (
					<option key={option.value} value={option.value}>
						{t(option.labelKey)}
					</option>
				))}
			</PeriodSelect>
			<CollapseButton
				$platform={platform}
				type="button"
				aria-label={t("stream.watchtime.hide")}
				onClick={onToggleCollapse}
			>
				×
			</CollapseButton>
		</HeaderControlsWrapper>
	);

	if (isCollapsed.value) {
		return (
			<UserCardWrapper $platform={platform} dir={textDirection()}>
				<Actions>
					{onFetch && (
						<ActionButton $platform={platform} onClick={onFetch}>
							{rich("stream.watchtime.show", { username: <bdi>{username}</bdi> })}
						</ActionButton>
					)}
				</Actions>
			</UserCardWrapper>
		);
	}

	if (isLoading.value) {
		return (
			<UserCardWrapper $platform={platform} dir={textDirection()}>
				<WatchTimeHeader>
					<HeaderTitle>{rich("stream.watchtime.title", { username: <bdi>{username}</bdi> })}</HeaderTitle>
					{headerControls}
				</WatchTimeHeader>
				<LoadingComponent text={t("stream.watchtime.loading")} />
			</UserCardWrapper>
		);
	}

	if (isError.value) {
		return (
			<UserCardWrapper $platform={platform} dir={textDirection()}>
				<WatchTimeHeader>
					<HeaderTitle>{rich("stream.watchtime.title", { username: <bdi>{username}</bdi> })}</HeaderTitle>
					{headerControls}
				</WatchTimeHeader>
				<p>{t("stream.watchtime.error")}</p>
				<p>{t("stream.watchtime.tryAgainLater")}</p>
				{onFetch && (
					<Actions>
						<ActionButton $platform={platform} onClick={onFetch}>
							{t("common.retry")}
						</ActionButton>
					</Actions>
				)}
			</UserCardWrapper>
		);
	}

	const watchTime = data.value;
	if (watchTime === undefined) {
		return (
			<UserCardWrapper $platform={platform} dir={textDirection()}>
				<Actions>
					{onFetch && (
						<ActionButton $platform={platform} onClick={onFetch}>
							{rich("stream.watchtime.show", { username: <bdi>{username}</bdi> })}
						</ActionButton>
					)}
				</Actions>
			</UserCardWrapper>
		);
	}

	return (
		<UserCardWrapper $platform={platform} dir={textDirection()}>
			<WatchTimeHeader>
				<HeaderTitle>{rich("stream.watchtime.title", { username: <bdi>{username}</bdi> })}</HeaderTitle>
				{headerControls}
			</WatchTimeHeader>
			{watchTime.length === 0 ? (
				<NoDataMessage>{t("stream.watchtime.cardEmpty")}</NoDataMessage>
			) : (
				<WatchTimeDisplay watchTime={watchTime} username={username} platform={platform} />
			)}
		</UserCardWrapper>
	);
};

export const WatchTimePopupLoadingMessage = () => {
	return <LoadingComponent text={t("stream.watchtime.loading")} />;
};

const PopupErrorText = styled.div`
	color: #8e8e8e;
	font-size: 13px;
`;

export const WatchTimePopupErrorMessage = () => {
	return (
		<PopupErrorText>
			{t("stream.watchtime.error")} <br />
			{t("stream.watchtime.tryAgainLater")}
		</PopupErrorText>
	);
};

const PopupNoDataMessage = styled.div`
	color: #8e8e8e;
	text-align: center;
	padding: 10px 0;
`;

interface WatchTimePopupProps {
	watchTime: EnhancerStreamerWatchTimeData[];
	username: string;
	platform?: PlatformType;
}

export const WatchTimePopupMessage = ({ username, watchTime, platform = "twitch" }: WatchTimePopupProps) => {
	if (!watchTime || watchTime.length === 0) {
		return <PopupNoDataMessage>{t("stream.watchtime.popupEmpty")}</PopupNoDataMessage>;
	}

	return <WatchTimeDisplay watchTime={watchTime} username={username} platform={platform} />;
};
