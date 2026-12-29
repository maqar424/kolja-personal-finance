<script lang="ts">
  import { monthName } from '@finanz/shared';
  import { onMount } from 'svelte';
  import { api } from '../lib/api';
  import CategoryCard from '../lib/components/CategoryCard.svelte';
  import { analysisSeen, markAnalysisSeen } from '../lib/analysis-seen';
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
    // Show the cached overview first, then load the current one; the category
    // that just changed is scrolled into view and highlighted briefly, and its
    // fill bar glides to the new value.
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

  const kicker = $derived.by(() => {
    const days = data?.monthly[0]?.daysRemaining;
    if (days === undefined) return 'Übersicht';
    return `Übersicht · noch ${days} ${days === 1 ? 'Tag' : 'Tage'}`;
  });
</script>

<div class="page">
  {#if error && !data}
    <p class="error">{error}</p>
  {/if}

  {#if data}
    <header class="masthead">
      <span class="kicker">{kicker}</span>
      <h1 class="month">
        {monthName(data.monthKey)} <span class="year">{data.monthKey.slice(0, 4)}</span>
      </h1>
    </header>

    {#if readyMonth}
      <div class="card analysis-hint">
        <a href="#/analyse/{readyMonth}">
          📊 Dein {monthName(readyMonth)} ist ausgewertet <span aria-hidden="true">›</span>
        </a>
        <button class="close" aria-label="Hinweis ausblenden" onclick={dismiss}>×</button>
      </div>
    {/if}

    {#if data.monthly.length}
      <h2 class="section-title">Monatlich</h2>
      <div class="ledger">
        {#each data.monthly as c (c.id)}
          <div data-card-id={c.id}>
            <CategoryCard category={c} highlight={highlightId === c.id} />
          </div>
        {/each}
      </div>
    {/if}

    {#if data.yearly.length}
      <h2 class="section-title">Jährlich · {data.date.slice(0, 4)}</h2>
      <div class="ledger">
        {#each data.yearly as c (c.id)}
          <div data-card-id={c.id}>
            <CategoryCard category={c} highlight={highlightId === c.id} />
          </div>
        {/each}
      </div>
    {/if}

    {#if !data.monthly.length && !data.yearly.length}
      <div class="card empty">
        <p>Noch keine Kategorien.</p>
        <a class="btn" href="#/kategorien">Kategorie anlegen</a>
      </div>
    {/if}
  {:else if !error}
    <p class="muted loading">Lade …</p>
  {/if}
</div>

<style>
  .masthead {
    display: grid;
    gap: 4px;
    margin-top: 6px;
    padding-bottom: 14px;
    border-bottom: 3px double var(--text);
  }
  .kicker {
    color: var(--accent);
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.14em;
    text-transform: uppercase;
  }
  .month {
    font-size: 2.9rem;
    letter-spacing: -0.02em;
    line-height: 1;
  }
  .year {
    color: var(--muted);
    font-style: italic;
    font-weight: 400;
  }
  .analysis-hint {
    display: flex;
    align-items: center;
    justify-content: space-between;
    margin-top: 14px;
    padding: 4px 4px 4px 16px;
    background: var(--text);
    color: var(--bg);
    box-shadow: none;
  }
  .analysis-hint .close {
    color: var(--bg);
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
    border-radius: 3px;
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
</style>
