/** Small sites with uploads from anyone. Opening one shows it the viewer's IP address, so Enhancer asks first. */
export const CONFIRMED_IMAGE_SITES: readonly string[] = ["bradygoo.com"];

export type ImageSiteTrust = {
	isTrusted: (host: string) => boolean;
	trust: (host: string) => Promise<void>;
};

export function isTrustedImageSites(value: unknown): value is string[] {
	return Array.isArray(value) && value.every((host) => typeof host === "string");
}

/** Accepts a host name or a pasted link and returns the host, or undefined when it is not a public site. */
export function parseImageSite(input: string): string | undefined {
	const text = input.trim();
	const link = /^https?:\/\//i.test(text) ? text : `https://${text}`;
	if (!URL.canParse(link)) return undefined;
	const { hostname } = new URL(link);
	return /^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]+$/.test(hostname) ? hostname : undefined;
}

export function needsImageSiteConfirmation(url: URL, isTrusted: ImageSiteTrust["isTrusted"]): boolean {
	return CONFIRMED_IMAGE_SITES.includes(url.host) && !isTrusted(url.host);
}

type LinkClick = Pick<MouseEvent, "button" | "preventDefault" | "stopPropagation">;

export function createImageSiteGuard(
	url: URL,
	isTrusted: ImageSiteTrust["isTrusted"],
	ask: () => void,
): (event: LinkClick) => void {
	return (event) => {
		// auxclick also fires for the right button, which only opens the browser's menu.
		if (event.button > 1 || !needsImageSiteConfirmation(url, isTrusted)) return;
		event.preventDefault();
		event.stopPropagation();
		ask();
	};
}
