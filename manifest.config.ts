import data from "./package.json" with { type: "json" };
import type { ExtensionBrowser, ExtensionChannel } from "./src/types/shared/extension.types";

export const CHANNELS = {
	stable: {
		name: "Enhancer",
		description:
			"Your Twitch and Kick follows in one place. Better chat, less stream delay, a chatters counter and more.",
		geckoId: "{09b8dba2-ae33-4bea-8bf1-d85e50691408}",
		chromeId: "knaodoefkjbgmmilogebghadhmnphjih",
	},
	canary: {
		name: "Enhancer Canary",
		description:
			"Try new Enhancer features for Twitch and Kick before they reach the stable release. Help us test what's coming next.",
		geckoId: "{e3cd2c48-15da-4b9f-b5a1-10f867857b5a}",
		chromeId: "lppdfejgfeffohjlllmkahfkoplnpmai",
	},
} satisfies Record<ExtensionChannel, { name: string; description: string; geckoId: string; chromeId: string }>;

// Public key only: pins unpacked development builds to fpakolililnggchpbledojdijcogodgb for the login redirect.
const DEVELOPMENT_KEY =
	"MIIBIjANBgkqhkiG9w0BAQEFAAOCAQ8AMIIBCgKCAQEApteFpShUwTMS6HyJFGUEj1NUiiOqy//kb+edGjrFXAR+5ClUJHOdLhmBS1xNcABEKDhyJkgAzp/OY3bnn6U2WLGEgxHPZztydqhCOdWLKsj3gBbToGp/85Be5OGT75ioSZbKOKfOcy52kvZBEvgNtq5f76Qy/wIS+y1yDd1WwRdNGx3izQlWk9syqR5moK5Evec2knYaZo9E6TqVE3HhIODY0AZZ0jTyvQE5ytcNQ3idxyyv5lGYuZsJfrMxNg5z2HwWi6baGrGyHBw/NcU2BNhNMWvmM2ZZ+kc1v5/kKGlCSqmzsAzUdbvrHmh5vSKpcZP0hLMGK5Dpldymtf/NPwIDAQAB";

export function getChannel(): ExtensionChannel {
	const channel = process.env.CHANNEL ?? "stable";
	if (channel !== "stable" && channel !== "canary") throw new Error(`Unknown CHANNEL "${channel}"`);
	return channel;
}

export function getVersion(channel: ExtensionChannel): string {
	if (channel === "stable") return data.version;
	const build = process.env.CANARY_BUILD ?? "0";
	if (!/^\d+$/.test(build) || Number(build) > 65535) throw new Error(`Invalid CANARY_BUILD "${build}"`);
	return `${data.version}.${Number(build)}`;
}

export function getManifest(
	isDevelopment: boolean,
	channel: ExtensionChannel = getChannel(),
	browser: ExtensionBrowser = "firefox",
) {
	let name = CHANNELS[channel].name;
	if (isDevelopment) name += " (development)";
	const version = getVersion(channel);
	const commit = process.env.CANARY_COMMIT?.slice(0, 7);
	return {
		manifest_version: 3,
		name,
		description: CHANNELS[channel].description,
		version,
		...(channel === "canary" && { version_name: `${version} Canary${commit ? ` (${commit})` : ""}` }),
		permissions: ["storage", "unlimitedStorage", "identity"],
		...(isDevelopment && { key: DEVELOPMENT_KEY }),
		action: {
			default_icon: {
				"16": "assets/enhancer/icon-16.png",
				"32": "assets/enhancer/icon-32.png",
			},
		},
		icons: {
			"16": "assets/enhancer/icon-16.png",
			"32": "assets/enhancer/icon-32.png",
			"48": "assets/enhancer/icon-48.png",
			"128": "assets/enhancer/icon-128.png",
		},
		content_scripts: [
			{
				matches: ["*://*.twitch.tv/*", "*://*.kick.com/*"],
				js: ["inject.js", "worker.bridge.js"],
				all_frames: true,
				run_at: "document_end",
			},
		],
		background: {
			...(browser === "firefox" && { scripts: ["worker.background.js"] }),
			service_worker: "worker.background.js",
			type: "module",
		},
		web_accessible_resources: [
			{
				matches: ["*://*.twitch.tv/*", "*://*.kick.com/*"],
				resources: [
					"index.js",
					"index.js.map",
					"home.html",
					"account.html",
					"inject.js.map",
					"chunks/*.js",
					"assets/enhancer/*.svg",
					"assets/enhancer/*.png",
					"assets/settings/*.svg",
					"assets/settings/*.png",
					"assets/modules/*.png",
					"assets/modules/*.svg",
					"assets/modules/*.ogg",
				],
			},
		],
		browser_specific_settings: {
			gecko: {
				id: CHANNELS[channel].geckoId,
				data_collection_permissions: {
					required: ["browsingActivity", "websiteContent"],
				},
			},
		},
	};
}
