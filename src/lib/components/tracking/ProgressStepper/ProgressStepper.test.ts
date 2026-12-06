import { describe, it, expect, vi } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/svelte';
import ProgressStepper from './ProgressStepper.svelte';

function mount(props: Record<string, unknown> = {}) {
  const onStep = vi.fn();
  const onSet = vi.fn();
  const view = render(ProgressStepper, {
    props: { label: 'Episodes watched', unit: 'episode', onStep, onSet, ...props },
  });
  return { ...view, onStep, onSet };
}

const fewer = () => screen.getByRole('button', { name: 'One episode fewer' });
const more = () => screen.getByRole('button', { name: 'One episode more' });

describe('ProgressStepper', () => {
  it('names its controls after the unit it counts', () => {
    mount({ value: 3, max: 12 });

    expect(screen.getByLabelText('Episodes watched')).toHaveValue(3);
    expect(fewer()).toBeInTheDocument();
    expect(more()).toBeInTheDocument();
  });

  it('reports a step, and leaves the clamping to the page', async () => {
    const { onStep } = mount({ value: 3, max: 12 });

    await fireEvent.click(more());
    await fireEvent.click(fewer());

    expect(onStep.mock.calls).toEqual([[1], [-1]]);
  });

  it('cannot step below zero or past the total', () => {
    const { unmount } = mount({ value: 0, max: 12 });
    expect(fewer()).toBeDisabled();
    unmount();

    mount({ value: 12, max: 12 });
    expect(more()).toBeDisabled();
  });

  it('has no ceiling, and no bar, when the total is unknown', () => {
    const { container } = mount({ value: 40, max: null });

    expect(more()).toBeEnabled();
    expect(container.querySelector('[role="progressbar"]')).toBeNull();
    expect(container.querySelector('.ps-sep')).toBeNull();
  });

  it('draws the bar as a fraction of the total', () => {
    const { container } = mount({ value: 3, max: 12 });

    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '3');
    expect(container.querySelector('.ps-fill')?.getAttribute('style')).toContain('--p: 0.25');
  });

  it('locks every control while a write is in flight, or when it cannot track', () => {
    const { unmount } = mount({ value: 3, max: 12, busy: true });
    expect(fewer()).toBeDisabled();
    expect(more()).toBeDisabled();
    expect(screen.getByLabelText('Episodes watched')).toBeDisabled();
    unmount();

    mount({ value: 3, max: 12, enabled: false });
    expect(more()).toBeDisabled();
  });

  it('reports a typed count as typed', async () => {
    const { onSet } = mount({ value: 3, max: 12 });

    await fireEvent.change(screen.getByLabelText('Episodes watched'), { target: { value: '7' } });

    expect(onSet).toHaveBeenCalledWith('7');
  });

  it('is read-only without a setter', () => {
    render(ProgressStepper, {
      props: { label: 'Episodes watched', unit: 'episode', value: 3, onStep: vi.fn() },
    });

    expect(screen.getByLabelText('Episodes watched')).toHaveAttribute('readonly');
  });
});
