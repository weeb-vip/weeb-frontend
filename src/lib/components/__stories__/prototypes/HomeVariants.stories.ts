import type { Meta, StoryObj } from '@storybook/svelte';
import { configStore } from '$lib/stores/config';
import HomeVariants from './HomeVariants.svelte';

/**
 * Covers are served from a local folder for these prototypes (the real CDN
 * challenges automated browsers), laid out like the bucket: <id>, posters/<id>,
 * banners/<id>.
 */
configStore.setConfig({ ...(configStore.get() ?? {}), cdn_url: 'http://127.0.0.1:8099' } as any);

const meta = {
  title: 'Prototypes/Homepage variants',
  component: HomeVariants,
  parameters: { layout: 'fullscreen' },
} satisfies Meta<typeof HomeVariants>;

export default meta;
type Story = StoryObj<typeof meta>;

export const D_ShortBanner: Story = { args: { variant: 'C' } };
export const E_SeasonWithRail: Story = { args: { variant: 'D' } };
export const F_AllShelves: Story = { args: { variant: 'E' } };
export const G_SeasonLeadBanner: Story = { args: { variant: 'F' } };
