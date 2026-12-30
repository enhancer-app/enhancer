import { expect, mock, test } from "bun:test";
import {
	createImageSiteGuard,
	DEFAULT_TRUSTED_IMAGE_SITES,
	isTrustedImageHost,
	parseImageSite,
} from "$shared/module/chat-attachments/image-site-trust.ts";
import { sanitizeGlobalSettings } from "$shared/settings/global-settings.constants.ts";
import type { BaseChatAttachmentData } from "$types/shared/module/chat-attachment/chat-attachment.types.ts";

(globalThis as { __channel__?: string }).__channel__ = "canary";
const { default: ImageChatAttachmentHandler } =
	await import("$shared/module/chat-attachments/image-chat-attachment-handler.ts");

delete (globalThis as { __channel__?: string }).__channel__;

const handler = new ImageChatAttachmentHandler({} as never, {} as never);
const accepts = (url: string) => handler.validate({ url: new URL(url) } as BaseChatAttachmentData);

test.each([
	["https://bradygoo.com/u/abc123.png", true],
	["https://bradygoo.com/f/abc123.JPEG", true],
	["https://bradygoo.com/u/abc123.mp4", false],
	["https://bradygoo.com/u/abc123", false],
	["https://bradygoo.com/me/abc123.png", false],
	["https://up.bradygoo.com/u/abc123.png", false],
	["https://kappa.lol/abc123", true],
])("accepts %s as a chat image: %p", (url, expected) => {
	expect(accepts(url)).toBe(expected);
});

test("loads bradygoo.com images through corsgo, so the site does not see the viewer", () => {
	const loaded = handler.parseUrl(new URL("https://bradygoo.com/u/abc123.png"));

	expect(loaded.origin).toBe("https://corsgo.enhancer.at");
	expect(loaded.searchParams.get("url")).toBe("https://bradygoo.com/u/abc123.png");
});

test("asks only about bradygoo.com until the viewer changes the trusted sites", () => {
	const asked = ImageChatAttachmentHandler.ALLOWED_HOSTS.filter(
		(host) => !isTrustedImageHost(host, DEFAULT_TRUSTED_IMAGE_SITES),
	);

	expect(asked).toEqual(["bradygoo.com"]);
});

test.each([
	["imgur.com", true],
	["i.imgur.com", true],
	["notimgur.com", false],
	["imgur.com.example.com", false],
])("a trusted imgur.com covers %s: %p", (host, trusted) => {
	expect(isTrustedImageHost(host, ["imgur.com"])).toBe(trusted);
});

test.each([
	["left click", 0, false, true],
	["middle click", 1, false, true],
	["right click", 2, false, false],
	["left click on a trusted site", 0, true, false],
])("%s asks instead of opening the site: button %p, trusted %p, asks %p", (_name, button, trusted, asks) => {
	const ask = mock(() => {});
	const event = { button, preventDefault: mock(() => {}), stopPropagation: mock(() => {}) };

	createImageSiteGuard(new URL("https://bradygoo.com/u/abc123.png"), () => trusted, ask)(event);

	expect(ask).toHaveBeenCalledTimes(asks ? 1 : 0);
	expect(event.preventDefault).toHaveBeenCalledTimes(asks ? 1 : 0);
});

test("guards the link before its image has loaded", async () => {
	const originalImage = globalThis.Image;
	globalThis.Image = class {
		classList = { add() {} };
		style = {};
		addEventListener() {}
	} as never;
	const config = { imagesOnHover: { value: false }, siteTrust: { isTrusted: () => false, trust: async () => {} } };
	const events: string[] = [];
	const messageElement = { addEventListener: (type: string) => events.push(type) };

	try {
		const url = handler.parseUrl(new URL("https://bradygoo.com/u/abc123.png"));
		await new ImageChatAttachmentHandler({} as never, config as never).handle({ url, messageElement } as never);
	} finally {
		globalThis.Image = originalImage;
	}

	expect(events).toEqual(["click", "auxclick"]);
});

test.each([
	["bradygoo.com", "bradygoo.com"],
	["  BradyGoo.com/u/abc123.png ", "bradygoo.com"],
	["https://i.example.co.uk/a?b=c", "i.example.co.uk"],
	["www.imgur.com", "imgur.com"],
	["localhost", undefined],
	["192.168.0.1", undefined],
	["ftp://example.com", undefined],
	["not a site", undefined],
	["", undefined],
])("reads the trusted site %p as %p", (input, site) => {
	expect(parseImageSite(input)).toBe(site as string);
});

test("keeps only a list of host names as trusted image sites", () => {
	expect(sanitizeGlobalSettings({ trustedImageSites: ["bradygoo.com"] })).toEqual({
		trustedImageSites: ["bradygoo.com"],
	});
	expect(sanitizeGlobalSettings({ trustedImageSites: "bradygoo.com" })).toEqual({});
	expect(sanitizeGlobalSettings({ trustedImageSites: [1] })).toEqual({});
});
