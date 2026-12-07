<script lang="ts">
  import { faPlus } from '@fortawesome/free-solid-svg-icons';
  import Button from '$lib/components/primitives/Button';
  import AnimeStatusDropdown from '$lib/components/tracking/AnimeStatusDropdown';
  import {
    buttonColorFor,
    buttonSizeFor,
    type AnimeActionsVariant
  } from '$lib/components/tracking/AnimeActions/AnimeActions.bloc.svelte';
  import { NOT_TRACKING, WorkStatusControlBloc } from './WorkStatusControl.bloc.svelte';

  /**
   * Put a work on your shelf, or move it.
   *
   * The reading counterpart of AnimeActions, drawn with the same parts so a
   * manga page and an anime page offer the same control: an "Add to List"
   * button until the work is tracked, then the shared status menu with the
   * reading statuses in it. Only the writes differ, and those live in the bloc.
   */

  let {
    workId,
    /** The viewer's existing row, or null when signed out or untracked. */
    userWork = null,
    variant = 'default',
    /**
     * Defaults to a bloc that reads this component's props through an accessor,
     * so the call site stays `<WorkStatusControl {workId} {userWork} />`. The
     * accessor rather than an effect is what keeps the server's value on screen
     * from the first frame. Stories and tests inject their own.
     */
    bloc = new WorkStatusControlBloc({ work: () => ({ workId, userWork }) }),
  }: {
    workId: string;
    userWork?: { id?: string | null; status?: string | null } | null;
    variant?: AnimeActionsVariant;
    bloc?: WorkStatusControlBloc;
  } = $props();

  const isIconOnly = $derived(variant === 'icon-only');
</script>

{#if bloc.isTracked}
  <AnimeStatusDropdown
    entry={{ id: userWork?.id ?? '', anime: { id: workId }, status: bloc.status }}
    {variant}
    options={bloc.readingOptions}
    onStatusChange={({ status }) => bloc.selectStatus(status)}
    onDelete={() => bloc.selectStatus(NOT_TRACKING)}
  />
{:else}
  <Button
    color={buttonColorFor(variant)}
    size={buttonSizeFor(variant)}
    icon={isIconOnly ? faPlus : null}
    ariaLabel={isIconOnly ? 'Add to list' : undefined}
    status={bloc.busy ? 'loading' : 'idle'}
    onClick={() => bloc.addToList()}
  >
    {#if !isIconOnly}
      {variant === 'hero' || variant === 'primary' ? 'Add to List' : 'Add to list'}
    {/if}
  </Button>
{/if}
