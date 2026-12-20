import type { Signal } from "@preact/signals";

export interface LatencyComponentProps {
	latencyCounter: Signal<number>;
	isLive: Signal<boolean>;
	playbackRate: Signal<number>;
	click: () => void;
}

export interface LatencyReading {
	delay: string;
	speed: string;
	quality: "Low" | "Moderate" | "High" | "Unavailable" | "Stream offline";
}
