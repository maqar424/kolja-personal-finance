<script lang="ts">
  import { describeDenominations, denominate, formatEuro } from '@finanz/shared';
  import { cubicIn, cubicOut } from 'svelte/easing';
  import { motion } from '../motion';
  import {
    LAYER_OFFSET,
    NOTE_H,
    NOTE_W,
    VIEW_H,
    VIEW_W,
    WALLET,
    layoutWallet,
  } from '../wallet-layout';
  import Banknote from './Banknote.svelte';
  import Coin from './Coin.svelte';

  interface Props {
    remainingCents: number;
    /** Budget colour, used for the clasp. */
    color?: string | null;
    /** Name used in the text alternative. */
    label?: string;
  }

  let { remainingCents, color = null, label = '' }: Props = $props();

  const layout = $derived(layoutWallet(remainingCents));
  const ariaLabel = $derived(
    remainingCents < 0
      ? `${label ? `${label}: ` : ''}überzogen um ${formatEuro(-remainingCents)}`
      : remainingCents === 0
        ? `${label ? `${label}: ` : ''}Portemonnaie leer`
        : `${label ? `${label}: ` : ''}${formatEuro(remainingCents)} übrig (${describeDenominations(denominate(remainingCents))})`,
  );

  const pocketBottom = WALLET.y + WALLET.h;
  const wx = WALLET.x;
  const ww = WALLET.w;
  const py = WALLET.pocketY;

  // Notes and coins glide up and out of the wallet when money is spent ...
  function glideOut(_node: Element, { lift = 46 }: { lift?: number } = {}) {
    return {
      duration: motion(650),
      easing: cubicIn,
      css: (t: number) =>
        `transform: translate(${(1 - t) * 14}px, ${-(1 - t) * lift}px); opacity: ${t};`,
    };
  }
  // ... and slide in from the pocket when money is added.
  function slideIn(_node: Element) {
    return {
      duration: motion(450),
      delay: motion(250),
      easing: cubicOut,
      css: (t: number) => `transform: translateY(${(1 - t) * 24}px); opacity: ${t};`,
    };
  }
</script>

<svg
  viewBox="0 0 {VIEW_W} {VIEW_H}"
  class="wallet"
  role="img"
  aria-label={ariaLabel}
  data-remaining={remainingCents}
>
  <!-- shadow -->
  <ellipse
    cx={wx + ww / 2}
    cy={pocketBottom + 2}
    rx={ww / 2 - 4}
    ry="4"
    fill="#000"
    opacity="0.08"
  />

  <!-- back of the wallet -->
  <rect x={wx} y={WALLET.y} width={ww} height={WALLET.h} rx="12" fill="#5b4034" />
  <rect x={wx + 4} y={WALLET.y + 3} width={ww - 8} height="6" rx="3" fill="#000" opacity="0.18" />

  <!-- banknotes -->
  {#each layout.notes as note (note.key)}
    <g in:slideIn out:glideOut>
      <g class="pos" style:transform="translate({note.x}px, {note.y}px) rotate({note.angle}deg)">
        {#each Array.from({ length: note.layers }, (_, i) => note.layers - 1 - i) as layer (layer)}
          <g
            class="layer"
            style:transform="translate({layer * LAYER_OFFSET.note.x}px, {layer *
              LAYER_OFFSET.note.y}px)"
            in:slideIn
            out:glideOut={{ lift: 30 }}
          >
            <Banknote euros={note.value / 100} />
          </g>
        {/each}
        {#if note.count > 1}
          <g class="badge" transform="translate({-NOTE_W / 2 + 5}, {-NOTE_H + 23})">
            <rect width="24" height="13" rx="6.5" fill="#fff" opacity="0.92" />
            <text x="12" y="9.8" text-anchor="middle">×{note.count}</text>
          </g>
        {/if}
      </g>
    </g>
  {/each}

  <!-- IOU when overdrawn -->
  {#if layout.overdrawn}
    <g class="iou" in:slideIn out:glideOut>
      <g transform="translate(118, 84) rotate(-5)">
        <rect x="-62" y="-60" width="124" height="66" rx="2" fill="#fffaf7" stroke="#c62828" />
        <line
          x1="-54"
          y1="-44"
          x2="54"
          y2="-44"
          stroke="#c62828"
          stroke-width="0.6"
          opacity="0.5"
        />
        <text x="0" y="-48" text-anchor="middle" class="iou-title">SCHULDSCHEIN</text>
        <text x="0" y="-28" text-anchor="middle" class="iou-amount">
          {formatEuro(remainingCents)}
        </text>
      </g>
    </g>
  {/if}

  <!-- front pocket -->
  <path
    d="M {wx} {py + 6} q 0 -6 6 -6 h {ww * 0.3} q {ww * 0.2 - 6} 6 {ww * 0.4 - 12} 0 h {ww *
      0.3} q 6 0 6 6 v {pocketBottom - py - 18} q 0 12 -12 12 h {-(ww - 24)} q -12 0 -12 -12 z"
    fill="#8a6352"
  />
  <path
    d="M {wx + 6} {py + 7} h {ww * 0.3 - 2} q {ww * 0.2 - 4} 6 {ww * 0.4 - 8} 0 h {ww * 0.3 -
      2} v {pocketBottom - py - 14} h {-(ww - 12)} z"
    fill="none"
    stroke="#e3d3c8"
    stroke-width="1"
    stroke-dasharray="3.5 2.5"
    opacity="0.55"
  />
  <!-- clasp in the budget colour -->
  <g transform="translate({wx + ww - 34}, {py + 20})">
    <rect width="40" height="26" rx="8" fill={color ?? '#6d4c41'} />
    <rect width="40" height="26" rx="8" fill="#000" opacity="0.12" />
    <circle cx="14" cy="13" r="5" fill="#d9d4cf" stroke="#00000033" />
    <circle cx="14" cy="13" r="2" fill="#a9a29b" />
  </g>
  {#if layout.empty && !layout.overdrawn}
    <text x={wx + ww / 2 - 14} y={py + 44} text-anchor="middle" class="empty">leer</text>
  {/if}

  <!-- coins -->
  {#each layout.coins as coin (coin.key)}
    <g in:slideIn out:glideOut={{ lift: 36 }}>
      <g class="pos" style:transform="translate({coin.cx}px, {coin.cy}px)">
        {#each Array.from({ length: coin.layers }, (_, i) => coin.layers - 1 - i) as layer (layer)}
          <g
            class="layer"
            style:transform="translate(0px, {layer * LAYER_OFFSET.coin.y}px)"
            in:slideIn
            out:glideOut={{ lift: 24 }}
          >
            <Coin cents={coin.value} r={coin.r} />
          </g>
        {/each}
        {#if coin.count > 1}
          <g
            class="badge"
            transform="translate({coin.r * 0.35}, {-coin.r - 6 - (coin.layers - 1) * 3})"
          >
            <rect width="20" height="11" rx="5.5" fill="#fff" stroke="#0000001f" />
            <text x="10" y="8.4" text-anchor="middle" class="small">×{coin.count}</text>
          </g>
        {/if}
      </g>
    </g>
  {/each}
</svg>

<style>
  .wallet {
    display: block;
    width: 100%;
    height: auto;
    overflow: visible;
  }
  .pos,
  .layer {
    transform-box: view-box;
    transform-origin: 0 0;
    transition: transform 0.45s cubic-bezier(0.2, 0.8, 0.2, 1);
  }
  .badge text {
    font:
      800 9px/1 system-ui,
      sans-serif;
    fill: #333;
  }
  .badge text.small {
    font-size: 8px;
  }
  .empty {
    font:
      italic 600 13px/1 system-ui,
      sans-serif;
    fill: #e3d3c8;
    opacity: 0.7;
  }
  .iou-title {
    font:
      800 8px/1 system-ui,
      sans-serif;
    letter-spacing: 0.18em;
    fill: #c62828;
  }
  .iou-amount {
    font:
      800 15px/1 system-ui,
      sans-serif;
    fill: #c62828;
  }
  @media (prefers-reduced-motion: reduce) {
    .pos,
    .layer {
      transition: none;
    }
  }
</style>
