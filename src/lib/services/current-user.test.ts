import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readable, writable } from 'svelte/store';
import { QueryClient, QueryObserver } from '@tanstack/svelte-query';

/**
 * The signed-in visitor's record is asked for once per page load at most, and
 * not at all when the root layout's server load already fetched it. Every
 * `getUserDetails` request goes through `getUser().queryFn`, so counting calls
 * to it counts requests.
 */
const fetchUserDetails = vi.fn();

vi.mock('$lib/services/query-options', async (importOriginal) => ({
  ...(await importOriginal<typeof import('$lib/services/query-options')>()),
  getUser: () => ({ queryKey: ['svelte', 'users', 'user'], queryFn: fetchUserDetails })
}));

import {
  CURRENT_USER_KEY,
  CURRENT_USER_STALE_TIME,
  currentUserQueryOptions,
  forgetCurrentUser,
  fullCurrentUserQueryOptions,
  isUserSummary,
  seedCurrentUser
} from './current-user';
import { getQueryClient } from './query-client';
import { queryKeys } from './query-hooks';
import { reactiveScope } from '$lib/components/__tests__/reactive-scope.svelte';
import {
  UserProfileWrapperBloc,
  createUserQuery
} from '$lib/components/profile/UserProfileWrapper/UserProfileWrapper.bloc.svelte';
import { MobileDrawerBloc } from '$lib/components/shell/MobileDrawer/MobileDrawer.bloc.svelte';
import { realUserFetch } from '$lib/components/shell/AuthInitializer/AuthInitializer.bloc.svelte';

/** What the root layout's server load hands down: no email, no sessions. */
const SUMMARY = {
  id: 'u1',
  username: 'ada',
  firstname: 'Ada',
  lastname: 'Lovelace',
  profileImageUrl: 'ada.png'
};

/** What getUserDetails answers. */
const FULL = {
  ...SUMMARY,
  email: 'ada@example.com',
  language: 'EN',
  bio: 'Counting.',
  bannerImageUrl: null,
  accentColor: 'violet',
  listsPublic: true,
  active_sessions: []
};

const freshClient = () =>
  new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: Infinity } } });

const settle = () => new Promise((resolve) => setTimeout(resolve, 5));

/** The header's account slot, wired to the real query on `client`. */
function header(client: QueryClient, isLoggedIn = true) {
  const auth = readable({ isLoggedIn, isAuthInitialized: true });
  return new UserProfileWrapperBloc({
    auth,
    userQuery: createUserQuery({ auth, client }),
    drawer: { open: () => {} },
    prompt: { requestLogin: () => {}, requestRegister: () => {} }
  });
}

/** The mobile drawer, wired to the real query on `client`. */
function drawer(client: QueryClient, isLoggedIn = true) {
  const auth = readable({ isLoggedIn, isAuthInitialized: true });
  return new MobileDrawerBloc({
    drawer: Object.assign(writable(false), { close: () => {} }),
    auth,
    userQuery: createUserQuery({ auth, client }),
    preferences: Object.assign(readable({ titleLanguage: 'english' as const }), {
      toggleTitleLanguage: () => {}
    }),
    route: readable('/'),
    bodyScroll: { lock: () => {}, unlock: () => {} },
    prompt: { requestLogin: () => {}, requestRegister: () => {} },
    signOutService: { signOut: async () => {} },
    session: { clear: () => {} },
    navigate: () => {}
  });
}

const scopes: (() => void)[] = [];
beforeEach(() => {
  fetchUserDetails.mockReset();
  fetchUserDetails.mockResolvedValue(FULL);
});
afterEach(() => {
  while (scopes.length) scopes.pop()!();
});

describe('the current-user key', () => {
  it('is the one every reader, writer and invalidation uses', () => {
    expect(CURRENT_USER_KEY).toEqual(['svelte', 'users', 'user']);
    expect(queryKeys.user()).toEqual(CURRENT_USER_KEY);
    expect(currentUserQueryOptions().queryKey).toEqual(CURRENT_USER_KEY);
    expect(fullCurrentUserQueryOptions().queryKey).toEqual(CURRENT_USER_KEY);
  });

  it('sits under the users prefix, so clearing that clears it', () => {
    expect(CURRENT_USER_KEY.slice(0, 2)).toEqual(queryKeys.users());
  });

  it('stays fresh for five minutes', () => {
    expect(currentUserQueryOptions().staleTime).toBe(CURRENT_USER_STALE_TIME);
    expect(CURRENT_USER_STALE_TIME).toBe(5 * 60 * 1000);
  });
});

describe('isUserSummary', () => {
  it('tells the SSR summary from the full row by the email field', () => {
    expect(isUserSummary(SUMMARY)).toBe(true);
    expect(isUserSummary(FULL)).toBe(false);
    expect(isUserSummary({ ...FULL, email: null })).toBe(false);
  });

  it('is false for nothing at all', () => {
    expect(isUserSummary(undefined)).toBe(false);
    expect(isUserSummary(null)).toBe(false);
  });
});

describe('seedCurrentUser', () => {
  it('writes the server’s record under the key, fresh', () => {
    const client = freshClient();

    expect(seedCurrentUser(client, SUMMARY)).toBe(true);

    expect(client.getQueryData(CURRENT_USER_KEY)).toEqual(SUMMARY);
    expect(client.getQueryState(CURRENT_USER_KEY)?.isInvalidated).toBe(false);
    expect(client.getQueryState(CURRENT_USER_KEY)?.dataUpdatedAt).toBeGreaterThan(0);
  });

  it('writes nothing when the server had no record', () => {
    const client = freshClient();

    expect(seedCurrentUser(client, null)).toBe(false);
    expect(seedCurrentUser(client, undefined)).toBe(false);
    expect(seedCurrentUser(client, { username: 'no-id' } as never)).toBe(false);
    expect(client.getQueryData(CURRENT_USER_KEY)).toBeUndefined();
  });

  it('never replaces a full row with the summary', () => {
    const client = freshClient();
    client.setQueryData(CURRENT_USER_KEY, FULL);

    expect(seedCurrentUser(client, SUMMARY)).toBe(false);
    expect(client.getQueryData(CURRENT_USER_KEY)).toEqual(FULL);
  });

  it('upgrades a summary to the full row', () => {
    const client = freshClient();
    seedCurrentUser(client, SUMMARY);

    expect(seedCurrentUser(client, FULL)).toBe(true);
    expect(client.getQueryData(CURRENT_USER_KEY)).toEqual(FULL);
  });
});

describe('a signed-in load with the SSR user', () => {
  it('makes no getUserDetails request: header and drawer read the seeded record', async () => {
    const client = freshClient();
    seedCurrentUser(client, SUMMARY);

    const top = header(client);
    const side = drawer(client);
    scopes.push(reactiveScope(() => top.displayUser, () => side.user));
    await settle();

    expect(fetchUserDetails).not.toHaveBeenCalled();
    expect(top.displayUser).toEqual(SUMMARY);
    expect(top.status).toBe('ready');
    expect(side.user).toEqual(SUMMARY);
    expect(client.getQueryData(CURRENT_USER_KEY)).toEqual(SUMMARY);
  });

  it('still makes none when more readers mount later', async () => {
    const client = freshClient();
    seedCurrentUser(client, SUMMARY);

    for (let i = 0; i < 4; i++) {
      const top = header(client);
      scopes.push(reactiveScope(() => top.displayUser));
    }
    await settle();

    expect(fetchUserDetails).not.toHaveBeenCalled();
  });

  it('fetches again once the record has gone stale', async () => {
    const client = freshClient();
    seedCurrentUser(client, SUMMARY, Date.now() - CURRENT_USER_STALE_TIME - 1);

    const top = header(client);
    scopes.push(reactiveScope(() => top.displayUser));
    await vi.waitFor(() => expect(top.displayUser).toEqual(FULL));

    expect(fetchUserDetails).toHaveBeenCalledTimes(1);
  });

  it('identifies for analytics from the cache, without a request', async () => {
    seedCurrentUser(getQueryClient(), SUMMARY);

    await expect(realUserFetch.fetch()).resolves.toEqual(SUMMARY);
    expect(fetchUserDetails).not.toHaveBeenCalled();

    forgetCurrentUser(getQueryClient());
  });
});

describe('a load without the SSR user', () => {
  it('has the header and the drawer share one request', async () => {
    const client = freshClient();

    const top = header(client);
    const side = drawer(client);
    scopes.push(reactiveScope(() => top.displayUser, () => side.user));
    await vi.waitFor(() => expect(top.displayUser).toEqual(FULL));

    expect(side.user).toEqual(FULL);
    expect(fetchUserDetails).toHaveBeenCalledTimes(1);
  });

  it('has analytics join the request already in flight rather than start its own', async () => {
    let answer!: (user: typeof FULL) => void;
    fetchUserDetails.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    const client = getQueryClient();

    const top = header(client);
    scopes.push(reactiveScope(() => top.displayUser));
    const identified = realUserFetch.fetch();
    answer(FULL);

    await expect(identified).resolves.toEqual(FULL);
    expect(fetchUserDetails).toHaveBeenCalledTimes(1);

    forgetCurrentUser(client);
  });

  it('asks nothing while signed out', async () => {
    const client = freshClient();

    const top = header(client, false);
    scopes.push(reactiveScope(() => top.status));
    await settle();

    expect(fetchUserDetails).not.toHaveBeenCalled();
  });
});

describe('surfaces that need the whole row', () => {
  it('fetch it once over a seeded summary, and every reader gets it', async () => {
    const client = freshClient();
    seedCurrentUser(client, SUMMARY);

    const top = header(client);
    scopes.push(reactiveScope(() => top.displayUser));
    const observer = new QueryObserver(client, fullCurrentUserQueryOptions());
    const stop = observer.subscribe(() => {});
    scopes.push(stop);

    await vi.waitFor(() => expect(client.getQueryData(CURRENT_USER_KEY)).toEqual(FULL));
    expect(fetchUserDetails).toHaveBeenCalledTimes(1);
    await vi.waitFor(() => expect(top.displayUser).toEqual(FULL));
  });

  it('fetch nothing when the full row is already cached', async () => {
    const client = freshClient();
    client.setQueryData(CURRENT_USER_KEY, FULL);

    const observer = new QueryObserver(client, fullCurrentUserQueryOptions());
    scopes.push(observer.subscribe(() => {}));
    await settle();

    expect(fetchUserDetails).not.toHaveBeenCalled();
  });
});

describe('forgetCurrentUser', () => {
  it('drops the record, so the next sign-in in this tab starts clean', () => {
    const client = freshClient();
    client.setQueryData(CURRENT_USER_KEY, FULL);

    forgetCurrentUser(client);

    expect(client.getQueryData(CURRENT_USER_KEY)).toBeUndefined();
  });
});
