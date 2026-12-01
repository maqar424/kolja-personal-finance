<script lang="ts">
  import { METAL, coinMetal } from '../money-colors';

  /** Draws a coin centred at (0, 0). */
  let { cents, r }: { cents: number; r: number } = $props();

  const metal = $derived(coinMetal(cents));
  const outer = $derived(
    metal === 'two' ? METAL.silver : metal === 'one' ? METAL.gold : METAL[metal],
  );
  const inner = $derived(metal === 'two' ? METAL.gold : metal === 'one' ? METAL.silver : null);
  const label = $derived(cents >= 100 ? `${cents / 100}€` : String(cents));
</script>

<g class="coin">
  <circle {r} fill={outer.fill} stroke={outer.rim} stroke-width="1" />
  {#if inner}
    <circle r={r * 0.68} fill={inner.fill} stroke={inner.rim} stroke-width="0.6" />
  {:else}
    <circle r={r - 2} fill="none" stroke={outer.rim} stroke-width="0.6" opacity="0.6" />
  {/if}
  <text
    y={r * 0.32}
    text-anchor="middle"
    fill={(inner ?? outer).text}
    style:font-size="{Math.max(6.5, r * 0.78)}px"
  >
    {label}
  </text>
</g>

<style>
  text {
    font-family: system-ui, sans-serif;
    font-weight: 800;
    letter-spacing: -0.03em;
  }
</style>
