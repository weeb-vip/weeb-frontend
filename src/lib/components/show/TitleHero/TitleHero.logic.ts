/** One entry on the series line under the title. */
export interface TitleLink {
  label: string;
  href: string;
}

/** How many genre chips the hero shows before folding the rest into "+N". */
export const GENRE_LIMIT = 4;

/**
 * The genres up top, and how many were left out. The full list is below the
 * fold; the hero only has to say what kind of show this is.
 */
export function visibleGenres(
  genres: readonly string[],
  limit: number = GENRE_LIMIT,
): { shown: string[]; more: number } {
  const unique = [...new Set(genres.filter(Boolean))];
  if (unique.length <= limit) return { shown: unique, more: 0 };
  // Folding a single genre into "+1" saves no room; show it instead.
  if (unique.length === limit + 1) return { shown: unique, more: 0 };
  return { shown: unique.slice(0, limit), more: unique.length - limit };
}
