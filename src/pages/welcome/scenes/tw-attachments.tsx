import "./tw-attachments.css";

import { t, textDirection } from "$shared/i18n/i18n.ts";
import { useState } from "react";
import { ChatHeader, ChatText, ChatUser } from "./chat";
import { localizedFixtures } from "./fixtures";
import { Cursor, Stage, useLoop, useTyping } from "./scene";

import type { LocalizedFixtures } from "$types/welcome/welcome.types.ts";
import type { SceneProps } from "./scene";

type Kind = "chat" | "react" | "mine";

interface Line {
	name: string;
	text: string;
}

interface ChatFixture {
	me: string;
	typed: string;
	chat: Line[];
	react: Line[];
}

const WIDTH = 340;
const HEIGHT = 480;
const LINK = "https://i.imgur.com/Xq7mB2k.png";
const LOOPS_KEPT = 3;
const COLORS = ["#9acd32", "#1e90ff", "#ff7f50", "#ff69b4", "#daa520", "#00d27a", "#b464ff"];

const CHAT: LocalizedFixtures<ChatFixture> = {
	en: {
		me: "maja",
		typed: "my cat’s watching too ",
		chat: [
			{ name: "Ludvig", text: "that clutch was insane" },
			{ name: "Tarek", text: "LETS GO" },
			{ name: "NineZ", text: "chat is ahead of me again lol" },
			{ name: "Klix", text: "clip it" },
			{ name: "Jynxzzz", text: "GG" },
			{ name: "CarlJacuzzi", text: "how is he this calm" },
			{ name: "Nunja", text: "first try?? no way" },
			{ name: "sodapopper", text: "one more round" },
		],
		react: [
			{ name: "kuba", text: "peepoLove peepoLove" },
			{ name: "igor", text: "what’s the cat’s name?" },
			{ name: "HasanAbby", text: "one more viewer peepoHappy" },
			{ name: "Lyrik", text: "those eyes!" },
		],
	},
	pl: {
		me: "maja",
		typed: "mój kot też ogląda ",
		chat: [
			{ name: "wiktorkropkapl", text: "hejkaaaa!!!!" },
			{ name: "mozewinka", text: "oo w końcu zmiana gierki" },
			{ name: "7isai", text: "to gta v ? XD" },
			{ name: "GraczekTTV", text: "Siema Kamiś" },
			{ name: "STASxSKK", text: "zrobisz jakąś fabułę?" },
			{ name: "Niewyczochrana", text: "kto jeszcze ogląda?" },
			{ name: "Gambit_Florydy", text: "ŁEEEEEEEEE" },
			{ name: "mozewinka", text: "w końcu dobra gierka" },
		],
		react: [
			{ name: "kuba", text: "peepoLove peepoLove" },
			{ name: "igor", text: "jak ma na imię?" },
			{ name: "Adamproxx", text: "widz więcej peepoHappy" },
			{ name: "Pathyk", text: "ale ma oczy!" },
		],
	},
	ar: {
		me: "maja",
		typed: "حتى قطتي تتابع البث ",
		chat: [
			{ name: "Ludvig", text: "كيف فاز فيها؟" },
			{ name: "Tarek", text: "يلاااا" },
			{ name: "NineZ", text: "الشات سابقني مرة ثانية" },
			{ name: "Klix", text: "أحد يصور اللقطة" },
			{ name: "Jynxzzz", text: "GG" },
			{ name: "CarlJacuzzi", text: "كيف هو هادي كذا؟" },
			{ name: "Nunja", text: "من أول محاولة؟ مستحيل" },
			{ name: "sodapopper", text: "جولة كمان" },
		],
		react: [
			{ name: "kuba", text: "peepoLove peepoLove" },
			{ name: "igor", text: "وش اسمها؟" },
			{ name: "HasanAbby", text: "زاد عدد المشاهدين peepoHappy" },
			{ name: "Lyrik", text: "يا حلو عيونها!" },
		],
	},
};

function createChat() {
	const fixture = localizedFixtures(CHAT);
	const users = [...new Set([fixture.me, ...[...fixture.chat, ...fixture.react].map((line) => line.name)])];
	const colorOf = (name: string) =>
		name === fixture.me ? "#ff91bf" : (COLORS[users.indexOf(name) % COLORS.length] ?? COLORS[0]);
	return { fixture, colorOf };
}

// Chat lines that arrive in each loop; the sender's own message arrives at step 7.
const events: { step: number; kind: Kind }[] = [
	{ step: 0, kind: "chat" },
	{ step: 1, kind: "chat" },
	{ step: 3, kind: "chat" },
	{ step: 5, kind: "chat" },
	{ step: 7, kind: "mine" },
	{ step: 9, kind: "react" },
	{ step: 10, kind: "react" },
	{ step: 11, kind: "chat" },
];
const perLoop = (kind: Kind) => events.filter((event) => event.kind === kind).length;

/** Picks the line for an event; pools rotate across loops so the history keeps changing. */
function lineFor(fixture: ChatFixture, loop: number, index: number): Line {
	const kind = events[index]?.kind ?? "chat";
	if (kind === "mine") return { name: fixture.me, text: fixture.typed.trim() };
	const pool = kind === "react" ? fixture.react : fixture.chat;
	const ordinal = events.slice(0, index).filter((event) => event.kind === kind).length;
	const position = (((loop * perLoop(kind) + ordinal) % pool.length) + pool.length) % pool.length;
	return pool[position] ?? pool[0]!;
}

// idle, to input, focus, type, paste, preview 2s, to Chat 1s, send 0s, image loads, three replies
const durations = [1000, 700, 350, 700, 650, 1000, 1000, 350, 650, 1300, 1200, 1200];
const cursorMoves = [0, 700, 0, 0, 0, 0, 750, 0, 0, 900, 0, 0];
const STILL_STEP = 9;

function CatPhoto() {
	return <img className="twa-art" src="/assets/welcome/cat.webp" width="592" height="333" alt="" />;
}

export function TwAttachmentsScene({ playing, fit }: SceneProps) {
	const [{ fixture, colorOf }] = useState(createChat);
	const { step, tick } = useLoop(durations, playing, STILL_STEP);
	const loop = Math.floor(tick / durations.length);

	const focused = step >= 2 && step <= 6;
	const typed = useTyping(fixture.typed, step === 3, step > 3 && step <= 6, Math.floor(600 / fixture.typed.length));
	const draft = step >= 4 && step <= 6 ? `${fixture.typed}${LINK}` : typed;
	const preview = step >= 5 && step < 7;
	const secondsLeft = 7 - Math.min(step, 7);

	const lines = [];
	for (let current = loop - LOOPS_KEPT; current <= loop; current += 1) {
		for (const [index, event] of events.entries()) {
			if (current === loop && event.step > step) continue;
			lines.push({ key: `${current}-${index}`, event, current, index });
		}
	}

	const rest = { x: 312, y: 330 };
	const input = { x: 250, y: 412 };
	const chat = { x: 300, y: 452 };
	const cursor = [rest, input, input, input, input, input, chat, chat, chat, rest, rest, rest][step] ?? rest;

	return (
		<Stage width={WIDTH} height={HEIGHT} fit={fit} label={t("welcome.scene.attachmentsAlt")}>
			<div className="twa">
				<ChatHeader />

				<div className="twa-list">
					<div className="twa-lines" dir={textDirection()}>
						{lines.map(({ key, event, current, index }) => {
							const line = lineFor(fixture, current, index);
							const name = <ChatUser name={line.name} color={colorOf(line.name)} />;
							if (event.kind !== "mine") {
								return (
									<div key={key} className="twa-line">
										{name}: <ChatText text={line.text} />
									</div>
								);
							}
							const loading = current === loop && step === 7;
							return (
								<div key={key} className="twa-line">
									{name}: {line.text}
									{loading ? (
										<span className="twa-url"> {LINK}</span>
									) : (
										<span className="twa-link">
											<CatPhoto />
										</span>
									)}
								</div>
							);
						})}
					</div>
					{preview && (
						<div key={loop} className="twa-popup">
							<div className="twa-popup-head">
								<strong>{t("welcome.scene.imagePreview")}</strong>
								<span className="twa-popup-timer" dir="auto">
									{t("welcome.scene.imagePreviewTimer", { seconds: secondsLeft })}
								</span>
								<span className="twa-popup-close">✕</span>
								<span className="twa-popup-progress" />
							</div>
							<div className="twa-popup-body">
								<div dir="auto">{t("welcome.scene.imagePreviewNote")}</div>
								<CatPhoto />
							</div>
						</div>
					)}
				</div>

				<div className={`twa-input${focused ? " is-focused" : ""}`}>
					<span className={`twa-input-text${draft ? "" : " is-empty"}`} dir={textDirection()}>
						{focused && !draft && <i className="twa-caret" />}
						{draft || t("welcome.scene.chatInput")}
						{focused && draft && <i className="twa-caret" />}
					</span>
				</div>

				<div className="twa-actions">
					<span className={`twa-chat${step === 7 ? " is-pressed" : ""}`}>{t("welcome.scene.chatSendButton")}</span>
				</div>
			</div>
			<Cursor x={cursor.x} y={cursor.y} duration={cursorMoves[step] ?? 0} pressed={step === 2 || step === 7} />
		</Stage>
	);
}
