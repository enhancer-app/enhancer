import type { SidebarChannelUser } from "$types/platforms/twitch/twitch.api.types.ts";
import type {
	FollowedSectionData,
	FollowedSectionOfflineChannelData,
	FollowedSectionStreamData,
} from "$types/platforms/twitch/twitch.utils.types.ts";

const REFRESH_INTERVAL_MS = 60_000;

/** Adds pinned channels that Twitch leaves out of the followed section, such as channels the user does not follow. */
export class MissingPins {
	private streams: FollowedSectionStreamData[] = [];
	private offlineChannels: FollowedSectionOfflineChannelData[] = [];
	private readonly added = new WeakSet<object>();
	private attemptedAt = 0;
	private loading = false;

	constructor(private readonly loadChannels: (logins: string[]) => Promise<SidebarChannelUser[]>) {}

	apply(section: FollowedSectionData, pins: ReadonlySet<string>): void {
		this.removeAdded(section);
		const native = this.getLogins(section);
		const isMissing = ({ user }: { user: { login: string } }) => pins.has(user.login) && !native.has(user.login);
		section.streams = [...section.streams, ...this.streams.filter(isMissing)];
		section.offlineChannels = [...section.offlineChannels, ...this.offlineChannels.filter(isMissing)];
	}

	isRefreshDue(): boolean {
		return !this.loading && Date.now() - this.attemptedAt >= REFRESH_INTERVAL_MS;
	}

	invalidate(): void {
		this.attemptedAt = 0;
	}

	/** Returns whether the section has to render again. */
	async refresh(section: FollowedSectionData, pins: ReadonlySet<string>): Promise<boolean> {
		this.attemptedAt = Date.now();
		const native = this.getLogins(section);
		const missing = [...pins].filter((login) => !native.has(login));
		this.loading = true;
		try {
			const channels = missing.length > 0 ? await this.loadChannels(missing) : [];
			const hadChannels = this.streams.length + this.offlineChannels.length > 0;
			this.streams = channels.filter((channel) => channel.stream).map(createStream);
			this.offlineChannels = channels.filter((channel) => !channel.stream).map(createOfflineChannel);
			for (const item of [...this.streams, ...this.offlineChannels]) this.added.add(item);
			return hadChannels || channels.length > 0;
		} finally {
			this.loading = false;
		}
	}

	private removeAdded(section: FollowedSectionData): void {
		section.streams = section.streams.filter((item) => !this.added.has(item));
		section.offlineChannels = section.offlineChannels.filter((item) => !this.added.has(item));
	}

	private getLogins(section: FollowedSectionData): Set<string> {
		const items = [...section.streams, ...section.offlineChannels].filter((item) => !this.added.has(item));
		return new Set(items.map((item) => String(item.user.login ?? "").toLowerCase()));
	}
}

// Without a section ID, Twitch neither counts the row as a followed channel nor loads its sponsorships.
function createStream({ stream, ...user }: SidebarChannelUser): FollowedSectionStreamData {
	return {
		modelTrackingID: "",
		promotionsCampaignID: "",
		socialCue: "",
		user,
		content: { ...stream!, broadcaster: user, hasHypeTrain: false, costreamDetails: null },
		channelLabel: "NONE",
		sectionId: "",
		costreamDetails: null,
		recommendationBadge: null,
	};
}

function createOfflineChannel({ stream: _, ...user }: SidebarChannelUser): FollowedSectionOfflineChannelData {
	return { modelTrackingID: "", user, sectionId: "" };
}
