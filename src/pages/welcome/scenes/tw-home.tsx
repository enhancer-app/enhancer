import "./tw-home.css";

import { rich, t } from "$shared/i18n/i18n.ts";
import { ChannelAvatar, gambit, macieg, PlatformIcon, stasiek } from "./channels";
import { localizedFixtures } from "./fixtures";
import { Cursor, Stage, useFilterCentres, useMediaQuery, useTimeline } from "./scene";

import type { WelcomeSceneFilter } from "$types/welcome/welcome.types.ts";
import type { SceneProps } from "./scene";

const streams = [gambit, macieg];
const PAD = 18;
const GAP = 16;
const GRID_TOP = 78;
const PILL: Record<WelcomeSceneFilter, number> = { all: 58, twitch: 150, kick: 220 };

// Filter to Kick and back, hover the preview, pin it to the first slot and undo.
const durations = [
	1000, 700, 160, 90, 150, 1500, 600, 160, 90, 150, 800, 350, 1200, 450, 160, 1300, 650, 450, 160, 1100, 700,
];
const cursorMoves = [0, 700, 0, 0, 0, 0, 600, 0, 0, 0, 800, 0, 0, 450, 0, 0, 650, 0, 0, 0, 700];

export function TwHomeScene({ playing, fit }: SceneProps) {
	const compact = useMediaQuery("(max-width: 550px)");
	const width = compact ? 364 : 600;
	const mediaWidth = compact ? 164 : (width - PAD * 2 - GAP) / 2;
	const mediaHeight = (mediaWidth * 9) / 16;
	const tileX = (slot: number) => PAD + (compact ? 0 : slot * (mediaWidth + GAP));
	const tileY = (slot: number) => GRID_TOP + (compact ? slot * (mediaHeight + GAP) : 0);
	const pinOf = (slot: number) => ({ x: tileX(slot) + mediaWidth - 22, y: tileY(slot) + 21 });
	const { ref: filtersRef, centres: pill } = useFilterCentres(PILL, PAD);
	const step = useTimeline(durations, playing, 16);
	const kickOnly = step >= 4 && step <= 8;
	const pinned = step >= 14 && step <= 18;
	const previewing = step >= 12 && step <= 14;
	const loading = step === 11 || step === 17;
	const hover = (step >= 11 && step <= 14) || (step >= 17 && step <= 18);
	const rest = { x: width - 90, y: compact ? 290 : 354 };
	const kick = { x: pill.kick, y: PAD + 18 };
	const all = { x: pill.all, y: PAD + 18 };
	const tile = { x: tileX(1) + mediaWidth * 0.55, y: tileY(1) + mediaHeight * 0.6 };
	const cursor =
		[
			rest,
			kick,
			kick,
			kick,
			kick,
			kick,
			all,
			all,
			all,
			all,
			tile,
			tile,
			tile,
			pinOf(1),
			pinOf(1),
			pinOf(1),
			pinOf(0),
			pinOf(0),
			pinOf(0),
			pinOf(0),
			rest,
		][step] ?? rest;
	const pressed = step === 2 || step === 7 || step === 14 || step === 18;

	return (
		<Stage width={width} height={compact ? 362 : 410} fit={fit} label={t("welcome.scene.homeAlt")}>
			<div className={compact ? "twh is-compact" : "twh"}>
				<header className="twh-header" style={{ inset: `${PAD}px ${PAD}px auto` }}>
					<div className="twh-filters" ref={filtersRef}>
						{(["all", "twitch", "kick"] as const).map((option) => (
							<span key={option} className={`twh-pill${option === (kickOnly ? "kick" : "all") ? " is-on" : ""}`}>
								{option === "all" ? t("welcome.scene.homeFilterAll") : <PlatformIcon platform={option} />}
								<span className="twh-count">
									{streams.filter((stream) => option === "all" || stream.platform === option).length}
								</span>
							</span>
						))}
					</div>
					{!compact && (
						<span className="twh-sort" dir="auto">
							{rich("follows.sort.current", { order: <strong>{t("follows.sort.recommended")}</strong> })}
							<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
								<path d="m6 9 6 6 6-6" />
							</svg>
						</span>
					)}
				</header>
				{streams.map((stream, index) => {
					const target = stream === macieg;
					const slot = kickOnly || pinned ? 1 - index : index;
					const isPinned = target && pinned;
					return (
						<article
							key={stream.name}
							className={`twh-tile twh-tile-${stream.platform}${kickOnly && !target ? " is-hidden" : ""}${hover && target ? " is-hover" : ""}`}
							style={{
								width: compact ? width - 2 * PAD : mediaWidth,
								transform: `translate(${tileX(slot)}px, ${tileY(slot)}px)`,
							}}
						>
							<div className="twh-media" style={{ width: mediaWidth, height: mediaHeight }}>
								<img
									className={`twh-still${target && previewing ? " is-playing" : ""}`}
									src={`/assets/welcome/${stream.thumbnail}.webp`}
									alt=""
								/>
								{target && loading && <span className="twh-loader" />}
								<span className="twh-live">{t("welcome.scene.homeLiveBadge")}</span>
								<span className={`twh-pin${isPinned ? " is-pinned" : ""}`}>
									<span key={String(isPinned)} className={`twh-star${isPinned ? " is-filled" : " is-empty"}`}>
										{isPinned ? "★" : "☆"}
									</span>
								</span>
								<span className="twh-stat twh-stat-left" dir="auto">
									{t("follows.status.viewers", { count: stream.viewers, viewers: String(stream.viewers) })}
								</span>
								<span className="twh-stat twh-stat-right">{stream.uptime}</span>
							</div>
							<div className="twh-info">
								<span className="twh-avatar">
									<ChannelAvatar name={stream.name} className="twh-face" />
									<span className={`twh-dot twh-dot-${stream.platform}`} />
								</span>
								<span className="twh-text">
									<span className="twh-title" dir="auto">
										{localizedFixtures(stream.title)}
									</span>
									<span className="twh-name">{stream.name}</span>
									<span className="twh-category">{stream.category}</span>
								</span>
							</div>
						</article>
					);
				})}
				<footer className="twh-footer">
					{!kickOnly && (
						<div className="twh-offline">
							<span>{t("welcome.scene.homeOfflineHeading")}</span>
							<ChannelAvatar name={stasiek.name} className="twh-offline-avatar" />
							{stasiek.name}
						</div>
					)}
					<span className="twh-original">
						<svg width="14" height="14" viewBox="0 0 24 24" aria-hidden="true">
							<path d="M9 14 4 9l5-5M4 9h10.5a5.5 5.5 0 0 1 0 11H11" />
						</svg>
						{t("welcome.scene.homeOriginal")}
					</span>
				</footer>
			</div>
			<Cursor x={cursor.x} y={cursor.y} duration={cursorMoves[step] ?? 0} pressed={pressed} />
		</Stage>
	);
}
