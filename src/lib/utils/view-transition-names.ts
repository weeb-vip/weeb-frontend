/**
 * The `view-transition-name`s a title carries, so the homepage hero and the
 * title page name the same show's pieces identically and each one moves from
 * where it sits on the homepage to where it sits on the title page. Keyed by
 * id: two different shows must never share a name, or a click from one would
 * morph into the other.
 *
 * A name is a CSS identifier, so the id is reduced to the characters one may
 * hold; the prefix keeps it from starting with a digit.
 */
export interface TitleTransitionNames {
  /** The key art. */
  art: string;
  /** The heading. */
  name: string;
  cover: string;
  score: string;
  genres: string;
  synopsis: string;
  /** Add to List, or the status menu. */
  action: string;
  /** Watch on. */
  platforms: string;
  /** "Season 1", or the homepage's airing badge. */
  eyebrow: string;
  /** The native title and series line. */
  sub: string;
  /** Score, rank and the facts line. */
  facts: string;
  /** The homepage's episode and air-time line. */
  extra: string;
  /** The homepage's View Details. */
  secondary: string;
  /**
   * The homepage's frosted panel, and an invisible frame around the same
   * content on the title page: a layer both pages have, drawn above the art
   * and below the pieces, so the panel morphs around them instead of hiding
   * them or appearing late.
   */
  panel: string;
}

export function titleTransitionNames(id: string | null | undefined): TitleTransitionNames | null {
  if (!id) return null;
  const safe = String(id).replace(/[^a-zA-Z0-9_-]/g, '-');
  return {
    art: `title-art-${safe}`,
    name: `title-name-${safe}`,
    cover: `title-cover-${safe}`,
    score: `title-score-${safe}`,
    genres: `title-genres-${safe}`,
    synopsis: `title-synopsis-${safe}`,
    action: `title-action-${safe}`,
    platforms: `title-platforms-${safe}`,
    eyebrow: `title-eyebrow-${safe}`,
    sub: `title-sub-${safe}`,
    facts: `title-facts-${safe}`,
    extra: `title-extra-${safe}`,
    secondary: `title-secondary-${safe}`,
    panel: `title-panel-${safe}`,
  };
}

/**
 * The transition class each piece moves with (view-transitions.css):
 * art crops as it changes shape, the heading and the cover scale, and text
 * blocks move without scaling so their type never stretches.
 */
export const TRANSITION_CLASS: Record<keyof TitleTransitionNames, string> = {
  art: 'title-art',
  name: 'title-name',
  cover: 'title-cover',
  score: 'title-move',
  genres: 'title-move',
  synopsis: 'title-move',
  action: 'title-move',
  platforms: 'title-move',
  eyebrow: 'title-move',
  sub: 'title-move',
  facts: 'title-move',
  // Only the homepage has these, so they fade and rise rather than move.
  extra: 'title-enter title-late',
  secondary: 'title-enter title-late',
  panel: 'title-panel',
};

/** `view-transition-name: x` as an inline style, or nothing. */
export function transitionStyle(name: string | null | undefined, cls = ''): string {
  if (!name) return '';
  return `view-transition-name: ${name};` + (cls ? ` view-transition-class: ${cls};` : '');
}

/** The inline style for one named piece of a title, or nothing without names. */
export function titlePieceStyle(
  names: TitleTransitionNames | null,
  piece: keyof TitleTransitionNames,
): string {
  return names ? transitionStyle(names[piece], TRANSITION_CLASS[piece]) : '';
}
