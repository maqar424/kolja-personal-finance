<script lang="ts">
  import { formatEuro, type BudgetDto } from '@finanz/shared';
  import { onMount } from 'svelte';
  import { api } from '../lib/api';
  import BudgetForm, { type BudgetFormValue } from '../lib/components/BudgetForm.svelte';
  import { showToast } from '../lib/state.svelte';

  let budgets = $state<BudgetDto[]>([]);
  let error = $state<string | null>(null);
  /** 'new', a budget id, or null */
  let editing = $state<'new' | number | null>(null);

  const active = $derived(budgets.filter((b) => !b.archivedAt));
  const archived = $derived(budgets.filter((b) => b.archivedAt));
  const groups = $derived([
    { title: 'Monatlich', items: active.filter((b) => b.period === 'monthly') },
    { title: 'Jährlich', items: active.filter((b) => b.period === 'yearly') },
  ]);

  async function load() {
    try {
      budgets = await api.budgets(true);
      error = null;
    } catch (e) {
      error = (e as Error).message;
    }
  }
  onMount(load);

  async function create(v: BudgetFormValue) {
    await api.createBudget(v);
    editing = null;
    showToast(`Budget „${v.name}“ angelegt`);
    await load();
  }

  async function update(b: BudgetDto, v: BudgetFormValue) {
    await api.updateBudget(b.id, {
      name: v.name,
      amountCents: v.amountCents,
      color: v.color,
      icon: v.icon,
    });
    editing = null;
    showToast('Gespeichert');
    await load();
  }

  async function archive(b: BudgetDto) {
    if (
      !confirm(
        `Budget „${b.name}“ entfernen?\n\nEs verschwindet aus Übersicht und Erfassung. Historie und Auswertungen bleiben erhalten, und du kannst es später wiederherstellen.`,
      )
    )
      return;
    try {
      await api.archiveBudget(b.id);
      editing = null;
      showToast(`„${b.name}“ entfernt`);
      await load();
    } catch (e) {
      error = (e as Error).message;
    }
  }

  async function restore(b: BudgetDto) {
    try {
      await api.updateBudget(b.id, { archived: false });
      showToast(`„${b.name}“ wiederhergestellt`);
      await load();
    } catch (e) {
      error = (e as Error).message;
    }
  }

  /** Swaps a budget with its neighbour within its group. */
  async function move(items: BudgetDto[], index: number, dir: -1 | 1) {
    const other = items[index + dir];
    const current = items[index];
    if (!other || !current) return;
    // Renumber the whole group so the order is stable even with equal sort orders.
    const order = [...items];
    order[index] = other;
    order[index + dir] = current;
    const base = Math.min(...items.map((b) => b.sortOrder));
    try {
      await Promise.all(
        order.map((b, i) =>
          b.sortOrder === base + i ? null : api.updateBudget(b.id, { sortOrder: base + i }),
        ),
      );
      await load();
    } catch (e) {
      error = (e as Error).message;
    }
  }
</script>

<div class="page">
  <h1 class="title">Budgets verwalten</h1>

  {#if error}<p class="error" role="alert">{error}</p>{/if}

  {#if editing === 'new'}
    <BudgetForm onsave={create} oncancel={() => (editing = null)} />
  {:else}
    <button class="btn new" onclick={() => (editing = 'new')}>+ Neues Budget</button>
  {/if}

  {#each groups as group (group.title)}
    {#if group.items.length}
      <h2 class="section-title">{group.title}</h2>
      <div class="stack">
        {#each group.items as b, i (b.id)}
          {#if editing === b.id}
            <BudgetForm
              budget={b}
              onsave={(v) => update(b, v)}
              oncancel={() => (editing = null)}
              onarchive={() => archive(b)}
            />
          {:else}
            <div class="card row" style:--c={b.color ?? 'var(--accent)'}>
              <span class="dot" aria-hidden="true">{b.icon ?? '•'}</span>
              <div class="info">
                <strong>{b.name}</strong>
                <span class="muted amount">
                  {formatEuro(b.amountCents)}
                  {b.period === 'monthly' ? 'pro Monat' : 'pro Jahr'}
                </span>
              </div>
              <div class="order">
                <button
                  class="icon-btn"
                  disabled={i === 0}
                  aria-label="{b.name} nach oben"
                  onclick={() => move(group.items, i, -1)}
                >
                  ▲
                </button>
                <button
                  class="icon-btn"
                  disabled={i === group.items.length - 1}
                  aria-label="{b.name} nach unten"
                  onclick={() => move(group.items, i, 1)}
                >
                  ▼
                </button>
              </div>
              <button class="btn secondary small" onclick={() => (editing = b.id)}>
                Bearbeiten
              </button>
            </div>
          {/if}
        {/each}
      </div>
    {/if}
  {/each}

  {#if archived.length}
    <h2 class="section-title">Archiviert</h2>
    <div class="stack">
      {#each archived as b (b.id)}
        <div class="card row archived">
          <span class="dot" aria-hidden="true">{b.icon ?? '•'}</span>
          <div class="info">
            <strong>{b.name}</strong>
            <span class="muted">
              {b.period === 'monthly' ? 'monatlich' : 'jährlich'} · archiviert
            </span>
          </div>
          <button class="btn secondary small" onclick={() => restore(b)}>Wiederherstellen</button>
        </div>
      {/each}
    </div>
  {/if}
</div>

<style>
  .title {
    margin: 8px 4px 14px;
    font-size: 1.4rem;
  }
  .new {
    width: 100%;
  }
  .row {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 12px 14px;
    border-left: 5px solid var(--c);
  }
  .archived {
    --c: var(--line);
    opacity: 0.8;
  }
  .dot {
    font-size: 1.4rem;
  }
  .info {
    display: grid;
    flex: 1;
    min-width: 0;
  }
  .info .muted {
    font-size: 0.85rem;
  }
  .order {
    display: grid;
    gap: 2px;
  }
  .icon-btn {
    width: 32px;
    height: 22px;
    border: 0;
    border-radius: 6px;
    background: var(--bg);
    font-size: 0.65rem;
    color: var(--muted);
  }
  .icon-btn:disabled {
    opacity: 0.3;
  }
</style>
