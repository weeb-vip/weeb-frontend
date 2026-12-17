import {graphql} from "../../../../gql";

export const getHomePageData = graphql(/* GraphQL */`
    query getHomePageData($limit: Int) {
        topRatedAnime(limit: $limit) {
            id
            anidbid
            thetvdbid
            slug
            titleEn
            titleJp
            imageUrl
            duration
            tags
            description
            episodeCount
            animeStatus
            imageUrl
            rating
            startDate
            ranking
            userAnime {
                id
                status
                score
                episodes
            }
        }
    }
`)

export const getSeasonalAnime = graphql(/* GraphQL */`
    query getSeasonalAnime($season: Season!, $limit: Int) {
        animeBySeasons(season: $season, limit: $limit) {
            id
            anidbid
            thetvdbid
            slug
            titleEn
            titleJp
            imageUrl
            duration
            tags
            description
            episodeCount
            animeStatus
            imageUrl
            rating
            startDate
            ranking
            userAnime {
                id
                status
                score
                episodes
            }
        }
    }
`)


export const getAnimeDetailsByID = graphql(/* GraphQL */`
    query getAnimeDetailsByID($id: ID!) {
        anime(id: $id) {
            id
            anidbid
            thetvdbid
            malId
            # The work this anime adapts, when known. Null for originals and for
            # sources MyAnimeList does not cover, which is most of the catalogue.
            sourceWork {
                id
                urlSlug
                titleEn
                titleJp
                type
            }
            slug
            titleEn
            titleJp
            titleRomaji
            titleKanji
            titleSynonyms
            description
            imageUrl
            tags
            studios
            animeStatus
            episodeCount
            seasonNumber
            episodes {
                id
                animeId
                episodeNumber
                titleEn
                titleJp
                synopsis
                airDate
                createdAt
                updatedAt
            }
            type
            relatedAnime {
                relation
                anime {
                    id
                    slug
                    titleEn
                    titleJp
                    imageUrl
                    type
                    startDate
                    animeStatus
                    seasonNumber
                }
            }
            duration
            rating
            startDate
            endDate
            broadcast
            source
            licensors
            ranking
            scheduleInfo {
                jpnTime
                subTime
                dubTime
                notes
                delayedTimetable
                subDelayedTimetable
                dubDelayedTimetable
            }
            streamingPlatforms {
                platform
                name
                url
            }
            createdAt
            updatedAt
            news {
                id
                title
                summary
                category
                sourceUrl
                sourceName
                publishedDate
                episodeNumber
                language
                references {
                    kind
                    title
                    url
                }
            }
            userAnime {
                id
                status
                score
                episodes
            }
        }
    }
`)

// Just the slug, for redirecting /show/<id> to /anime/<slug>. The redirect is
// on the hot path for every legacy URL Google still has indexed, so it must not
// drag in episodes, news and characters just to read one string.
export const getAnimeSlugByID = graphql(/* GraphQL */`
    query getAnimeSlugByID($id: ID!) {
        anime(id: $id) {
            id
            slug
        }
    }
`)

// Same selection set as getAnimeDetailsByID, resolved by slug instead of id.
// The duplication is deliberate -- this codebase uses no fragments, and the
// client-preset's fragment masking would force useFragment() through every
// consumer. queries.test.ts asserts the two stay identical, because the last
// hand-maintained copy of this selection set silently lost userAnime.episodes.
export const getAnimeDetailsBySlug = graphql(/* GraphQL */`
    query getAnimeDetailsBySlug($slug: String!) {
        animeBySlug(slug: $slug) {
            id
            anidbid
            thetvdbid
            malId
            # The work this anime adapts, when known. Null for originals and for
            # sources MyAnimeList does not cover, which is most of the catalogue.
            sourceWork {
                id
                urlSlug
                titleEn
                titleJp
                type
            }
            slug
            titleEn
            titleJp
            titleRomaji
            titleKanji
            titleSynonyms
            description
            imageUrl
            tags
            studios
            animeStatus
            episodeCount
            seasonNumber
            episodes {
                id
                animeId
                episodeNumber
                titleEn
                titleJp
                synopsis
                airDate
                createdAt
                updatedAt
            }
            type
            relatedAnime {
                relation
                anime {
                    id
                    slug
                    titleEn
                    titleJp
                    imageUrl
                    type
                    startDate
                    animeStatus
                    seasonNumber
                }
            }
            duration
            rating
            startDate
            endDate
            broadcast
            source
            licensors
            ranking
            scheduleInfo {
                jpnTime
                subTime
                dubTime
                notes
                delayedTimetable
                subDelayedTimetable
                dubDelayedTimetable
            }
            streamingPlatforms {
                platform
                name
                url
            }
            createdAt
            updatedAt
            news {
                id
                title
                summary
                category
                sourceUrl
                sourceName
                publishedDate
                episodeNumber
                language
                references {
                    kind
                    title
                    url
                }
            }
            userAnime {
                id
                status
                score
                episodes
            }
        }
    }
`)


// Just enough for /show/[id]/news — the full detail query drags in episodes,
// characters and userAnime that this page never renders.
// The source work behind /manga/<slug>: manga, light novel, novel, manhwa.
//
// adaptations is asked for in the same round trip rather than as a second query.
// It is the reason the page exists -- the other anime made from this work -- and
// it is usually empty, so a separate request would spend a round trip to learn
// there is nothing to show.
// The homepage's reading row: ongoing works, most widely read first.
//
// Only the fields a card draws, hover panel included: synopsis, chapter and
// volume counts and demographic fill it, as on the work browse shelves.
export const getCurrentlyPublishingWorks = graphql(/* GraphQL */`
    query getCurrentlyPublishingWorks($limit: Int) {
        currentlyPublishingWorks(limit: $limit) {
            id
            urlSlug
            titleEn
            titleJp
            type
            score
            publishedFrom
            synopsis
            chapters
            volumes
            demographic
        }
    }
`);

// The work browse shelves: three sorts in one round trip.
//
// Aliased rather than three requests, because /manga and /light-novels render
// all three at once and three sequential SSR fetches would put their latencies
// end to end on every page load.
//
// The selection set is repeated across the three aliases and again in
// getWorksByType below. That is the same deliberate duplication as the
// getAnimeDetails pair above -- this codebase uses no fragments, because the
// client-preset's masking would force useFragment() through every consumer --
// and queries.test.ts compares the two documents so the next divergence fails
// in CI rather than in a page that quietly stops drawing a field.
//
// Only what a card draws, hover panel included: synopsis, chapter and volume
// counts and demographic are what the panel shows, as an anime card shows its
// description, episode count and genres. Works carry no genres.
export const getWorksOverview = graphql(/* GraphQL */`
    query getWorksOverview($popular: WorksInput!, $rated: WorksInput!, $newest: WorksInput!) {
        popular: works(input: $popular) {
            total
            works {
                id
                urlSlug
                titleEn
                titleJp
                type
                status
                score
                members
                publishedFrom
                synopsis
                chapters
                volumes
                demographic
            }
        }
        rated: works(input: $rated) {
            total
            works {
                id
                urlSlug
                titleEn
                titleJp
                type
                status
                score
                members
                publishedFrom
                synopsis
                chapters
                volumes
                demographic
            }
        }
        newest: works(input: $newest) {
            total
            works {
                id
                urlSlug
                titleEn
                titleJp
                type
                status
                score
                members
                publishedFrom
                synopsis
                chapters
                volumes
                demographic
            }
        }
    }
`);

// One shelf in full, paged -- what "See all" opens.
export const getWorksByType = graphql(/* GraphQL */`
    query getWorksByType($input: WorksInput!) {
        works(input: $input) {
            total
            page
            perPage
            works {
                id
                urlSlug
                titleEn
                titleJp
                type
                status
                score
                members
                publishedFrom
                synopsis
                chapters
                volumes
                demographic
            }
        }
    }
`);

export const getWorkBySlug = graphql(/* GraphQL */`
    query getWorkBySlug($slug: String!) {
        workBySlug(slug: $slug) {
            id
            malId
            type
            urlSlug
            titleEn
            titleJp
            titleSynonyms
            synopsis
            imageUrl
            status
            volumes
            chapters
            publishedFrom
            publishedTo
            demographic
            serialization
            authors
            score
            ranking
            # The viewer's own row, resolved by list-service off the Work entity.
            # Null when signed out or not on their shelf, which is the same
            # answer and the same rendering.
            userWork {
                id
                status
                score
                chapters
                volumes
            }
            adaptations(limit: 24) {
                id
                slug
                titleEn
                titleJp
                imageUrl
                startDate
                rating
                animeStatus
                episodeCount
                tags
            }
            # Only whether the work has a cast, so the page can leave the
            # Characters section out entirely when it has none (most works, and
            # every work until the scraper's manga cast step has run). The cards
            # themselves load in the browser, as on the anime page.
            characterCount: characterPage(perPage: 1) {
                total
            }
        }
    }
`)

// One page of a work's cast, main characters first. Reached through
// workBySlug because anime-api has no work-by-id query; the slug is what the
// manga page has anyway. No voice actors: a manga has none, so staff is not
// asked for and the cards render without that line.
export const queryCharacterPageByWorkSlug = graphql(`
    query CharacterPageByWorkSlug($slug: String!, $page: Int, $perPage: Int, $role: CharacterRole) {
        workBySlug(slug: $slug) {
            id
            characterPage(page: $page, perPage: $perPage, role: $role) {
                total
                page
                perPage
                characters {
                    character {
                        id
                        name
                        role
                    }
                }
            }
        }
    }
`)

// A reader's shelf, by status. The reading counterpart of UserAnimes.
//
// `work` is resolved through federation (anime-api extends UserWork), so the
// title, cover and slug a card needs arrive in the same round trip rather than
// as a lookup per row -- there is no batch works-by-id query to make them from
// otherwise.
export const queryUserWorks = graphql(/* GraphQL */`
    query UserWorks($input: UserWorksInput!) {
        UserWorks(input: $input) {
            page
            limit
            total
            works {
                id
                userID
                workID
                status
                score
                chapters
                volumes
                createdAt
                updatedAt
                work {
                    id
                    urlSlug
                    titleEn
                    titleJp
                    type
                    imageUrl
                    status
                    chapters
                    volumes
                    score
                    publishedFrom
                }
            }
        }
    }
`)

// Every status count in one request, for the profile tabs. Replaces a count
// query per tab: the set of statuses is fixed, so one grouped query answers all
// of them and a signed-in list page spends one round trip on its tab numbers
// rather than five.
export const queryUserWorkStatusCounts = graphql(/* GraphQL */`
    query UserWorkStatusCounts {
        UserWorkStatusCounts {
            reading
            planToRead
            completed
            onHold
            dropped
        }
    }
`)

export const queryUserAnimeStatusCounts = graphql(/* GraphQL */`
    query UserAnimeStatusCounts {
        UserAnimeStatusCounts {
            watching
            planToWatch
            completed
            onHold
            dropped
        }
    }
`)

export const mutateAddWork = graphql(/* GraphQL */`
    mutation AddWork($input: UserWorkInput!) {
        AddWork(input: $input) {
            id
            status
            chapters
            volumes
            score
        }
    }
`)

// Add and update are the same call: list-service keys the write on (user, work),
// so setting a status on something already tracked updates it rather than
// creating a second row. Kept as its own document anyway, because the caller
// knows which it means and the mutation name is what shows up in traces.
export const mutateUpdateWork = graphql(/* GraphQL */`
    mutation UpdateWork($input: UserWorkInput!) {
        UpdateWork(input: $input) {
            id
            status
            chapters
            volumes
            score
        }
    }
`)

export const mutateDeleteWork = graphql(/* GraphQL */`
    mutation DeleteWork($input: ID!) {
        DeleteWork(id: $input)
    }
`)

// Which episodes a viewer has finished, as numbers rather than ids: the scraper
// clears an anime's episodes and reinserts them with new ids, so history keyed
// on an id would be lost on every re-scrape.
export const queryWatchedEpisodes = graphql(/* GraphQL */`
    query WatchedEpisodes($animeID: String!) {
        WatchedEpisodes(animeID: $animeID) {
            id
            episodeNumber
            watchedAt
        }
    }
`)

export const mutateMarkEpisodeWatched = graphql(/* GraphQL */`
    mutation MarkEpisodeWatched($input: MarkEpisodeInput!) {
        MarkEpisodeWatched(input: $input) {
            id
            episodeNumber
        }
    }
`)

export const mutateUnmarkEpisodeWatched = graphql(/* GraphQL */`
    mutation UnmarkEpisodeWatched($input: MarkEpisodeInput!) {
        UnmarkEpisodeWatched(input: $input)
    }
`)

export const queryReadChapters = graphql(/* GraphQL */`
    query ReadChapters($workID: String!) {
        ReadChapters(workID: $workID) {
            id
            chapterNumber
            readAt
        }
    }
`)

export const mutateMarkChapterRead = graphql(/* GraphQL */`
    mutation MarkChapterRead($input: MarkChapterInput!) {
        MarkChapterRead(input: $input) {
            id
            chapterNumber
        }
    }
`)

export const mutateUnmarkChapterRead = graphql(/* GraphQL */`
    mutation UnmarkChapterRead($input: MarkChapterInput!) {
        UnmarkChapterRead(input: $input)
    }
`)

export const getAnimeBySeriesId = graphql(/* GraphQL */`
    query getAnimeBySeriesId($id: String!) {
        animeBySeriesId(id: $id) {
            id
            slug
            titleEn
            titleJp
            imageUrl
            type
            startDate
            endDate
            episodeCount
            animeStatus
            seasonNumber
            tags
            description
            rating
            userAnime {
                id
                status
            }
        }
    }
`)

export const getAnimeNewsByID = graphql(/* GraphQL */`
    query getAnimeNewsByID($id: ID!) {
        anime(id: $id) {
            id
            slug
            titleEn
            titleJp
            imageUrl
            startDate
            studios
            tags
            news {
                id
                title
                summary
                category
                sourceUrl
                sourceName
                publishedDate
                episodeNumber
                language
                references {
                    kind
                    title
                    url
                }
            }
        }
    }
`)

// Same selection set as getAnimeNewsByID, resolved by slug.
// queries.test.ts keeps the two in step.
export const getAnimeNewsBySlug = graphql(/* GraphQL */`
    query getAnimeNewsBySlug($slug: String!) {
        animeBySlug(slug: $slug) {
            id
            slug
            titleEn
            titleJp
            imageUrl
            startDate
            studios
            tags
            news {
                id
                title
                summary
                category
                sourceUrl
                sourceName
                publishedDate
                episodeNumber
                language
                references {
                    kind
                    title
                    url
                }
            }
        }
    }
`)


export const getCurrentlyAiring = graphql(/* GraphQL */`
    query currentlyAiring($limit: Int) {
        currentlyAiring(limit: $limit) {
            id
            slug
            titleEn
            titleJp
            anidbid
            endDate
            startDate
            imageUrl
            duration
            ranking
            broadcast
            thetvdbid
            tags
            description
            nextEpisode {
                id
                animeId
                episodeNumber
                titleEn
                titleJp
                synopsis
                airDate
                airTime
                createdAt
                updatedAt
            }
            userAnime {
                id
                status
                score
                episodes
            }
        }
    }
`)

export const getCurrentlyAiringWithDates = graphql(/* GraphQL */`
    query currentlyAiringWithDate($input: CurrentlyAiringInput, $limit: Int) {
        currentlyAiring(input: $input, limit: $limit) {
            id
            slug
            titleEn
            titleJp
            anidbid
            endDate
            startDate
            imageUrl
            duration
            ranking
            broadcast
            thetvdbid
            tags
            description
            nextEpisode {
                id
                animeId
                episodeNumber
                titleEn
                titleJp
                synopsis
                airDate
                airTime
                createdAt
                updatedAt
            }
            streamingPlatforms {
                platform
                name
                url
            }
            userAnime {
                id
                status
                score
                episodes
            }
        }
    }
`)

export const getCurrentlyAiringWithDatesAndEpisodes = graphql(/* GraphQL */`
    query currentlyAiringWithDateAndEpisodes($input: CurrentlyAiringInput, $limit: Int) {
        currentlyAiring(input: $input, limit: $limit) {
            id
            slug
            titleEn
            titleJp
            anidbid
            endDate
            startDate
            imageUrl
            duration
            ranking
            broadcast
            thetvdbid
            tags
            description
            nextEpisode {
                id
                animeId
                episodeNumber
                titleEn
                titleJp
                synopsis
                airDate
                airTime
            }
            episodes {
                id
                animeId
                episodeNumber
                titleEn
                titleJp
                synopsis
                airDate
                airTime
            }
            userAnime {
                id
                status
                score
                episodes
            }
        }
    }
`)

export const mutationRefreshToken = graphql(`
    mutation RefreshToken($token: String!) {
        RefreshToken(token: $token) {
            id
            Credentials {
                token
                refresh_token
            }
        }
    }
`)

export const mutationRegister = graphql(
    `
        mutation Register($input: RegisterInput!) {
            Register(input: $input) {
                id
            }
        }
  `
)

export const mutationCreateSession = graphql(
    `
        mutation CreateSession($input: LoginInput!) {
            CreateSession(input: $input) {
                id
                Credentials {
                    refresh_token
                    token
                }
            }
        }
  `
)

export const mutationRequestPasswordReset = graphql(
    `
        mutation RequestPasswordReset($input: RequestPasswordResetInput!) {
            RequestPasswordReset(input: $input)
        }
    `
)

export const mutationResetPassword = graphql(
    `
        mutation ResetPassword($input: ResetPasswordInput!) {
            ResetPassword(input: $input)
        }
    `
)

export const mutationVerifyEmail = graphql(
    `
        mutation VerifyEmail {
            VerifyEmail
        }
    `
)

export const mutationResendVerificationEmail = graphql(
    `
        mutation ResendVerificationEmail($username: String!) {
            ResendVerificationEmail(username: $username)
        }
    `
)

export const mutationLogout = graphql(
    `
        mutation Logout {
            Logout
        }
    `
)

export const queryUserDetails = graphql(`
    query getUserDetails {
        UserDetails {
            id
            firstname
            lastname
            username
            language
            email
            profileImageUrl
            bannerImageUrl
            bio
            accentColor
            listsPublic
            active_sessions {
                id
                ip_address
                token
                user_agent
                user_id
            }
        }
    }`
)

export const mutateUpdateUserDetails = graphql(`
    mutation UpdateUserDetails($input: UpdateUserInput!) {
        UpdateUserDetails(input: $input) {
            id
            firstname
            lastname
            username
            language
            email
            profileImageUrl
            bannerImageUrl
            bio
            accentColor
            listsPublic
        }
    }
`)

// A user's public page, by username. Returns only the header-safe subset -- the
// backend guarantees no email or sessions can be selected here.
// Public reads for a user's page, by their id. Not authenticated -- the page
// above only calls these when the viewed user has opted their lists public.
export const queryPublicUserAnimeStatusCounts = graphql(`
    query PublicUserAnimeStatusCounts($userID: String!) {
        PublicUserAnimeStatusCounts(userID: $userID) {
            watching
            planToWatch
            completed
            onHold
            dropped
        }
    }
`)

export const queryPublicUserWorkStatusCounts = graphql(`
    query PublicUserWorkStatusCounts($userID: String!) {
        PublicUserWorkStatusCounts(userID: $userID) {
            reading
            planToRead
            completed
            onHold
            dropped
        }
    }
`)

export const queryPublicUserAnimes = graphql(`
    query PublicUserAnimes($userID: String!, $input: UserAnimesInput!) {
        PublicUserAnimes(userID: $userID, input: $input) {
            total
            animes {
                id
                animeID
                status
                episodes
                anime {
                    id
                    slug
                    titleEn
                    titleJp
                    imageUrl
                    episodeCount
                    animeStatus
                    tags
                    description
                }
            }
        }
    }
`)

export const queryPublicUserWorks = graphql(`
    query PublicUserWorks($userID: String!, $input: UserWorksInput!) {
        PublicUserWorks(userID: $userID, input: $input) {
            total
            works {
                id
                workID
                status
                chapters
                work {
                    id
                    urlSlug
                    titleEn
                    titleJp
                    type
                    imageUrl
                    score
                    publishedFrom
                    chapters
                }
            }
        }
    }
`)

export const getUserByUsername = graphql(`
    query getUserByUsername($username: String!) {
        userByUsername(username: $username) {
            id
            username
            firstname
            lastname
            profileImageUrl
            bannerImageUrl
            bio
            accentColor
            listsPublic
        }
    }
`)

// ── Follow graph (user-service) ─────────────────────────────────────────────
//
// The follow fields live in their own documents rather than on the queries
// above, so a gateway that does not serve the follow API yet (staging before
// the backend ships) fails only these, and the pages fall back to hiding the
// follow UI instead of breaking.

export const queryPublicUserFollowInfo = graphql(`
    query PublicUserFollowInfo($username: String!) {
        userByUsername(username: $username) {
            id
            followApprovalRequired
            followerCount
            followingCount
            viewerFollowStatus
        }
    }
`)

export const queryFollowSettings = graphql(`
    query FollowSettings {
        UserDetails {
            id
            followApprovalRequired
        }
    }
`)
//
// followers/following are visible to anyone for an open account; a user who
// requires approval shows them only to themselves and accepted followers, and
// everyone else gets an empty page whose total is still right.

export const queryFollowers = graphql(`
    query Followers($userID: ID!, $page: Int!, $limit: Int!) {
        followers(userID: $userID, page: $page, limit: $limit) {
            page
            limit
            total
            users {
                id
                username
                firstname
                lastname
                profileImageUrl
                viewerFollowStatus
            }
        }
    }
`)

export const queryFollowing = graphql(`
    query Following($userID: ID!, $page: Int!, $limit: Int!) {
        following(userID: $userID, page: $page, limit: $limit) {
            page
            limit
            total
            users {
                id
                username
                firstname
                lastname
                profileImageUrl
                viewerFollowStatus
            }
        }
    }
`)

export const queryFollowRequests = graphql(`
    query FollowRequests($page: Int!, $limit: Int!) {
        followRequests(page: $page, limit: $limit) {
            page
            limit
            total
            users {
                id
                username
                firstname
                lastname
                profileImageUrl
            }
        }
    }
`)

export const mutateFollow = graphql(`
    mutation Follow($userID: ID!) {
        follow(userID: $userID)
    }
`)

export const mutateUnfollow = graphql(`
    mutation Unfollow($userID: ID!) {
        unfollow(userID: $userID)
    }
`)

export const mutateAcceptFollowRequest = graphql(`
    mutation AcceptFollowRequest($followerID: ID!) {
        acceptFollowRequest(followerID: $followerID)
    }
`)

export const mutateDeclineFollowRequest = graphql(`
    mutation DeclineFollowRequest($followerID: ID!) {
        declineFollowRequest(followerID: $followerID)
    }
`)

export const mutateRemoveFollower = graphql(`
    mutation RemoveFollower($followerID: ID!) {
        removeFollower(followerID: $followerID)
    }
`)

// ── Feed and inbox (notifications-service) ──────────────────────────────────
//
// actor, anime and work are other subgraphs' entities, stitched in by the
// router; the feed service itself only stores their ids.

export const queryFeed = graphql(`
    query Feed($page: Int!, $limit: Int!) {
        feed(page: $page, limit: $limit) {
            page
            limit
            total
            activities {
                id
                type
                status
                previousStatus
                score
                occurredAt
                actor {
                    id
                    username
                    firstname
                    lastname
                    profileImageUrl
                }
                anime {
                    id
                    slug
                    titleEn
                    titleJp
                }
                work {
                    id
                    urlSlug
                    titleEn
                    titleJp
                    type
                }
            }
        }
    }
`)

export const queryUserActivity = graphql(`
    query UserActivity($userID: ID!, $page: Int!, $limit: Int!) {
        userActivity(userID: $userID, page: $page, limit: $limit) {
            page
            limit
            total
            activities {
                id
                type
                status
                previousStatus
                score
                occurredAt
                actor {
                    id
                    username
                    firstname
                    lastname
                    profileImageUrl
                }
                anime {
                    id
                    slug
                    titleEn
                    titleJp
                }
                work {
                    id
                    urlSlug
                    titleEn
                    titleJp
                    type
                }
            }
        }
    }
`)

export const queryNotifications = graphql(`
    query Notifications($page: Int!, $limit: Int!, $unreadOnly: Boolean) {
        notifications(page: $page, limit: $limit, unreadOnly: $unreadOnly) {
            page
            limit
            total
            notifications {
                id
                type
                payload
                readAt
                createdAt
                actor {
                    id
                    username
                    firstname
                    lastname
                    profileImageUrl
                }
            }
        }
    }
`)

export const queryUnreadNotificationCount = graphql(`
    query UnreadNotificationCount {
        unreadNotificationCount
    }
`)

export const mutateMarkNotificationsRead = graphql(`
    mutation MarkNotificationsRead($ids: [ID!]!) {
        markNotificationsRead(ids: $ids)
    }
`)

export const mutateMarkAllNotificationsRead = graphql(`
    mutation MarkAllNotificationsRead {
        markAllNotificationsRead
    }
`)

export const queryNotificationPreferences = graphql(`
    query NotificationPreferences {
        notificationPreferences {
            type
            channel
            enabled
        }
    }
`)

export const mutateUpdateNotificationPreference = graphql(`
    mutation UpdateNotificationPreference($type: NotificationType!, $channel: NotificationChannel!, $enabled: Boolean!) {
        updateNotificationPreference(type: $type, channel: $channel, enabled: $enabled) {
            type
            channel
            enabled
        }
    }
`)

export const mutateUploadBannerImage = graphql(`
    mutation UploadBannerImage($image: Upload!) {
        UploadBannerImage(image: $image) {
            id
            username
            profileImageUrl
            bannerImageUrl
            bio
            accentColor
            listsPublic
        }
    }
`)

export const mutateUploadProfileImage = graphql(`
    mutation UploadProfileImage($image: Upload!) {
        UploadProfileImage(image: $image) {
            id
            firstname
            lastname
            username
            language
            email
            profileImageUrl
            bannerImageUrl
            bio
            accentColor
            listsPublic
        }
    }
`)

// Counts only. The profile page shows "Completed / On hold / Dropped" as
// numbers and nothing else, so it has no use for the rows behind them.
//
// UserAnimes computes total with its own COUNT(*) over
// (user_id, status), independent of limit, and idx_user_anime_user_id_status
// covers that exactly -- so asking for the count costs one index scan and
// returns no rows at all.
//
// It is also the correct number. Reading animes.length instead caps at the
// page limit: a user with 3,460 completed and limit 1000 was shown 1000.
export const queryUserAnimeCount = graphql(`
    query UserAnimeCount($input: UserAnimesInput!) {
        UserAnimes(input: $input) {
            total
        }
    }
`)

export const queryUserAnimes = graphql(`
    query UserAnimes($input: UserAnimesInput!) {
        UserAnimes(input: $input) {
            page
            limit
            total
            animes {
                id
                userID
                animeID
                status
                score
                episodes
                rewatching
                rewatchingEpisodes
                tags
                listID
                createdAt
                updatedAt
                deletedAt
                anime {
                    id
                    slug
                    titleEn
                    titleJp
                    titleRomaji
                    titleKanji
                    imageUrl
                    startDate
                    description
                    episodeCount
                    duration
                    broadcast
                    thetvdbid
                    tags
                    episodes {
                        id
                        animeId
                        episodeNumber
                        titleEn
                        titleJp
                        synopsis
                        airDate
                        createdAt
                        updatedAt
                    }
                }
            }
        }
    }
`)

export const mutateAddAnime = graphql(`
    mutation AddAnime($input: UserAnimeInput!) {
        AddAnime(input: $input) {
            id
        }
    }
`)

export const mutateDeleteAnime = graphql(`
    mutation DeleteAnime($input: ID!) {
        DeleteAnime(id: $input)
    }
`)


// Only what the Characters section draws: a portrait is built from the
// character's id, and a voice-actor link needs the person's slug, name and
// language. The full records (biographies, birthdays, hobbies...) tripled the
// payload for nothing -- One Piece's cast is over 1,300 entries.
export const queryCharactersAndStaffByAnimeID = graphql(`
    query CharactersAndStaffByAnimeId($animeId: ID!) {
        charactersAndStaffByAnimeId(animeId: $animeId) {
            character {
                id
                name
                role
            }
            staff {
                id
                slug
                language
                givenName
                familyName
            }
        }
    }
`)

// One page of the cast, main characters first, voice actors in original-cast
// order -- both sorted by anime-api. Same card fields as the full query above.
// The show page asks for the first page; /anime/<slug>/characters pages
// through the rest, so even One Piece is 24 cards per request, not 1,300.
export const queryCharacterPageByAnimeID = graphql(`
    query CharacterPageByAnimeId($animeId: ID!, $page: Int, $perPage: Int, $role: CharacterRole) {
        characterPageByAnimeId(animeId: $animeId, page: $page, perPage: $perPage, role: $role) {
            total
            page
            perPage
            characters {
                character {
                    id
                    name
                    role
                }
                staff {
                    id
                    slug
                    language
                    givenName
                    familyName
                }
            }
        }
    }
`)

// The header of an anime's sub-pages (cast, news): who the page is about,
// and nothing else. Resolved by slug or by id, like the show page.
export const getAnimeHeaderBySlug = graphql(/* GraphQL */`
    query getAnimeHeaderBySlug($slug: String!) {
        animeBySlug(slug: $slug) {
            id
            slug
            titleEn
            titleJp
            imageUrl
            startDate
            studios
        }
    }
`)

export const getAnimeHeaderByID = graphql(/* GraphQL */`
    query getAnimeHeaderByID($id: ID!) {
        anime(id: $id) {
            id
            slug
            titleEn
            titleJp
            imageUrl
            startDate
            studios
        }
    }
`)

// The voice actor page. anime_staff carries no anime_id and is deduplicated on
// name by the scraper, so `roles` is the whole of this person's credited work
// rather than the slice belonging to one anime.
export const queryStaffByID = graphql(`
    query StaffById($id: ID!) {
        staff(id: $id) {
            id
            slug
            givenName
            familyName
            language
            image
            birthday
            birthPlace
            bloodType
            hobbies
            summary
            roles {
                character {
                    id
                    name
                    role
                    image
                }
                anime {
                    id
                    slug
                    titleEn
                    titleJp
                    imageUrl
                    startDate
                    animeStatus
                }
            }
        }
    }
`)

// The slug twin of queryStaffByID. Same selection set: the page renders
// whichever of the two answered, so they must not drift.
export const queryStaffBySlug = graphql(`
    query StaffBySlug($slug: String!) {
        staffBySlug(slug: $slug) {
            id
            slug
            givenName
            familyName
            language
            image
            birthday
            birthPlace
            bloodType
            hobbies
            summary
            roles {
                character {
                    id
                    name
                    role
                    image
                }
                anime {
                    id
                    slug
                    titleEn
                    titleJp
                    imageUrl
                    startDate
                    animeStatus
                }
            }
        }
    }
`)
