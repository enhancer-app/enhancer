import "./tw-emotebar.css";

import { t, textDirection } from "$shared/i18n/i18n.ts";
import { useState } from "react";
import { ChatText, ChatUser, Emote, emotes } from "./chat";
import { localizedFixtures } from "./fixtures";
import { Cursor, Stage, useLoop } from "./scene";

import type { LocalizedFixtures } from "$types/welcome/welcome.types.ts";
import type { EmoteName } from "./chat";
import type { SceneProps } from "./scene";

const WIDTH = 340;
const HEIGHT = 330;
const COLORS = ["#ff88bd", "#54abff", "#00d27a", "#e7b647", "#ff946c", "#9acd32", "#bc8dff"];

const CHAT: LocalizedFixtures<[string, string][]> = {
	en: [
		["kuba", "KEKW KEKW"],
		["Ludvig", "that was clean"],
		["NineZ", "monkaS"],
		["igor", "Pogchamp Pogchamp"],
		["Jynxzzz", "how is he so calm EZ"],
		["Tarek", "GG"],
		["kuba", "peepoLove peepoLove"],
		["sodapopper", "one more round"],
		["Gaulez", "OMEGALUL"],
		["CaseOkay", "chat is ahead of me KEKW"],
		["igor", "peepoHappy"],
		["Lyrik", "wait what monkaS"],
		["xQz", "clip it"],
	],
	pl: [
		["kuba", "siema! peepoHappy"],
		["mozewinka", "KEKW KEKW"],
		["7isai", "to gta v? XD"],
		["igor", "peepoLove peepoLove"],
		["kloczek___", "Pogchamp Pogchamp"],
		["STASxSKK", "ŁEEEEEEEEE"],
		["Veniakk", "szerzej EZ"],
		["kuba", "GG"],
		["oszust95", "!kaska"],
		["Adamproxx", "lepsze niż gta 6 OMEGALUL"],
		["igor", "monkaS"],
		["Pathyk", "XD KEKW"],
		["mozewinka", "w końcu dobra gierka"],
	],
	ar: [
		["kuba", "KEKW KEKW"],
		["Ludvig", "لعب نظيف"],
		["NineZ", "monkaS"],
		["igor", "Pogchamp Pogchamp"],
		["Jynxzzz", "كيف هو هادي كذا؟ EZ"],
		["Tarek", "GG"],
		["kuba", "peepoLove peepoLove"],
		["sodapopper", "جولة كمان"],
		["Gaulez", "OMEGALUL"],
		["CaseOkay", "الشات سابقني KEKW"],
		["igor", "peepoHappy"],
		["Lyrik", "لحظة وش صار؟ monkaS"],
		["xQz", "صوروا اللقطة"],
	],
};

// Each send moves one emote up the ranking. The third restores the initial order.
const sends: { emote: EmoteName; after: readonly EmoteName[] }[] = [
	{ emote: "peepoLove", after: ["peepoHappy", "peepoLove", "KEKW", "Pogchamp", ...emotes.slice(4)] },
	{ emote: "KEKW", after: ["peepoHappy", "KEKW", "peepoLove", "Pogchamp", ...emotes.slice(4)] },
	{ emote: "Pogchamp", after: emotes },
];

const phases = [
	{ name: "idle", duration: 900, messages: 1 },
	{ name: "toEmote", duration: 700, messages: 2 },
	{ name: "pressEmote", duration: 300, messages: 2 },
	{ name: "toChat", duration: 650, messages: 3 },
	{ name: "pressChat", duration: 220, messages: 4 },
	{ name: "settle", duration: 1100, messages: 4 },
] as const;
const durations = sends.flatMap(() => phases.map((phase) => phase.duration));
const LINES_PER_SEND = 4;
const VISIBLE = 7;
const BAR_PAD = 10;
const BUTTON = 36;
const spacing = (WIDTH - BAR_PAD * 2 - BUTTON) / (emotes.length - 1);

function createChat() {
	const lines = localizedFixtures(CHAT);
	const users = [...new Set(lines.map(([name]) => name))];
	return lines.map(([name, text]) => ({
		name,
		text,
		color: COLORS[users.indexOf(name) % COLORS.length],
	}));
}

// Fill the initial history from earlier rounds so the bar starts above a full chat.
function messageAt(chat: ReturnType<typeof createChat>, index: number) {
	const round = Math.floor(index / LINES_PER_SEND);
	const position = index - round * LINES_PER_SEND;
	if (position === LINES_PER_SEND - 1) {
		return { name: "maja", text: sends[(round + sends.length) % sends.length]!.emote, color: "#ff91bf" };
	}
	const offset = round * (LINES_PER_SEND - 1) + position;
	return chat[(offset + chat.length) % chat.length]!;
}

export function TwEmoteBarScene({ playing, fit }: SceneProps) {
	const [chat] = useState(createChat);
	const { step, tick } = useLoop(durations, playing, 3);
	const { name: phase, messages, duration } = phases[step % phases.length]!;
	const send = Math.floor(step / phases.length);
	const target = sends[send]!.emote;
	const sent = phase === "pressChat" || phase === "settle";
	const order = sends[phase === "settle" ? send : send - 1]?.after ?? emotes;
	const typed = phase === "pressEmote" || phase === "toChat";
	const overEmote = phase === "toEmote" || phase === "pressEmote";
	const emoteX = BAR_PAD + BUTTON / 2 + order.indexOf(target) * spacing;
	const cursor = overEmote ? { x: emoteX, y: 225 } : phase === "idle" ? { x: 196, y: 300 } : { x: 304, y: 305 };
	const cycle = Math.floor(tick / phases.length);
	const total = cycle * LINES_PER_SEND + messages;
	const lines = Array.from({ length: VISIBLE }, (_, index) => total - VISIBLE + index);

	return (
		<Stage width={WIDTH} height={HEIGHT} fit={fit} label={t("welcome.scene.emoteBarAlt")}>
			<div className="twe">
				<div className="twe-log" dir={textDirection()}>
					{lines.map((index) => {
						const line = messageAt(chat, index);
						return (
							<div key={index} className="twe-line">
								<ChatUser name={line.name} color={line.color} />: <ChatText text={line.text} />
							</div>
						);
					})}
				</div>
				<div className="twe-input-area">
					<div className="twe-bar">
						{order.map((name) => (
							<span
								key={name}
								className={`twe-bar-button${phase === "pressEmote" && target === name ? " is-active" : ""}`}
								style={{ width: BUTTON }}
							>
								<Emote name={name} />
							</span>
						))}
					</div>
					<div className="twe-input">
						<span className={typed ? "twe-input-text" : "twe-input-placeholder"}>
							{typed ? `${target} ` : t("welcome.scene.chatInput")}
						</span>
					</div>
					<div className="twe-buttons">
						<span className={`twe-chat${sent ? " is-hover" : ""}`}>{t("welcome.scene.chatSendButton")}</span>
					</div>
				</div>
			</div>
			<Cursor
				x={cursor.x - 3}
				y={cursor.y - 2}
				duration={duration}
				pressed={phase === "pressEmote" || phase === "pressChat"}
			/>
		</Stage>
	);
}
