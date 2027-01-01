import type { PlatformType } from "$types/shared/platform.types.ts";

// The counts and times are examples. The tour never queries a channel or a viewer's follows.
export const gambit = {
	name: "Gambit_Florydy",
	category: "Drunken Goddess Reflux",
	platform: "twitch",
	viewers: 286,
	thumbnail: "gambit-game",
	title: { en: "New high score?", pl: "Będzie rekord?", ar: "رقم قياسي جديد؟" },
	uptime: "3:27",
} as const;

export const macieg = {
	name: "usermacieg",
	category: "Deadlock",
	platform: "kick",
	viewers: 18,
	thumbnail: "usermacieg-deadlock",
	title: { en: "One more game", pl: "Ostatni meczyk", ar: "جولة أخيرة" },
	uptime: "2:25",
} as const;

export const stasiek = {
	name: "StasiekLIVE",
	category: "World of Goo",
	platform: "twitch",
	viewers: 15,
} as const;

export function ChannelAvatar({ name, className }: { name: string; className: string }) {
	return <img className={className} src={`/assets/welcome/${name.toLowerCase()}.webp`} alt="" />;
}

export function TwitchIcon({ size = 14 }: { size?: number }) {
	return (
		<svg width={size * 0.86} height={size} viewBox="8 8 24 28" aria-hidden="true">
			<polygon points="13 8 8 13 8 31 14 31 14 36 19 31 23 31 32 22 32 8" fill="#9146ff" />
			<polygon points="26 25 30 21 30 10 14 10 14 25 18 25 18 29 22 25" fill="#fff" />
			<path d="M20 14h2v6h-2zm7 0v6h-2v-6z" fill="#9146ff" />
		</svg>
	);
}

export function KickIcon({ size = 14 }: { size?: number }) {
	return (
		<svg width={size * 0.86} height={size} viewBox="37 0 438 512" aria-hidden="true">
			<path
				d="M37 .036h164.448v113.621h54.71v-56.82h54.731V.036h164.448v170.777h-54.73v56.82h-54.711v56.8h54.71v56.82h54.73V512.03H310.89v-56.82h-54.73v-56.8h-54.711v113.62H37V.036z"
				fill="#53fc18"
			/>
		</svg>
	);
}

export function PlatformIcon({ platform }: { platform: PlatformType }) {
	return platform === "twitch" ? <TwitchIcon size={16} /> : <KickIcon size={16} />;
}
