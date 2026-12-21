import { afterEach, expect, test } from "bun:test";
import { EnhancerApiService } from "$shared/worker/enhancer-api/enhancer-api.service.ts";
import { bindSenderPlatform } from "$shared/worker/enhancer-account/account-access.ts";

const originalChrome = (globalThis as any).chrome;
const originalFetch = globalThis.fetch;
const originalWebSocket = globalThis.WebSocket;

function snapshot(topic: string): Uint8Array {
	const header = JSON.stringify({
		topic,
		platform: "TWITCH",
		channelId: topic.startsWith("channel:") ? "channel-id" : null,
		epoch: "epoch-1",
		seq: 0,
		badges: [],
		appearances: [],
		textAccounts: [],
	});
	const headerBytes = new TextEncoder().encode(header);
	const prefix: number[] = [0x45, 0x4e, 0x48, 0x53, 1];
	let rest = headerBytes.length;
	while (rest >= 128) {
		prefix.push((rest % 128) + 128);
		rest = Math.floor(rest / 128);
	}
	prefix.push(rest);
	return Uint8Array.from([...prefix, ...headerBytes, 0]);
}

const served = new Set<string>();

class FakeWebSocket extends EventTarget {
	static readonly OPEN = 1;
	static instance: FakeWebSocket;
	static commands: any[] = [];
	readonly readyState = FakeWebSocket.OPEN;

	constructor(_url: string) {
		super();
		FakeWebSocket.instance = this;
		queueMicrotask(() => this.receive({ type: "connection.ready" }));
	}

	send(data: string): void {
		const command = JSON.parse(data);
		FakeWebSocket.commands.push(command);
		if (command.type !== "subscribe") return;
		const { subscription } = command;
		const suffix = subscription.externalId ? `:${subscription.externalId}` : "";
		const topic = `${subscription.scope.toLowerCase()}:${subscription.platform}${suffix}`;
		queueMicrotask(() => {
			if (!served.has(topic)) {
				this.receive({ error: { code: "NOT_FOUND", message: "Channel not found" } });
				return;
			}
			this.receive({ type: "subscription.confirmed", topic });
			this.receive({
				type: "aggregate.head",
				topic,
				epoch: "epoch-1",
				seq: 0,
				snapshot: { hash: `${topic}-hash`, seq: 0, path: `/snapshot/${encodeURIComponent(topic)}` },
				resync: true,
				from: 0,
			});
			this.receive({ type: "replay.complete", topic });
		});
	}

	close(): void {}

	receive(message: object): void {
		this.dispatchEvent(new MessageEvent("message", { data: JSON.stringify(message) }));
	}
}

const logger = { debug() {}, info() {}, warn() {}, error() {} } as any;

function setup() {
	(globalThis as any).chrome = {
		tabs: {
			onRemoved: { addListener: () => {} },
			sendMessage: async () => {},
		},
	};
	globalThis.WebSocket = FakeWebSocket as unknown as typeof WebSocket;
	globalThis.fetch = (async (input: any) => {
		const url = new URL(input.toString());
		const topic = decodeURIComponent(url.pathname.slice("/snapshot/".length));
		return served.has(topic) ? new Response(snapshot(topic) as BodyInit) : new Response(null, { status: 404 });
	}) as typeof fetch;
}

const channelSubscribes = () =>
	FakeWebSocket.commands.filter((command) => command.type === "subscribe" && command.subscription.externalId === "123");

afterEach(() => {
	(globalThis as any).chrome = originalChrome;
	globalThis.fetch = originalFetch;
	globalThis.WebSocket = originalWebSocket;
	FakeWebSocket.commands = [];
	served.clear();
});

const EXTENSION = "chrome-extension://abc/";

function boundPlatform(platform: string, senderUrl: string) {
	const payload = bindSenderPlatform("initializeEnhancerApi", { platform, clientId: "x" }, senderUrl, EXTENSION);
	return payload?.platform as "twitch" | "kick";
}

test("a kick.com page asking for 'Twitch' joins the Kick topic and Twitch tabs keep their channel", async () => {
	setup();
	served.add("global:TWITCH");
	served.add("global:KICK");
	served.add("channel:TWITCH:123");
	const service = new EnhancerApiService(logger, "test");

	const kickPlatform = boundPlatform("Twitch", "https://kick.com/somechannel");
	expect(kickPlatform).toBe("kick");
	await service.initialize(9, 0, "kick-client", kickPlatform);

	await service.initialize(7, 0, "twitch-client", boundPlatform("twitch", "https://www.twitch.tv/somechannel"));
	const seed = await service.joinChannel(7, 0, "twitch-client", "twitch", "123");

	expect(channelSubscribes()).toHaveLength(1);
	expect(seed).not.toBeNull();
}, 15_000);

test("a client ID stays with the tab that registered it", async () => {
	setup();
	served.add("global:TWITCH");
	served.add("channel:TWITCH:123");
	const service = new EnhancerApiService(logger, "test");
	await service.initialize(7, 0, "twitch-client", "twitch");

	await expect(service.initialize(9, 0, "twitch-client", "twitch")).rejects.toThrow("another tab");
	await expect(service.joinChannel(7, 3, "twitch-client", "twitch", "123")).rejects.toThrow("another tab");

	service.disconnect(9, 0, "twitch-client", "twitch");
	const seed = await service.joinChannel(7, 0, "twitch-client", "twitch", "123");
	expect(seed).not.toBeNull();
	expect(channelSubscribes()).toHaveLength(1);

	service.disconnect(7, 0, "twitch-client", "twitch");
	expect(FakeWebSocket.commands.some((command) => command.type === "unsubscribe")).toBe(true);
}, 15_000);
