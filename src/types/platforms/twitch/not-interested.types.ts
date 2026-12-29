export type RecommendedChannel = {
	id: string;
	login: string;
	displayName: string;
	trackingId: string;
};

export type DismissalNotice = {
	kind: "hidden" | "saveFailed" | "undoFailed";
	channel: RecommendedChannel;
	onUndo?: () => void;
};

export type ChannelDismissalDependencies = {
	/** Returns the ID of the saved feedback, or null when Twitch did not save it. */
	save: (channel: RecommendedChannel) => Promise<string | null>;
	remove: (feedbackId: string) => Promise<boolean>;
	setHidden: (login: string, hidden: boolean) => void;
	refresh: () => void;
	/** Shows a notice in place of the previous one and returns a function that closes it. */
	notify: (notice: DismissalNotice) => () => void;
};
