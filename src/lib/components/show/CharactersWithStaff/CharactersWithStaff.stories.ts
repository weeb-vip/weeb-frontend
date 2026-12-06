import type { Meta, StoryObj } from '@storybook/svelte';
import CharactersWithStaff from './CharactersWithStaff.svelte';
import { createQueryClient } from '$lib/services/query-client';
import {
  CharactersWithStaffBloc,
  type CharacterEntry,
  type CharacterPagePort,
} from './CharactersWithStaff.bloc.svelte';

function entry(
  name: string,
  role: string,
  voices: { givenName: string; familyName: string; language: string }[],
): CharacterEntry {
  return {
    character: { id: `char-${name.toLowerCase().replace(/\W+/g, '-')}`, name, role },
    staff: voices.map((va, i) => ({ id: `va-${name}-${i}`, slug: null, ...va })),
  };
}

const CAST: CharacterEntry[] = [
  entry('Frieren', 'Main', [
    { givenName: 'Atsumi', familyName: 'Tanezaki', language: 'Japanese' },
    { givenName: 'Bryn', familyName: 'Apprill', language: 'English' },
    { givenName: 'Laura', familyName: 'Pastor', language: 'Spanish' },
  ]),
  entry('Fern', 'Main', [{ givenName: 'Kana', familyName: 'Ichinose', language: 'Japanese' }]),
  entry('Stark', 'Supporting', [
    { givenName: 'Chiaki', familyName: 'Kobayashi', language: 'Japanese' },
    { givenName: 'Jordan', familyName: 'Dash Cruz', language: 'English' },
  ]),
  entry('Himmel', 'Supporting', [{ givenName: 'Nobuhiko', familyName: 'Okamoto', language: 'Japanese' }]),
  entry('Heiter', 'Supporting', [{ givenName: 'Hiroki', familyName: 'Touchi', language: 'Japanese' }]),
  entry('Eisen', 'Minor', [{ givenName: 'Yoji', familyName: 'Ueda', language: 'Japanese' }]),
  entry('Kraft', 'Minor', [{ givenName: 'Kenjiro', familyName: 'Tsuda', language: 'Japanese' }]),
];

type Result = 'ok' | 'long' | 'empty' | 'never' | 'fail' | 'no-minor';

/**
 * A page of the cast, stubbed, filtered the way anime-api filters. Each story
 * gets its own query client as well, so a story that is meant to be loading is
 * not served the previous story's cache.
 */
function stubPage(result: Result): CharacterPagePort {
  return (animeId, role) => ({
    queryKey: ['characterPage', animeId, role, result],
    queryFn: async () => {
      if (result === 'never') return new Promise<never>(() => {});
      if (result === 'fail') throw new Error('anime-api returned 503');
      const cast = result === 'empty' ? [] : result === 'no-minor' ? CAST.filter((e) => e.character.role !== 'Minor') : CAST;
      const inRole = role === 'ALL' ? cast : cast.filter((e) => e.character.role?.toUpperCase() === role);
      return {
        total: result === 'long' && role === 'ALL' ? 1313 : inRole.length,
        page: 1,
        perPage: 24,
        characters: inRole,
      };
    },
  });
}

function bloc(result: Result) {
  const b = new CharactersWithStaffBloc({
    source: () => ({ animeId: `anime-${result}`, castHref: '/anime/frieren/characters' }),
    characters: stubPage(result),
    queryClient: createQueryClient(),
  });
  b.request();
  return b;
}

const meta = {
  title: 'Composites/Show/CharactersWithStaff',
  component: CharactersWithStaff,
  tags: ['autodocs'],
} satisfies Meta<typeof CharactersWithStaff>;

export default meta;
type Story = StoryObj<typeof meta>;

/** The first page of the cast, importance first, with the role filters above it. */
export const Populated: Story = {
  args: { animeId: 'anime-ok', castHref: '/anime/frieren/characters', bloc: bloc('ok') },
};

/** A long-running series: the first page here, "View all" to the cast page. */
export const LongCast: Story = {
  args: { animeId: 'anime-long', castHref: '/anime/one-piece/characters', bloc: bloc('long') },
};

/** Waiting on the query: the skeleton, and nothing that could be mistaken for an answer. */
export const Loading: Story = {
  args: { animeId: 'anime-never', castHref: '/anime/frieren/characters', bloc: bloc('never') },
};

/** The fetch failed. A banner with a retry, not an empty state claiming there is no cast. */
export const FetchFailed: Story = {
  args: { animeId: 'anime-fail', castHref: '/anime/frieren/characters', bloc: bloc('fail') },
};

/** The query answered with nothing -- genuinely no character data for this show. */
export const NoCast: Story = {
  args: { animeId: 'anime-empty', castHref: '/anime/frieren/characters', bloc: bloc('empty') },
};

/** No minor roles at all: choosing "Minor" leaves the grid empty and offers the way back. */
export const FilteredToNothing: Story = {
  args: { animeId: 'anime-no-minor', castHref: '/anime/frieren/characters', bloc: bloc('no-minor') },
};
