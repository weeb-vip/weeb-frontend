import { GetImageFromAnime, getYearUTC } from '$lib/services/utils';
import { getSafeImageUrl } from '$lib/utils/image';

/** The fields of an anime a sub-page's hero reads. */
export interface SubpageAnime {
  id?: string | null;
  startDate?: string | null;
  studios?: unknown;
  [key: string]: unknown;
}

/**
 * Banner candidates, same order as the show page: the tvdb artwork synced to
 * the CDN first, the poster as a fallback. `GetImageFromAnime` returns a CDN
 * *slug*, not a URL -- `SafeImage` resolves it. Handing it `anime.imageUrl` (a
 * MyAnimeList address) is why the image was once broken.
 */
export function heroBannerSources(anime: SubpageAnime | null | undefined): string[] {
  if (!anime?.id) return [];
  return [getSafeImageUrl(anime.id, 'banners'), getSafeImageUrl(GetImageFromAnime(anime as any))].filter(
    Boolean,
  );
}

export function heroPosterSource(anime: SubpageAnime | null | undefined): string {
  return anime ? GetImageFromAnime(anime as any) : '';
}

/** The first studio, whether it arrived as a list or a bare string. */
export function heroStudio(anime: SubpageAnime | null | undefined): string | null {
  const studios = anime?.studios;
  const first = Array.isArray(studios) ? studios[0] : studios;
  return first ? String(first) : null;
}

/** "TBA" when there is no usable start date, matching the show page. */
export function heroYear(anime: SubpageAnime | null | undefined): string {
  return getYearUTC(anime?.startDate ?? undefined);
}
