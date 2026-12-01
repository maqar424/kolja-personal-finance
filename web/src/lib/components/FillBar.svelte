<script lang="ts">
  import { fillLevel, formatEuro } from '@finanz/shared';

  interface Props {
    amountCents: number;
    remainingCents: number;
    targetCents: number;
    /** Hide the target marker (e.g. for past periods). */
    showTarget?: boolean;
  }

  let { amountCents, remainingCents, targetCents, showTarget = true }: Props = $props();

  const pct = (v: number) =>
    amountCents > 0 ? Math.max(0, Math.min(100, (v / amountCents) * 100)) : 0;
  const level = $derived(fillLevel(remainingCents, targetCents));
  const fill = $derived(pct(remainingCents));
  const target = $derived(pct(targetCents));
</script>

<div
  class="bar level-{level}"
  role="meter"
  aria-valuemin="0"
  aria-valuemax={amountCents / 100}
  aria-valuenow={Math.max(0, remainingCents) / 100}
  aria-label="Füllstand: {formatEuro(remainingCents)} von {formatEuro(amountCents)}{showTarget
    ? `, Soll heute ${formatEuro(targetCents)}`
    : ''}"
>
  <div class="fill" style:width="{fill}%"></div>
  {#if showTarget}
    <div class="target" style:left="{target}%" title="Soll heute: {formatEuro(targetCents)}"></div>
  {/if}
</div>

<style>
  .bar {
    position: relative;
    height: 10px;
    border-radius: 5px;
    background: var(--track);
    overflow: visible;
  }
  .fill {
    height: 100%;
    border-radius: 5px;
    background: var(--good);
    transition:
      width 0.6s cubic-bezier(0.2, 0.8, 0.2, 1),
      background-color 0.3s;
  }
  .level-warn .fill {
    background: var(--warn);
  }
  .level-bad .fill,
  .level-over .fill {
    background: var(--bad);
  }
  .target {
    position: absolute;
    top: -4px;
    bottom: -4px;
    width: 3px;
    margin-left: -1.5px;
    border-radius: 2px;
    background: var(--text);
    opacity: 0.75;
    transition: left 0.6s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  @media (prefers-reduced-motion: reduce) {
    .fill,
    .target {
      transition: none;
    }
  }
</style>
