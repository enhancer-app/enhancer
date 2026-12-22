import { expect, test } from "bun:test";
import { ChatNicknameCustomizationHelper } from "$shared/module/helpers/chat-nickname-customization.helper.ts";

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

test("falls back to the visible text when it differs from the display name", () => {
	const padding = text(" ");
	const name = text("viewer");

	applyNickname(element(padding, name), "Custom", "Viewer");

	expect([padding.data, name.data]).toEqual(["", "Custom"]);
});
