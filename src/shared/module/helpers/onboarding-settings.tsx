import { OnboardingOpenButton } from "$shared/components/onboarding/onboarding-notice.component.tsx";
import { t } from "$shared/i18n/i18n.ts";
import { SETTING_SECTION } from "$shared/module/helpers/common-setting-definitions.ts";
import type { OnboardingNotifier } from "$shared/onboarding/onboarding.notifier.ts";
import type { SettingDefinition } from "$types/shared/components/settings.component.types.ts";

export function createOnboardingSettings<T>(categoryId: string, notifier: OnboardingNotifier): SettingDefinition<T>[] {
	return [
		{
			id: "onboardingOpenTour",
			title: t("settings.welcomeTour.title"),
			description: t("settings.welcomeTour.description"),
			type: "text",
			categoryId,
			section: t(SETTING_SECTION.UPDATES),
			tags: ["Onboarding", "Tour", "Welcome"],
			content: () => <OnboardingOpenButton notifier={notifier} />,
		},
	];
}
