import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import InfoList from './InfoList.svelte';
import { presentRows } from './InfoList.logic';

describe('presentRows', () => {
  it('drops rows with no value and falsy placeholders, keeping the order', () => {
    expect(
      presentRows([{ label: 'A', value: '1' }, null, '', false, { label: 'B', value: '' }, { label: 'C', value: '3' }]),
    ).toEqual([
      { label: 'A', value: '1' },
      { label: 'C', value: '3' },
    ]);
  });
});

describe('InfoList', () => {
  it('draws each row as a term and its definition', () => {
    render(InfoList, { rows: [{ label: 'Author', value: 'Kouta Hirano' }, { label: 'Volumes', value: '10' }] });

    expect(screen.getAllByRole('term').map((t) => t.textContent)).toEqual(['Author', 'Volumes']);
    expect(screen.getAllByRole('definition').map((d) => d.textContent?.trim())).toEqual(['Kouta Hirano', '10']);
  });

  it('links a value with an href, with its tooltip', () => {
    render(InfoList, { rows: [{ label: 'Source', value: 'Manga', href: '/manga/hellsing', title: 'Hellsing' }] });

    const link = screen.getByRole('link', { name: 'Manga' });
    expect(link).toHaveAttribute('href', '/manga/hellsing');
    expect(link).toHaveAttribute('title', 'Hellsing');
  });

  it('marks a value in another language', () => {
    render(InfoList, { rows: [{ label: 'Japanese', value: 'ヘルシング', lang: 'ja' }] });

    expect(screen.getByText('ヘルシング')).toHaveAttribute('lang', 'ja');
  });
});
