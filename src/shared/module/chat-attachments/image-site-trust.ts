/** Trusted until the viewer removes them. A site also covers its subdomains. */
export const DEFAULT_TRUSTED_IMAGE_SITES: readonly string[] = [
	"imgur.com",
	"giphy.com",
	"tenor.com",
	"discordapp.com",
	"discordapp.net",
	"catbox.moe",
	"imageshack.com",
	"prnt.sc",
	"prntscr.com",
	"nuuls.com",
	"kappa.lol",
	"files.igor.ovh",
];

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
	return /^(?:[a-z0-9-]+\.)+[a-z][a-z0-9-]+$/.test(hostname) ? hostname.replace(/^www\.(?=.+\.)/, "") : undefined;
}

export function isTrustedImageHost(host: string, trustedSites: readonly string[]): boolean {
	return trustedSites.some((site) => host === site || host.endsWith(`.${site}`));
}

type LinkClick = Pick<MouseEvent, "button" | "preventDefault" | "stopPropagation">;

export function createImageSiteGuard(
	url: URL,
	isTrusted: ImageSiteTrust["isTrusted"],
	ask: () => void,
): (event: LinkClick) => void {
	return (event) => {
		// auxclick also fires for the right button, which only opens the browser's menu.
		if (event.button > 1 || isTrusted(url.host)) return;
		event.preventDefault();
		event.stopPropagation();
		ask();
	};
}
