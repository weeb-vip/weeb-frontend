<script lang="ts">
  import { formatDateUTC } from '$lib/services/utils';
  import { allStudios, licensorList } from '$lib/components/show/ShowContent.rules';
  import InfoList, { presentRows } from '$lib/components/show/InfoList';

  /**
   * An anime's reference facts, ordered by what a reader looks up first --
   * who made it, from what, when -- with the other titles last, because they
   * are the longest and the least read.
   *
   * No "Rating" row: the API's `rating` is the score ("8.6"), which the hero
   * already shows beside its star; listed here it read as an age rating.
   *
   * Presentational -- no bloc.
   */
  let { anime }: { anime: any } = $props();

  const rows = $derived(
    presentRows([
      { label: 'Studios', value: allStudios(anime?.studios) ?? '' },
      anime?.source && {
        label: 'Source',
        // The value stays the category MyAnimeList records -- "Light novel" --
        // and becomes a link once we know which work it is.
        value: anime.source,
        href: anime.sourceWork?.urlSlug ? `/manga/${anime.sourceWork.urlSlug}` : undefined,
        title: anime.sourceWork?.titleEn || anime.sourceWork?.titleJp || undefined,
      },
      { label: 'Broadcast', value: anime?.broadcast ?? '' },
      // Always present: "when did it run" is the one unconditional fact.
      {
        label: 'Aired',
        value: `${formatDateUTC(anime?.startDate, 'Unknown')} – ${formatDateUTC(anime?.endDate, 'Ongoing')}`,
      },
      { label: 'Licensors', value: licensorList(anime?.licensors) ?? '' },
      { label: 'Japanese', value: anime?.titleJp ?? '', lang: 'ja' },
      { label: 'Romaji', value: anime?.titleRomaji ?? '' },
      { label: 'Synonyms', value: (anime?.titleSynonyms ?? []).join(', ') },
    ]),
  );
</script>

<InfoList {rows} />
