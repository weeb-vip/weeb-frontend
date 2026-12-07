/**
 * Calls `onNear` once, when the element comes within `margin` of the viewport.
 *
 * For work that belongs below the fold -- a section's data, its images -- and
 * must not compete with what is on screen when the page opens. Fires at once
 * where there is no IntersectionObserver, so nothing is ever left unloaded.
 */
export function nearViewport(
  node: HTMLElement,
  params: { onNear: () => void; margin?: string }
): { destroy: () => void } {
  if (typeof IntersectionObserver === 'undefined') {
    params.onNear();
    return { destroy() {} };
  }

  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        observer.disconnect();
        params.onNear();
      }
    },
    // A screen's worth ahead by default, so the content is usually there by
    // the time the reader scrolls to it.
    { rootMargin: `${params.margin ?? '100%'} 0px` }
  );
  observer.observe(node);
  return { destroy: () => observer.disconnect() };
}
