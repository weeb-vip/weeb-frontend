import { describe, it, expect, vi } from 'vitest';
import { transitionNavigation, type ViewTransitionEnv } from '$lib/client/view-transition';

function nav(from: string, to: string) {
  return {
    from: { url: new URL(from, 'https://weeb.vip') } as any,
    to: { url: new URL(to, 'https://weeb.vip') } as any,
    complete: Promise.resolve(),
  };
}

function env(overrides: Partial<ViewTransitionEnv> = {}): ViewTransitionEnv & { start: ReturnType<typeof vi.fn> } {
  const start = vi.fn((update: () => Promise<void>) => {
    void update();
  });
  return { enabled: () => true, startViewTransition: start, reducedMotion: () => false, start, ...overrides } as any;
}

describe('transitionNavigation', () => {
  it('wraps a navigation to another page in a view transition', async () => {
    const e = env();

    const pending = transitionNavigation(nav('/', '/anime/frieren'), e);

    expect(pending).toBeInstanceOf(Promise);
    await pending;
    expect(e.start).toHaveBeenCalledTimes(1);
  });

  it('hands SvelteKit back control as soon as the snapshot is taken', async () => {
    let finish!: () => void;
    const complete = new Promise<void>((resolve) => (finish = resolve));
    const e = env();

    const pending = transitionNavigation({ ...nav('/', '/anime/frieren'), complete }, e);

    // Resolves before the navigation completes: SvelteKit must render the new
    // page inside the transition's update callback.
    await expect(pending).resolves.toBeUndefined();
    finish();
  });

  it('is an ordinary navigation while the feature flag is off', () => {
    const e = env({ enabled: () => false });

    expect(transitionNavigation(nav('/', '/anime/frieren'), e)).toBeUndefined();
    expect(e.start).not.toHaveBeenCalled();
  });

  it('is an ordinary navigation without browser support', () => {
    expect(transitionNavigation(nav('/', '/anime/frieren'), env({ startViewTransition: undefined }))).toBeUndefined();
  });

  it('is an ordinary navigation for a reader who asked for reduced motion', () => {
    const e = env({ reducedMotion: () => true });

    expect(transitionNavigation(nav('/', '/anime/frieren'), e)).toBeUndefined();
    expect(e.start).not.toHaveBeenCalled();
  });

  it('skips a navigation within the same page', () => {
    const e = env();

    expect(transitionNavigation(nav('/anime/frieren', '/anime/frieren#episodes'), e)).toBeUndefined();
    expect(e.start).not.toHaveBeenCalled();
  });

  it('waits for the new page’s morphing images before the snapshot', async () => {
    const order: string[] = [];
    let update!: () => Promise<void>;
    const e = env({
      startViewTransition: vi.fn((fn: () => Promise<void>) => {
        update = fn;
      }),
      imagesReady: async () => {
        order.push('images');
      },
    });
    const navigation = nav('/', '/anime/frieren');
    navigation.complete = navigation.complete.then(() => {
      order.push('rendered');
    });

    const pending = transitionNavigation(navigation, e);
    await update();
    await pending;

    expect(order).toEqual(['rendered', 'images']);
  });
});
