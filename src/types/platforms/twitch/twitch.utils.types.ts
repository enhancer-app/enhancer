import type gql from "graphql-tag";

export type PersistentPlayerComponent = {
	props: { content: { type: "live"; channelLogin: string } };
};

export type ChatControllerMessage = {
	id: string;
	type: number;
	message: string;
};

export type ChatControllerComponent = {
	pushMessage: (message: ChatControllerMessage) => void;
	props: {
		channelLogin: string;
		channelID: string;
		userLogin?: string;
		messageHandlerAPI: {
			handleMessage: (...messages: TwitchChatMessage[]) => unknown;
			addMessageHandler: (callback: (message: TwitchChatMessage) => void) => void;
			removeMessageHandler?: (callback: (message: TwitchChatMessage) => void) => void;
		};
	};
};

export type TwitchChatMessage = {
	badges: Record<string, string>;
	id: string;
	nonce: string;
	user: TwitchChatMessageUser;
	isVip: boolean | undefined;
	isFirstMsg: boolean | undefined;
	isHistorical: boolean | undefined;
	message: string;
	timestamp: number;
	type: number;
	createdAt: number;
};

export type TwitchChatMessageUser = {
	userID: string;
	userDisplayName: string;
	userLogin: string;
	color: string;
	isSubscriber: boolean;
};

export type MediaPlayerComponent = {
	props: {
		mediaPlayerInstance: MediaPlayerInstance;
		content: MediaPlayerContentType;
	};
};

export type MediaPlayerComponentNormalized = {
	mediaPlayerInstance: MediaPlayerInstanceBase;
	content: MediaPlayerContentType;
};

export type MediaPlayerContentType =
	| {
			channelLogin: string;
			type: "live";
	  }
	| { vodID: string; type: "vod" };

export type MediaPlayerInstance = MediaPlayerInstanceWrapper | MediaPlayerInstanceBase;

export type MediaPlayerInstanceBase = {
	core: {
		state: {
			liveLatency: number;
			ingestLatency?: number;
			liveLowLatency: boolean;
		};
		paused: boolean;
		renderSurface: { video: { element: () => HTMLVideoElement } };
	};
	seekTo: (time: number) => void;
	getPosition(): number;
};

export type MediaPlayerInstanceWrapper = {
	playerInstance: MediaPlayerInstanceBase;
};

export type FollowedSectionComponenet = {
	props: {
		collapsed: boolean;
		section: FollowedSectionData;
		sort: {
			setSortType: (type: string) => void;
			type: string;
		};
	};
	forceUpdate: () => void;
};

export type FollowedSectionData = {
	streams: FollowedSectionStreamData[];
	offlineChannels: FollowedSectionOfflineChannelData[];
};

export type FollowedSectionStreamData = {
	modelTrackingID: string;
	promotionsCampaignID: string;
	socialCue: string;
	user: FollowedSectionUser;
	content: FollowedSectionStream;
	channelLabel: string;
	sectionId: string;
	costreamDetails: unknown;
	recommendationBadge: unknown;
};

export type FollowedSectionOfflineChannelData = {
	modelTrackingID: string;
	user: FollowedSectionUser;
	sectionId: string;
};

export type FollowedSectionStream = {
	__typename: string;
	id: string;
	broadcaster: FollowedSectionUser;
	viewersCount: number;
	game: {
		__typename: string;
		id: string;
		slug: string;
		displayName: string;
		name: string;
	} | null;
	type: string;
	hasHypeTrain: boolean;
	costreamDetails: unknown;
};

export type FollowedSectionUser = {
	__typename: string;
	id: string;
	login: string;
	displayName: string;
	profileImageURL: string;
	primaryColorHex: string | null;
	broadcastSettings: {
		__typename: string;
		id: string;
		title: string;
	};
};

export type Chat = {
	props: {
		onSendMessage: (message: string) => void;
		channelID: string;
	};
};

export type TwitchChatCommand = {
	name: string;
	description: string;
	helpText: string;
	permissionLevel: number;
	handler: (song: string) => void;
	group?: string;
	commandArgs: {
		name: string;
		isRequired: boolean;
	}[];
};

export interface TwitchChatMessageComponent {
	channelLogin: string;
	channelID: string;
	message: {
		badges: Record<string, string>;
		id: string;
		message: string;
		user: {
			color: string;
			id: string;
			displayName: string;
			login: string;
		};
		nonce: string;
	};
}

export type ChatInputComponent = {
	state: {
		value: string;
	};
	componentRef: {
		props: {
			onChange: (event: { target: { value: string } }) => void;
		};
		focus: () => void;
	};
};

export type ChatSendMessageErrorCheck = {
	check: (message: string) => boolean;
	onMessageSent?: (message: string) => void;
};

export type ChatMessageSenderComponent = {
	props: {
		authToken?: string;
		emoteOnlyMode?: boolean;
		isCurrentUserModerator?: boolean;
		isCurrentUserVIP?: boolean;
		onSendMessage: (message: string, additionalMetadata?: unknown) => unknown;
		sendMessageErrorChecks?: Record<string, ChatSendMessageErrorCheck>;
	};
	disableChatConditions?: () => boolean;
};

export type ChatSentMessageTrackerComponent = {
	props: {
		registerSendMessageErrorCheck: unknown;
	};
	state: {
		lastSentMessage?: string;
		lastSentTimestamp?: number | null;
	};
};

export type ScrollableChatComponent = {
	props: {
		currentUserLogin: string;
		channelID: string;
		children: HTMLElement[];
		focusEscape: () => void;
		messageHash: TwitchChatMessage[];
		setPaused: (paused: boolean) => void;
	};
};

export type ChatScrollerComponent = {
	maybeScrollToBottom: () => void;
};

export type ChatInfoComponent = {
	props: {
		channelLogin: string;
		channelID: string;
		sharedChatDataByChannelID: Map<string, UserChatInfo>;
	};
};

export type UserCardComponent = {
	props: {
		channelID: string;
		channelLogin: string;
		targetLogin: string;
	};
};

export type UserChatInfo = {
	displayName: string;
	login: string;
	profileImageURL: string;
	status: "ACTIVE" | "LEFT";
	primaryColorHex: string;
};

export type CurrentLiveStatusComponent = {
	props: {
		autoplay: boolean;
		isPlaying: boolean;
		isOffline: boolean;
		forbidden: boolean;
		isLive: boolean;
		liveContentChannelLogin: string;
		isVideoAdShowing: boolean;
	};
};

export type VideoInfoComponent = {
	props: {
		content: LiveStreamData | VodStreamData;
	};
};

export type StreamType = "live" | "vod";

export interface BaseStreamData {
	type: StreamType;
	channelLogin: string;
	dvrVideoID: string;
}

export interface LiveStreamData extends BaseStreamData {
	type: "live";
}

export interface VodStreamData extends BaseStreamData {
	type: "vod";
	isDVR: boolean;
	videoOffset: number;
	vodID: string;
}

export type ChannelInfoComponent = {
	props: {
		channelLogin: string;
		channelName: string;
	};
};

export type ChannelInfoAlternativeComponent = {
	props: {
		channelID: string;
		channelLogin: string;
		displayName: string;
	};
};

export type ChannelInfo = {
	displayName: string;
	channelLogin: string;
	channelId?: string;
};

export type RootComponent = {
	value: {
		client: ApolloClient;
	};
};

export type ChatCommandStoreComponent = {
	value: ChatCommandStore;
};

export type ChatCommandStore = {
	addCommand: (command: TwitchChatCommand) => void;
	getCommands: () => string[];
};

export type ApolloClientFetchPolicy = "cache-first" | "network-only" | "no-cache" | "cache-only";

export type ApolloClient = {
	query: (params: {
		query: ReturnType<typeof gql>;
		variables?: Record<string, any>;
		fetchPolicy?: ApolloClientFetchPolicy;
	}) => Promise<Record<string, any>>;
	mutate: (params: {
		mutation: ReturnType<typeof gql>;
		variables?: Record<string, any>;
	}) => Promise<Record<string, any>>;
};

export type SidebarRecommendationComponent = {
	"data-test-selector"?: string;
	stream: {
		modelTrackingID: string | null;
		user: { id: string; login: string; displayName: string | null };
	};
};

export type SidebarSectionsContext = {
	value: { refetchSections: () => void };
};

interface StreamInfoGame {
	__typename: "Game";
	id: string;
	displayName: string;
}

interface StreamInfoBroadcastSettings {
	__typename: "BroadcastSettings";
	id: string;
	title: string;
}

interface StreamInfoStream {
	__typename: "Stream";
	id: string;
	viewersCount: number;
	game: StreamInfoGame;
}

interface StreamInfoGuestStarUser {
	__typename: "User";
	id: string;
	login: string;
	displayName: string;
	profileImageURL: string;
	primaryColorHex: string | null;
	description: string | null;
}

interface StreamInfoGuestStarGuest {
	__typename: "Collaborator";
	id: string;
	role: "MEMBER" | string;
	status: "ACTIVE" | string;
	user: StreamInfoGuestStarUser;
}

interface StreamInfoUser {
	__typename: "User";
	id: string;
	profileImageURL: string;
	login: string;
	displayName: string;
	profileURL: string;
	stream?: StreamInfoStream | null;
	broadcastSettings?: StreamInfoBroadcastSettings | null;
}

interface StreamInfoCostreamer extends StreamInfoUser {
	stream: StreamInfoStream;
	broadcastSettings: StreamInfoBroadcastSettings;
}

interface StreamInfoCostreamDetails {
	totalViewersCount: number;
	organizer: StreamInfoUser;
	costreamersCount: number;
	role: "ORGANIZER" | string;
	topCostreamers: StreamInfoCostreamer[];
}

export interface StreamInfoTwitchStreamData {
	channelLogin: string;
	channelID: string;
	displayName: string;
	profileImageURL: string;
	broadcastTitle: string;
	liveSince: string;
	viewCount: number;
	collabViewCount: number | null;
	guestStarGuests?: StreamInfoGuestStarGuest[];
	guestList?: StreamInfoGuestStarGuest[];
	guestStarSessionID: string | null;
	guestStarHostID: string | null;
	broadcastID: string;
	costreamViewCount: number | null;
	costreamDetails: StreamInfoCostreamDetails | null;
}
