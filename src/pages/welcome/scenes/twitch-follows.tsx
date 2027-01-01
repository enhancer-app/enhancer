import { t } from "$shared/i18n/i18n.ts";
import { ChannelAvatar, gambit, macieg, PlatformIcon, stasiek } from "./channels";
import { Cursor, Stage, useFilterCentres, useTimeline } from "./scene";

import type { WelcomeSceneFilter } from "$types/welcome/welcome.types.ts";
import type { SceneProps } from "./scene";

const channels = [gambit, stasiek, macieg];
const LIST_TOP = 86;
const ROW = 54;
const CHIP: Record<WelcomeSceneFilter, number> = { all: 26, twitch: 60, kick: 92 };
const rowY = (slot: number) => LIST_TOP + slot * ROW;

// Pin the Kick channel, cycle through the two platforms, then unpin it.
const durations = [900, 800, 450, 250, 1600, 650, 1500, 450, 1500, 450, 1300, 750, 250, 1400];
const cursorMoves = [0, 800, 450, 0, 0, 650, 0, 450, 0, 450, 0, 750, 0, 900];

export function TwitchFollowsScene({ playing, fit }: SceneProps) {
	const { ref: filtersRef, centres: chip } = useFilterCentres(CHIP);
	const step = useTimeline(durations, playing, 4);
	const pinned = step >= 3 && step <= 11;
	const hover = (step >= 1 && step <= 3) || (step >= 11 && step <= 12);
	const filter: WelcomeSceneFilter = step >= 6 && step <= 7 ? "kick" : step >= 8 && step <= 9 ? "twitch" : "all";
	const order = pinned ? [macieg, gambit, stasiek] : channels;
	const visible = order.filter((channel) => filter === "all" || channel.platform === filter);
	const target = channels.indexOf(macieg);
	const star = (slot: number) => ({ x: 16, y: rowY(slot) + 38 });
	const rest = { x: 238, y: rowY(target) + 36 };
	const cursor =
		[
			rest,
			{ x: 150, y: rowY(target) + 22 },
			star(target),
			star(target),
			star(0),
			{ x: chip.kick, y: 62 },
			{ x: chip.kick, y: 62 },
			{ x: chip.twitch, y: 62 },
			{ x: chip.twitch, y: 62 },
			{ x: chip.all, y: 62 },
			{ x: chip.all, y: 62 },
			star(0),
			star(0),
			rest,
		][step] ?? rest;
	const pressed = step === 3 || step === 6 || step === 8 || step === 10 || step === 12;

	return (
		<Stage width={280} height={rowY(channels.length) + 10} fit={fit} label={t("welcome.scene.followsAlt")}>
			<div className="tf">
				<div className="tf-head">
					<span>{t("welcome.scene.sidebarForYou")}</span>
					<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">
						<path d="M16 16V4h2v12h-2zM6 9l2.501-2.5-1.5-1.5-5 5 5 5 1.5-1.5-2.5-2.5h8V9H6z" />
					</svg>
				</div>
				<div className="tf-filters" ref={filtersRef}>
					<span className={`tf-chip tf-chip-text${filter === "all" ? " is-on" : ""}`}>
						{t("welcome.scene.sidebarFilterAll")}
					</span>
					{(["twitch", "kick"] as const).map((platform) => (
						<span key={platform} className={`tf-chip${filter === platform ? " is-on" : ""}`}>
							<PlatformIcon platform={platform} />
						</span>
					))}
					<span className="tf-chip">
						<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
							<circle cx="11" cy="11" r="7" />
							<path d="m20 20-3.5-3.5" />
						</svg>
					</span>
					<span className="tf-chip tf-sort">
						<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true">
							<path d="M7 4v16M3.5 16.5 7 20l3.5-3.5M17 20V4M13.5 7.5 17 4l3.5 3.5" />
						</svg>
					</span>
				</div>
				{channels.map((channel) => {
					const slot = visible.indexOf(channel);
					const isTarget = channel === macieg;
					return (
						<div
							key={channel.name}
							className={`tf-row${slot === -1 ? " is-hidden" : ""}${isTarget && hover ? " is-hover" : ""}`}
							style={{ transform: `translateY(${rowY(slot === -1 ? order.indexOf(channel) : slot)}px)`, height: ROW }}
						>
							<span className="tf-avatar">
								<ChannelAvatar name={channel.name} className="tf-picture" />
								<span className={`tf-platform tf-platform-${channel.platform}`} />
								{isTarget && (hover || pinned) && (
									<span className={`tf-pin${pinned ? " is-pinned" : ""}`}>{pinned ? "★" : "☆"}</span>
								)}
							</span>
							<span className="tf-meta">
								<strong>{channel.name}</strong>
								<small>{channel.category}</small>
							</span>
							<span className="tf-viewers">
								<i />
								{channel.viewers}
							</span>
						</div>
					);
				})}
			</div>
			<Cursor x={cursor.x} y={cursor.y} duration={cursorMoves[step] ?? 0} pressed={pressed} />
		</Stage>
	);
}
