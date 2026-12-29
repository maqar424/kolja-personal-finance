<script lang="ts">
  import {
    formatEuro,
    formatEuroShort,
    shortMonthName,
    type PeriodSummary,
    type PeriodType,
  } from '@finanz/shared';

  /**
   * Bar chart: spent per period, step line for the (historically correct)
   * budget. Periods without budget have no line.
   */
  let { periods, type }: { periods: PeriodSummary[]; type: PeriodType } = $props();

  const W = 320;
  const H = 150;
  const PAD = { top: 14, right: 6, bottom: 22, left: 6 };
  const innerW = W - PAD.left - PAD.right;
  const innerH = H - PAD.top - PAD.bottom;

  const max = $derived(
    Math.max(1, ...periods.map((p) => Math.max(p.spentCents, p.budgetCents ?? 0))) * 1.08,
  );
  const slot = $derived(innerW / Math.max(periods.length, 1));
  const barW = $derived(Math.min(26, slot * 0.62));
  const y = (cents: number) => PAD.top + innerH - (cents / max) * innerH;
  const label = (key: string) => (type === 'monthly' ? shortMonthName(key) : key);

  const budgetPath = $derived(
    periods
      .map((p, i) => {
        if (p.budgetCents === null) return '';
        const x0 = PAD.left + i * slot;
        // Start a new line segment after a period without budget.
        const move = i === 0 || periods[i - 1]!.budgetCents === null ? 'M' : 'L';
        return `${move} ${x0} ${y(p.budgetCents)} H ${x0 + slot}`;
      })
      .join(' '),
  );
  const last = $derived(periods.at(-1));
  const text = (p: PeriodSummary) =>
    `${label(p.key)}: ${formatEuro(p.spentCents)}${p.budgetCents === null ? '' : ` von ${formatEuro(p.budgetCents)}`}`;
  const description = $derived(periods.map(text).join('; '));
</script>

<svg viewBox="0 0 {W} {H}" role="img" aria-label="Ausgaben je Zeitraum. {description}">
  <line
    x1={PAD.left}
    x2={W - PAD.right}
    y1={PAD.top + innerH}
    y2={PAD.top + innerH}
    stroke="var(--line)"
  />
  {#each periods as p, i (p.key)}
    {@const x = PAD.left + i * slot + (slot - barW) / 2}
    <rect
      {x}
      y={y(p.spentCents)}
      width={barW}
      height={Math.max(0, PAD.top + innerH - y(p.spentCents))}
      rx="3"
      class="bar {p.status}"
    >
      <title>{text(p)}</title>
    </rect>
    <text x={x + barW / 2} y={H - 6} text-anchor="middle" class="axis">{label(p.key)}</text>
  {/each}
  {#if budgetPath}<path d={budgetPath} fill="none" class="planned" />{/if}
  {#if last && last.budgetCents !== null}
    <text x={W - PAD.right} y={y(last.budgetCents) - 4} text-anchor="end" class="axis">
      Budget {formatEuroShort(last.budgetCents)}
    </text>
  {/if}
</svg>

<style>
  svg {
    display: block;
    width: 100%;
    height: auto;
  }
  .bar.kept {
    fill: var(--good);
    opacity: 0.8;
  }
  .bar.over {
    fill: var(--bad);
    opacity: 0.85;
  }
  .bar.none {
    fill: var(--accent);
    opacity: 0.55;
  }
  .bar.running {
    fill: var(--muted);
    opacity: 0.4;
  }
  .planned {
    stroke: var(--text);
    stroke-width: 2;
    stroke-dasharray: 5 3;
  }
  .axis {
    font:
      600 9px/1 system-ui,
      sans-serif;
    fill: var(--muted);
  }
</style>
