<script lang="ts">
  import { NOTE_H, NOTE_W } from '../wallet-layout';
  import { NOTE_COLORS } from '../money-colors';

  /** Draws a stylised banknote whose bottom centre is at (0, 0). */
  let { euros }: { euros: number } = $props();

  const c = $derived(NOTE_COLORS[euros] ?? NOTE_COLORS[5]!);
  const x = -NOTE_W / 2;
  const y = -NOTE_H;
</script>

<g class="note">
  <rect
    {x}
    {y}
    width={NOTE_W}
    height={NOTE_H}
    rx="4"
    fill={c.base}
    stroke={c.dark}
    stroke-width="1"
  />
  <rect
    x={x + 4}
    y={y + 4}
    width={NOTE_W - 8}
    height={NOTE_H - 8}
    rx="2.5"
    fill="none"
    stroke={c.light}
    stroke-width="1"
    opacity="0.8"
  />
  <!-- window/arch motif -->
  <path
    d="M {x + 52} {y + NOTE_H - 6} v -22 a 14 14 0 0 1 28 0 v 22 z"
    fill={c.light}
    opacity="0.55"
  />
  <path
    d="M {x + 58} {y + NOTE_H - 6} v -20 a 8 8 0 0 1 16 0 v 20"
    fill="none"
    stroke={c.dark}
    stroke-width="1"
    opacity="0.35"
  />
  <!-- ring of stars -->
  {#each Array.from({ length: 8 }, (_, i) => i) as i (i)}
    <circle
      cx={x + 88 + 7 * Math.cos((i / 8) * Math.PI * 2)}
      cy={y + 16 + 7 * Math.sin((i / 8) * Math.PI * 2)}
      r="1.1"
      fill={c.light}
    />
  {/each}
  <text x={x + 5} y={y + 16} class="value" fill={c.dark}>{euros}</text>
  <text x={x + 6} y={y + NOTE_H - 8} class="euro" fill={c.dark}>EURO</text>
</g>

<style>
  .value {
    font:
      800 14px/1 system-ui,
      sans-serif;
    letter-spacing: -0.02em;
  }
  .euro {
    font:
      600 6.5px/1 system-ui,
      sans-serif;
    letter-spacing: 0.12em;
    opacity: 0.7;
  }
</style>
