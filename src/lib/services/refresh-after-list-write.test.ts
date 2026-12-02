import { describe, expect, it, vi } from 'vitest';

vi.mock('$app/navigation', () => ({ invalidateAll: vi.fn() }));

import { refreshAfterListWrite } from './refresh-after-list-write';

describe('refreshAfterListWrite', () => {
  it('invalidates the query cache and re-runs the page loaders in the browser', async () => {
    const order: string[] = [];
    const client = { invalidateQueries: vi.fn(async () => void order.push('queries')) };
    const reload = vi.fn(async () => void order.push('loaders'));

    await refreshAfterListWrite(client, reload, true);

    expect(order).toEqual(['queries', 'loaders']);
  });

  it('only invalidates the cache on the server, where there is no page to reload', async () => {
    const client = { invalidateQueries: vi.fn(async () => {}) };
    const reload = vi.fn(async () => {});

    await refreshAfterListWrite(client, reload, false);

    expect(client.invalidateQueries).toHaveBeenCalledOnce();
    expect(reload).not.toHaveBeenCalled();
  });

  it('does not reject when the reload fails, since the write already landed', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const client = { invalidateQueries: vi.fn(async () => {}) };

    await expect(
      refreshAfterListWrite(client, async () => Promise.reject(new Error('offline')), true),
    ).resolves.toBeUndefined();
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });
});
