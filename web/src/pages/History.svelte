<script lang="ts">
  import {
    AVERAGE_WINDOWS,
    DEFAULT_AVERAGE_WINDOW,
    berlinDate,
    formatEuro,
    periodKeyOf,
    periodKeysBetween,
    periodLabel,
    type AveragesDto,
    type BudgetHistoryDto,
  } from '@finanz/shared';
  import { onMount } from 'svelte';
  import { api } from '../lib/api';
  import DiffBadge from '../lib/components/DiffBadge.svelte';
  import HistoryChart from '../lib/components/HistoryChart.svelte';

  const CHART_PERIODS = 12;

  let history = $state<BudgetHistoryDto[]>([]);
  let averages = $state<AveragesDto | null>(null);
  let avgWindow = $state<number>(DEFAULT_AVERAGE_WINDOW);
  let error = $state<string | null>(null);
  let loaded = $state(false);

  onMount(async () => {
    try {
      history = (await api.history()).filter((h) => h.periods.length > 0);
      loaded = true;
    } catch (e) {
      error = (e as Error).message;
    }
  });

  $effect(() => {
    const w = avgWindow;
    api
      .averages(w)
      .then((a) => (averages = a))
      .catch((e: Error) => (error = e.message));
  });

  const currentMonth = periodKeyOf('monthly', berlinDate());
  /** All months since the first budget existed, newest first. */
  const months = $derived.by(() => {
    const starts = history.map((h) => h.budget.firstPeriodStart).sort();
    if (!starts[0]) return [];
    return periodKeysBetween('monthly', periodKeyOf('monthly', starts[0]), currentMonth).reverse();
  });

  const unit = (h: BudgetHistoryDto) =>
    h.budget.period === 'monthly'
      ? h.completed === 1
        ? 'Monat'
        : 'Monaten'
      : h.completed === 1
        ? 'Jahr'
        : 'Jahren';
</script>

<div class="page">
  <h1 class="title">Historie</h1>
  {#if error}<p class="error" role="alert">{error}</p>{/if}

  <section>
    <div class="avg-head">
      <h2 class="section-title">Durchschnitt</h2>
      <div class="seg" role="radiogroup" aria-label="Zeitraum für den Durchschnitt">
        {#each AVERAGE_WINDOWS as w (w)}
          <button
            role="radio"
            aria-checked={avgWindow === w}
            class:selected={avgWindow === w}
            onclick={() => (avgWindow = w)}
          >
            {w}
          </button>
        {/each}
      </div>
    </div>
    {#if averages}
      <div class="card avg-list">
        <p class="hint">
          Tatsächliche Ausgaben, Mittel der letzten {averages.window} abgeschlossenen Zeiträume (laufender
          Zeitraum zählt nicht).
        </p>
        {#each averages.items as item (item.budget.id)}
          <div class="avg-row">
            <span class="name">
              {item.budget.icon ?? ''}
              {item.budget.name}
              {#if item.budget.archivedAt}<small class="muted">(archiviert)</small>{/if}
            </span>
            <span class="amount">
              {#if item.averageCents === null}
                <span class="muted">noch keine Daten</span>
              {:else}
                Ø <strong>{formatEuro(item.averageCents)}</strong>
                <small class="muted">
                  ({item.periodsCounted}
                  {item.budget.period === 'monthly' ? 'Mon.' : 'J.'})
                </small>
              {/if}
            </span>
            <span class="muted amount budget">Budget {formatEuro(item.budget.amountCents)}</span>
            {#if item.hint}<p class="avg-hint">💡 {item.hint}</p>{/if}
          </div>
        {/each}
      </div>
    {/if}
  </section>

  {#if months.length}
    <section>
      <h2 class="section-title">Monatsanalyse</h2>
      <div class="card months">
        {#each months as m (m)}
          <a href="#/analyse/{m}">
            <span>{periodLabel('monthly', m)}</span>
            <span class="muted">{m === currentMonth ? 'Zwischenstand ›' : '›'}</span>
          </a>
        {/each}
      </div>
    </section>
  {/if}

  {#each history as h (h.budget.id)}
    {@const chart = h.periods.slice(-CHART_PERIODS)}
    <section>
      <h2 class="section-title">
        {h.budget.icon ?? ''}
        {h.budget.name}
        {#if h.budget.archivedAt}<span class="tag">archiviert</span>{/if}
      </h2>
      <div class="card stack">
        <p class="kept">
          {#if h.completed === 0}
            <span class="muted">
              Noch kein abgeschlossener {h.budget.period === 'monthly' ? 'Monat' : 'Jahr'}.
            </span>
          {:else}
            <strong>{h.kept} von {h.completed} {unit(h)}</strong> eingehalten
          {/if}
        </p>
        <HistoryChart periods={chart} type={h.budget.period} />
        <ul class="timeline">
          {#each [...h.periods].reverse() as p (p.key)}
            <li class={p.status}>
              <a href="#/budget/{h.budget.id}/{p.key}">
                <span class="period">{periodLabel(h.budget.period, p.key)}</span>
                <span class="muted small amount">
                  {formatEuro(p.spentCents)} von {formatEuro(p.plannedCents)}
                </span>
                <DiffBadge diffCents={p.diffCents} status={p.status} />
              </a>
            </li>
          {/each}
        </ul>
      </div>
    </section>
  {:else}
    {#if loaded}<p class="muted">Noch keine Historie vorhanden.</p>{/if}
  {/each}
</div>

<style>
  .title {
    margin: 8px 4px 4px;
    font-size: 1.4rem;
  }
  .avg-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .seg {
    display: flex;
    gap: 4px;
    margin-top: 12px;
    padding: 3px;
    border-radius: 10px;
    background: var(--track);
  }
  .seg button {
    min-width: 40px;
    min-height: 32px;
    border: 0;
    border-radius: 8px;
    background: transparent;
    font-weight: 700;
  }
  .seg button.selected {
    background: var(--card);
    box-shadow: var(--shadow);
  }
  .avg-list {
    display: grid;
    gap: 12px;
  }
  .avg-list .hint {
    margin: 0;
  }
  .avg-row {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 2px 10px;
    padding-top: 10px;
    border-top: 1px solid var(--line);
  }
  .avg-row .name {
    font-weight: 700;
  }
  .avg-row .budget {
    grid-column: 2;
    font-size: 0.85rem;
    text-align: right;
  }
  .avg-hint {
    grid-column: 1 / -1;
    margin: 4px 0 0;
    padding: 8px 10px;
    border-radius: 10px;
    background: var(--warn-bg);
    font-size: 0.9rem;
  }
  .months {
    display: grid;
    padding: 4px 0;
    max-height: 260px;
    overflow: auto;
  }
  .months a {
    display: flex;
    justify-content: space-between;
    padding: 10px 16px;
    text-decoration: none;
    font-weight: 600;
  }
  .months a + a {
    border-top: 1px solid var(--line);
  }
  .tag {
    margin-left: 6px;
    padding: 2px 8px;
    border-radius: 99px;
    background: var(--track);
    font-size: 0.7rem;
  }
  .kept {
    margin: 0;
  }
  .timeline {
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .timeline li {
    border-left: 4px solid var(--good);
  }
  .timeline li.over {
    border-left-color: var(--bad);
  }
  .timeline li.running {
    border-left-color: var(--track);
  }
  .timeline li + li {
    margin-top: 6px;
  }
  .timeline a {
    display: grid;
    grid-template-columns: 1fr auto;
    gap: 2px 8px;
    padding: 6px 10px;
    text-decoration: none;
  }
  .period {
    font-weight: 700;
  }
  .small {
    font-size: 0.85rem;
  }
  .timeline :global(.diff) {
    grid-row: 1 / 3;
    grid-column: 2;
    align-self: center;
  }
</style>
