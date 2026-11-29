import { OnboardingOpenButton } from "$shared/components/onboarding/onboarding-notice.component.tsx";
import type { OnboardingNotifier } from "$shared/onboarding/onboarding.notifier.ts";
import type { SettingDefinition } from "$types/shared/components/settings.component.types.ts";

export function createOnboardingSettings<T>(categoryId: string, notifier: OnboardingNotifier): SettingDefinition<T>[] {
	return [
		{
			id: "onboardingOpenTour",
			title: "Welcome tour",
			description: "Walks through the features that are off by default and lets you turn them on.",
			type: "text",
			categoryId,
			section: "Updates",
			tags: ["Onboarding", "Tour", "Welcome"],
			content: () => <OnboardingOpenButton notifier={notifier} />,
		},
	];
}
