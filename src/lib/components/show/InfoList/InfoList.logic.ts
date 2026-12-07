export interface InfoRow {
  label: string;
  value: string;
  /** Makes the value a link. */
  href?: string;
  /** The link's tooltip. */
  title?: string;
  /** Marks a value in another language, e.g. "ja" for a Japanese title. */
  lang?: string;
}

/** Drops rows with nothing to say, so callers can list every field in order. */
export function presentRows(rows: (InfoRow | null | false | undefined | '' | 0)[]): InfoRow[] {
  return rows.filter((row): row is InfoRow => Boolean(row && row.value));
}
