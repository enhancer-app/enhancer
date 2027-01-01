import type { FollowedSectionStream, FollowedSectionUser } from "$types/platforms/twitch/twitch.utils.types.ts";

export type GQLResponse<T> = {
	data: T;
};

export type ChattersResponse = {
	channel: {
		chatters: {
			count: number;
		};
	};
};

export type UsersStatusResponse = {
	users: ({
		login: string;
		displayName: string;
		profileImageURL: string | null;
		stream: {
			viewersCount: number;
			title: string | null;
			createdAt: string;
			previewImageURL: string | null;
			game: { displayName: string } | null;
		} | null;
		lastBroadcast: { startedAt: string | null } | null;
	} | null)[];
};

export type CurrentUserFollowsResponse = {
	currentUser: {
		follows: {
			edges: {
				cursor: string;
				node: {
					id: string;
					login: string;
					displayName: string;
					profileImageURL: string | null;
				} | null;
			}[];
			pageInfo: { hasNextPage: boolean };
		} | null;
	} | null;
};

export type VideoCreatedAtResponse = {
	video: {
		createdAt: string | null;
	} | null;
};

export type UsersByIdsResponse = {
	users: ({ id: string; login: string } | null)[] | null;
};

export type SidebarChannelUser = FollowedSectionUser & {
	stream: Omit<FollowedSectionStream, "broadcaster" | "hasHypeTrain" | "costreamDetails"> | null;
};

export type SidebarChannelsResponse = {
	users: (SidebarChannelUser | null)[] | null;
};

export type PinnedChannelUser = {
	login: string;
	displayName: string;
	profileImageURL: string | null;
	self: { follower: { followedAt: string } | null } | null;
	stream: {
		title: string | null;
		viewersCount: number;
		createdAt: string;
		previewImageURL: string | null;
		game: { displayName: string } | null;
	} | null;
	lastBroadcast: { startedAt: string | null } | null;
};

export type PinnedChannelsResponse = {
	users: (PinnedChannelUser | null)[] | null;
};

export type AddRecommendationFeedbackResponse = {
	addRecommendationFeedback: { recommendationFeedback: { id: string } | null } | null;
};

export type DeleteRecommendationFeedbackResponse = {
	deleteRecommendationFeedback: { feedbackID: string } | null;
};

type FollowMutationPayload = {
	follow?: { user?: { login?: string; displayName?: string } | null } | null;
	error?: unknown;
} | null;

export type FollowMutationResult = {
	data?: { followUser?: FollowMutationPayload; unfollowUser?: FollowMutationPayload } | null;
} | null;
