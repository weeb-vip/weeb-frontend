import type { Meta, StoryObj } from '@storybook/svelte';
import Footer from './Footer.svelte';

const meta = {
  title: 'Composites/App Shell/Footer',
  component: Footer,
  tags: ['autodocs'],
  parameters: {
    layout: 'fullscreen',
  },
} satisfies Meta<typeof Footer>;

export default meta;
type Story = StoryObj<typeof meta>;

/**
 * The site footer, with the build version pulled from `__APP_VERSION__` and the
 * catalogue's data-source credits underneath.
 */
export const Default: Story = {};

/** At phone width the row stacks and the credit sentence wraps, centred. */
export const Mobile: Story = {
  parameters: {
    viewport: { defaultViewport: 'mobile1' },
  },
};
