import { describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/svelte';
import HeroProgress from './HeroProgress.svelte';
import { countLabel, doneLabel, logLabel, progressPercent, waitLabel } from './HeroProgress.logic';

const props = (over: Record<string, unknown> = {}) => ({
  view: 'log' as const,
  watched: 4,
  total: 24,
  next: 5,
  onLog: vi.fn(),
  onScore: vi.fn(),
  ...over,
});

describe('HeroProgress logic', () => {
  it('counts against the total when there is one', () => {
    expect(countLabel(4, 24)).toBe('4 / 24');
    expect(countLabel(300, null)).toBe('300');
  });

  it('runs the bar between 0 and 100', () => {
    expect(progressPercent(6, 24)).toBe(25);
    expect(progressPercent(30, 24)).toBe(100);
    expect(progressPercent(3, null)).toBe(0);
  });

  it('labels the button by where the viewer is', () => {
    expect(logLabel('start', 1)).toBe('Watched ep 1');
    expect(logLabel('log', 5)).toBe('Ep 5 watched');
    expect(logLabel('caught-up', 11)).toBeNull();
  });

  it('speaks in chapters for a manga', () => {
    expect(logLabel('start', 1, 'chapter')).toBe('Read ch 1');
    expect(logLabel('log', 13, 'chapter')).toBe('Ch 13 read');
    expect(doneLabel('chapter')).toBe('All read');
  });

  it('says what a caught-up viewer is waiting for', () => {
    expect(waitLabel(11, '2d 4h')).toBe('Ep 11 in 2d 4h');
    expect(waitLabel(11, '')).toBe('Ep 11 soon');
    expect(waitLabel(null, 'AIRING NOW')).toBe('Next episode · airing now');
  });
});

describe('HeroProgress', () => {
  it('renders nothing for a show not on the list', () => {
    const { container } = render(HeroProgress, props({ view: 'none' }));
    expect(container.querySelector('.hp')).toBeNull();
  });

  it('offers the first episode to someone who plans to watch', async () => {
    const p = props({ view: 'start', watched: 0, next: 1 });
    render(HeroProgress, p);

    await fireEvent.click(screen.getByRole('button', { name: 'Watched ep 1' }));
    expect(p.onLog).toHaveBeenCalledOnce();
  });

  it('shows the count, links it to the list, and logs the next episode', async () => {
    const p = props({ episodesHref: '#episodes' });
    render(HeroProgress, p);

    expect(screen.getByRole('link', { name: /4 of 24 episodes watched/ })).toHaveAttribute('href', '#episodes');
    await fireEvent.click(screen.getByRole('button', { name: 'Ep 5 watched' }));
    expect(p.onLog).toHaveBeenCalledOnce();
  });

  it('holds the button while a write is in flight', () => {
    render(HeroProgress, props({ busy: true }));
    expect(screen.getByRole('button', { name: 'Ep 5 watched' })).toBeDisabled();
  });

  it('turns into the countdown once caught up', () => {
    render(HeroProgress, props({ view: 'caught-up', watched: 10, nextAiring: 11, countdown: '2d 4h' }));
    expect(screen.getByText('Ep 11 in 2d 4h')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /watched/ })).toBeNull();
  });

  it('says so when everything is watched', () => {
    render(HeroProgress, props({ view: 'done', watched: 24 }));
    expect(screen.getByText('All watched')).toBeInTheDocument();
  });

  it('counts chapters for a manga', async () => {
    const p = props({ unit: 'chapter', watched: 12, total: 95, next: 13 });
    render(HeroProgress, p);

    expect(screen.getByRole('group', { name: 'Chapters read' })).toHaveTextContent('12 / 95');
    await fireEvent.click(screen.getByRole('button', { name: 'Ch 13 read' }));
    expect(p.onLog).toHaveBeenCalledOnce();
  });

  it('takes the last chapter back off when the page offers undo', async () => {
    const onUndo = vi.fn();
    render(HeroProgress, { ...props({ unit: 'chapter', watched: 1, total: 92, next: 2 }), onUndo });

    await fireEvent.click(screen.getByRole('button', { name: 'Mark ch 1 unread' }));
    expect(onUndo).toHaveBeenCalledOnce();
  });

  it('has no undo where the page does not offer one, or nothing is logged', () => {
    render(HeroProgress, props({ unit: 'chapter', watched: 4, total: 92, next: 5 }));
    expect(screen.queryByRole('button', { name: /unread/ })).not.toBeInTheDocument();
  });

  it('offers the score beside the progress', () => {
    render(HeroProgress, props({ score: 8 }));
    expect(screen.getByRole('button', { name: /Your score/ })).toBeInTheDocument();
  });
});
