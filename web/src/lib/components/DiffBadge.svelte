<script lang="ts">
  import { formatEuro, type PeriodStatus } from '@finanz/shared';

  /** "+23,50 € übrig" (green, ✓) or "−41,20 € überzogen" (red, ✗). */
  let { diffCents, status = null }: { diffCents: number; status?: PeriodStatus | null } = $props();

  const over = $derived(diffCents < 0);
</script>

<span class="diff" class:over class:running={status === 'running' && !over}>
  <span class="sym" aria-hidden="true">{over ? '✗' : status === 'running' ? '…' : '✓'}</span>
  <span class="amount">{over ? formatEuro(diffCents) : `+${formatEuro(diffCents)}`}</span>
  <span class="word">{over ? 'überzogen' : status === 'running' ? 'noch übrig' : 'übrig'}</span>
</span>

<style>
  .diff {
    display: inline-flex;
    align-items: baseline;
    gap: 5px;
    color: var(--good);
    font-weight: 700;
    white-space: nowrap;
  }
  .diff.over {
    color: var(--bad);
  }
  .diff.running {
    color: var(--muted);
  }
  .sym {
    display: inline-grid;
    place-items: center;
    width: 1.3em;
    height: 1.3em;
    border-radius: 50%;
    background: var(--good-bg);
    font-size: 0.85em;
  }
  .over .sym {
    background: var(--bad-bg);
  }
  .running .sym {
    background: var(--track);
  }
  .word {
    font-weight: 500;
    font-size: 0.85em;
  }
</style>
