<script lang="ts">
  import {
    NECESSITY_EMOJI,
    NECESSITY_LABELS,
    berlinDate,
    formatDate,
    formatEuro,
    monthName,
    periodKeyOf,
    periodLabel,
    shiftPeriodKey,
    type AnalysisDto,
  } from '@finanz/shared';
  import { onMount } from 'svelte';
  import { api } from '../lib/api';
  import { markAnalysisSeen } from '../lib/analysis-seen';
  import DiffBadge from '../lib/components/DiffBadge.svelte';
  import NecessityBar from '../lib/components/NecessityBar.svelte';

  let { month }: { month: string } = $props();

  let data = $state<AnalysisDto | null>(null);
  let error = $state<string | null>(null);

  const currentMonth = periodKeyOf('monthly', berlinDate());

  onMount(async () => {
    try {
      data = await api.analysis(month);
      if (!data.interim) markAnalysisSeen(month);
    } catch (e) {
      error = (e as Error).message;
    }
  });

  const GRADE_TEXT = {
    green: 'Grün: alles im Rahmen',
    yellow: 'Gelb: kleine Ausreißer',
    red: 'Rot: deutlich drüber',
  } as const;

  const signedPoints = (n: number) => (n > 0 ? `+${n}` : n < 0 ? `−${-n}` : '±0');
</script>

<div class="page">
  <nav class="month-nav" aria-label="Monat wechseln">
    <a
      class="nav-btn"
      href="#/analyse/{shiftPeriodKey('monthly', month, -1)}"
      aria-label="Vormonat"
    >
      ‹
    </a>
    <div class="center">
      <h1>{periodLabel('monthly', month)}</h1>
      {#if data?.interim}<span class="tag">Zwischenstand</span>{/if}
    </div>
    {#if month < currentMonth}
      <a
        class="nav-btn"
        href="#/analyse/{shiftPeriodKey('monthly', month, 1)}"
        aria-label="Folgemonat"
      >
        ›
      </a>
    {:else}<span class="nav-btn disabled" aria-hidden="true">›</span>{/if}
  </nav>

  {#if error}
    <p class="error">{error}</p>
  {:else if data}
    <!-- Fazit -->
    <div class="card summary grade-{data.grade ?? 'none'}">
      {#if data.grade}
        <div class="grade">
          <span class="light" aria-hidden="true"></span>
          <strong>{GRADE_TEXT[data.grade]}</strong>
        </div>
      {/if}
      {#each data.summary as sentence, i (i)}<p>{sentence}</p>{/each}
    </div>

    <!-- 1. Kategorien: monthly budgets rated, all others with their spending -->
    <h2 class="section-title">Kategorien</h2>
    <div class="card list">
      {#each data.budgets as b (b.categoryId)}
        <div class="row">
          <span class="name">
            {b.name}
            {#if b.archived}<small class="muted">(archiviert)</small>{/if}
            <small class="muted block amount">
              {formatEuro(b.spentCents)} von {formatEuro(b.budgetCents)}
            </small>
          </span>
          <DiffBadge
            diffCents={b.diffCents}
            status={data.interim ? 'running' : b.kept ? 'kept' : 'over'}
          />
        </div>
      {/each}
      {#each data.others as c (c.categoryId)}
        <div class="row">
          <span class="name">
            {c.name}
            {#if c.period === 'yearly'}<small class="muted">(jährlich)</small>{/if}
            {#if c.archived}<small class="muted">(archiviert)</small>{/if}
          </span>
          <span class="amount muted">{formatEuro(c.spentCents)} diesen Monat</span>
        </div>
      {/each}
      {#if !data.budgets.length && !data.others.length}
        <p class="muted">Keine Kategorien in diesem Monat.</p>
      {/if}
    </div>

    <!-- 2. Notwendigkeit -->
    <h2 class="section-title">Notwendigkeit</h2>
    <div class="card stack">
      {#if data.expenseCount === 0}
        <p class="muted">Keine Ausgaben.</p>
      {:else}
        <div class="bars">
          <span class="small muted">nach Betrag</span>
          <NecessityBar shares={data.necessity} by="amount" />
          <span class="small muted">nach Anzahl</span>
          <NecessityBar shares={data.necessity} by="count" />
        </div>
        <table class="legend">
          <tbody>
            {#each data.necessity as s (s.level)}
              <tr>
                <td>
                  <span class="dot level-{s.level}"></span>
                  {NECESSITY_EMOJI[s.level]}
                  {NECESSITY_LABELS[s.level]}
                </td>
                <td class="amount">{formatEuro(s.amountCents)}</td>
                <td class="muted">{s.count}×</td>
              </tr>
            {/each}
          </tbody>
        </table>
      {/if}
    </div>

    <!-- 3. Top "nicht notwendig" -->
    {#if data.topUnnecessary.length}
      <h2 class="section-title">Größte „überhaupt nicht notwendig“-Posten</h2>
      <ol class="card list top">
        {#each data.topUnnecessary as t (t.id)}
          <li class="row">
            <span class="name">
              {t.note ?? '—'}
              <small class="muted block">
                {formatDate(t.date)} · {t.categoryName}{t.subcategoryName
                  ? ` · ${t.subcategoryName}`
                  : ''}
              </small>
            </span>
            <span class="amount strong">{formatEuro(t.amountCents)}</span>
          </li>
        {/each}
      </ol>
    {/if}

    <!-- 4. Vergleich -->
    {#if data.comparison}
      {@const c = data.comparison}
      <h2 class="section-title">Vergleich zum {monthName(c.prevMonth)}</h2>
      <div class="card list">
        <div class="row">
          <span>Ausgaben gesamt</span>
          <span class="amount">
            {formatEuro(c.totalCents)}
            <small class:neg={c.totalDiffCents > 0} class:pos={c.totalDiffCents < 0}>
              ({c.totalDiffCents > 0 ? '+' : ''}{formatEuro(c.totalDiffCents)})
            </small>
          </span>
        </div>
        <div class="row">
          <span>Anteil „nicht notwendig“</span>
          <span class="amount">
            {c.unnecessaryPercent} %
            <small class:neg={c.unnecessaryDiffPoints > 0} class:pos={c.unnecessaryDiffPoints < 0}>
              ({signedPoints(c.unnecessaryDiffPoints)} Pkt.)
            </small>
          </span>
        </div>
      </div>
    {/if}
  {:else}
    <p class="muted">Lade …</p>
  {/if}
</div>

<style>
  .month-nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin: 8px 0 12px;
  }
  .center {
    display: grid;
    justify-items: center;
    gap: 2px;
  }
  h1 {
    font-size: 1.4rem;
  }
  .nav-btn {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 12px;
    background: var(--card);
    font-size: 1.6rem;
    text-decoration: none;
    box-shadow: var(--shadow);
  }
  .nav-btn.disabled {
    opacity: 0.3;
  }
  .tag {
    padding: 2px 10px;
    border-radius: 99px;
    background: var(--warn-bg);
    font-size: 0.75rem;
    font-weight: 700;
  }
  .summary {
    display: grid;
    gap: 6px;
    border-left: 6px solid var(--line);
  }
  .summary p {
    margin: 0;
  }
  .grade {
    display: flex;
    align-items: center;
    gap: 8px;
    margin-bottom: 4px;
  }
  .light {
    width: 16px;
    height: 16px;
    border-radius: 50%;
    background: var(--c);
    box-shadow: 0 0 0 4px color-mix(in srgb, var(--c) 25%, transparent);
  }
  .grade-green {
    --c: var(--good);
    border-left-color: var(--good);
  }
  .grade-yellow {
    --c: var(--warn);
    border-left-color: var(--warn);
  }
  .grade-red {
    --c: var(--bad);
    border-left-color: var(--bad);
  }
  .list {
    display: grid;
    margin: 0;
    padding: 4px 16px;
    list-style: none;
  }
  .row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 10px;
    padding: 10px 0;
  }
  .row + .row {
    border-top: 1px solid var(--line);
  }
  .name {
    font-weight: 600;
  }
  .block {
    display: block;
    font-weight: 400;
  }
  .strong {
    font-weight: 700;
  }
  .bars {
    display: grid;
    gap: 4px;
  }
  .small {
    font-size: 0.8rem;
  }
  .legend {
    width: 100%;
    border-collapse: collapse;
    font-size: 0.9rem;
  }
  .legend td {
    padding: 4px 0;
  }
  .legend td + td {
    text-align: right;
    padding-left: 10px;
  }
  .dot {
    display: inline-block;
    width: 10px;
    height: 10px;
    border-radius: 3px;
  }
  .dot.level-1 {
    background: var(--n1);
  }
  .dot.level-2 {
    background: var(--n2);
  }
  .dot.level-3 {
    background: var(--n3);
  }
</style>
