<script lang="ts">
  import ProgressStepper from '$lib/components/tracking/ProgressStepper';
  import { ChapterProgressBloc } from './ChapterProgress.bloc.svelte';

  /**
   * How far through a work the reader is, in chapters.
   *
   * Deliberately a count rather than a tick per chapter, because that is all the
   * data there is: a work carries a chapter total, not a list of chapters the
   * way an anime carries its episodes. So this sets "read up to N" against that
   * total instead of enumerating something that was never scraped -- and writes
   * it straight to user_work.chapters, the same number the reading list shows.
   *
   * Shown only once the work is on the shelf. Tracking progress through
   * something you have not added is a state with nowhere to keep it.
   */

  let {
    workId,
    /** The work's chapter total, or null when the source never recorded one. */
    totalChapters = null,
    /** The viewer's row, present only when the work is tracked. */
    userWork = null,
    /**
     * Defaults to a bloc reading this component's props, so the call site is
     * unchanged. Stories and tests inject one with stub ports.
     */
    bloc = new ChapterProgressBloc({ work: () => ({ workId, totalChapters, userWork }) }),
  }: {
    workId: string;
    totalChapters?: number | null;
    userWork?: {
      status?: string | null;
      score?: number | null;
      chapters?: number | null;
      volumes?: number | null;
    } | null;
    bloc?: ChapterProgressBloc;
  } = $props();
</script>

<ProgressStepper
  label="Chapters read"
  unit="chapter"
  value={bloc.read}
  max={bloc.max}
  busy={bloc.busy}
  onStep={(delta) => bloc.step(delta)}
  onSet={(raw) => bloc.setReadFromText(raw)}
/>
