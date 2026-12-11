/**
 * The one cache key the signed-in visitor's own record lives under. Every
 * reader, writer and invalidation goes through this (see `./current-user.ts`
 * for the options built on it); it sits under `['svelte', 'users']` so
 * clearing that prefix clears it.
 *
 * A module of its own, with no imports, so code that must stay loadable
 * outside a Vite build (the image-upload bloc) can name the key without
 * pulling in the GraphQL layer.
 */
export const CURRENT_USER_KEY = ['svelte', 'users', 'user'] as const;
