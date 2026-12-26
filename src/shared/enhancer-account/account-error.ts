import { t } from "$shared/i18n/i18n.ts";
import type { TranslationKey } from "$types/shared/i18n/i18n.types.ts";

export const WORKER_ERRORS = new Map<string, TranslationKey>([
	["Browser identity API is unavailable", "account.error.identityUnavailable"],
	["Token exchange failed", "account.error.tokenExchange"],
	["ID token nonce mismatch", "account.error.nonceMismatch"],
	["API environment changed during login", "account.error.environmentChanged"],
	["Invalid authorization response", "account.error.invalidAuthorization"],
	["Authorization state mismatch", "account.error.stateMismatch"],
	["Authorization code is missing", "account.error.codeMissing"],
	["Invalid response", "account.error.invalidResponse"],
]);

export function accountErrorText(message: string): string {
	const key = WORKER_ERRORS.get(message);
	if (key) return t(key);
	const status = /^Request failed with status (\d+)$/.exec(message)?.[1];
	if (status) return t("account.error.requestStatus", { status });
	const reason = /^Token request failed: (.+)$/.exec(message)?.[1];
	if (reason) return t("account.error.tokenRequest", { reason });
	return message;
}
