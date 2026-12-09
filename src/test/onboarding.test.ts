import { expect, test } from "bun:test";
import { OnboardingNotifier } from "$shared/onboarding/onboarding.notifier.ts";
import { GLOBAL_DEFAULT_SETTINGS } from "$shared/settings/global-settings.constants.ts";
import type SettingsCache from "$shared/settings/settings.service.ts";
import { openWelcomeOnFirstInstall, WELCOME_STORAGE_KEY } from "$shared/worker/onboarding/onboarding.ts";
import type WorkerService from "$shared/worker/worker.service.ts";
import type { GlobalSettings } from "$types/shared/settings/global-settings.types.ts";
import type { OnboardingStorageArea } from "$types/shared/worker/onboarding.types.ts";
import { createNanoEvents } from "nanoevents";

const memoryArea = (initial: Record<string, unknown> = {}, events: string[] = [], name = "area") => {
	const data = { ...initial };
	const area: OnboardingStorageArea = {
		get: async (key) => (key in data ? { [key]: data[key] } : {}),
		set: async (items) => {
			events.push(`${name}.set`);
			Object.assign(data, items);
		},
	};
	return { area, data };
};

const failingArea: OnboardingStorageArea = {
	get: () => Promise.reject(new Error("sync disabled")),
	set: () => Promise.reject(new Error("sync disabled")),
};

const setup = (sync = memoryArea(), local = memoryArea()) => {
	const events: string[] = [];
	return {
		events,
		deps: {
			sync: sync.area,
			local: local.area,
			openWelcomePage: async () => events.push("open"),
			version: "5.4.0",
			now: () => 1000,
		},
	};
};

test("a fresh install opens the welcome page once and records it in both storage areas first", async () => {
	const events: string[] = [];
	const sync = memoryArea({}, events, "sync");
	const local = memoryArea({}, events, "local");
	const deps = { ...setup(sync, local).deps, openWelcomePage: async () => events.push("open") };

	expect(await openWelcomeOnFirstInstall("install", deps)).toBe(true);
	expect(events).toEqual(["sync.set", "local.set", "open"]);
	expect(sync.data[WELCOME_STORAGE_KEY]).toEqual({ shownAt: 1000, version: "5.4.0" });
	expect(local.data[WELCOME_STORAGE_KEY]).toEqual({ shownAt: 1000, version: "5.4.0" });

	expect(await openWelcomeOnFirstInstall("install", deps)).toBe(false);
	expect(events.filter((event) => event === "open")).toHaveLength(1);
});

test("updates and browser updates never open the welcome page", async () => {
	for (const reason of ["update", "chrome_update", "shared_module_update"]) {
		const { deps, events } = setup();
		expect(await openWelcomeOnFirstInstall(reason, deps)).toBe(false);
		expect(events).toEqual([]);
	}
});

test("a reinstall in a synced profile does not open the welcome page again", async () => {
	const { deps, events } = setup(memoryArea({ [WELCOME_STORAGE_KEY]: { shownAt: 1, version: "5.3.0" } }));
	expect(await openWelcomeOnFirstInstall("install", deps)).toBe(false);
	expect(events).toEqual([]);
});

test("the welcome page still opens and is recorded locally when sync storage fails", async () => {
	const local = memoryArea();
	const { deps, events } = setup(undefined, local);
	expect(await openWelcomeOnFirstInstall("install", { ...deps, sync: failingArea })).toBe(true);
	expect(events).toEqual(["open"]);
	expect(local.data[WELCOME_STORAGE_KEY]).toEqual({ shownAt: 1000, version: "5.4.0" });
});

function setupNotifier(initial: Partial<GlobalSettings> = {}) {
	let global: GlobalSettings = { ...GLOBAL_DEFAULT_SETTINGS, ...initial };
	const requests: string[] = [];
	const workerService = {
		send: async (action: string) => {
			requests.push(action);
			return { success: true };
		},
	} as unknown as WorkerService;
	const settingsCache = {
		getGlobal: () => global,
		updateGlobal: async (changes: Partial<GlobalSettings>) => {
			global = { ...global, ...changes };
		},
	} as unknown as SettingsCache<any>;
	const emitter = createNanoEvents();
	const notifier = OnboardingNotifier.for(workerService, settingsCache, emitter);
	const setGlobal = (changes: Partial<GlobalSettings>) => {
		global = { ...global, ...changes };
		emitter.emit("extension:settings-refresh");
	};
	return { notifier, requests, global: () => global, setGlobal };
}

test("the tour notice shows until it is dismissed", async () => {
	const { notifier, requests, global } = setupNotifier();
	expect(notifier.notice.value).toBe(true);

	await notifier.dismiss();
	expect(global().onboardingNoticeSeen).toBe(true);
	expect(notifier.notice.value).toBe(false);
	expect(requests).toEqual([]);
});

test("starting the tour opens the welcome page and hides the notice for good", async () => {
	const { notifier, requests, global } = setupNotifier();
	await notifier.openTour();
	expect(requests).toEqual(["openWelcomePage"]);
	expect(global().onboardingNoticeSeen).toBe(true);
	expect(notifier.notice.value).toBe(false);
});

test("finishing the tour in another tab hides the notice", () => {
	const { notifier, setGlobal } = setupNotifier();
	setGlobal({ onboardingNoticeSeen: true });
	expect(notifier.notice.value).toBe(false);
});

test("users who already saw the tour get no notice", () => {
	const { notifier } = setupNotifier({ onboardingNoticeSeen: true });
	expect(notifier.notice.value).toBe(false);
});
