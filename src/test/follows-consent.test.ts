import { afterEach, expect, test } from "bun:test";
import { GLOBAL_DEFAULT_SETTINGS, sanitizeGlobalSettings } from "$shared/settings/global-settings.constants.ts";
import { CredentialVault } from "$shared/worker/credentials/credential.vault.ts";
import { isActionAllowedFrom } from "$shared/worker/enhancer-account/account-access.ts";
import { UpdateGlobalSettingsHandler } from "$shared/worker/settings/global-settings.handler.ts";
import { OpenFollowsConsentHandler } from "$shared/worker/settings/open-follows-consent.handler.ts";
import type { GlobalSettings } from "$types/shared/settings/global-settings.types.ts";

const EXTENSION = "chrome-extension://abc/";
const TWITCH_PAGE = "https://www.twitch.tv/somechannel";
const KICK_PAGE = "https://kick.com/somechannel";
const originalChrome = (globalThis as any).chrome;
const logger = { debug() {}, info() {}, warn() {}, error() {} } as never;

afterEach(() => {
	(globalThis as any).chrome = originalChrome;
});

function memoryStore() {
	const grants = new Map<string, any>();
	const credentials = new Map<string, any>();
	let key: CryptoKey | undefined;
	return {
		grants,
		getCredential: async (platform: string) => credentials.get(platform),
		putCredential: async (credential: any) => void credentials.set(credential.platform, credential),
		deleteCredential: async (platform: string) => void credentials.delete(platform),
		getGrants: async () => [...grants.values()],
		putGrant: async (grant: any) => void grants.set(grant.scope, grant),
		deleteGrant: async (scope: string) => void grants.delete(scope),
		getKey: async () => key,
		putKey: async (value: CryptoKey) => {
			key = value;
		},
	};
}

function setupSettings() {
	(globalThis as any).chrome = {
		runtime: { sendMessage: async () => {} },
		tabs: { query: async () => [], sendMessage: async () => {} },
	};
	let stored: GlobalSettings = { ...GLOBAL_DEFAULT_SETTINGS };
	const database = {
		getGlobalSettings: async () => stored,
		updateGlobalSettings: async (changes: Partial<GlobalSettings>) =>
			(stored = { ...stored, ...sanitizeGlobalSettings(changes) }),
	};
	const store = memoryStore();
	const vault = new CredentialVault(store as never);
	const handler = new UpdateGlobalSettingsHandler(logger, database as never, vault, async () => {});
	return { handler, store, vault };
}

test("Twitch and Kick pages cannot turn on follow sharing, only ask for the consent window", () => {
	const enable = { settings: { crossPlatformFollowsSyncEnabled: true } };
	for (const page of [TWITCH_PAGE, KICK_PAGE]) {
		expect(isActionAllowedFrom("updateGlobalSettings", page, EXTENSION, enable)).toBe(false);
		expect(isActionAllowedFrom("updateGlobalSettings", page, EXTENSION, { settings: { followsSort: "live" } })).toBe(
			true,
		);
		expect(isActionAllowedFrom("openFollowsConsent", page, EXTENSION, {})).toBe(true);
	}
	expect(isActionAllowedFrom("updateGlobalSettings", undefined, EXTENSION, enable)).toBe(false);
});

test("the consent page turns on follow sharing and grants the Kick login", async () => {
	const { handler, store, vault } = setupSettings();
	expect(await vault.save("kick", "dummy-kick-session")).toBe("not-granted");

	const enable = { settings: { crossPlatformFollowsSyncEnabled: true } };
	expect(isActionAllowedFrom("updateGlobalSettings", `${EXTENSION}consent.html`, EXTENSION, enable)).toBe(true);
	const result = await handler.handle(enable);

	expect(result.crossPlatformFollowsSyncEnabled).toBe(true);
	expect([...store.grants.keys()]).toEqual(["kick:follows"]);
	expect(await vault.save("kick", "dummy-kick-session")).toBe("saved");
});

test("a Twitch page can still turn follow sharing off", async () => {
	const { handler, store } = setupSettings();
	await handler.handle({ settings: { crossPlatformFollowsSyncEnabled: true } });

	const disable = { settings: { crossPlatformFollowsSyncEnabled: false } };
	expect(isActionAllowedFrom("updateGlobalSettings", TWITCH_PAGE, EXTENSION, disable)).toBe(true);
	const result = await handler.handle(disable);

	expect(result.crossPlatformFollowsSyncEnabled).toBe(false);
	expect(store.grants.size).toBe(0);
});

test("the consent window opens once as an extension popup and is focused on the next request", async () => {
	const created: chrome.windows.CreateData[] = [];
	const focused: number[] = [];
	let open = true;
	(globalThis as any).chrome = {
		runtime: { getURL: (path: string) => `${EXTENSION}${path}` },
		windows: {
			create: async (data: chrome.windows.CreateData) => {
				created.push(data);
				return { id: 41 };
			},
			update: async (id: number) => {
				if (!open) throw new Error("No window with id");
				focused.push(id);
				return { id };
			},
		},
	};
	const handler = new OpenFollowsConsentHandler(logger);

	await handler.handle();
	await handler.handle();
	open = false;
	await handler.handle();

	expect(created).toHaveLength(2);
	expect(created[0]).toMatchObject({ type: "popup", url: `${EXTENSION}consent.html` });
	expect(focused).toEqual([41]);
});
