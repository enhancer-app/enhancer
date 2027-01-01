const CHANNEL_LOGIN = /^[a-z0-9_-]{1,64}$/i;

export function isChannelLogin(value: unknown): value is string {
	return typeof value === "string" && CHANNEL_LOGIN.test(value);
}
