import "./tw-grouping.css";

import { t, textDirection } from "$shared/i18n/i18n.ts";
import { useState } from "react";
import { ChatText, ChatUser } from "./chat";
import { localizedFixtures } from "./fixtures";
import { Stage, useTimeline } from "./scene";

import type { LocalizedFixtures } from "$types/welcome/welcome.types.ts";
import type { SceneProps } from "./scene";

const WIDTH = 340;
const HEIGHT = 480;
const COLORS = ["#9acd32", "#1e90ff", "#ff7f50", "#ff69b4", "#daa520", "#00d27a", "#b464ff"];

const CHAT: LocalizedFixtures<[string, string][]> = {
	en: [
		["NineZ", "last round?"],
		["maja", "one more"],
		["maja", "we got this peepoHappy"],
		["sodapopper", "monkaS"],
		["Tarek", "LETS GO"],
		["igor", "hi chat peepoHappy"],
		["igor", "just got here"],
		["igor", "what did I miss?"],
		["NineZ", "chat is ahead of me again lol"],
		["kuba", "GG EZ"],
		["kuba", "one more round pls"],
		["Nunja", "first try?? no way"],
		["Nunja", "he's actually cracked"],
		["sodapopper", "W stream"],
	],
	pl: [
		["Veniakk", "ostatnia runda?"],
		["maja", "jeszcze jedna"],
		["maja", "teraz się uda peepoHappy"],
		["StasiekLive", "monkaS"],
		["GraczekTTV", "Siema Kamiś"],
		["igor", "zrobisz jakąś fabułę?"],
		["igor", "albo chociaż misje"],
		["igor", "pls peepoLove"],
		["Veniakk", "szerzej"],
		["kuba", "klipuj to Pogchamp"],
		["kuba", "ale timing"],
		["Pathyk", "ale czysto to zrobił"],
		["Pathyk", "GG EZ"],
		["StasiekLive", "dobranoc wszystkim!!!"],
	],
	ar: [
		["NineZ", "آخر جولة؟"],
		["maja", "جولة كمان"],
		["maja", "هالمرة نفوز peepoHappy"],
		["sodapopper", "monkaS"],
		["Tarek", "يلاااا"],
		["igor", "هلا بالشات peepoHappy"],
		["igor", "توني دخلت"],
		["igor", "وش فاتني؟"],
		["NineZ", "الشات سابقني مرة ثانية"],
		["kuba", "GG EZ"],
		["kuba", "جولة أخيرة تكفون"],
		["Nunja", "من أول محاولة؟ مستحيل"],
		["Nunja", "والله إنه محترف"],
		["sodapopper", "بث رهيب"],
	],
};

function createLines() {
	const chat = localizedFixtures(CHAT);
	const users = [...new Set(chat.map(([user]) => user))];
	return chat.map(([user, text], index) => ({
		user,
		text,
		color: COLORS[users.indexOf(user) % COLORS.length] ?? "#9acd32",
		continued: index > 0 && chat[index - 1]?.[0] === user,
	}));
}

const durations = [3000, 3400];

export function TwGroupingScene({ playing, fit }: SceneProps) {
	const [lines] = useState(createLines);
	const grouped = useTimeline(durations, playing, 1) === 1;

	return (
		<Stage width={WIDTH} height={HEIGHT} fit={fit} label={t("welcome.scene.groupingAlt")}>
			<div className={`twg${grouped ? " is-grouped" : ""}`}>
				<div className="twg-head">
					<span>{t("welcome.scene.groupMessages")}</span>
					<span className="twg-switch" />
				</div>
				<div className="twg-log" dir={textDirection()}>
					{lines.map((line, index) => (
						<div key={index} className={`twg-line${line.continued ? " is-continued" : ""}`}>
							<ChatUser name={line.user} color={line.color} />
							<span className="twg-colon">: </span>
							<ChatText text={line.text} />
						</div>
					))}
				</div>
				<div className="twg-input">
					<span>{t("welcome.scene.chatInput")}</span>
				</div>
			</div>
		</Stage>
	);
}
