import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { render, screen, within } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { stubNeverLoadingImages } from '../../__tests__/jsdom-gaps';
import CharacterCard from './CharacterCard.svelte';
import {
  isLeadRole,
  orderVoiceActors,
  staffHref,
  staffName,
  type CharacterEntry,
  type StaffLike,
} from './CharacterCard.logic';

const va = (givenName: string, familyName: string, language: string | null, slug: string | null = null): StaffLike => ({
  id: `${givenName}-${familyName}`,
  slug,
  givenName,
  familyName,
  language,
});

const entry = (name: string | null, role: string | null, staff: StaffLike[] = []): CharacterEntry => ({
  character: { id: `c-${name}`, name, role },
  staff,
});

describe('orderVoiceActors', () => {
  it('puts the original cast first, then English, then the rest alphabetically', () => {
    const ordered = orderVoiceActors([
      va('Laura', 'Pastor', 'Spanish'),
      va('Bryn', 'Apprill', 'English'),
      va('Anna', 'Rossi', 'Italian'),
      va('Atsumi', 'Tanezaki', 'Japanese'),
    ]);

    expect(ordered.map((s) => s.language)).toEqual(['Japanese', 'English', 'Italian', 'Spanish']);
  });

  it('orders by family name, then given name, within a language', () => {
    const ordered = orderVoiceActors([
      va('B', 'Sato', 'Japanese'),
      va('A', 'Sato', 'Japanese'),
      va('Z', 'Abe', 'Japanese'),
    ]);

    expect(ordered.map(staffName)).toEqual(['Z Abe', 'A Sato', 'B Sato']);
  });

  it('copes with no staff at all, and never sorts the caller’s array in place', () => {
    expect(orderVoiceActors(null)).toEqual([]);
    const staff = [va('B', 'B', 'English'), va('A', 'A', 'Japanese')];
    orderVoiceActors(staff);
    expect(staff[0].givenName).toBe('B');
  });
});

describe('the small rules', () => {
  it('counts main and protagonist as leads, in any case, and nothing else', () => {
    expect(isLeadRole('Main')).toBe(true);
    expect(isLeadRole('PROTAGONIST')).toBe(true);
    expect(isLeadRole('Supporting')).toBe(false);
    expect(isLeadRole(null)).toBe(false);
  });

  it('links a voice actor by slug, falling back to the id', () => {
    expect(staffHref(va('A', 'B', null, 'a-b'))).toBe('/people/a-b');
    expect(staffHref(va('A', 'B', null))).toBe('/people/A-B');
  });

  it('drops a missing half of a name rather than printing "undefined"', () => {
    expect(staffName({ givenName: 'Mayumi', familyName: null })).toBe('Mayumi');
  });
});

describe('CharacterCard', () => {
  let restoreImages: () => void;
  beforeEach(() => {
    restoreImages = stubNeverLoadingImages();
  });
  afterEach(() => restoreImages());

  it('names the character, their role and the voice behind them', () => {
    render(CharacterCard, { props: { entry: entry('Fern', 'Main', [va('Kana', 'Ichinose', 'Japanese')]) } });

    expect(screen.getByText('Fern')).toBeInTheDocument();
    expect(screen.getByText('Main')).toHaveClass('main');
    expect(screen.getByRole('link', { name: /Kana Ichinose/ })).toHaveAttribute('href', '/people/Kana-Ichinose');
  });

  it('says "Unknown" and "Character" rather than leaving blanks', () => {
    render(CharacterCard, { props: { entry: entry(null, null) } });

    expect(screen.getByText('Unknown')).toBeInTheDocument();
    expect(screen.getByText('Character')).not.toHaveClass('main');
  });

  it('has nothing to open for a single voice actor', () => {
    const { container } = render(CharacterCard, {
      props: { entry: entry('Fern', 'Main', [va('Kana', 'Ichinose', 'Japanese')]) },
    });

    expect(container.querySelector('details')).toBeNull();
    expect(screen.queryByText(/more VA/)).not.toBeInTheDocument();
  });

  describe('with several voice actors', () => {
    const frieren = entry('Frieren', 'Main', [
      va('Laura', 'Pastor', 'Spanish'),
      va('Atsumi', 'Tanezaki', 'Japanese'),
      va('Bryn', 'Apprill', 'English'),
    ]);

    it('is a native disclosure, so it opens without a script', () => {
      const { container } = render(CharacterCard, { props: { entry: frieren } });

      const details = container.querySelector('details')!;
      expect(details).not.toBeNull();
      expect(details.open).toBe(false);
      expect(details.querySelector('summary')).toHaveTextContent('Frieren');
    });

    it('credits the original cast on its face, and counts the rest', () => {
      const { container } = render(CharacterCard, { props: { entry: frieren } });

      const summary = container.querySelector('summary')!;
      expect(summary).toHaveTextContent('Atsumi Tanezaki');
      expect(summary).toHaveTextContent('+2 more VAs');
      // No link nested in the summary: it would be unreachable by keyboard.
      expect(within(summary as HTMLElement).queryByRole('link')).toBeNull();
    });

    it('counts a single extra in the singular', () => {
      render(CharacterCard, {
        props: { entry: entry('Stark', 'Main', [va('A', 'B', 'Japanese'), va('C', 'D', 'English')]) },
      });

      expect(screen.getByText(/\+1 more VA$/)).toBeInTheDocument();
    });

    it('lists every voice actor, linked, original cast selected', async () => {
      const { container } = render(CharacterCard, { props: { entry: frieren } });

      await userEvent.click(container.querySelector('summary')!);

      const list = container.querySelector('.char-va-list') as HTMLElement;
      const links = within(list).getAllByRole('link');
      expect(links.map((a) => a.textContent?.replace(/\s+/g, ' ').trim())).toEqual([
        'Atsumi Tanezaki Japanese',
        'Bryn Apprill English',
        'Laura Pastor Spanish',
      ]);
    });
  });
});
