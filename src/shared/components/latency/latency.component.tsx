import { getLatencyReading, LatencyReadout } from "$shared/components/latency/latency-readout.component.tsx";
import { SETTINGS_FONT, SETTINGS_THEME } from "$shared/components/settings/settings-theme.ts";
import { TooltipComponent } from "$shared/components/tooltip/tooltip.component.tsx";
import { t } from "$shared/i18n/i18n.ts";
import type { LatencyComponentProps, LatencyReading } from "$types/shared/components/latency.component.types.ts";
import type { TranslationKey } from "$types/shared/i18n/i18n.types.ts";
import styled from "styled-components";

const QUALITY_HINTS: Record<LatencyReading["quality"], TranslationKey> = {
	Low: "stream.latency.low",
	Moderate: "stream.latency.moderate",
	High: "stream.latency.high",
	Unavailable: "stream.latency.unavailable",
	"Stream offline": "stream.latency.streamOffline",
};

const LatencyButton = styled.button`
	${SETTINGS_THEME}
	display: flex;
	align-items: center;
	justify-content: center;
	height: 28px;
	padding: 0 8px;
	border: none;
	border-radius: 7px;
	background: transparent;
	color: var(--settings-text-primary);
	font-family: ${SETTINGS_FONT};
	text-transform: none;
	cursor: pointer;
	user-select: none;
	transition: background-color 0.12s ease-out;

	&:enabled:hover {
		background: var(--settings-surface-hover);
	}

	&:focus-visible {
		outline: 2px solid var(--settings-accent);
		outline-offset: 1px;
	}

	&:disabled {
		cursor: default;
		color: var(--settings-text-secondary);
	}
`;

export function LatencyComponent({
	click,
	latencyCounter,
	isLive,
	playbackRate,
	catchUpTarget,
}: LatencyComponentProps) {
	const reading = getLatencyReading(latencyCounter.value, playbackRate.value, isLive.value);
	const { delay, speed, quality } = reading;
	const status = t(QUALITY_HINTS[quality]);
	const hint = speed ? `${status}\n${t("stream.latency.speed", { speed })}\n${t("stream.latency.clickHint")}` : status;
	const label = speed ? t("stream.latency.jumpToLiveLabel", { delay, speed }) : hint;

	return (
		<TooltipComponent content={hint} position="bottom">
			<LatencyButton type="button" onClick={click} disabled={!speed} aria-label={label}>
				<LatencyReadout
					reading={reading}
					latency={latencyCounter.value}
					rate={playbackRate.value}
					target={catchUpTarget()}
				/>
			</LatencyButton>
		</TooltipComponent>
	);
}
