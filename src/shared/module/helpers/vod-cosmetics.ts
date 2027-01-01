type CosmeticsSettings = {
	chatBadgesEnabled: boolean;
	chatNicknameCustomizationEnabled: boolean;
};

export function cosmeticsEnabled(settings: CosmeticsSettings) {
	return settings.chatBadgesEnabled || settings.chatNicknameCustomizationEnabled;
}

export function cosmeticsChanged(previous: CosmeticsSettings | undefined, current: CosmeticsSettings) {
	return (
		previous?.chatBadgesEnabled !== current.chatBadgesEnabled ||
		previous.chatNicknameCustomizationEnabled !== current.chatNicknameCustomizationEnabled
	);
}
