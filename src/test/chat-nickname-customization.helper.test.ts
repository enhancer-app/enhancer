import { expect, test } from "bun:test";

(globalThis as { __channel__?: string }).__channel__ = "canary";
const { ChatNicknameCustomizationHelper } =
	await import("$shared/module/helpers/chat-nickname-customization.helper.ts");
delete (globalThis as { __channel__?: string }).__channel__;

const text = (data: string) => ({ nodeType: 3, data, childNodes: [] });
const element = (...childNodes: object[]) => ({ nodeType: 1, childNodes });
const comment = () => ({ nodeType: 8, childNodes: [] });

function applyNickname(usernameElement: object, nickname: string, displayName: string) {
	new ChatNicknameCustomizationHelper().applyNickname(usernameElement as HTMLElement, nickname, displayName);
}

test("replaces only the name inside a 7TV painted username", () => {
	const at = text("@");
	const name = text("テスト");
	const login = text(" (viewer)");
	const painted = element(element(at), element(name), element(login));
	const username = element(painted);

	applyNickname(username, "Custom", "テスト");

	expect(username.childNodes).toEqual([painted]);
	expect([at.data, name.data, login.data]).toEqual(["", "Custom", ""]);
});

test("keeps the nickname in place when the message is handled again", () => {
	const name = text("Viewer");
	const username = element(element(comment(), element(name), comment()));

	applyNickname(username, "First", "Viewer");
	applyNickname(username, "Second", "Viewer");

	expect(name.data).toBe("Second");
});

test("turning off VOD cosmetics restores the original text nodes and font without overwriting a new author", () => {
	const helper = new ChatNicknameCustomizationHelper();
	const name = text("Viewer");
	const login = text(" (viewer)");
	const username = {
		...element(element(name), login),
		get textContent() {
			return name.data + login.data;
		},
		style: { fontFamily: "Inter", removeProperty() {} },
		dataset: {} as DOMStringMap,
		querySelectorAll: () => [],
	} as unknown as HTMLElement;
	const account = { externalId: "1", customNickname: "Pixel", badgesIds: [], hasGlow: true, customFont: "Georgia" };
	for (let i = 0; i < 2; i++) {
		helper.prepareVodName(username, account);
		helper.applyNickname(username, "Pixel", "Viewer");
		helper.applyCustomFont(username, "Georgia", "Inter");
		username.dataset.enhancerRealName = "@viewer";
		username.dataset.enhancerNicknameGlow = "";
	}
	expect(username.textContent).toBe("Pixel");
	helper.prepareVodName(username, null);
	expect([name.data, login.data]).toEqual(["Viewer", " (viewer)"]);
	expect(username.style.fontFamily).toBe("Inter");
	expect(username.dataset).toEqual({});

	helper.prepareVodName(username, account);
	helper.applyNickname(username, "Pixel", "Viewer");
	name.data = "Another viewer";
	helper.prepareVodName(username, null);
	expect(username.textContent).toBe("Another viewer");
});

test("falls back to the visible text when it differs from the display name", () => {
	const padding = text(" ");
	const name = text("viewer");

	applyNickname(element(padding, name), "Custom", "Viewer");

	expect([padding.data, name.data]).toEqual(["", "Custom"]);
});

test("does not put the nickname in the 7TV @ prefix when the name differs", () => {
	const at = text("@");
	const name = text("renamed");
	const login = text(" (viewer)");

	applyNickname(element(element(element(at), element(name), element(login))), "Custom", "Viewer");

	expect([at.data, name.data, login.data]).toEqual(["", "Custom", ""]);
});

test.each([
	["own color", "red", { style: { color: "green" } }, "blue", "red"],
	["nested color", "", { style: { color: "green" } }, "blue", "green"],
	["message color when 7TV starts with a comment node", "", comment(), "blue", "blue"],
	["white without any color", "", null, undefined, "white"],
])("glow uses the %s", (_name, ownColor, nested, messageColor, expected) => {
	const properties = new Map<string, string>();
	const username = {
		style: { color: ownColor, setProperty: (key: string, value: string) => properties.set(key, value) },
		dataset: {} as DOMStringMap,
		firstChild: { firstChild: nested },
	};

	const originalDocument = Object.getOwnPropertyDescriptor(globalThis, "document");
	Object.defineProperty(globalThis, "document", { configurable: true, value: { getElementById: () => ({}) } });
	try {
		new ChatNicknameCustomizationHelper().applyGlowEffect(username as unknown as HTMLElement, messageColor);
	} finally {
		if (originalDocument) Object.defineProperty(globalThis, "document", originalDocument);
		else Reflect.deleteProperty(globalThis, "document");
	}

	expect(properties.get("--enhancer-nickname-glow")).toBe(expected);
	expect(username.dataset.enhancerNicknameGlow).toBe("");
});
