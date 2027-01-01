import { afterEach, expect, test } from "bun:test";
import KickUtils from "$kick/kick.utils.ts";
import KickChat from "$kick/modules/chat/chat.module.ts";
import ReactUtils from "$shared/utils/react.utils.ts";
import TwitchChat from "$twitch/modules/chat/chat.module.tsx";
import TwitchUtils from "$twitch/twitch.utils.ts";

function reactElement(props: object) {
	return { __reactFiber$test: { return: { memoizedProps: props } } } as unknown as Element;
}

const twitch = new TwitchUtils(new ReactUtils());
const context = {
	author: { id: "42", name: "viewer", displayName: "視聴者" },
	comment: { channelId: "123", videoId: "456", message: { userColor: "#123456" } },
};

test("Twitch replay uses the commenter for cosmetics and the broadcaster for channel badges", () => {
	const row = reactElement({ messageContext: context });
	expect(twitch.getVodMessage(row, "456")).toEqual({
		channelId: "123",
		user: { userID: "42", userLogin: "viewer", userDisplayName: "視聴者", color: "#123456" },
	});
});

test("Twitch ignores deleted authors and rows left over from another video", () => {
	expect(twitch.getVodMessage(reactElement({ messageContext: { ...context, author: null } }), "456")).toBeUndefined();
	expect(twitch.getVodMessage(reactElement({ messageContext: context }), "789")).toBeUndefined();
});

test("Kick replay reads the provider for the current channel without reporting it as live", () => {
	const kick = new KickUtils(new ReactUtils(), {} as never);
	const main = reactElement({ value: { channelId: 668, channelSlug: "streamer" } });
	expect(kick.getVodChannelId("streamer", main)).toBe("668");
	expect(kick.getVodChannelId("other", main)).toBeUndefined();
	expect(kick.getChannelInfo(main)).toBeUndefined();
});

const restore: Array<() => void> = [];

function setGlobal(key: string, value: unknown) {
	const original = Object.getOwnPropertyDescriptor(globalThis, key);
	Object.defineProperty(globalThis, key, { configurable: true, value });
	restore.push(() => {
		if (original) Object.defineProperty(globalThis, key, original);
		else Reflect.deleteProperty(globalThis, key);
	});
}

afterEach(() => {
	for (const reset of restore.splice(0)) reset();
});

function replay(pathname: string) {
	const location = { pathname };
	setGlobal("location", location);
	setGlobal(
		"MutationObserver",
		class {
			observe() {}
			disconnect() {}
		},
	);
	const joins: string[] = [];
	const events: string[] = [];
	const api = {
		joinChannel(id: string) {
			joins.push(id);
			return false;
		},
	};
	const dependencies = [
		{ emit: (name: string) => events.push(name) } as never,
		{} as never,
		{ get: () => ({ chatBadgesEnabled: true }) } as never,
		{} as never,
		api as never,
		{} as never,
		{} as never,
	] as const;
	return { dependencies, joins, events, location };
}

test("Twitch joins once for a batch of replay comments without starting live chat", async () => {
	const { dependencies, joins, events } = replay("/videos/456");
	const chat = new TwitchChat(...dependencies, twitch, {} as never);
	class List {
		isConnected = true;
		matches() {
			return false;
		}
		querySelectorAll() {
			return [reactElement({ messageContext: context }), reactElement({ messageContext: context })];
		}
	}
	setGlobal("Element", List);
	const applier = chat.config.appliers.find((entry) => entry.type === "selector" && entry.key === "vod-chat");
	if (applier?.type !== "selector") throw new Error("Missing Twitch replay applier");
	await applier.callback([new List() as unknown as Element], applier.key);
	expect(joins).toEqual(["123"]);
	expect(events).toEqual(["twitch:vodMessage", "twitch:vodMessage"]);
});

test("Kick rejoins a cached replay after visiting another channel and leaves hidden rooms alone", async () => {
	const { dependencies, joins, events, location } = replay("/first/videos/a");
	const chat = new KickChat(...dependencies, new KickUtils(new ReactUtils(), {} as never), {} as never);
	const room = (channelSlug: string, channelId: number) =>
		Object.assign(reactElement({ value: { channelSlug, channelId } }), {
			isConnected: true,
			closest: () => (location.pathname.startsWith(`/${channelSlug}/`) ? null : {}),
			querySelector: () => true,
			querySelectorAll: (selector: string) =>
				selector.includes("#chatroom-messages")
					? [{ __reactFiber$test: { pendingProps: { message: { sender: { id: 1 } } } }, querySelector: () => null }]
					: [],
		});
	const rooms = [room("first", 123), room("second", 456)];
	const applier = chat.config.appliers.find((entry) => entry.type === "selector");
	if (!applier) throw new Error("Missing Kick chat applier");
	for (const path of ["/first/videos/a", "/first/videos/a", "/second/videos/b", "/first/videos/a"]) {
		location.pathname = path;
		await applier.callback(rooms, applier.key);
	}
	expect(joins).toEqual(["123", "456", "123"]);
	expect(events).toEqual(Array(3).fill("kick:vodCosmeticsRefresh"));
});
