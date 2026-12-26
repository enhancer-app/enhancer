import { t } from "$shared/i18n/i18n.ts";
import type {
	CatchUpState,
	LatencyReading,
	LatencyReadoutProps,
} from "$types/shared/components/latency.component.types.ts";
import { useEffect, useRef, useState } from "preact/hooks";
import styled from "styled-components";

export function getLatencyReading(latency: number, rate: number, live = true): LatencyReading {
	if (!live) return { delay: t("stream.latency.offlineReadout"), speed: "", quality: "Stream offline" };
	if (!Number.isFinite(latency) || latency < 0) return { delay: "—", speed: "", quality: "Unavailable" };

	const seconds = latency.toFixed(1);
	return {
		delay: t("stream.latency.seconds", { seconds }),
		speed: `×${(Number.isFinite(rate) && rate > 0 ? rate : 1).toFixed(2)}`,
		quality: Number(seconds) <= 3 ? "Low" : Number(seconds) < 6 ? "Moderate" : "High",
	};
}

export function getCatchUpProgress(peak: number, latency: number, target: number) {
	if (!(peak > target)) return 1;
	return Math.min(1, Math.max(0, (peak - latency) / (peak - target)));
}

export function advanceCatchUp(state: CatchUpState, reading: LatencyReading, rate: number, latency: number) {
	if (reading.speed === "") return state;
	const catching = rate > 1;
	if (!catching) return state.catching ? { peak: 0, catching, settled: state.settled + 1 } : state;
	const peak = state.catching ? Math.max(state.peak, latency) : latency;
	return peak === state.peak && state.catching ? state : { peak, catching, settled: state.settled };
}

export function LatencyReadout({ reading, latency, rate, target = 3 }: LatencyReadoutProps) {
	const ring = useRef<SVGSVGElement>(null);
	const [track, setTrack] = useState<CatchUpState>({ peak: 0, catching: false, settled: 0 });
	const next = advanceCatchUp(track, reading, rate, latency);
	if (next !== track) setTrack(next);
	const progress = next.catching && reading.speed !== "" ? getCatchUpProgress(next.peak, latency, target) : 1;

	useEffect(() => {
		if (!track.settled || matchMedia("(prefers-reduced-motion: reduce)").matches) return;
		ring.current?.animate([{ transform: "scale(1)" }, { transform: "scale(1.4)" }, { transform: "scale(1)" }], {
			duration: 450,
			delay: 300,
			easing: "cubic-bezier(0.3, 1.5, 0.5, 1)",
		});
	}, [track.settled]);

	return (
		<Reading data-quality={reading.quality}>
			<svg ref={ring} viewBox="0 0 16 16" aria-hidden="true">
				<g transform="rotate(-90 8 8)">
					<circle className="track" cx="8" cy="8" r="6.6" />
					<circle
						className="fill"
						cx="8"
						cy="8"
						r="6.6"
						pathLength="100"
						style={{ strokeDasharray: `${progress * 100} 100`, strokeOpacity: progress > 0.005 ? 1 : 0 }}
					/>
				</g>
				<circle className="core" cx="8" cy="8" r="2.6" />
			</svg>
			<span>{reading.delay}</span>
		</Reading>
	);
}

const Reading = styled.span`
	--signal-low: #53dc91;
	--signal-moderate: #ffd05e;
	--signal-high: #ff7581;
	--signal-idle: #6b6b74;
	--signal-track: rgb(255 255 255 / 20%);
	--signal: var(--signal-idle);
	display: inline-flex;
	gap: 6px;
	align-items: center;
	font-size: 12px;
	font-weight: 650;
	font-variant-numeric: tabular-nums;
	line-height: 16px;
	white-space: nowrap;

	& > span {
		text-box: trim-both cap alphabetic;
	}

	html.tw-root--theme-light & {
		--signal-low: #087343;
		--signal-moderate: #885b00;
		--signal-high: #c3243c;
		--signal-idle: #90909b;
		--signal-track: rgb(0 0 0 / 16%);
	}

	&[data-quality="Low"] {
		--signal: var(--signal-low);
	}
	&[data-quality="Moderate"] {
		--signal: var(--signal-moderate);
	}
	&[data-quality="High"] {
		--signal: var(--signal-high);
	}

	svg {
		flex: none;
		width: 10px;
		height: 10px;
		overflow: visible;
		fill: none;
		stroke-width: 2.4;
	}
	.track {
		stroke: var(--signal-track);
	}
	.fill {
		stroke: var(--signal);
		stroke-linecap: round;
	}
	.core {
		fill: var(--signal);
	}

	@media (prefers-reduced-motion: no-preference) {
		.fill {
			transition:
				stroke-dasharray 0.9s cubic-bezier(0.33, 1, 0.68, 1),
				stroke-opacity 0.2s,
				stroke 0.22s ease-out;
		}
		.core {
			transition: fill 0.22s ease-out;
		}
	}
`;
