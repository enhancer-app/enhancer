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
