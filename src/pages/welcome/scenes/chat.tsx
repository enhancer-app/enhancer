import { t } from "$shared/i18n/i18n.ts";

import type { ReactNode } from "react";

export const emotes = ["peepoHappy", "KEKW", "Pogchamp", "peepoLove", "EZ", "Sadge", "OMEGALUL", "monkaS"] as const;
export type EmoteName = (typeof emotes)[number];

export function Emote({ name }: { name: EmoteName }) {
	return <img className="scene-emote" src={`/assets/welcome/${name}.webp`} alt="" />;
}

export function ChatText({ text }: { text: string }) {
	return text.split(/(\s+)/).map((word, index) => {
		const emote = emotes.find((name) => name === word);
		return emote ? <Emote key={index} name={emote} /> : word;
	});
}

const profiles = new Map([
	["igor", { badges: ["broadcaster", "developer"], color: "#bc98ff" }],
	["kuba", { badges: ["moderator", "supporter-badge"], color: "#64dcb4" }],
	["maja", { badges: ["cat-badge"], color: "#ff91bf" }],
]);

export function ChatUser({ name, color }: { name: string; color: string | undefined }) {
	const profile = profiles.get(name);
	return (
		<span className="scene-user" style={{ color: profile?.color ?? color }}>
			{profile?.badges.map((badge) => (
				<img key={badge} className="scene-badge" src={`/assets/welcome/${badge}.webp`} alt="" />
			))}
			{name}
		</span>
	);
}

export function ChatHeader({ children }: { children?: ReactNode }) {
	return (
		<div className="scene-chat-header">
			<svg viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="1.7">
				<path d="M3 4v12M6 10h11m-5-5 5 5-5 5" />
			</svg>
			{children ?? t("settings.category.chat")}
			<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
				<circle cx="9" cy="7" r="4" />
				<path d="M2 21v-3a4 4 0 0 1 4-4h6a4 4 0 0 1 4 4v3M16 4a4 4 0 0 1 0 7m2 3a4 4 0 0 1 4 4v3" />
			</svg>
		</div>
	);
}
