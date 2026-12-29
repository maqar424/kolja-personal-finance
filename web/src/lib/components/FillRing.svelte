<script lang="ts">
  import { fillLevel, formatEuro } from '@finanz/shared';
  import type { Snippet } from 'svelte';

  interface Props {
    amountCents: number;
    remainingCents: number;
    targetCents: number;
    children?: Snippet;
  }

  let { amountCents, remainingCents, targetCents, children }: Props = $props();

  const pct = (v: number) =>
    amountCents > 0 ? Math.max(0, Math.min(100, (v / amountCents) * 100)) : 0;
  const level = $derived(fillLevel(remainingCents, targetCents));
  const fill = $derived(pct(remainingCents));
  const target = $derived(pct(targetCents));
</script>

<!-- Circular counterpart of FillBar: same meter semantics, remaining budget as an arc. -->
<div
  class="ring level-{level}"
  role="meter"
  aria-valuemin="0"
  aria-valuemax={amountCents / 100}
  aria-valuenow={Math.max(0, remainingCents) / 100}
  aria-label="Füllstand: {formatEuro(remainingCents)} von {formatEuro(
    amountCents,
  )}, Soll heute {formatEuro(targetCents)}"
>
  <svg viewBox="0 0 120 120" aria-hidden="true">
    <circle class="track" cx="60" cy="60" r="50" />
    <circle
      class="fill"
      class:empty={fill === 0}
      cx="60"
      cy="60"
      r="50"
      pathLength="100"
      stroke-dasharray="{fill} 100"
      transform="rotate(-90 60 60)"
    />
    <line class="target" x1="60" y1="2" x2="60" y2="18" transform="rotate({target * 3.6} 60 60)" />
  </svg>
  <div class="center">{@render children?.()}</div>
</div>

<style>
  .ring {
    position: relative;
    display: grid;
    place-items: center;
    width: 100%;
    aspect-ratio: 1;
  }
  svg {
    position: absolute;
    inset: 0;
  }
  circle {
    fill: none;
    stroke-width: 9;
  }
  .track {
    stroke: var(--track);
  }
  .fill {
    stroke: var(--good);
    stroke-linecap: round;
    transition:
      stroke-dasharray 0.5s ease,
      stroke 0.3s;
  }
  .fill.empty {
    opacity: 0;
  }
  .level-warn .fill {
    stroke: var(--warn);
  }
  .level-bad .fill,
  .level-over .fill {
    stroke: var(--bad);
  }
  .target {
    stroke: var(--text);
    stroke-width: 3;
    stroke-linecap: round;
    opacity: 0.8;
  }
  .center {
    position: relative;
    display: grid;
    justify-items: center;
    text-align: center;
  }
  @media (prefers-reduced-motion: reduce) {
    .fill {
      transition: none;
    }
  }
</style>
