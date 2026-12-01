<script lang="ts">
  import { periodLabel } from '@finanz/shared';
  import { onMount } from 'svelte';
  import { api } from '../lib/api';
  import BudgetCard from '../lib/components/BudgetCard.svelte';
  import { analysisSeen, markAnalysisSeen } from '../lib/analysis-seen';
  import { monthName } from '@finanz/shared';
  import { overviewCache } from '../lib/state.svelte';

  let error = $state<string | null>(null);
  const data = $derived(overviewCache.data);
  let highlightId = $state<number | null>(null);
  let dismissed = $state(false);
  const readyMonth = $derived(
    data?.analysisReadyMonth && !dismissed && !analysisSeen(data.analysisReadyMonth)
      ? data.analysisReadyMonth
      : null,
  );

  function dismiss() {
    if (readyMonth) markAnalysisSeen(readyMonth);
    dismissed = true;
  }

  async function load() {
    try {
      overviewCache.data = await api.overview();
      error = null;
    } catch (e) {
      error = (e as Error).message;
    }
  }

  onMount(() => {
    // Show the cached overview first, then load the current one so that
    // changed amounts animate (money glides out of the wallet).
    highlightId = overviewCache.highlightId;
    overviewCache.highlightId = null;
    const delay = highlightId !== null && overviewCache.data ? 350 : 0;
    const timer = setTimeout(load, delay);
    const timer2 = setTimeout(() => (highlightId = null), 2500);
    if (highlightId !== null) {
      queueMicrotask(() =>
        document
          .querySelector(`[data-card-id="${highlightId}"]`)
          ?.scrollIntoView({ block: 'center', behavior: 'smooth' }),
      );
    }
    const onVisible = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onVisible);
    return () => {
      clearTimeout(timer);
      clearTimeout(timer2);
      document.removeEventListener('visibilitychange', onVisible);
    };
  });
</script>

<div class="page">
  {#if error && !data}
    <p class="error">{error}</p>
  {/if}

  {#if data}
    <h1 class="month">{periodLabel('monthly', data.monthKey)}</h1>

    {#if readyMonth}
      <div class="card analysis-hint">
        <a href="#/analyse/{readyMonth}">
          📊 Dein {monthName(readyMonth)} ist ausgewertet <span aria-hidden="true">›</span>
        </a>
        <button class="close" aria-label="Hinweis ausblenden" onclick={dismiss}>×</button>
      </div>
    {/if}

    {#if data.monthly.length}
      <h2 class="section-title">Monatsbudgets</h2>
      <div class="stack">
        {#each data.monthly as b (b.id)}
          <div data-card-id={b.id}><BudgetCard budget={b} highlight={highlightId === b.id} /></div>
        {/each}
      </div>
    {/if}

    {#if data.yearly.length}
      <h2 class="section-title">Jahresbudgets {data.date.slice(0, 4)}</h2>
      <div class="stack">
        {#each data.yearly as b (b.id)}
          <div data-card-id={b.id}><BudgetCard budget={b} highlight={highlightId === b.id} /></div>
        {/each}
      </div>
    {/if}

    {#if !data.monthly.length && !data.yearly.length}
      <div class="card empty">
        <p>Noch keine Budgets.</p>
        <a class="btn" href="#/budgets">Budget anlegen</a>
      </div>
    {/if}
  {:else if !error}
    <p class="muted loading">Lade …</p>
  {/if}
</div>

{#if data && data.monthly.length + data.yearly.length > 0}
  <a href="#/neu" class="fab" aria-label="Ausgabe erfassen">
    <span aria-hidden="true">+</span>
  </a>
{/if}

<style>
  .month {
    margin: 8px 4px 0;
    font-size: 1.6rem;
    font-weight: 800;
  }
  .analysis-hint {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 12px;
    padding: 4px 4px 4px 16px;
    background: var(--good-bg);
    box-shadow: none;
  }
  .analysis-hint a {
    flex: 1;
    padding: 10px 0;
    font-weight: 700;
    text-decoration: none;
  }
  .close {
    width: 40px;
    height: 40px;
    border: 0;
    border-radius: 10px;
    background: transparent;
    font-size: 1.4rem;
    color: var(--muted);
  }
  .empty {
    display: grid;
    gap: 12px;
    justify-items: start;
  }
  .loading {
    padding: 40px 0;
    text-align: center;
  }
  .fab {
    position: fixed;
    right: max(20px, calc(50vw - 260px));
    bottom: calc(24px + var(--safe-bottom));
    z-index: 10;
    display: grid;
    place-items: center;
    width: 68px;
    height: 68px;
    border-radius: 50%;
    background: var(--accent);
    color: var(--accent-text);
    font-size: 2.4rem;
    font-weight: 300;
    text-decoration: none;
    box-shadow:
      0 6px 20px color-mix(in srgb, var(--accent) 45%, transparent),
      0 2px 4px rgb(0 0 0 / 15%);
  }
  .fab:active {
    transform: scale(0.95);
  }
</style>
