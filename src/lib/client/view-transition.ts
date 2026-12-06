import type { OnNavigate } from '@sveltejs/kit';
import { isFeatureEnabled } from '$lib/utils/analytics';

/**
 * The PostHog flag the page transitions ship behind. Off -- including before
 * PostHog has loaded its flags -- every navigation is an ordinary one, exactly
 * as before transitions existed. In dev, `?ff=title-page-transition` turns it on.
 */
export const PAGE_TRANSITION_FLAG = 'title-page-transition';

/** What this needs from the document and the window; real ones by default. */
export interface ViewTransitionEnv {
  /** Whether the transitions are switched on for this visitor. */
  enabled: () => boolean;
  startViewTransition?: (update: () => Promise<void>) => unknown;
  /**
   * Marks the document while a title morph runs (`data-vt="title"`), so the
   * stylesheet can hold the rest of the page back behind the moving pieces,
   * and clears the mark once the transition has finished.
   */
  markTitleMorph?: (transition: unknown) => void;
  reducedMotion: () => boolean;
  /** Resolves once the new page's morphing images can be painted. */
  imagesReady?: () => Promise<void>;
}

/** The longest the transition waits for an image before it goes anyway. */
export const IMAGE_WAIT_MS = 250;

/**
 * Waits for the images inside named elements -- the art that morphs -- to
 * decode. The browser snapshots the new page as soon as the update finishes,
 * and an image that is cached but not yet decoded snapshots as nothing: the
 * morph lands on an empty band and the art pops in after it. Capped, so a slow
 * image can never hold the navigation up.
 */
function namedImagesReady(): Promise<void> {
  const images = Array.from(
    document.querySelectorAll<HTMLImageElement>('[style*="view-transition-name"] img'),
  );
  if (images.length === 0) return Promise.resolve();
  const decoded = Promise.all(images.map((img) => img.decode().catch(() => undefined)));
  const cap = new Promise((resolve) => setTimeout(resolve, IMAGE_WAIT_MS));
  return Promise.race([decoded, cap]).then(() => undefined);
}

function browserEnv(): ViewTransitionEnv {
  const doc = document as Document & {
    startViewTransition?: (update: () => Promise<void>) => unknown;
  };
  return {
    enabled: () => isFeatureEnabled(PAGE_TRANSITION_FLAG),
    startViewTransition: doc.startViewTransition?.bind(doc),
    reducedMotion: () => window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    imagesReady: namedImagesReady,
    markTitleMorph: (transition) => {
      // Only when the page leaving has a title's pieces to move -- every other
      // navigation keeps the quick crossfade.
      if (!document.querySelector('[style*="view-transition-name: title-art-"]')) return;
      const root = document.documentElement;
      root.dataset.vt = 'title';
      const finished = (transition as { finished?: Promise<unknown> } | undefined)?.finished;
      const clear = () => delete root.dataset.vt;
      if (finished) finished.then(clear, clear);
      else clear();
    },
  };
}

/**
 * Wraps a client-side navigation in a view transition, for SvelteKit's
 * `onNavigate`.
 *
 * `onNavigate` runs after the next page's data has loaded and just before it
 * renders, so the wait happens first -- with the loading bar showing -- and
 * the transition only covers the swap itself. Elements that carry the same
 * `view-transition-name` on both pages (the homepage hero's art and title, and
 * the title page's) morph from one into the other; everything else crossfades.
 *
 * Returns nothing -- an ordinary navigation -- while the feature flag is off,
 * without browser support, for a reader who asked for reduced motion, and for
 * a navigation within the page.
 */
export function transitionNavigation(
  navigation: Pick<OnNavigate, 'from' | 'to' | 'complete'>,
  env: ViewTransitionEnv = browserEnv(),
): Promise<void> | undefined {
  if (!env.enabled() || !env.startViewTransition || env.reducedMotion()) return;
  const from = navigation.from?.url;
  const to = navigation.to?.url;
  if (from && to && from.pathname === to.pathname) return;

  return new Promise((resolve) => {
    const transition = env.startViewTransition!(async () => {
      resolve();
      await navigation.complete;
      await env.imagesReady?.();
    });
    env.markTitleMorph?.(transition);
  });
}
