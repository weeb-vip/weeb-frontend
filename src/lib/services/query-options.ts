/**
 * TanStack Query *option factories* over the GraphQL layer.
 *
 * Every export here is a plain function returning a `{ queryKey, queryFn }` (or
 * `{ mutationFn }`) object plus the auth/refresh plumbing those need. It is
 * framework-agnostic: no runes, no `createQuery`, so route `load` functions,
 * workers and the SSR path can all call it.
 *
 * The layer above is `./query-hooks.ts`, which wraps these in Svelte Query
 * hooks; the layer below is `./api/graphql/queries.ts`, which holds the raw
 * gql documents. All three used to be called "queries", which made an import
 * of `services/queries` ambiguous -- hence the names.
 */
import { hourFloored, HOUR_MS } from '$lib/utils/cacheable-time';
import { withPersistedQueries } from '$lib/services/api/graphql/persisted-fetch';
import { CURRENT_USER_KEY } from './current-user-key';
import request, {GraphQLClient} from "graphql-request";
import debug from "$lib/utils/debug";
import {AuthStorage} from "$lib/utils/auth-storage";

import { ensureConfigLoaded } from './config-loader';
import {
  queryPublicUserFollowInfo,
  queryFollowSettings,
  queryFollowers,
  queryFollowing,
  queryFollowRequests,
  mutateFollow,
  mutateUnfollow,
  mutateAcceptFollowRequest,
  mutateDeclineFollowRequest,
  mutateRemoveFollower,
  queryFeed,
  queryUserActivity,
  queryNotifications,
  queryUnreadNotificationCount,
  mutateMarkNotificationsRead,
  mutateMarkAllNotificationsRead,
  queryNotificationPreferences,
  mutateUpdateNotificationPreference,
} from './api/graphql/queries';
import { withSpan, graphqlOperationName } from '$lib/tracing';

// Config accessor that dynamically ensures config is loaded
async function getConfig() {
  return await ensureConfigLoaded();
}
import {
  type CurrentlyAiringQuery,
  type GetAnimeDetailsByIdQuery,
  type GetHomePageDataQuery,
  type GetUserDetailsQuery,
  type LoginInput,
  type RefreshTokenMutation,
  type RegisterInput,
  type RegisterResult,
  type RequestPasswordResetInput,
  type ResetPasswordInput,
  type SigninResult,
  type UpdateUserInput,
  type User,
  type UserAnimeInput,
  type UserWorkInput,
  type MarkEpisodeInput,
  type MarkChapterInput,
  type UserAnimesQuery,
  type UserAnimesQueryVariables,
  type UserAnimeCountQuery,
  type UserAnimeCountQueryVariables,
  type UserWorksQuery,
  type UserWorksQueryVariables,
  type UserAnimeStatusCountsQuery,
  type UserWorkStatusCountsQuery
} from "../../gql/graphql";
import {
  getAnimeDetailsByID,
  getCurrentlyAiring, getCurrentlyAiringWithDates, getCurrentlyAiringWithDatesAndEpisodes,
  getHomePageData, getSeasonalAnime, mutateAddAnime, mutateDeleteAnime, mutateAddWork, mutateDeleteWork, mutateUpdateUserDetails,
  queryWatchedEpisodes, mutateMarkEpisodeWatched, mutateUnmarkEpisodeWatched,
  queryReadChapters, mutateMarkChapterRead, mutateUnmarkChapterRead,
  mutationCreateSession, mutationRefreshToken, mutationRequestPasswordReset, mutationResetPassword, mutationResendVerificationEmail,
  mutationRegister, mutationLogout, queryCharacterPageByAnimeID,
  queryCharacterPageByWorkSlug, queryUserAnimes, queryUserAnimeCount, queryUserDetails,
  queryUserWorks, queryUserWorkStatusCounts, queryUserAnimeStatusCounts
} from "$lib/services/api/graphql/queries";

;

// Helper to clear invalid tokens
const clearInvalidTokens = () => {
  debug.auth("Clearing invalid auth tokens");
  AuthStorage.clearTokens();
  // Update logged in state if available - access from window
  if (typeof window !== 'undefined' && window.localStorage) {
    const store = JSON.parse(localStorage.getItem('logged-in-store') || '{}');
    if (store?.state) {
      store.state.isLoggedIn = false;
      store.state.authInitialized = true;
      localStorage.setItem('logged-in-store', JSON.stringify(store));
    }
  }
};

// Wrapper for authenticated requests that handles auth errors
export const authenticatedRequest = async <T>(requestFn: (client: GraphQLClient) => Promise<T>): Promise<T> => {
  // Route through executeWithAutoRefresh so an expired access_token is
  // refreshed and the request retried — mutations (upsertAnime/
  // deleteAnime) previously lacked this and failed with an auth error
  // once the 24h token expired, while auto-refreshing queries kept working
  return executeWithAutoRefresh(async () => {
    const client = await AuthenticatedClient();
    return requestFn(client);
  });
};

// create authenticated client
export const AuthenticatedClient = async () => {
  const config = await getConfig();

  // In `vite dev` the browser goes through the same-origin proxy in
  // vite.config.ts: the auth cookies on localhost belong to localhost, so a
  // direct call to the remote gateway would go out without them.
  const endpoint =
    import.meta.env.DEV && typeof window !== 'undefined' && import.meta.env.MODE !== 'test'
      ? new URL('/__gateway' + new URL(config.graphql_host).pathname, window.location.origin).toString()
      : config.graphql_host;

  // @ts-ignore
  return new GraphQLClient(endpoint, {
    // Only use HttpOnly cookies for auth - no Authorization header
    // For graphql-request, credentials should be passed at the top level
    credentials: 'include',
    // Alternative: use fetch options directly
    fetch: (input: RequestInfo | URL, init?: RequestInit) => {
      // Every call here is POST /graphql, so the auto-instrumented fetch spans
      // are indistinguishable from each other. Wrapping in a span named after
      // the operation is what makes a trace readable. fetch is started inside
      // the callback so it inherits the span as its parent.
      const operation = graphqlOperationName(init?.body);
      return withSpan(
        operation ? `graphql ${operation}` : 'graphql request',
        operation ? { 'graphql.operation.name': operation } : {},
        () =>
          persistedFetchFor(config)(input, {
            ...init,
            credentials: 'include'
          })
      );
    }
  })
}

// Queries as GET by hash, so the CDN can cache the anonymous ones; one
// wrapper per config, since the switch lives there. Opt-in per environment:
// production and staging set it, a config without it keeps plain POST.
let persistedFetch: { enabled: boolean; fetch: typeof fetch } | null = null;
function persistedFetchFor(config: { graphql_persisted_queries?: boolean }): typeof fetch {
  const enabled = config.graphql_persisted_queries === true;
  if (!persistedFetch || persistedFetch.enabled !== enabled) {
    // The global fetch is resolved per call, not captured: tests swap it per
    // case, and a captured one would hand later cases a spent response.
    persistedFetch = { enabled, fetch: withPersistedQueries((input, init) => fetch(input, init), { enabled }) };
  }
  return persistedFetch.fetch;
}

export const fetchHomePageData = () => ({
  queryKey: ['homedata', {limit: 20}],
  queryFn: async () => {
    return authenticatedRequest(async (client) => {
      // @ts-ignore
      return client.request<GetHomePageDataQuery>(getHomePageData, {
        limit: 20 // variables are typed too!
      })
    });
  },
})

export const fetchSeasonalAnime = (season: string, limit?: number) => ({
  queryKey: ['seasonal-anime', {season, limit}],
  queryFn: async () => {
    return authenticatedRequest(async (client) => {
      // @ts-ignore
      return client.request(getSeasonalAnime, {
        season,
        limit: limit ?? undefined
      })
    });
  },
})

export const fetchDetails = (id: string) => ({
  queryKey: ["anime-details", id],
  // @ts-ignore
  queryFn: async () => {
    if (!id) throw new Error("ID is required to fetch anime details");
    return authenticatedRequest(async (client) => {
      // @ts-ignore
      return client.request<GetAnimeDetailsByIdQuery>(getAnimeDetailsByID, {
        id: id // variables are typed too!
      })
    });
  }
})

export const fetchCurrentlyAiring = (limit?: number) => ({
  queryKey: ["currently-airing", { limit }],
  queryFn: async () => {
    return authenticatedRequest(async (client) => {
      const defaultStartDate = hourFloored(-24 * HOUR_MS);
      const defaultEndDate = hourFloored(7 * 24 * HOUR_MS);
      // @ts-ignore
      return client.request<CurrentlyAiringQuery>(getCurrentlyAiringWithDates, {
        input: {
          startDate: defaultStartDate,
          endDate: defaultEndDate,
        },
        limit: limit || 25
      });
    });
  },
})

export const fetchCurrentlyAiringWithDates = (startDate: Date, endDate?: Date | null, days?: number, limit?: number) => ({
  queryKey: ["currentlyAiring", { startDate: startDate.toISOString(), endDate: endDate?.toISOString(), days, limit }],
  queryFn: async () => {
    const client = await AuthenticatedClient();
    // @ts-ignore
    const variables = endDate ? {
      input: {
        startDate,
        endDate,
      },
      limit: limit || 25
    } : {
      input: {
        startDate,
        daysInFuture: days,
      },
      limit: limit || 25
    };

    console.log('🔍 Sending GraphQL request with variables:', JSON.stringify(variables, null, 2));

    return client.request<CurrentlyAiringQuery>(getCurrentlyAiringWithDates, variables)
  },
})

export const fetchCurrentlyAiringWithDatesAndEpisodes = (startDate: Date, endDate?: Date | null, days?: number, limit?: number) => ({
  queryKey: ["currentlyAiringWithEpisodes", { startDate: startDate.toISOString(), endDate: endDate?.toISOString(), days, limit }],
  queryFn: async () => {
    const client = await AuthenticatedClient();
    // @ts-ignore
    return client.request<CurrentlyAiringQuery>(getCurrentlyAiringWithDatesAndEpisodes, endDate ? {
      input: {
        startDate,
        endDate,
      },
      limit: limit || 25
    } : {
      input: {
        startDate,
        daysInFuture: days,
      },
      limit: limit || 25
    })
  },
})


export const register = () => ({
  mutationFn: async (input: { input: RegisterInput }): Promise<RegisterResult> => {
    const client = await AuthenticatedClient();
    const response = await client.request(mutationRegister, input);
    return response.Register;
  }
})

export const login = () => ({
  mutationFn: async (input: { input: LoginInput }) => {
    const client = await AuthenticatedClient();
    const response = await client.request(mutationCreateSession, input);
    return response.CreateSession;
  }
})

export const requestPasswordReset = () => ({
  mutationFn: async (input: { input: RequestPasswordResetInput }): Promise<boolean> => {
    const client = await AuthenticatedClient();
    const response = await client.request(mutationRequestPasswordReset, input);
    return response.RequestPasswordReset;
  }
})

export const resetPassword = () => ({
  mutationFn: async (input: { input: ResetPasswordInput }): Promise<boolean> => {
    const client = await AuthenticatedClient();
    const response = await client.request(mutationResetPassword, input);
    return response.ResetPassword;
  }
})

export interface VerifyEmailResult {
  success: boolean;
  userID: string | null;
}

export const verifyEmail = (token: string) => ({
  mutationFn: async (): Promise<VerifyEmailResult> => {
    const config = await getConfig();
    console.log('🌐 Verify Email GraphQL URL:', config.graphql_host);
    // @ts-ignore
    const client = new GraphQLClient(config.graphql_host, {
      headers: {
        Authorization: `Bearer ${token}`
      },
      // For graphql-request, credentials should be passed at the top level
      credentials: 'include',
      // Alternative: use fetch options directly
      fetch: (input: RequestInfo | URL, init?: RequestInit) => {
        return fetch(input, {
          ...init,
          credentials: 'include'
        });
      }
    });
    // VerifyEmailWithUser is a newly added backend mutation that returns the
    // verified user's id so callers can link identity (PostHog identify) on the
    // verification page. It is written as an inline typed document rather than a
    // codegen `graphql()` doc on purpose: graphql-codegen pulls its schema from
    // the deployed gateway, so a generated document can't exist until the auth
    // service ships this mutation. Keeping it inline makes the change
    // self-contained and avoids a runtime-breaking codegen mismatch.
    const response = await client.request<{ VerifyEmailWithUser: VerifyEmailResult }>(
      `mutation VerifyEmailWithUser {
        VerifyEmailWithUser {
          success
          userID
        }
      }`
    );
    return response.VerifyEmailWithUser;
  }
})

export const resendVerificationEmail = () => ({
  mutationFn: async (input: { username: string }): Promise<boolean> => {
    const client = await AuthenticatedClient();
    const response = await client.request(mutationResendVerificationEmail, input);
    return response.ResendVerificationEmail;
  }
})

export const logout = () => ({
  mutationFn: async (): Promise<boolean> => {
    const client = await AuthenticatedClient();
    const response = await client.request(mutationLogout);
    return response.Logout;
  }
})

// Helper to wrap existing queries with auto-refresh
export const withAutoRefresh = <T>(queryFn: () => Promise<T>) => {
  return () => executeWithAutoRefresh(queryFn);
};

// Helper to wrap SSR queries with auto-refresh
export const withAutoRefreshSSR = <T>(queryFn: (authToken?: string) => Promise<T>) => {
  return (cookieString?: string) => executeWithAutoRefreshSSR(queryFn, cookieString);
};

export { CURRENT_USER_KEY };

export const getUser = () => ({
  queryKey: CURRENT_USER_KEY,
  // Typed by what the query selects rather than the full User type: the
  // follow-approval flag is read by its own query (fetchFollowSettings), so
  // the row here is the profile without it.
  queryFn: async (): Promise<GetUserDetailsQuery['UserDetails']> => {
    return authenticatedRequest(async (client) => {
      const response = await client.request(queryUserDetails);
      return response.UserDetails;
    });
  }
})

// Auto-retry mechanism for auth errors
export const executeWithAutoRefresh = async <T>(
  operation: () => Promise<T>,
  maxRetries: number = 1
): Promise<T> => {
  let lastError: any;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation();
    } catch (error: any) {
      lastError = error;
      const message = error?.message?.toLowerCase() || '';
      const response = error?.response;

      // Check if this is an auth error
      const isAuthError = message.includes('access denied') ||
                         message.includes('unauthorized') ||
                         message.includes('invalid token') ||
                         message.includes('jwt') ||
                         message.includes('authentication') ||
                         message.includes('forbidden') ||
                         (response?.errors && Array.isArray(response.errors) &&
                          response.errors.some((err: any) => {
                            const msg = (err.message || '').toLowerCase();
                            return msg.includes('access denied') ||
                                   msg.includes('unauthorized') ||
                                   msg.includes('invalid token') ||
                                   msg.includes('jwt') ||
                                   msg.includes('authentication') ||
                                   msg.includes('forbidden');
                          }));

      if (isAuthError && attempt < maxRetries) {
        debug.auth(`Auth error detected on attempt ${attempt + 1}, trying to refresh token`);

        try {
          // Attempt to refresh the token
          await refreshTokenSimple();
          debug.auth('Token refreshed successfully, retrying operation');

          // Continue to next iteration to retry the operation
          continue;
        } catch (refreshError) {
          debug.error('Token refresh failed during auto-retry:', refreshError);
          // If refresh fails, clear tokens and break out of retry loop
          clearInvalidTokens();
          break;
        }
      } else if (isAuthError) {
        // Auth error but no more retries left, or refresh failed
        debug.auth('Auth error with no more retries available, clearing tokens');
        clearInvalidTokens();
        break;
      } else {
        // Not an auth error, don't retry
        break;
      }
    }
  }

  // If we get here, all retries failed
  throw lastError;
};

// SSR-compatible auto-refresh for server-side operations
export const executeWithAutoRefreshSSR = async <T>(
  operation: (authToken?: string) => Promise<T>,
  cookieString?: string,
  maxRetries: number = 1
): Promise<T> => {
  let lastError: any;
  let currentAuthToken = AuthStorage.getTokenFromCookieString(cookieString);

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await operation(currentAuthToken);
    } catch (error: any) {
      lastError = error;
      const message = error?.message?.toLowerCase() || '';
      const response = error?.response;

      // Check if this is an auth error
      const isAuthError = message.includes('access denied') ||
                         message.includes('unauthorized') ||
                         message.includes('invalid token') ||
                         message.includes('jwt') ||
                         message.includes('authentication') ||
                         message.includes('forbidden') ||
                         (response?.errors && Array.isArray(response.errors) &&
                          response.errors.some((err: any) => {
                            const msg = (err.message || '').toLowerCase();
                            return msg.includes('access denied') ||
                                   msg.includes('unauthorized') ||
                                   msg.includes('invalid token') ||
                                   msg.includes('jwt') ||
                                   msg.includes('authentication') ||
                                   msg.includes('forbidden');
                          }));

      if (isAuthError && attempt < maxRetries && cookieString) {
        debug.auth(`SSR auth error detected on attempt ${attempt + 1}, trying to refresh token`);

        try {
          // Get refresh token from cookies
          const tokens = AuthStorage.getTokensFromCookieString(cookieString);
          if (!tokens.refreshToken) {
            debug.auth('No refresh token found in SSR cookies');
            break;
          }

          // Attempt to refresh the token (SSR context)
          const config = await getConfig();
          const refreshResponse = await fetch(config.graphql_host, {
            method: 'POST',
            credentials: 'include',
            headers: {
              'Content-Type': 'application/json',
              'Cookie': cookieString || ''
            },
            body: JSON.stringify({
              query: `
                mutation RefreshToken($token: String!) {
                  RefreshToken(token: $token) {
                    id
                    Credentials {
                      token
                      refresh_token
                    }
                  }
                }
              `,
              variables: { token: tokens.refreshToken }
            })
          });

          if (!refreshResponse.ok) {
            throw new Error(`SSR refresh failed: ${refreshResponse.status}`);
          }

          const refreshData = await refreshResponse.json();

          if (refreshData.errors) {
            throw new Error(refreshData.errors[0]?.message || 'SSR token refresh failed');
          }

          // Update current auth token for retry
          currentAuthToken = refreshData.data.RefreshToken.Credentials.token;
          debug.auth('SSR token refreshed successfully, retrying operation');

          // Continue to next iteration to retry the operation
          continue;
        } catch (refreshError) {
          debug.error('SSR token refresh failed during auto-retry:', refreshError);
          break;
        }
      } else if (isAuthError) {
        // Auth error but no more retries left, or no cookie string provided
        debug.auth('SSR auth error with no more retries available');
        break;
      } else {
        // Not an auth error, don't retry
        break;
      }
    }
  }

  // If we get here, all retries failed
  throw lastError;
};

/**
 * The cookie jar, for debug logging only, and never a reason to fail.
 *
 * `refreshTokenSimple` is reachable from any caller on any thread of control,
 * so it cannot assume a DOM: on the server `AuthStorage.getRefreshToken()`
 * returns null and it bails long before here, but a bare `document.cookie` in
 * the middle of the promise chain would have turned "no DOM" into a *failed
 * refresh*, rethrown from the catch below and reported to the caller as an auth
 * failure. Logging must not be able to do that.
 */
const cookieJarForDebug = (): string =>
  typeof document === 'undefined' ? '(no document)' : document.cookie;

/**
 * The one pending post-refresh cookie check, so at most one is ever
 * outstanding. See where it is scheduled for why it is not simply cancelled.
 */
let pendingCookieCheck: ReturnType<typeof setTimeout> | null = null;

export const refreshTokenSimple = async (): Promise<SigninResult> => {
  const refreshToken = AuthStorage.getRefreshToken();
  if (!refreshToken) {
    debug.auth("No refresh token found in storage");
    throw new Error("No refresh token available");
  }

  debug.auth("Attempting to refresh token...");

  try {
    const config = await getConfig();

    // Use fetch directly to capture response headers (graphql-request may not expose them)
    debug.auth("Making refresh token request with fetch to capture headers");

    const fetchResponse = await fetch(config.graphql_host, {
      method: 'POST',
      credentials: 'include',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        query: `
          mutation RefreshToken($token: String!) {
            RefreshToken(token: $token) {
              id
              Credentials {
                token
                refresh_token
              }
            }
          }
        `,
        variables: { token: refreshToken }
      })
    });

    // Log response headers for debugging
    const setCookieHeader = fetchResponse.headers.get('set-cookie');
    debug.auth("Refresh token response details:", {
      status: fetchResponse.status,
      statusText: fetchResponse.statusText,
      url: fetchResponse.url,
      currentDomain: window.location.hostname,
      currentProtocol: window.location.protocol,
      setCookieHeaders: setCookieHeader,
      hasCookieHeaders: !!setCookieHeader,
      allHeaders: Object.fromEntries(fetchResponse.headers.entries())
    });

    // Parse set-cookie headers to understand the cookie attributes
    if (setCookieHeader) {
      debug.auth("Set-Cookie header analysis:", {
        rawHeader: setCookieHeader,
        hasHttpOnly: setCookieHeader.includes('HttpOnly'),
        hasSecure: setCookieHeader.includes('Secure'),
        hasSameSite: setCookieHeader.includes('SameSite'),
        sameSiteValue: setCookieHeader.match(/SameSite=([^;]+)/)?.[1],
        hasDomain: setCookieHeader.includes('Domain'),
        domainValue: setCookieHeader.match(/Domain=([^;]+)/)?.[1],
        hasPath: setCookieHeader.includes('Path'),
        pathValue: setCookieHeader.match(/Path=([^;]+)/)?.[1]
      });
    } else {
      debug.warn("No set-cookie headers found in response - server may not be setting cookies");
    }

    if (!fetchResponse.ok) {
      throw new Error(`HTTP error! status: ${fetchResponse.status}`);
    }

    const responseData = await fetchResponse.json();

    if (responseData.errors) {
      throw new Error(responseData.errors[0]?.message || 'Refresh token failed');
    }

    const response = { RefreshToken: responseData.data.RefreshToken };

    debug.success("Token refreshed successfully");

    // Server automatically updates HttpOnly cookies with new tokens
    console.log("🔄 Token refresh successful - server updated cookies");

    // Debug cookie state before and after
    debug.auth("Cookies before refresh response:", cookieJarForDebug());

    if (response.RefreshToken?.Credentials) {
      debug.auth("Refresh token response received - server manages cookie updates");
      debug.auth("New tokens received:", {
        hasAuthToken: !!response.RefreshToken.Credentials.token,
        hasRefreshToken: !!response.RefreshToken.Credentials.refresh_token,
        authTokenLength: response.RefreshToken.Credentials.token?.length,
        refreshTokenLength: response.RefreshToken.Credentials.refresh_token?.length
      });

      // Store new refresh token in localStorage as fallback
      if (response.RefreshToken.Credentials.refresh_token) {
        AuthStorage.setRefreshTokenLocalStorage(response.RefreshToken.Credentials.refresh_token);
        debug.auth('New refresh token stored in localStorage during refresh');
      }

      // For localhost development: Set cookies manually since server may not set them
      if (response.RefreshToken.Credentials.token) {
        AuthStorage.setTokensForLocalhost(
          response.RefreshToken.Credentials.token,
          response.RefreshToken.Credentials.refresh_token || undefined
        );
      }

      // Note: Server should set HttpOnly cookies automatically for auth tokens in production
      // We only manually set cookies for localhost development

      // Check cookies after a brief delay to see if they were updated: the
      // browser applies Set-Cookie after the fetch settles, so reading the jar
      // synchronously here can miss the very update being logged.
      //
      // It does nothing but log. No retry, no refetch, no scheduling — nothing
      // downstream waits on it and its result is never read, so an exception in
      // it cannot break a query's delivery. It could still take down whatever
      // is running when it fires, which is what happened: a suite triggered a
      // refresh, finished, jsdom was torn down, and 100ms later this touched
      // `document` in bare node and threw where no `catch` could reach it.
      //
      // Cancelled on teardown would be better than guarded, but there is
      // nothing to cancel it: this is a module-level fire-and-forget function
      // with no instance, no component and no lifecycle hook that owns it. So
      // it is made self-limiting instead — at most one is ever outstanding, and
      // a second refresh cancels the first — and defended twice over: not
      // scheduled without a DOM, dropped if the DOM went away between being
      // scheduled and firing, and unable to throw regardless.
      if (pendingCookieCheck) clearTimeout(pendingCookieCheck);
      pendingCookieCheck = typeof document === 'undefined' ? null : setTimeout(() => {
        pendingCookieCheck = null;
        if (typeof document === 'undefined') return;

        try {
          debug.auth("Cookies after refresh response:", cookieJarForDebug());

          const authTokenAfter = AuthStorage.getAuthToken();
          const refreshTokenAfter = AuthStorage.getRefreshToken();
          debug.auth("Token check after refresh:", {
            authTokenFromCookie: authTokenAfter ? "Present" : "Missing",
            refreshTokenFromCookie: refreshTokenAfter ? "Present" : "Missing",
            authTokenLength: authTokenAfter?.length,
            refreshTokenLength: refreshTokenAfter?.length
          });
        } catch (error) {
          debug.error("Post-refresh cookie check failed (logging only):", error);
        }
      }, 100);
    }

    return response.RefreshToken;
  } catch (error) {
    debug.error("Token refresh failed:", error);
    // Only clear tokens if the refresh actually failed
    // This allows retry logic to work properly
    throw error;
  }
};

export const updateUserDetails = () => ({
  mutationFn: async (user: UpdateUserInput) => {
    const client = await AuthenticatedClient();
    const response = await client.request(mutateUpdateUserDetails, {
      input: user
    });
    return response.UpdateUserDetails;
  }
})

// Count without the rows, for the profile page's status tiles.
export const fetchUserAnimeCount = (variables: UserAnimeCountQueryVariables) => ({
  queryKey: ["user-anime-count", variables],
  queryFn: async (): Promise<UserAnimeCountQuery["UserAnimes"]> => {
    const client = await AuthenticatedClient();
    const response = await client.request(queryUserAnimeCount, variables);
    return response.UserAnimes;
  },
});

export const fetchUserAnimes = (variables: UserAnimesQueryVariables) => ({
  queryKey: ["user-animes", variables],
  queryFn: async (): Promise<UserAnimesQuery["UserAnimes"]> => {
    const client = await AuthenticatedClient();
    const response = await client.request(queryUserAnimes, variables);
    return response.UserAnimes;
  },
});

export const fetchUserWorks = (variables: UserWorksQueryVariables) => ({
  queryKey: ["user-works", variables],
  queryFn: async (): Promise<UserWorksQuery["UserWorks"]> => {
    const client = await AuthenticatedClient();
    const response = await client.request(queryUserWorks, variables);
    return response.UserWorks;
  },
});

// One request for all per-status counts, replacing a count query per tab.
export const fetchUserAnimeStatusCounts = () => ({
  queryKey: ["user-anime-status-counts"],
  queryFn: async (): Promise<UserAnimeStatusCountsQuery["UserAnimeStatusCounts"]> => {
    const client = await AuthenticatedClient();
    const response = await client.request(queryUserAnimeStatusCounts, {});
    return response.UserAnimeStatusCounts;
  },
});

export const fetchUserWorkStatusCounts = () => ({
  queryKey: ["user-work-status-counts"],
  queryFn: async (): Promise<UserWorkStatusCountsQuery["UserWorkStatusCounts"]> => {
    const client = await AuthenticatedClient();
    const response = await client.request(queryUserWorkStatusCounts, {});
    return response.UserWorkStatusCounts;
  },
});


export const upsertAnime = () => ({
  mutationFn: async (input: { input: UserAnimeInput }) => {
    return authenticatedRequest(async (client) => {
      const response = await client.request(mutateAddAnime, input);
      return response.AddAnime;
    });
  }
})

export const deleteAnime = () => ({
  mutationFn: async (input: string) => {
    debug.anime("Sending input to DeleteAnime:", input);
    // Route through authenticatedRequest so an expired access token is
    // refreshed and retried, matching upsertAnime — a direct client call
    // failed with an auth error once the token expired (remove broken)
    return authenticatedRequest(async (client) => {
      const response = await client.request(mutateDeleteAnime, { input });
      return response.DeleteAnime;
    });
  }
})

// Add and update both go through AddWork: list-service keys the write on
// (user, work), so one call covers "put this on my shelf" and "change where I
// am in it". A separate update path would be two names for the same request.
export const upsertWork = () => ({
  mutationFn: async (input: { input: UserWorkInput }) => {
    return authenticatedRequest(async (client) => {
      const response = await client.request(mutateAddWork, input);
      return response.AddWork;
    });
  }
})

export const deleteWork = () => ({
  mutationFn: async (input: string) => {
    // Through authenticatedRequest so an expired access token is refreshed and
    // retried, for the reason deleteAnime documents: a direct client call fails
    // once the token expires and the removal silently does nothing.
    return authenticatedRequest(async (client) => {
      const response = await client.request(mutateDeleteWork, { input });
      return response.DeleteWork;
    });
  }
})

// Per-episode progress. Separate from the anime query because it is the
// viewer's data rather than the show's, and only a signed-in reader has any.
export const watchedEpisodes = (animeID: string) => ({
  queryKey: ["watched-episodes", animeID],
  queryFn: async () => {
    return authenticatedRequest(async (client) => {
      const response = await client.request(queryWatchedEpisodes, { animeID });
      return response.WatchedEpisodes;
    });
  }
})

export const markEpisodeWatched = () => ({
  mutationFn: async (input: { input: MarkEpisodeInput }) => {
    return authenticatedRequest(async (client) => {
      const response = await client.request(mutateMarkEpisodeWatched, input);
      return response.MarkEpisodeWatched;
    });
  }
})

export const unmarkEpisodeWatched = () => ({
  mutationFn: async (input: { input: MarkEpisodeInput }) => {
    return authenticatedRequest(async (client) => {
      const response = await client.request(mutateUnmarkEpisodeWatched, input);
      return response.UnmarkEpisodeWatched;
    });
  }
})

export const readChapters = (workID: string) => ({
  queryKey: ["read-chapters", workID],
  queryFn: async () => {
    return authenticatedRequest(async (client) => {
      const response = await client.request(queryReadChapters, { workID });
      return response.ReadChapters;
    });
  }
})

export const markChapterRead = () => ({
  mutationFn: async (input: { input: MarkChapterInput }) => {
    return authenticatedRequest(async (client) => {
      const response = await client.request(mutateMarkChapterRead, input);
      return response.MarkChapterRead;
    });
  }
})

export const unmarkChapterRead = () => ({
  mutationFn: async (input: { input: MarkChapterInput }) => {
    return authenticatedRequest(async (client) => {
      const response = await client.request(mutateUnmarkChapterRead, input);
      return response.UnmarkChapterRead;
    });
  }
})

/** The cast sizes a request may ask for. Mirrors anime-api's pagination package. */
export const CHARACTER_PAGE_SIZE = 24;

/** The role filter the cast is asked for in; `ALL` is no filter. */
export type CharacterRoleFilter = 'ALL' | 'MAIN' | 'SUPPORTING' | 'MINOR';

/**
 * One page of an anime's cast, already ordered by anime-api (main characters
 * first, voice actors original cast first). Keyed on everything that changes
 * the answer, so each role and page caches on its own.
 */
export const getCharacterPage = (
  animeId: string,
  role: CharacterRoleFilter = 'ALL',
  page = 1,
  perPage = CHARACTER_PAGE_SIZE,
) => ({
  queryKey: ['characterPage', animeId, role, page, perPage],
  queryFn: async () => {
    const client = await AuthenticatedClient();
    const data = await client.request(queryCharacterPageByAnimeID, {
      animeId,
      role: role as any,
      page,
      perPage,
    });
    return data.characterPageByAnimeId;
  },
});

/**
 * One page of a work's cast, by the work's slug. The same shape as an anime's
 * page, with `staff` filled in as empty: a manga has no voice actors, so the
 * shared card renders without that line.
 */
export const getWorkCharacterPage = (
  slug: string,
  role: CharacterRoleFilter = 'ALL',
  page = 1,
  perPage = CHARACTER_PAGE_SIZE,
) => ({
  queryKey: ['workCharacterPage', slug, role, page, perPage],
  queryFn: async () => {
    const client = await AuthenticatedClient();
    const data = await client.request(queryCharacterPageByWorkSlug, {
      slug,
      role: role as any,
      page,
      perPage,
    });
    const cast = data.workBySlug?.characterPage;
    if (!cast) return null;
    return {
      ...cast,
      characters: cast.characters.map((entry) => ({ ...entry, staff: [] })),
    };
  },
});


// ── Follow graph ────────────────────────────────────────────────────────────
//
// Reads go through authenticatedRequest too: the lists are viewer-aware (an
// approval-required account shows names only to its followers), so the
// cookies have to ride along even though the queries themselves are public.

export const fetchPublicUserFollowInfo = (username: string) => ({
  queryKey: ['public-user-follow-info', username],
  queryFn: async () => {
    return authenticatedRequest(async (client) => {
      const response: any = await client.request(queryPublicUserFollowInfo, { username });
      return response.userByUsername;
    });
  }
});

export const fetchFollowSettings = () => ({
  queryKey: ['follow-settings'],
  queryFn: async (): Promise<{ followApprovalRequired: boolean }> => {
    return authenticatedRequest(async (client) => {
      const response: any = await client.request(queryFollowSettings);
      return { followApprovalRequired: !!response.UserDetails?.followApprovalRequired };
    });
  }
});

export const fetchFollowers = (userID: string, page = 1, limit = 20) => ({
  queryKey: ['followers', userID, page, limit],
  queryFn: async () => {
    return authenticatedRequest(async (client) => {
      const response: any = await client.request(queryFollowers, { userID, page, limit });
      return response.followers;
    });
  }
});

export const fetchFollowing = (userID: string, page = 1, limit = 20) => ({
  queryKey: ['following', userID, page, limit],
  queryFn: async () => {
    return authenticatedRequest(async (client) => {
      const response: any = await client.request(queryFollowing, { userID, page, limit });
      return response.following;
    });
  }
});

export const fetchFollowRequests = (page = 1, limit = 20) => ({
  queryKey: ['follow-requests', page, limit],
  queryFn: async () => {
    return authenticatedRequest(async (client) => {
      const response: any = await client.request(queryFollowRequests, { page, limit });
      return response.followRequests;
    });
  }
});

export const followUser = () => ({
  mutationFn: async (userID: string): Promise<string> => {
    return authenticatedRequest(async (client) => {
      const response: any = await client.request(mutateFollow, { userID });
      return response.follow;
    });
  }
});

export const unfollowUser = () => ({
  mutationFn: async (userID: string): Promise<boolean> => {
    return authenticatedRequest(async (client) => {
      const response: any = await client.request(mutateUnfollow, { userID });
      return response.unfollow;
    });
  }
});

export const acceptFollowRequest = () => ({
  mutationFn: async (followerID: string): Promise<boolean> => {
    return authenticatedRequest(async (client) => {
      const response: any = await client.request(mutateAcceptFollowRequest, { followerID });
      return response.acceptFollowRequest;
    });
  }
});

export const declineFollowRequest = () => ({
  mutationFn: async (followerID: string): Promise<boolean> => {
    return authenticatedRequest(async (client) => {
      const response: any = await client.request(mutateDeclineFollowRequest, { followerID });
      return response.declineFollowRequest;
    });
  }
});

export const removeFollower = () => ({
  mutationFn: async (followerID: string): Promise<boolean> => {
    return authenticatedRequest(async (client) => {
      const response: any = await client.request(mutateRemoveFollower, { followerID });
      return response.removeFollower;
    });
  }
});

// ── Feed and inbox ──────────────────────────────────────────────────────────

export const fetchFeed = (page = 1, limit = 24) => ({
  queryKey: ['feed', page, limit],
  queryFn: async () => {
    return authenticatedRequest(async (client) => {
      const response: any = await client.request(queryFeed, { page, limit });
      return response.feed;
    });
  }
});

export const fetchUserActivity = (userID: string, page = 1, limit = 12) => ({
  queryKey: ['user-activity', userID, page, limit],
  queryFn: async () => {
    return authenticatedRequest(async (client) => {
      const response: any = await client.request(queryUserActivity, { userID, page, limit });
      return response.userActivity;
    });
  }
});

export const fetchNotifications = (page = 1, limit = 20, unreadOnly = false) => ({
  queryKey: ['notifications', page, limit, unreadOnly],
  queryFn: async () => {
    return authenticatedRequest(async (client) => {
      const response: any = await client.request(queryNotifications, { page, limit, unreadOnly });
      return response.notifications;
    });
  }
});

export const fetchUnreadNotificationCount = () => ({
  queryKey: ['unread-notification-count'],
  queryFn: async (): Promise<number> => {
    return authenticatedRequest(async (client) => {
      const response: any = await client.request(queryUnreadNotificationCount);
      return response.unreadNotificationCount ?? 0;
    });
  }
});

export const markNotificationsRead = () => ({
  mutationFn: async (ids: string[]): Promise<boolean> => {
    return authenticatedRequest(async (client) => {
      const response: any = await client.request(mutateMarkNotificationsRead, { ids });
      return response.markNotificationsRead;
    });
  }
});

export const markAllNotificationsRead = () => ({
  mutationFn: async (): Promise<boolean> => {
    return authenticatedRequest(async (client) => {
      const response: any = await client.request(mutateMarkAllNotificationsRead);
      return response.markAllNotificationsRead;
    });
  }
});

export const fetchNotificationPreferences = () => ({
  queryKey: ['notification-preferences'],
  queryFn: async () => {
    return authenticatedRequest(async (client) => {
      const response: any = await client.request(queryNotificationPreferences);
      return response.notificationPreferences;
    });
  }
});

export const updateNotificationPreference = () => ({
  mutationFn: async (input: { type: string; channel: string; enabled: boolean }) => {
    return authenticatedRequest(async (client) => {
      const response: any = await client.request(mutateUpdateNotificationPreference, input as any);
      return response.updateNotificationPreference;
    });
  }
});
