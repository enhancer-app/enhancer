import type { Signal } from "@preact/signals";

export interface LatencyComponentProps {
	latencyCounter: Signal<number>;
	isLive: Signal<boolean>;
	playbackRate: Signal<number>;
	catchUpTarget: () => number;
	click: () => void;
}

export interface LatencyReading {
	delay: string;
	speed: string;
	quality: "Low" | "Moderate" | "High" | "Unavailable" | "Stream offline";
}

export interface LatencyReadoutProps {
	reading: LatencyReading;
	latency: number;
	rate: number;
	target?: number;
}

export interface CatchUpState {
	peak: number;
	catching: boolean;
	settled: number;
}
