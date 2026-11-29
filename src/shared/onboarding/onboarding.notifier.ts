import type SettingsCache from "$shared/settings/settings.service.ts";
import type WorkerService from "$shared/worker/worker.service.ts";
import type { CommonEvents } from "$types/platforms/common.events.ts";
import type { PlatformSettings } from "$types/shared/worker/settings-worker.types.ts";
import { type Signal, signal } from "@preact/signals";
import type { Emitter } from "nanoevents";

const notifiers = new WeakMap<WorkerService, OnboardingNotifier>();

export class OnboardingNotifier {
	readonly notice: Signal<boolean> = signal(false);

	constructor(
		private readonly workerService: WorkerService,
		private readonly settingsCache: SettingsCache<PlatformSettings>,
		emitter: Emitter<CommonEvents>,
	) {
		emitter.on("extension:settings-refresh", () => this.refresh());
		this.refresh();
	}

	static for(
		workerService: WorkerService,
		settingsCache: SettingsCache<any>,
		emitter: Emitter<any>,
	): OnboardingNotifier {
		let notifier = notifiers.get(workerService);
		if (!notifier) {
			notifier = new OnboardingNotifier(workerService, settingsCache, emitter);
			notifiers.set(workerService, notifier);
		}
		return notifier;
	}

	async openTour(): Promise<void> {
		await Promise.allSettled([this.workerService.send("openWelcomePage", {}), this.dismiss()]);
	}

	async dismiss(): Promise<void> {
		await this.settingsCache.updateGlobal({ onboardingNoticeSeen: true });
		this.refresh();
	}

	private refresh(): void {
		try {
			this.notice.value = !this.settingsCache.getGlobal().onboardingNoticeSeen;
		} catch {
			this.notice.value = false;
		}
	}
}
