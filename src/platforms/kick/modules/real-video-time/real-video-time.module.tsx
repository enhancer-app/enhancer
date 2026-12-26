import KickModule from "$kick/kick.module.ts";
import type {
	RealVideoTimeDateMode,
	VisibleRealVideoTimeComponentProps,
} from "$types/shared/components/real-video-time.component.types.ts";
import type { KickModuleConfig } from "$types/shared/module/module.types.ts";
import { signal } from "@preact/signals";
import { render } from "preact";
import styled from "styled-components";

export default class RealVideoTimeModule extends KickModule {
	config: KickModuleConfig = {
		name: "real-video-time",
		appliers: [
			{
				type: "selector",
				key: "real-video-time",
				selectors: ["#injected-embedded-channel-player-video"],
				callback: this.run.bind(this),
				once: true,
			},
			{
				type: "event",
				key: "settings-real-video-time-format12h",
				event: "kick:settings:realVideoTimeFormat12h",
				callback: (enabled) => this.updateTimeFormat(enabled),
			},
			{
				type: "event",
				key: "settings-real-video-time-date-mode",
				event: "kick:settings:realVideoTimeDateMode",
				callback: (mode) => this.updateDateMode(mode),
			},
			{
				type: "event",
				key: "settings-real-video-time-date-refresh",
				event: "extension:settings-refresh",
				callback: () => this.updateDateMode(this.settings().realVideoTimeDateMode ?? "hover"),
			},
		],
		enabled: () => this.settings().realVideoTimeEnabled,
	};

	private timeCounter = signal(-1);
	private visibilitySignal = signal(true);
	private videoCreatedAt: Date | undefined;
	private timeInterval: NodeJS.Timeout | undefined;
	private use12HourFormat = signal<boolean>(false);
	private dateMode = signal<RealVideoTimeDateMode>("hover");
	private elementCheckInterval: NodeJS.Timeout | undefined;
	private currentVideoId: string | undefined;
	private listenedPlayers = new WeakSet<Element>();

	private async run(elements: Element[]) {
		const video = this.getActiveVideo();
		if (video) this.updateTime(video);
		this.createTimeInterval();
		elements.forEach((element) => {
			if (this.listenedPlayers.has(element)) return;
			this.listenedPlayers.add(element);
			element.addEventListener("mouseenter", this.handlePlayerMouseEnter);
			element.addEventListener("click", this.handlePlayerClick);
		});

		if (this.elementCheckInterval) clearInterval(this.elementCheckInterval);
		this.elementCheckInterval = setInterval(() => {
			if (document.hidden) return;
			const created = elements.some((element) => this.createElement(element));
			if (created) this.updateVisibility();
		}, 1000);
	}

	private readonly handlePlayerMouseEnter = async (event: Event) => {
		const player = event.currentTarget as Element;
		await this.commonUtils().delay(25);
		this.refreshActiveVideo();
		this.createElement(player);
	};

	private readonly handlePlayerClick = async () => {
		await this.commonUtils().delay(25);
		this.refreshActiveVideo();
	};

	private refreshActiveVideo() {
		const activeVideo = this.getActiveVideo();
		if (activeVideo) this.updateTime(activeVideo);
		else this.updateVisibility();
	}

	private updateTimeFormat(enabled: boolean) {
		this.use12HourFormat.value = enabled;
	}

	private updateDateMode(mode: RealVideoTimeDateMode) {
		this.dateMode.value = mode;
	}

	private formatTime(timeInMs: number): string {
		return this.commonUtils().timeInMsToTimestamp(timeInMs, this.use12HourFormat.value ? "12" : "24");
	}

	private getActiveVideo() {
		return document.querySelector<HTMLVideoElement>("#injected-embedded-channel-player-video video");
	}

	private createElement(player: Element): boolean {
		if (player.querySelector(`#${this.getId()}`)) return false;
		const controls = player.querySelector(".z-controls.absolute.bottom-0 > :first-child");
		if (!controls) return false;
		const wrapper = document.createElement("div");
		wrapper.id = this.getId();
		wrapper.classList.add("enhancer-video-real-time-wrapper");
		render(
			<RealTimeComponent
				formatTime={this.formatTime.bind(this)}
				formatDate={(timeInMs) => this.commonUtils().timeInMsToDate(timeInMs)}
				dateMode={this.dateMode}
				visibility={this.visibilitySignal}
				time={this.timeCounter}
			/>,
			wrapper,
		);
		controls.append(wrapper);
		return true;
	}

	private createTimeInterval() {
		if (this.timeInterval) clearInterval(this.timeInterval);
		this.timeInterval = setInterval(() => {
			if (document.hidden) return;
			const video = this.getActiveVideo();
			if (video) this.updateTime(video);
		}, 1000);
	}

	private updateVisibility() {
		const streamStatus = this.kickUtils().getStreamStatusProps();
		const isRewound = streamStatus ? streamStatus.isLive === false : this.isPlayingRecording();
		this.visibilitySignal.value = window.location.href.includes("/videos/") || isRewound;
	}

	private isPlayingRecording() {
		const video = this.getActiveVideo();
		return !!video && Number.isFinite(video.duration) && !this.kickUtils().isLiveVideo(video);
	}

	private updateTime(video: HTMLVideoElement) {
		this.updateVisibility();
		if (!this.visibilitySignal.value) {
			this.currentVideoId = undefined;
			this.videoCreatedAt = undefined;
			this.timeCounter.value = -1;
			return;
		}
		const time = this.getCurrentRealVideoTime(video);
		if (!time) return;
		this.timeCounter.value = time;
	}

	private tryGetVideoCreatedAt() {
		const videoCreatedAt = this.kickUtils().getIsoDateProps()?.isoDate;
		if (!videoCreatedAt) return;
		const date = new Date(videoCreatedAt);
		if (Number.isFinite(date.getTime())) this.videoCreatedAt = date;
	}

	private getCurrentRealVideoTime(video: HTMLVideoElement) {
		const videoId = window.location.pathname.match(/\/videos\/([^/]+)/)?.[1];
		if (videoId !== this.currentVideoId) {
			this.currentVideoId = videoId;
			this.videoCreatedAt = undefined;
			this.timeCounter.value = -1;
		}
		if (!this.videoCreatedAt) this.tryGetVideoCreatedAt();
		if (this.videoCreatedAt) return this.videoCreatedAt.getTime() + video.currentTime * 1000;
		if (videoId) return;

		const videoProgress = this.kickUtils().getVideoProgressProps();
		if (!videoProgress) return;
		const currentTime = Date.now();
		const timeOffset = videoProgress.durationInMs - videoProgress.currentProgressInMs;
		return currentTime - timeOffset;
	}

	initialize() {
		this.use12HourFormat.value = this.settings().realVideoTimeFormat12h;
		this.updateDateMode(this.settings().realVideoTimeDateMode ?? "hover");
		this.commonUtils().createGlobalStyle(`
			.enhancer-video-real-time-wrapper {
				display: flex;
				align-items: center;
			}
		`);
	}
}

const DateDisplay = styled.span<{ $mode: RealVideoTimeDateMode }>`
	display: ${(props) => (props.$mode === "always" ? "inline" : "none")};
	margin-left: 4px;
`;

const Wrapper = styled.span<{ isVisible: boolean }>`
	display: ${(props) => (props.isVisible ? "inline-flex" : "none")};
	white-space: nowrap;
	align-items: center;
	justify-content: flex-start;
	color: #efeff1;
	margin: 8px 0 8px 16px;
	font-size: 14px;
	font-weight: bold;
	&:hover ${DateDisplay} {
		display: inline;
	}
`;

function RealTimeComponent({ time, dateMode, visibility, formatTime, formatDate }: VisibleRealVideoTimeComponentProps) {
	const showDate = time.value >= 0 && dateMode.value !== "never";

	return (
		<Wrapper isVisible={visibility.value}>
			{formatTime(time.value)}
			{showDate && <DateDisplay $mode={dateMode.value}>({formatDate(time.value)})</DateDisplay>}
		</Wrapper>
	);
}
