export const ChattersQuery = `query GetChannelChattersCount($name: String!) {
        channel(name: $name) {
            chatters {
                count
            }
        }
    }`;

export const CurrentUserFollowsQuery = `query EnhancerCurrentUserFollows($first: Int, $after: Cursor) {
    currentUser {
        id
        follows(first: $first, after: $after) {
            edges {
                cursor
                node {
                    id
                    login
                    displayName
                    profileImageURL(width: 70)
                }
            }
            pageInfo {
                hasNextPage
            }
        }
    }
}`;

export const UsersByIdsQuery = `query EnhancerUsersByIds($ids: [ID!]) {
    users(ids: $ids) {
        id
        login
    }
}`;

// Twitch rejects more logins in one request.
export const LOGINS_PER_REQUEST = 100;

export const SidebarChannelsQuery = `query EnhancerSidebarChannels($logins: [String!]) {
    users(logins: $logins) {
        __typename
        id
        login
        displayName
        profileImageURL(width: 70)
        primaryColorHex
        broadcastSettings {
            __typename
            id
            title
        }
        stream {
            __typename
            id
            type
            viewersCount
            game {
                __typename
                id
                slug
                name
                displayName
            }
        }
    }
}`;

export const PinnedChannelsQuery = `query EnhancerPinnedChannels($logins: [String!]) {
    users(logins: $logins) {
        id
        login
        displayName
        profileImageURL(width: 70)
        self {
            follower {
                followedAt
            }
        }
        stream {
            id
            title
            viewersCount
            createdAt
            previewImageURL(width: 440, height: 248)
            game {
                id
                displayName
            }
        }
        lastBroadcast {
            id
            startedAt
        }
    }
}`;

export const VideoCreatedAtQuery = `query GetVideoCreatedAt($id: ID!) {
    video(id: $id) {
        createdAt
    }
}`;

export const AddRecommendationFeedbackMutation = `mutation EnhancerAddRecommendationFeedback($input: AddRecommendationFeedbackInput!) {
    addRecommendationFeedback(input: $input) {
        recommendationFeedback {
            id
        }
    }
}`;

export const DeleteRecommendationFeedbackMutation = `mutation EnhancerDeleteRecommendationFeedback($input: DeleteRecommendationFeedbackInput!) {
    deleteRecommendationFeedback(input: $input) {
        feedbackID
    }
}`;
