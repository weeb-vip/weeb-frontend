/**
 * Times that go into a GraphQL query's variables, rounded down to the hour.
 *
 * Queries go out as GET by hash, and Cloudflare keys its cache on the full
 * URL, variables included (see persisted-fetch). A window computed from
 * `Date.now()` at millisecond precision makes every request a different URL:
 * nothing is ever shared, and every visitor's request crosses to the origin.
 * Flooring to the hour gives everyone the same URL for an hour, which is
 * well inside what an "airing around now" window can tolerate.
 */
export const HOUR_MS = 60 * 60 * 1000;

/** `now + offsetMs`, floored to the start of its UTC hour. */
export function hourFloored(offsetMs = 0, now: number = Date.now()): Date {
  const t = now + offsetMs;
  return new Date(t - (((t % HOUR_MS) + HOUR_MS) % HOUR_MS));
}
