import { afterEach, expect, test } from "bun:test";
import { KICK_DEFAULT_SETTINGS } from "$kick/kick.constants.ts";
import { SettingsDatabase } from "$shared/worker/settings/settings.database.ts";
import { TWITCH_DEFAULT_SETTINGS } from "$twitch/twitch.constants.ts";
import type { TwitchSettings } from "$types/platforms/twitch/twitch.settings.types.ts";
import type { PlatformSettings } from "$types/shared/worker/settings-worker.types.ts";
import type { PlatformType } from "$types/shared/worker/worker.types.ts";

const originalChrome = globalThis.chrome;
const originalEnvironment = (globalThis as typeof globalThis & { __environment__?: string }).__environment__;

afterEach(() => {
	Object.defineProperty(globalThis, "chrome", { configurable: true, writable: true, value: originalChrome });
	Object.defineProperty(globalThis, "__environment__", { configurable: true, value: originalEnvironment });
});

function setupExtensionStorage(values = new Map<string, unknown>(), options: { failWrites?: boolean } = {}) {
	Object.defineProperty(globalThis, "__environment__", { configurable: true, value: "test" });
	Object.defineProperty(globalThis, "chrome", {
		configurable: true,
		writable: true,
		value: {
			storage: {
				local: {
					get: async (key: string) => ({ [key]: values.get(key) }),
					set: async (entries: Record<string, unknown>) => {
						if (options.failWrites) throw new Error("QUOTA_BYTES quota exceeded");
						for (const [key, value] of Object.entries(entries)) values.set(key, value);
					},
				},
			},
		},
	});
	return values;
}

function createDatabase(twitchDefaults: PlatformSettings = TWITCH_DEFAULT_SETTINGS) {
	return new SettingsDatabase(
		new Map<PlatformType, PlatformSettings>([
			["twitch", twitchDefaults],
			["kick", KICK_DEFAULT_SETTINGS],
		]),
	);
}

test("keeps settings in extension storage after a worker restart", async () => {
	const values = setupExtensionStorage();

	const firstDatabase = createDatabase();
	await firstDatabase.initialize();
	const initialSettings = await firstDatabase.getSettings<TwitchSettings>("twitch");
	expect(values.has("enhancer.settings.twitch")).toBe(false);
	await firstDatabase.updateSettings("twitch", { ...initialSettings, pinnedStreamers: ["streamer-1"] });

	const secondDatabase = createDatabase();
	await secondDatabase.initialize();
	const settingsAfterRestart = await secondDatabase.getSettings<TwitchSettings>("twitch");

	expect(settingsAfterRestart.pinnedStreamers).toEqual(["streamer-1"]);
});

test("fills settings added in a newer version without overwriting stored choices", async () => {
	setupExtensionStorage(new Map([["enhancer.settings.twitch", { existing: "user-choice" }]]));
	const database = createDatabase({ existing: "default", addedLater: true } as unknown as PlatformSettings);
	await database.initialize();

	const settings = await database.getSettings("twitch");

	expect(settings as unknown).toEqual({ existing: "user-choice", addedLater: true });
});

test("keeps performance patches opt-in and independent across platforms after restart", async () => {
	setupExtensionStorage();
	const database = createDatabase();
	await database.initialize();
	expect((await database.getSettings("twitch")).performancePatchesEnabled).toBe(false);
	await database.patchSettings("twitch", { performancePatchesEnabled: true });

	const restarted = createDatabase();
	await restarted.initialize();
	expect((await restarted.getSettings("twitch")).performancePatchesEnabled).toBe(true);
	expect((await restarted.getSettings("kick")).performancePatchesEnabled).toBe(false);
	expect(await restarted.getGlobalSettings()).not.toHaveProperty("performancePatchesEnabled");
});

test("ignores a corrupted stored value and falls back to defaults", async () => {
	setupExtensionStorage(new Map([["enhancer.settings.twitch", ["not", "settings"]]]));
	const database = createDatabase({ existing: "default" } as unknown as PlatformSettings);
	await database.initialize();

	expect((await database.getSettings("twitch")) as unknown).toEqual({ existing: "default" });
});

test("reports a failed save and keeps serving the last persisted settings", async () => {
	setupExtensionStorage(new Map([["enhancer.settings.twitch", { existing: "saved" }]]), { failWrites: true });
	const database = createDatabase({ existing: "default" } as unknown as PlatformSettings);
	await database.initialize();
	await database.getSettings("twitch");

	await expect(
		database.updateSettings("twitch", { existing: "unsaved" } as unknown as PlatformSettings),
	).rejects.toThrow("Failed to persist settings for platform: twitch");
	expect((await database.getSettings("twitch")) as unknown).toEqual({ existing: "saved" });
});

test("carries the existing Twitch pinning toggle over to global settings once", async () => {
	setupExtensionStorage(
		new Map<string, unknown>([
			["enhancer.settings.twitch", { ...TWITCH_DEFAULT_SETTINGS, pinnedStreamersEnabled: false }],
		]),
	);

	const database = createDatabase();
	await database.initialize();
	expect((await database.getGlobalSettings()).pinnedStreamersEnabled).toBe(false);

	await database.updateGlobalSettings({ pinnedStreamersEnabled: true });
	const restarted = createDatabase();
	await restarted.initialize();
	expect((await restarted.getGlobalSettings()).pinnedStreamersEnabled).toBe(true);
});

test("ignores unknown keys and invalid values in global settings updates", async () => {
	setupExtensionStorage();
	const database = createDatabase();
	await database.initialize();

	const settings = await database.updateGlobalSettings({
		followsSort: "viewers-asc",
		followsHomeEnabled: "yes",
		unknown: true,
	} as never);

	expect(settings.followsSort).toBe("viewers-asc");
	expect(settings.followsHomeEnabled).toBe(false);
	expect("unknown" in settings).toBe(false);
});

test("keeps both platform changes saved at the same time", async () => {
	setupExtensionStorage();
	const database = createDatabase({ first: "default", second: "default" } as unknown as PlatformSettings);
	await database.initialize();

	await Promise.all([
		database.patchSettings("twitch", { first: "changed" } as unknown as Partial<PlatformSettings>),
		database.patchSettings("twitch", { second: "changed" } as unknown as Partial<PlatformSettings>),
	]);
	const restarted = createDatabase({ first: "default", second: "default" } as unknown as PlatformSettings);
	await restarted.initialize();

	expect((await restarted.getSettings("twitch")) as unknown).toEqual({ first: "changed", second: "changed" });
});

test("keeps both global changes saved at the same time", async () => {
	setupExtensionStorage();
	const database = createDatabase();
	await database.initialize();

	await Promise.all([
		database.updateGlobalSettings({ followsHomeEnabled: true }),
		database.updateGlobalSettings({ pinnedStreamersEnabled: false }),
	]);
	const restarted = createDatabase();
	await restarted.initialize();
	const settings = await restarted.getGlobalSettings();

	expect(settings.followsHomeEnabled).toBe(true);
	expect(settings.pinnedStreamersEnabled).toBe(false);
});

test("fills missing keys with defaults when replacing all settings", async () => {
	const values = setupExtensionStorage();
	const database = createDatabase({ existing: "default", addedLater: true } as unknown as PlatformSettings);
	await database.initialize();

	const settings = await database.updateSettings("twitch", { existing: "imported" } as unknown as PlatformSettings);

	expect(settings as unknown).toEqual({ existing: "imported", addedLater: true });
	expect(values.get("enhancer.settings.twitch")).toEqual({ existing: "imported", addedLater: true });
});
