import { afterEach, beforeEach, expect, test } from "bun:test";
import KickGrouping from "$kick/modules/chat-message-grouping/chat-message-grouping.module.ts";
import { ChatMessageGroupingHelper } from "$shared/module/helpers/chat-message-grouping.helper.ts";
import ReactUtils from "$shared/utils/react.utils.ts";
import TwitchGrouping from "$twitch/modules/chat-message-grouping/chat-message-grouping.module.ts";
import TwitchUtils from "$twitch/twitch.utils.ts";

const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
const originalRequestAnimationFrame = Object.getOwnPropertyDescriptor(globalThis, "requestAnimationFrame");
let frames: (() => void)[] = [];

beforeEach(() => {
	frames = [];
	Object.defineProperty(globalThis, "requestAnimationFrame", {
		configurable: true,
		value: (callback: () => void) => frames.push(callback),
	});
});

afterEach(() => {
	if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
	else Reflect.deleteProperty(globalThis, "document");
	if (originalRequestAnimationFrame)
		Object.defineProperty(globalThis, "requestAnimationFrame", originalRequestAnimationFrame);
	else Reflect.deleteProperty(globalThis, "requestAnimationFrame");
});

function showRows(rows: Element[]) {
	Object.defineProperty(globalThis, "document", {
		configurable: true,
		value: {
			head: {
				textContent: "",
				appendChild(style: HTMLStyleElement) {
					this.textContent += style.textContent;
				},
			},
			createElement: () => ({ remove() {} }),
			querySelectorAll: () => rows,
		},
	});
}

function createRow() {
	const attributes = new Map<string, string>();
	const classes = new Set<string>();
	return {
		getAttribute: (name: string) => attributes.get(name) ?? null,
		setAttribute: (name: string, value: string) => attributes.set(name, value),
		removeAttribute: (name: string) => attributes.delete(name),
		classList: {
			add: (...names: string[]) => names.forEach((name) => classes.add(name)),
			remove: (...names: string[]) => names.forEach((name) => classes.delete(name)),
			toggle: (name: string, force: boolean) => (force ? classes.add(name) : classes.delete(name), force),
			contains: (name: string) => classes.has(name),
		},
	} as unknown as Element;
}

const isGrouped = (row: Element) => row.classList.contains(ChatMessageGroupingHelper.GROUPED_CLASS);
const helper = new ChatMessageGroupingHelper({ header: [], separator: [], body: [], line: [] }, () => {});

test("groups a message that follows one from the same author", () => {
	const first = createRow();
	const second = createRow();
	helper.markRow(first, "1", true);
	helper.markRow(second, "1", true);

	helper.updateRow(second, first);

	expect(isGrouped(second)).toBe(true);
});

test("does not group messages from different authors", () => {
	const first = createRow();
	const second = createRow();
	helper.markRow(first, "1", true);
	helper.markRow(second, "2", true);

	helper.updateRow(second, first);

	expect(isGrouped(second)).toBe(false);
});

test("never groups a reply but lets the author's next message join it", () => {
	const message = createRow();
	const reply = createRow();
	const next = createRow();
	helper.markRow(message, "1", true);
	helper.markRow(reply, "1", false);
	helper.markRow(next, "1", true);

	helper.updateRow(reply, message);
	helper.updateRow(next, reply);

	expect(isGrouped(reply)).toBe(false);
	expect(isGrouped(next)).toBe(true);
});

test("breaks the group after a row without an author", () => {
	const systemRow = createRow();
	const message = createRow();
	helper.markRow(message, "1", true);

	helper.updateRow(message, systemRow);

	expect(isGrouped(message)).toBe(false);
});

test("ungroups a reused row that now follows a different author", () => {
	const previous = createRow();
	const row = createRow();
	helper.markRow(previous, "1", true);
	helper.markRow(row, "1", true);
	helper.updateRow(row, previous);

	helper.markRow(previous, "2", true);
	helper.updateRow(row, previous);

	expect(isGrouped(row)).toBe(false);
});

test("breaks the group after a notice that was a message before", () => {
	const message = createRow();
	const notice = createRow();
	const next = createRow();
	helper.markRow(message, "1", true);
	helper.markRow(notice, "1", true);
	helper.markRow(next, "1", true);

	helper.unmarkRow(notice);
	helper.updateRow(notice, message);
	helper.updateRow(next, notice);

	expect(notice.classList.contains(ChatMessageGroupingHelper.MESSAGE_CLASS)).toBe(false);
	expect(isGrouped(notice)).toBe(false);
	expect(isGrouped(next)).toBe(false);
});

test("disabled grouping leaves chat alone and restores only the latest author of visible messages on enable", () => {
	const first = createRow();
	const reused = createRow();
	const removed = createRow();
	const visible = [first, reused];
	const grouping = new ChatMessageGroupingHelper({ header: [], separator: [], body: [], line: [] }, (row, data) => {
		grouping.markRow(row, data.author, data.canGroup);
		grouping.updateRow(row, row === reused ? first : null);
	});

	showRows(visible);
	grouping.setEnabled(false);
	grouping.trackMessage(first, { author: "1", canGroup: true });
	grouping.trackMessage(removed, { author: "1", canGroup: true });
	grouping.trackMessage(reused, { author: "2", canGroup: true });
	grouping.trackMessage(reused, { author: "1", canGroup: true });
	expect(first.getAttribute(ChatMessageGroupingHelper.AUTHOR_ATTRIBUTE)).toBeNull();
	expect(isGrouped(reused)).toBe(false);

	grouping.setEnabled(true);
	expect(isGrouped(reused)).toBe(true);
	expect(removed.getAttribute(ChatMessageGroupingHelper.AUTHOR_ATTRIBUTE)).toBeNull();
	grouping.setEnabled(false);
	expect(isGrouped(reused)).toBe(false);
	grouping.trackMessage(first, { author: "2", canGroup: true });
	grouping.setEnabled(true);
	expect(isGrouped(reused)).toBe(false);
});

function startGrouping(Grouping: typeof TwitchGrouping | typeof KickGrouping, rows: Element[]) {
	showRows(rows);
	const settings = { get: () => ({ chatMessageGroupingEnabled: true }) };
	const module = new Grouping(
		{} as never,
		{} as never,
		settings as never,
		{} as never,
		{} as never,
		{} as never,
		{} as never,
		new TwitchUtils(new ReactUtils()) as never,
		{} as never,
	);
	module.initialize();
	const handler = module.config.appliers.find(
		(entry) => entry.type === "event" && (entry.event === "kick:chatMessage" || entry.event === "twitch:chatMessage"),
	);
	if (!handler) throw new Error("Missing chat message handler");
	return (element: Element, message: object) => handler.callback({ element, message } as never);
}

test("Kick puts the header on its own line without revealing the message hidden by 7TV", () => {
	startGrouping(KickGrouping, []);
	const css = document.head.textContent;
	const header = "div:has(> div > button[data-prevent-expand='true'])";

	expect(css).not.toContain(`${header} + span`);
	expect(css).toContain(`.enhancer-chat-group-message :is(${header}) { display: flex; }`);
	expect(css).toContain(`.enhancer-chat-grouped :is(${header}) { display: none !important; }`);
});

test("Twitch puts native and 7TV message bodies on their own line", () => {
	startGrouping(TwitchGrouping, []);
	const rules = document.head.textContent?.split("}") ?? [];

	for (const selector of ["[data-a-target='chat-line-message-body']", ".seventv-chat-message-body"]) {
		const rule = rules.find((entry) => entry.includes(selector));
		expect(rule).toContain("display: block !important");
	}
});

test("a Twitch notice without an author breaks the group when it replaces a message", () => {
	const rows = [createRow(), createRow(), createRow()];
	let notice: Element | undefined;
	for (const [index, row] of rows.entries()) {
		Object.assign(row, {
			parentElement: { matches: () => true },
			previousElementSibling: rows[index - 1],
			nextElementSibling: rows[index + 1],
			closest: () => (notice === row ? row : null),
			querySelector: () => null,
		});
	}
	const send = startGrouping(TwitchGrouping, rows);
	for (const row of rows) send(row, { user: { userID: "123" } });
	expect(isGrouped(rows[2])).toBe(true);

	notice = rows[1];
	send(notice, {});
	expect(notice.getAttribute(ChatMessageGroupingHelper.AUTHOR_ATTRIBUTE)).toBeNull();
	expect(isGrouped(notice)).toBe(false);
	expect(isGrouped(rows[2])).toBe(false);
});

test("Twitch chat follows the newest message once per frame, after grouping changed its height", () => {
	const rows = [createRow(), createRow()];
	const markedRowsAtScroll: number[] = [];
	const chatScroller = {
		maybeScrollToBottom: () =>
			markedRowsAtScroll.push(
				rows.filter((row) => row.classList.contains(ChatMessageGroupingHelper.MESSAGE_CLASS)).length,
			),
	};
	const list = { matches: () => true, __reactFiber$test: { return: { stateNode: chatScroller } } };
	for (const [index, row] of rows.entries()) {
		Object.assign(row, {
			parentElement: list,
			previousElementSibling: rows[index - 1],
			nextElementSibling: rows[index + 1],
			closest: () => null,
			querySelector: () => null,
		});
	}
	const send = startGrouping(TwitchGrouping, rows);
	for (const row of rows) send(row, { user: { userID: "123" } });
	for (const frame of frames) frame();

	expect(markedRowsAtScroll).toEqual([2]);
});

test("Kick groups a batch by index and drops the previous author when a row is reused", async () => {
	const rows = [createRow(), createRow(), createRow()];
	let scans = 0;
	const list = {
		isConnected: true,
		querySelectorAll: () => {
			scans++;
			return rows;
		},
	};
	for (const [index, row] of rows.entries()) {
		Object.assign(row, { parentElement: list, querySelector: () => row });
		row.setAttribute("data-index", String(2 - index));
	}
	const send = startGrouping(KickGrouping, rows);
	for (const row of rows) send(row, { sender: { id: 123 }, type: "message" });
	await Promise.resolve();
	expect(scans).toBe(1);
	expect(rows.map(isGrouped)).toEqual([true, true, false]);

	send(rows[1], { type: "notice" });
	await Promise.resolve();
	expect(rows[1].getAttribute(ChatMessageGroupingHelper.AUTHOR_ATTRIBUTE)).toBeNull();
	expect(rows.map(isGrouped)).toEqual([false, false, false]);

	rows[2].setAttribute("data-index", "");
	send(rows[1], { sender: { id: 123 }, type: "message" });
	await Promise.resolve();
	expect(rows[2].getAttribute(ChatMessageGroupingHelper.AUTHOR_ATTRIBUTE)).toBeNull();
	expect(rows.map(isGrouped)).toEqual([true, false, false]);
});
