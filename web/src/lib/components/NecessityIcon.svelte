<script lang="ts">
  import type { Necessity } from '@finanz/shared';

  /**
   * Necessity as a ring of three segments: as many segments are filled as the level is high
   * (Verzichtbar 1, Angemessen 2, Notwendig 3). Decorative; the label is always shown or
   * provided as text next to it.
   */
  let {
    level,
    size = 24,
    colored = true,
  }: { level: Necessity; size?: number; colored?: boolean } = $props();

  const R = 8.5;
  const point = (deg: number) => {
    const rad = (deg * Math.PI) / 180;
    return `${(12 + R * Math.cos(rad)).toFixed(2)} ${(12 + R * Math.sin(rad)).toFixed(2)}`;
  };
  // Three 90° arcs with 30° gaps (round caps close part of the gap), the first starting at the top.
  const segments = [0, 1, 2].map((i) => {
    const start = -75 + i * 120;
    return `M ${point(start)} A ${R} ${R} 0 0 1 ${point(start + 90)}`;
  });
</script>

<svg
  class="necessity-icon"
  viewBox="0 0 24 24"
  width={size}
  height={size}
  style:color={colored ? `var(--n${level})` : undefined}
  aria-hidden="true"
>
  {#each segments as d, i (i)}
    <path {d} class:off={i >= level} />
  {/each}
</svg>

<style>
  .necessity-icon {
    flex: none;
    fill: none;
    stroke: currentColor;
    stroke-width: 3;
    stroke-linecap: round;
  }
  .off {
    opacity: 0.22;
  }
</style>
