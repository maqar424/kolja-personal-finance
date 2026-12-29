<script lang="ts">
  import {
    NECESSITY_LABELS,
    formatEuro,
    periodLabel,
    type CategoryPeriodDto,
  } from '@finanz/shared';
  import { onMount } from 'svelte';
  import { api } from '../lib/api';
  import FillBar from '../lib/components/FillBar.svelte';
  import NecessityIcon from '../lib/components/NecessityIcon.svelte';

  let { categoryId, period }: { categoryId: number; period?: string } = $props();

  let data = $state<CategoryPeriodDto | null>(null);
  let error = $state<string | null>(null);

  onMount(async () => {
    try {
      data = await api.categoryPeriod(categoryId, period);
    } catch (e) {
      error = (e as Error).message;
    }
  });

  const shortDate = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.`;
  const self = $derived(data ? `/kategorie/${categoryId}/${data.period.key}` : '');
  const subName = $derived(
    new Map((data?.category.subcategories ?? []).map((s) => [s.id, s.name] as const)),
  );
  /** Only worth showing if at least one expense has a subcategory. */
  const showTotals = $derived(data?.bySubcategory.some((t) => t.subcategoryId !== null) ?? false);
</script>

<div class="page" style:--category-color={data?.category.color ?? 'var(--accent)'}>
  {#if error}
    <p class="error">{error}</p>
  {:else if data}
    {@const c = data.category}
    <div class="card hero">
      <div class="head">
        <h1>
          {#if c.icon}<span aria-hidden="true">{c.icon}</span>{/if}
          {c.name}
          {#if c.archivedAt}<small class="muted">(archiviert)</small>{/if}
        </h1>
        <span class="muted kind">{c.period === 'monthly' ? 'monatlich' : 'jährlich'}</span>
      </div>

      <nav class="period-nav" aria-label="Zeitraum wechseln">
        {#if data.prevKey}
          <a
            class="nav-btn"
            href="#/kategorie/{c.id}/{data.prevKey}"
            aria-label="Vorheriger Zeitraum"
          >
            ‹
          </a>
        {:else}<span class="nav-btn disabled" aria-hidden="true">‹</span>{/if}
        <strong>{periodLabel(c.period, data.period.key)}</strong>
        {#if data.nextKey}
          <a
            class="nav-btn"
            href="#/kategorie/{c.id}/{data.nextKey}"
            aria-label="Nächster Zeitraum"
          >
            ›
          </a>
        {:else}<span class="nav-btn disabled" aria-hidden="true">›</span>{/if}
      </nav>

      {#if data.budgetCents !== null && data.remainingCents !== null}
        <div class="numbers">
          <div class="big amount" class:neg={data.remainingCents < 0} data-testid="remaining">
            {formatEuro(data.remainingCents)}
          </div>
          <div class="muted">
            {data.remainingCents < 0 ? 'überzogen' : 'übrig'} von {formatEuro(data.budgetCents)} · ausgegeben
            {formatEuro(data.spentCents)}
          </div>
          {#if data.isCurrent}
            <div class="muted small">Soll heute: {formatEuro(data.targetTodayCents ?? 0)}</div>
          {/if}
        </div>
        <FillBar
          amountCents={data.budgetCents}
          remainingCents={data.remainingCents}
          targetCents={data.targetTodayCents ?? 0}
          showTarget={data.isCurrent}
        />
      {:else}
        <div class="numbers">
          <div class="big amount" data-testid="spent">{formatEuro(data.spentCents)}</div>
          <div class="muted">ausgegeben · kein Budget</div>
        </div>
      {/if}
    </div>

    {#if showTotals}
      <h2 class="section-title">Nach Unterkategorie</h2>
      <ul class="card totals" data-testid="subcategory-totals">
        {#each data.bySubcategory as t (t.subcategoryId ?? 'none')}
          <li class:none={t.subcategoryId === null}>
            <span class="what">{t.name ?? 'ohne Unterkategorie'}</span>
            <span class="muted count">{t.count}×</span>
            <span class="amount">{formatEuro(t.spentCents)}</span>
            <span
              class="share"
              style:width="{data.spentCents > 0 ? (t.spentCents / data.spentCents) * 100 : 0}%"
              aria-hidden="true"
            ></span>
          </li>
        {/each}
      </ul>
    {/if}

    <div class="list-head">
      <h2 class="section-title">Ausgaben</h2>
      {#if !c.archivedAt}
        <a class="btn small" href="#/neu?kategorie={c.id}&back={encodeURIComponent(self)}">
          + Ausgabe
        </a>
      {/if}
    </div>

    {#if data.expenses.length === 0}
      <p class="muted empty">Keine Ausgaben in diesem Zeitraum.</p>
    {:else}
      <ul class="card expenses">
        {#each data.expenses as e (e.id)}
          {@const sub = e.subcategoryId === null ? null : subName.get(e.subcategoryId)}
          <li>
            <a href="#/ausgabe/{e.id}?back={encodeURIComponent(self)}" data-testid="expense-row">
              <span class="date muted">{shortDate(e.date)}</span>
              <span class="what">
                {e.note ?? (sub ? '' : '—')}
                {#if sub}<small class="tag">{sub}</small>{/if}
              </span>
              <span class="nec" title={NECESSITY_LABELS[e.necessity]}>
                <NecessityIcon level={e.necessity} size={18} />
                <span class="visually-hidden">{NECESSITY_LABELS[e.necessity]}</span>
              </span>
              <span class="amount">{formatEuro(e.amountCents)}</span>
            </a>
          </li>
        {/each}
      </ul>
      <p class="hint">Tippe auf eine Ausgabe, um sie zu bearbeiten oder zu löschen.</p>
    {/if}
  {:else}
    <p class="muted">Lade …</p>
  {/if}
</div>

<style>
  .hero {
    display: grid;
    gap: 12px;
    border-top: 4px solid var(--category-color);
  }
  .head {
    display: flex;
    align-items: baseline;
    justify-content: space-between;
    gap: 8px;
  }
  h1 {
    font-size: 1.4rem;
  }
  .kind {
    font-size: 0.85rem;
  }
  .period-nav {
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 4px;
    border-radius: 12px;
    background: var(--bg);
  }
  .nav-btn {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 10px;
    font-size: 1.6rem;
    text-decoration: none;
  }
  .nav-btn.disabled {
    opacity: 0.25;
  }
  .big {
    font-size: 2.4rem;
    font-weight: 800;
    letter-spacing: -0.02em;
  }
  .small {
    font-size: 0.85rem;
  }
  .list-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .empty {
    padding: 0 4px;
  }
  .expenses {
    margin: 0;
    padding: 4px 0;
    list-style: none;
  }
  .expenses li + li {
    border-top: 1px solid var(--line);
  }
  .nec {
    display: grid;
  }
  .expenses a {
    display: grid;
    grid-template-columns: 3.4em 1fr auto auto;
    align-items: center;
    gap: 10px;
    padding: 12px 16px;
    text-decoration: none;
  }
  .what {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .expenses .amount {
    font-weight: 700;
  }
  .tag {
    margin-left: 4px;
    padding: 1px 8px;
    border-radius: 99px;
    background: color-mix(in srgb, var(--category-color) 12%, var(--track));
    font-size: 0.75rem;
    font-weight: 600;
  }
  .totals {
    margin: 0;
    padding: 6px 16px;
    list-style: none;
  }
  .totals li {
    position: relative;
    display: grid;
    grid-template-columns: 1fr auto auto;
    gap: 10px;
    padding: 10px 0 12px;
  }
  .totals li + li {
    border-top: 1px solid var(--line);
  }
  .totals .what {
    font-weight: 600;
  }
  .totals .none .what {
    font-weight: 400;
    color: var(--muted);
  }
  .totals .amount {
    font-weight: 700;
  }
  .count {
    font-size: 0.85rem;
  }
  .share {
    position: absolute;
    left: 0;
    bottom: 4px;
    height: 4px;
    border-radius: 2px;
    background: color-mix(in srgb, var(--category-color) 55%, transparent);
  }
</style>
