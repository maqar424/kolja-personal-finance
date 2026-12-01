<script lang="ts">
  import {
    NECESSITY_EMOJI,
    NECESSITY_LABELS,
    formatEuro,
    periodLabel,
    type BudgetPeriodDto,
  } from '@finanz/shared';
  import { onMount } from 'svelte';
  import { api } from '../lib/api';
  import CashWallet from '../lib/components/CashWallet.svelte';
  import FillBar from '../lib/components/FillBar.svelte';

  let { budgetId, period }: { budgetId: number; period?: string } = $props();

  let data = $state<BudgetPeriodDto | null>(null);
  let error = $state<string | null>(null);

  onMount(async () => {
    try {
      data = await api.budgetPeriod(budgetId, period);
    } catch (e) {
      error = (e as Error).message;
    }
  });

  const shortDate = (d: string) => `${d.slice(8, 10)}.${d.slice(5, 7)}.`;
  const self = $derived(data ? `/budget/${budgetId}/${data.period.key}` : '');
</script>

<div class="page">
  {#if error}
    <p class="error">{error}</p>
  {:else if data}
    {@const b = data.budget}
    <div class="card hero" style:--budget-color={b.color ?? 'var(--accent)'}>
      <div class="head">
        <h1>
          {#if b.icon}<span aria-hidden="true">{b.icon}</span>{/if}
          {b.name}
          {#if b.archivedAt}<small class="muted">(archiviert)</small>{/if}
        </h1>
        <span class="muted kind">{b.period === 'monthly' ? 'monatlich' : 'jährlich'}</span>
      </div>

      <nav class="period-nav" aria-label="Periode wechseln">
        {#if data.prevKey}
          <a class="nav-btn" href="#/budget/{b.id}/{data.prevKey}" aria-label="Vorherige Periode">
            ‹
          </a>
        {:else}<span class="nav-btn disabled" aria-hidden="true">‹</span>{/if}
        <strong>{periodLabel(b.period, data.period.key)}</strong>
        {#if data.nextKey}
          <a class="nav-btn" href="#/budget/{b.id}/{data.nextKey}" aria-label="Nächste Periode">
            ›
          </a>
        {:else}<span class="nav-btn disabled" aria-hidden="true">›</span>{/if}
      </nav>

      <div class="wallet">
        <CashWallet remainingCents={data.remainingCents} color={b.color} label={b.name} />
      </div>

      <div class="numbers">
        <div class="remaining amount" class:neg={data.remainingCents < 0} data-testid="remaining">
          {formatEuro(data.remainingCents)}
        </div>
        <div class="muted">
          {data.remainingCents < 0 ? 'überzogen' : 'übrig'} von {formatEuro(data.amountCents)} · ausgegeben
          {formatEuro(data.spentCents)}
        </div>
        {#if data.isCurrent}
          <div class="muted small">Soll heute: {formatEuro(data.targetTodayCents)}</div>
        {/if}
      </div>
      <FillBar
        amountCents={data.amountCents}
        remainingCents={data.remainingCents}
        targetCents={data.targetTodayCents}
        showTarget={data.isCurrent}
      />
    </div>

    <div class="list-head">
      <h2 class="section-title">Ausgaben</h2>
      {#if !b.archivedAt}
        <a class="btn small" href="#/neu?budget={b.id}&back={encodeURIComponent(self)}">
          + Ausgabe
        </a>
      {/if}
    </div>

    {#if data.expenses.length === 0}
      <p class="muted empty">Keine Ausgaben in diesem Zeitraum.</p>
    {:else}
      <ul class="card expenses">
        {#each data.expenses as e (e.id)}
          <li>
            <a href="#/ausgabe/{e.id}?back={encodeURIComponent(self)}" data-testid="expense-row">
              <span class="date muted">{shortDate(e.date)}</span>
              <span class="what">{e.note ?? '—'}</span>
              <span class="nec" title={NECESSITY_LABELS[e.necessity]}>
                <span aria-hidden="true">{NECESSITY_EMOJI[e.necessity]}</span>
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
    border-top: 4px solid var(--budget-color);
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
  .wallet {
    padding: 6px 4px 0;
  }
  .remaining {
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
</style>
