import { describe, it, expect, vi, afterEach } from 'vitest';
import { render, screen } from '@testing-library/svelte';
import NavigationProgress from './NavigationProgress.svelte';
import { NavigationProgressBloc } from './NavigationProgress.bloc.svelte';

afterEach(() => {
  vi.useRealTimers();
});

function bloc() {
  vi.useFakeTimers();
  return new NavigationProgressBloc({ delayMs: 150, finishMs: 300 });
}

describe('NavigationProgressBloc', () => {
  it('stays hidden for a navigation that beats the delay', () => {
    const b = bloc();

    b.start();
    vi.advanceTimersByTime(100);
    b.finish();
    vi.advanceTimersByTime(1000);

    expect(b.phase).toBe('idle');
  });

  it('appears once a navigation outlasts the delay', () => {
    const b = bloc();

    b.start();
    vi.advanceTimersByTime(150);

    expect(b.phase).toBe('loading');
    expect(b.visible).toBe(true);
  });

  it('runs out to the end before it hides', () => {
    const b = bloc();
    b.start();
    vi.advanceTimersByTime(200);

    b.finish();
    expect(b.phase).toBe('finishing');

    vi.advanceTimersByTime(300);
    expect(b.phase).toBe('idle');
  });

  it('picks straight back up when a new navigation starts mid-finish', () => {
    const b = bloc();
    b.start();
    vi.advanceTimersByTime(200);
    b.finish();

    b.start();
    vi.advanceTimersByTime(150);

    expect(b.phase).toBe('loading');
  });

  it('does not restart its delay for a second start while already loading', () => {
    const b = bloc();
    b.start();
    vi.advanceTimersByTime(150);

    b.start();
    expect(b.phase).toBe('loading');
  });

  it('follows a navigating flag', () => {
    const b = bloc();

    b.follow(true);
    vi.advanceTimersByTime(150);
    expect(b.phase).toBe('loading');

    b.follow(false);
    expect(b.phase).toBe('finishing');
  });

  it('leaves no timer behind once destroyed', () => {
    const b = bloc();
    b.start();
    b.destroy();
    vi.advanceTimersByTime(1000);

    expect(b.phase).toBe('idle');
  });
});

describe('NavigationProgress', () => {
  it('is a labelled progress bar, hidden from assistive tech while idle', () => {
    const { container } = render(NavigationProgress, { props: { active: false } });

    // Queried directly: an aria-hidden element has no accessible name to find
    // it by, which is the point.
    const bar = container.querySelector('[role="progressbar"]') as HTMLElement;
    expect(bar).toHaveAttribute('aria-label', 'Loading page');
    expect(bar).toHaveAttribute('data-phase', 'idle');
    expect(bar).toHaveAttribute('aria-hidden', 'true');
  });

  it('shows once a navigation has outlasted the delay', async () => {
    const b = bloc();
    render(NavigationProgress, { props: { active: true, bloc: b } });

    vi.advanceTimersByTime(150);
    await Promise.resolve();

    const bar = screen.getByRole('progressbar', { name: 'Loading page' });
    expect(bar).toHaveAttribute('data-phase', 'loading');
  });
});
