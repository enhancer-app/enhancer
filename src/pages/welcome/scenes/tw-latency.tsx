import "./tw-latency.css";

import { t, textDirection } from "$shared/i18n/i18n.ts";
import { getLatencyReading, LatencyReadout } from "$shared/components/latency/latency-readout.component.tsx";
import { useState } from "react";
import { ChatHeader, ChatText, ChatUser } from "./chat";
import { localizedFixtures } from "./fixtures";
import { Stage, useLoop, useTimeline } from "./scene";

import type { LocalizedFixtures } from "$types/welcome/welcome.types.ts";
import type { SceneProps } from "./scene";

interface Message {
	user: string;
	color: string;
	text: string;
}

const WIDTH = 340;
const HEIGHT = 480;
const VISIBLE = 8;

const MIN_RATE = 1.05;
const MAX_RATE = 1.1;
const MIN_THRESHOLD = 3;
const MAX_THRESHOLD = 6;

// One reading per second, like the extension's 1s update interval.
const latencies = [8.2, 6.35, 5.21, 4.71, 3.8, 3.05, 2.86, 2.09, 1.62, 1.41, 1.38, 1.43, 2.67, 3.97];
const latencyDurations = latencies.map(() => 1000);
const messageDurations = [1200, 1700, 1000, 1500, 1900, 1100];

// Same formula as StreamLatencyReducerModule.setPlaybackRateMode.
const playbackRate = (latency: number) => {
	if (latency >= MAX_THRESHOLD) return MAX_RATE;
	if (latency > MIN_THRESHOLD) {
		return MIN_RATE + ((MAX_RATE - MIN_RATE) * (latency - MIN_THRESHOLD)) / (MAX_THRESHOLD - MIN_THRESHOLD);
	}
	return 1;
};

const COLORS = ["#9acd32", "#1e90ff", "#ff7f50", "#ff69b4", "#daa520", "#00d27a", "#b464ff"];

const CHAT: LocalizedFixtures<[string, string][]> = {
	en: [
		["Ludvig", "that clutch was insane"],
		["Tarek", "LETS GO"],
		["NineZ", "chat is ahead of me again lol"],
		["kuba", "clip it Pogchamp"],
		["Jynxzzz", "GG EZ"],
		["CarlJacuzzi", "how is he this calm"],
		["igor", "hi chat peepoHappy"],
		["Nunja", "first try?? no way"],
		["sodapopper", "go left go left"],
		["Gaulez", "W"],
		["CaseOkay", "is the stream lagging?"],
		["HasanAbby", "fine for me"],
		["Lyrik", "that timing was insane"],
		["xQz", "KEKW"],
		["shrug", "save before the boss pls"],
		["Ludvig", "he heard us"],
		["Tarek", "one more round"],
		["NineZ", "saw it before the replay"],
		["Klix", "where did he get that sword"],
		["Mizkiwi", "so clean"],
		["Nunja", "LETS GOOO"],
		["Jynxzzz", "nice"],
	],
	pl: [
		["wiktorkropkapl", "hejkaaaa!!!!"],
		["mozewinka", "oo w końcu zmiana gierki"],
		["7isai", "World of Goo peepoLove"],
		["GraczekTTV", "Siema Kamiś"],
		["kuba", "jeszcze jedna kulka! Pogchamp"],
		["STASxSKK", "w końcu dobra gierka"],
		["igor", "szerzej monkaS"],
		["Gambit_Florydy", "ŁEEEEEEEEE"],
		["StasiekLive", "KEKW KEKW"],
		["oszust95", "!kaska"],
		["Niewyczochrana", "kupiłeś psa czy pożyczyłeś?"],
		["Adamproxx", "lepsze niż gta 6"],
		["demonnz1", "czemu grasz w to kamil"],
		["Pathyk", "ale czysto to zrobił"],
		["mozewinka", "jak tam piesek?"],
		["GraczekTTV", "GG"],
		["7isai", "klipuj to"],
		["kloczek___", "ale timing"],
		["Veniakk", "no i pięknie"],
		["mozewinka", "dobra gra XD"],
		["wiktorkropkapl", "dobranoc wszystkim!!!"],
	],
	ar: [
		["Ludvig", "كيف فاز فيها؟"],
		["Tarek", "يلاااا"],
		["NineZ", "الشات سابقني مرة ثانية"],
		["kuba", "صوروا اللقطة Pogchamp"],
		["Jynxzzz", "GG EZ"],
		["CarlJacuzzi", "كيف هو هادي كذا؟"],
		["igor", "هلا بالشات peepoHappy"],
		["Nunja", "من أول محاولة؟ مستحيل"],
		["sodapopper", "يسار يسار"],
		["Gaulez", "W"],
		["CaseOkay", "البث يعلق عندكم؟"],
		["HasanAbby", "عندي تمام"],
		["Lyrik", "يا سلام على التوقيت"],
		["xQz", "KEKW"],
		["shrug", "احفظ قبل الزعيم"],
		["Ludvig", "سمعنا ههههه"],
		["Tarek", "جولة كمان"],
		["NineZ", "شفتها قبل الإعادة"],
		["Klix", "من وين جاب السيف؟"],
		["Mizkiwi", "لعب نظيف"],
		["Nunja", "كفوووو"],
		["Jynxzzz", "حلو"],
	],
};

function createMessages(): Message[] {
	const chat = localizedFixtures(CHAT);
	const users = [...new Set(chat.map(([user]) => user))];
	return chat.map(([user, text]) => ({
		user,
		text,
		color: COLORS[users.indexOf(user) % COLORS.length] ?? "#9acd32",
	}));
}

export function TwLatencyScene({ playing, fit }: SceneProps) {
	const [messages] = useState(createMessages);
	const step = useTimeline(latencyDurations, playing, 4);
	const { tick } = useLoop(messageDurations, playing, 0);
	const latency = latencies[step] ?? 1.4;
	const rate = playbackRate(latency);
	const last = tick + VISIBLE;
	const lines = Array.from({ length: VISIBLE }, (_, offset) => last - VISIBLE + offset + 1);

	return (
		<Stage width={WIDTH} height={HEIGHT} fit={fit} label={t("welcome.scene.latencyAlt")}>
			<div className="twl">
				<img className="twl-stream" src="/assets/welcome/world-of-goo.webp" alt="" />
				<ChatHeader>
					<LatencyReadout
						reading={getLatencyReading(latency, rate)}
						latency={latency}
						rate={rate}
						target={MIN_THRESHOLD}
					/>
				</ChatHeader>
				<div className="twl-log" dir={textDirection()}>
					{lines.map((index) => {
						const message = messages[index % messages.length];
						if (!message) return null;
						return (
							<div key={index} className="twl-line">
								<ChatUser name={message.user} color={message.color} />: <ChatText text={message.text} />
							</div>
						);
					})}
				</div>
				<div className="twl-input">
					<span className="twl-placeholder">{t("welcome.scene.chatInput")}</span>
				</div>
				<div className="twl-actions">
					<span className="twl-chat">{t("welcome.scene.chatSendButton")}</span>
				</div>
			</div>
		</Stage>
	);
}
