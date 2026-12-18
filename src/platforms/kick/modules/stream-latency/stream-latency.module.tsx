import KickModule from "$kick/kick.module.ts";
import LatencySampler from "$kick/kick.latency-sampler.ts";
import { LatencyComponent } from "$shared/components/latency/latency.component.tsx";
import type { KickModuleConfig } from "$types/shared/module/module.types.ts";
import { signal } from "@preact/signals";
import { render } from "preact";

export default class StreamLatencyModule extends KickModule {
	private latencyCounter = signal(-1);
	private isLiveState = signal(false);
	private updateInterval: NodeJS.Timeout | undefined;
	private playbackRate = signal(1);
	private latencySampler = new LatencySampler();
	private trackedVideo: HTMLVideoElement | null = null;

	private static readonly LEGACY_TITLE_SELECTOR = ":is(span, h2).absolute.left-1\\/2.-translate-x-1\\/2";

	readonly config: KickModuleConfig = {
		name: "stream-latency",
		appliers: [
			{
				type: "selector",
				key: "stream-latency",
				selectors: ["#channel-chatroom"],
				callback: this.run.bind(this),
				validateUrl: (url) => {
					return !url.includes("/videos/") && !url.includes("/clips/");
				},
				once: true,
			},
		],
		enabled: () => this.settings().streamLatencyEnabled,
	};

	private run(elements: Element[]): void {
		if (elements.length > 1) {
			this.logger.debug("Found multiple elements of chat room");
		}

		this.watchPlaybackRate(this.getVideoElement());

		if (this.updateInterval) clearInterval(this.updateInterval);
		this.updateInterval = setInterval(() => this.updateLatency(), 1000);

		for (const chatRoom of elements) {
			if (this.isClipChat(chatRoom)) continue;
			void this.mountLatency(chatRoom);
		}
	}

	private isClipChat(chatRoom: Element): boolean {
		return chatRoom.className.includes("--chat-clip") || chatRoom.closest('[role="dialog"]') !== null;
	}

	private findChatTitle(chatRoom: Element): HTMLElement | undefined {
		return (
			chatRoom.querySelector<HTMLElement>(StreamLatencyModule.LEGACY_TITLE_SELECTOR) ??
			chatRoom.querySelector<HTMLElement>("h2") ??
			undefined
		);
	}

	private async mountLatency(chatRoom: Element): Promise<void> {
		await this.commonUtils().waitFor(
			() => this.findChatTitle(chatRoom),
			(chatTitle) => {
				chatTitle.textContent = "";
				render(
					<LatencyComponent
						isLive={this.isLiveState}
						latencyCounter={this.latencyCounter}
						playbackRate={this.playbackRate}
						click={this.resetPlayer.bind(this)}
					/>,
					chatTitle,
				);
				return true;
			},
			{ maxRetries: 20, delay: 250 },
		);
	}

	private updateLatency(): void {
		if (document.hidden) return;
		const video = this.getVideoElement();
		this.watchPlaybackRate(video);
		const isLive = !!video && this.kickUtils().isLiveVideo(video);
		this.setLive(isLive);
		if (!video || !isLive || video.paused) {
			this.latencySampler.clear();
			this.latencyCounter.value = -1;
			return;
		}
		const latency = this.latencySampler.add(this.kickUtils().getLatency(video));
		this.latencyCounter.value = latency ?? -1;
	}

	private readonly handleRateChange = (event: Event) => {
		const video = event.target as HTMLVideoElement | null;
		if (video) this.playbackRate.value = video.playbackRate;
	};

	private watchPlaybackRate(video: HTMLVideoElement | null) {
		if (!video || this.trackedVideo === video) return;
		this.trackedVideo?.removeEventListener("ratechange", this.handleRateChange);
		video.addEventListener("ratechange", this.handleRateChange);
		this.trackedVideo = video;
		this.playbackRate.value = video.playbackRate;
	}

	private resetPlayer(): void {
		const video = this.getVideoElement();
		if (!video) {
			this.logger.warn("Failed to find video element");
			return;
		}
		if (!this.kickUtils().isLiveVideo(video)) {
			video.currentTime = video.duration;
			return;
		}
		const latency = this.kickUtils().getLatency(video);
		if (latency !== undefined && latency > 0) {
			video.currentTime += latency;
			this.latencySampler.clear();
		}
	}

	private setLive(isLive: boolean): void {
		this.isLiveState.value = isLive;
	}

	private getVideoElement(): HTMLVideoElement | null {
		return document.querySelector("video#video-player");
	}
}
