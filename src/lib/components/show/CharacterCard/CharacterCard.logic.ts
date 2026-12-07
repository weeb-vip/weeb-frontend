/** A voice actor as the cards read one. */
export interface StaffLike {
  id?: string | null;
  slug?: string | null;
  givenName?: string | null;
  familyName?: string | null;
  language?: string | null;
  [key: string]: unknown;
}

/** One character and everyone who voiced them. */
export interface CharacterEntry {
  character: {
    id?: string | null;
    name?: string | null;
    role?: string | null;
    [key: string]: unknown;
  };
  staff?: StaffLike[] | null;
}

/** The original cast first, then the English dub, then every other dub. */
function languageRank(language: string | null | undefined): number {
  const value = (language ?? '').toLowerCase();
  if (value === 'japanese') return 0;
  if (value === 'english') return 1;
  return 2;
}

/**
 * A character's voice actors in a stable, readable order: Japanese, English,
 * then the other languages alphabetically, by name within each. anime-api's
 * paged query already sends them this way; sorting again here keeps the card
 * right for any caller that does not (a story, an older query).
 */
export function orderVoiceActors<T extends StaffLike>(staff: readonly T[] | null | undefined): T[] {
  return [...(staff ?? [])].sort(
    (a, b) =>
      languageRank(a.language) - languageRank(b.language) ||
      (a.language ?? '').localeCompare(b.language ?? '') ||
      (a.familyName ?? '').localeCompare(b.familyName ?? '') ||
      (a.givenName ?? '').localeCompare(b.givenName ?? '')
  );
}

/** Whether the role reads as a lead, which is the only distinction the cards draw. */
export function isLeadRole(role: string | null | undefined): boolean {
  const value = (role ?? '').toLowerCase();
  return value.includes('main') || value.includes('protagonist');
}

/** "Monkey D. Luffy"-style display name for a voice actor; empty parts dropped. */
export function staffName(staff: StaffLike): string {
  return [staff.givenName, staff.familyName].filter(Boolean).join(' ');
}

/** Where a voice actor's page lives. */
export function staffHref(staff: StaffLike): string {
  return `/people/${staff.slug || staff.id}`;
}
