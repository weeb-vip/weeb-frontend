import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import { createRawSnippet } from 'svelte';
import TitleContextCard from './TitleContextCard.svelte';

const html = (markup: string) => createRawSnippet(() => ({ render: () => markup }));

describe('TitleContextCard', () => {
  it('is a region named by its label', () => {
    render(TitleContextCard, { props: { label: 'Start watching' } });

    expect(screen.getByRole('complementary', { name: 'Start watching' })).toBeInTheDocument();
    expect(screen.getByText('Start watching')).toBeInTheDocument();
  });

  it('pairs each figure with what it counts', () => {
    const { container } = render(TitleContextCard, {
      props: {
        label: 'Start watching',
        stats: [
          { value: '28', label: 'episodes' },
          { value: '24m', label: 'each' },
        ],
      },
    });

    const pairs = [...container.querySelectorAll('.cc-stat')].map((el) => [
      el.querySelector('dt')?.textContent,
      el.querySelector('dd')?.textContent,
    ]);
    expect(pairs).toEqual([
      ['episodes', '28'],
      ['each', '24m'],
    ]);
  });

  it('shows the headline with its status dot, and the note', () => {
    const { container } = render(TitleContextCard, {
      props: { label: 'Publishing', headline: 'Ongoing', dot: 'green', note: 'Since 2020' },
    });

    expect(screen.getByText('Ongoing')).toBeInTheDocument();
    expect(container.querySelector('.cc-dot')).toHaveStyle({ background: 'green' });
    expect(screen.getByText('Since 2020')).toBeInTheDocument();
  });

  it('leaves out what it was not given', () => {
    const { container } = render(TitleContextCard, { props: { label: 'Publishing' } });

    expect(container.querySelector('.cc-headline')).toBeNull();
    expect(container.querySelector('.cc-stats')).toBeNull();
    expect(container.querySelector('.cc-note')).toBeNull();
  });

  it('renders its controls', () => {
    render(TitleContextCard, {
      props: { label: 'Your progress', children: html('<button>One episode more</button>') },
    });

    expect(screen.getByRole('button', { name: 'One episode more' })).toBeInTheDocument();
  });
});
