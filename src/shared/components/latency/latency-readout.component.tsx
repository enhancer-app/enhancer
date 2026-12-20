import type { LatencyReading } from "$types/shared/components/latency.component.types.ts";
import styled from "styled-components";

export function getLatencyReading(latency: number, rate: number, live = true): LatencyReading {
	if (!live) return { delay: "Offline", speed: "", quality: "Stream offline" };
	if (!Number.isFinite(latency) || latency < 0) return { delay: "—", speed: "", quality: "Unavailable" };

	const seconds = latency.toFixed(2);
	return {
		delay: `${seconds}s`,
		speed: `×${(Number.isFinite(rate) && rate > 0 ? rate : 1).toFixed(2)}`,
		quality: Number(seconds) <= 3 ? "Low" : Number(seconds) < 6 ? "Moderate" : "High",
	};
}

export function LatencyReadout({ delay, speed, quality }: LatencyReading) {
	const showSpeed = speed && speed !== "×1.00";
	return (
		<Reading data-quality={quality} data-normal={!showSpeed ? "" : undefined}>
			<svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true">
				<rect x="1" y="8" width="3.3" height="6" rx="1.1" />
				<rect x="6.3" y="5" width="3.3" height="9" rx="1.1" />
				<rect x="11.6" y="2" width="3.3" height="12" rx="1.1" />
			</svg>
			<span>{delay}</span>
			<PlaybackRate aria-hidden="true">{showSpeed ? speed : ""}</PlaybackRate>
		</Reading>
	);
}

const PlaybackRate = styled.span`
	width: 26px;
	font-size: 9px;
	font-weight: 550;
	color: #d1d1d8;
	text-align: center;

	html.tw-root--theme-light & {
		color: #494954;
	}
`;

const Reading = styled.span`
	--signal-low: #53dc91;
	--signal-moderate: #ffd05e;
	--signal-high: #ff7581;
	--signal-idle: #6b6b74;
	display: inline-flex;
	align-items: center;
	gap: 6px;
	font-size: 12px;
	font-weight: 650;
	font-variant-numeric: tabular-nums;
	line-height: 16px;
	white-space: nowrap;

	html.tw-root--theme-light & {
		--signal-low: #087343;
		--signal-moderate: #885b00;
		--signal-high: #c3243c;
		--signal-idle: #90909b;
	}

	rect {
		fill: var(--signal-idle);
	}
	&[data-quality="Low"] rect {
		fill: var(--signal-low);
	}
	&[data-quality="Moderate"] rect:nth-child(-n + 2) {
		fill: var(--signal-moderate);
	}
	&[data-quality="High"] rect:first-child {
		fill: var(--signal-high);
	}

	&[data-normal] {
		transform: translateX(16px);
	}
	&[data-normal] ${PlaybackRate} {
		opacity: 0;
	}

	@media (prefers-reduced-motion: no-preference) {
		transition: transform 260ms cubic-bezier(0.22, 0.7, 0.25, 1);
		${PlaybackRate} {
			transition: opacity 160ms ease-out;
		}
		rect {
			transition: fill 220ms ease-out;
		}
	}
`;
