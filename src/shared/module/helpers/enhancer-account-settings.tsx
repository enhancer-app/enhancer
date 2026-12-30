import { EnhancerAccountFrame } from "$shared/components/enhancer-account/enhancer-account-frame.component.tsx";
import { EnhancerAccountIdentity } from "$shared/components/enhancer-account/enhancer-account-identity.component.tsx";
import { canUseDeveloperSettings } from "$shared/enhancer-environment.ts";
import { t } from "$shared/i18n/i18n.ts";
import { SETTING_SECTION } from "$shared/module/helpers/common-setting-definitions.ts";
import type WorkerService from "$shared/worker/worker.service.ts";
import type {
	SettingCategory,
	SettingDefinition,
	SettingsIdentityRenderer,
} from "$types/shared/components/settings.component.types.ts";
import type { PlatformType } from "$types/shared/platform.types.ts";
import type { GlobalSettings } from "$types/shared/settings/global-settings.types.ts";

export const ACCOUNT_CATEGORY_ID = "account";
export const DEVELOPER_CATEGORY_ID = "developer";

export function createAccountCategories(order: number): SettingCategory[] {
	return [{ id: ACCOUNT_CATEGORY_ID, title: t("settings.category.account"), order, hiddenInNav: true, bare: true }];
}

export function createAccountIdentity(
	workerService: WorkerService,
	platform: PlatformType,
): SettingsIdentityRenderer | undefined {
	return (props) => <EnhancerAccountIdentity {...props} workerService={workerService} platform={platform} />;
}

export function createAccountSettings<T>(platform: PlatformType, logoUrl: string): SettingDefinition<T>[] {
	return [
		{
			id: "enhancer-account",
			title: t("settings.account.title"),
			description: t("settings.account.description"),
			type: "text",
			categoryId: ACCOUNT_CATEGORY_ID,
			content: () => <EnhancerAccountFrame platform={platform} logoUrl={logoUrl} />,
			hideInfo: true,
		},
	];
}

export function createCosmeticsLink<T>(categoryId: string): SettingDefinition<T>[] {
	return [
		{
			id: "cosmeticsAccountLink",
			title: t("settings.chatStyleLink.title"),
			description: t("settings.chatStyleLink.description"),
			type: "action",
			categoryId,
			tags: ["nickname", "font", "glow", "badge", "cosmetics"],
			actionLabel: t("settings.chatStyleLink.openButton"),
			targetCategoryId: ACCOUNT_CATEGORY_ID,
		},
	];
}

export function createDeveloperCategories(order: number): SettingCategory<Partial<GlobalSettings>>[] {
	if (!canUseDeveloperSettings()) return [];
	return [
		{
			id: DEVELOPER_CATEGORY_ID,
			title: t("settings.category.developer"),
			order,
			placement: "utility",
			isVisible: (settings) => settings.developerSettingsEnabled === true,
		},
	];
}

export function createDeveloperSettings<T>(aboutCategoryId: string): SettingDefinition<T>[] {
	if (!canUseDeveloperSettings()) return [];
	const toggle = (categoryId: string, section?: string): SettingDefinition<T> => ({
		id: "developerSettingsEnabled",
		title: t("settings.developer.title"),
		description: t("settings.developer.description"),
		type: "toggle",
		categoryId,
		section,
		confirmOnEnable: true,
		confirmationTitle: t("settings.developer.confirmTitle"),
		confirmationMessage: t("settings.developer.confirmMessage"),
		confirmText: t("settings.developer.confirmButton"),
		confirmTone: "danger",
	});
	return [
		toggle(aboutCategoryId, t(SETTING_SECTION.ADVANCED)),
		toggle(DEVELOPER_CATEGORY_ID),
		{
			id: "apiEnvironment",
			title: t("settings.apiEnvironment.title"),
			description: t("settings.apiEnvironment.description"),
			hint: t("settings.apiEnvironment.hint"),
			type: "select",
			categoryId: DEVELOPER_CATEGORY_ID,
			dependsOn: { key: "developerSettingsEnabled" },
			options: [
				{ value: "production", label: t("settings.apiEnvironment.optionProduction") },
				{ value: "test", label: t("settings.apiEnvironment.optionTest") },
			],
		},
	];
}
