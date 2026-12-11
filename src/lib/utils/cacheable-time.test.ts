import { describe, it, expect } from 'vitest';
import { hourFloored, HOUR_MS } from './cacheable-time';

describe('hourFloored', () => {
  const at = Date.UTC(2026, 11, 11, 15, 10, 53, 836);

  it('drops minutes, seconds and milliseconds', () => {
    expect(hourFloored(0, at).toISOString()).toBe('2026-12-11T15:00:00.000Z');
  });

  it('applies the offset before flooring', () => {
    expect(hourFloored(-24 * HOUR_MS, at).toISOString()).toBe('2026-12-10T15:00:00.000Z');
    expect(hourFloored(-HOUR_MS, at).toISOString()).toBe('2026-12-11T14:00:00.000Z');
  });

  it('gives every moment within an hour the same value, so the query URL is shared', () => {
    const start = Date.UTC(2026, 11, 11, 15, 0, 0, 0);
    const a = hourFloored(-24 * HOUR_MS, start).getTime();
    const b = hourFloored(-24 * HOUR_MS, start + HOUR_MS - 1).getTime();
    expect(a).toBe(b);
    expect(hourFloored(-24 * HOUR_MS, start + HOUR_MS).getTime()).toBe(a + HOUR_MS);
  });

  it('is never later than the unrounded time', () => {
    expect(hourFloored(0, at).getTime()).toBeLessThanOrEqual(at);
  });
});
