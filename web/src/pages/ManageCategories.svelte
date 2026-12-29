<script lang="ts">
  import { formatEuro, type CategoryDto } from '@finanz/shared';
  import { onMount } from 'svelte';
  import { api } from '../lib/api';
  import CategoryForm, { type CategoryFormValue } from '../lib/components/CategoryForm.svelte';
  import { showToast } from '../lib/state.svelte';

  let categories = $state<CategoryDto[]>([]);
  let error = $state<string | null>(null);
  /** 'new', a category id, or null */
  let editing = $state<'new' | number | null>(null);

  const active = $derived(categories.filter((c) => !c.archivedAt));
  const archived = $derived(categories.filter((c) => c.archivedAt));
  const groups = $derived([
    { title: 'Monatlich', items: active.filter((c) => c.period === 'monthly') },
    { title: 'Jährlich', items: active.filter((c) => c.period === 'yearly') },
  ]);

  const activeSubs = (c: CategoryDto) =>
    c.subcategories.filter((s) => s.archivedAt === null).map((s) => s.name);

  async function load() {
    try {
      categories = await api.categories(true);
      error = null;
    } catch (e) {
      error = (e as Error).message;
    }
  }
  onMount(load);

  async function create(v: CategoryFormValue) {
    await api.createCategory(v);
    editing = null;
    showToast(`Kategorie „${v.name}“ angelegt`);
    await load();
  }

  async function update(c: CategoryDto, v: CategoryFormValue) {
    await api.updateCategory(c.id, {
      name: v.name,
      budgetCents: v.budgetCents,
      color: v.color,
      icon: v.icon,
      subcategories: v.subcategories,
    });
    editing = null;
    showToast('Gespeichert');
    await load();
  }

  async function archive(c: CategoryDto) {
    if (
      !confirm(
        `Kategorie „${c.name}“ entfernen?\n\nSie verschwindet aus Übersicht und Erfassung. Historie und Auswertungen bleiben erhalten, und du kannst sie später wiederherstellen.`,
      )
    )
      return;
    try {
      await api.archiveCategory(c.id);
      editing = null;
      showToast(`„${c.name}“ entfernt`);
      await load();
    } catch (e) {
      error = (e as Error).message;
    }
  }

  async function restore(c: CategoryDto) {
    try {
      await api.updateCategory(c.id, { archived: false });
      showToast(`„${c.name}“ wiederhergestellt`);
      await load();
    } catch (e) {
      error = (e as Error).message;
    }
  }

  /** Swaps a category with its neighbour within its group. */
  async function move(items: CategoryDto[], index: number, dir: -1 | 1) {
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
          b.sortOrder === base + i ? null : api.updateCategory(b.id, { sortOrder: base + i }),
        ),
      );
      await load();
    } catch (e) {
      error = (e as Error).message;
    }
  }
</script>

<div class="page">
  <h1 class="title">Kategorien verwalten</h1>

  {#if error}<p class="error" role="alert">{error}</p>{/if}

  {#if editing === 'new'}
    <CategoryForm onsave={create} oncancel={() => (editing = null)} />
  {:else}
    <button class="btn new" onclick={() => (editing = 'new')}>+ Neue Kategorie</button>
  {/if}

  {#each groups as group (group.title)}
    {#if group.items.length}
      <h2 class="section-title">{group.title}</h2>
      <div class="stack">
        {#each group.items as c, i (c.id)}
          {#if editing === c.id}
            <CategoryForm
              category={c}
              onsave={(v) => update(c, v)}
              oncancel={() => (editing = null)}
              onarchive={() => archive(c)}
            />
          {:else}
            <div class="card row" style:--c={c.color ?? 'var(--accent)'}>
              <span class="dot" aria-hidden="true">{c.icon ?? '•'}</span>
              <div class="info">
                <strong>{c.name}</strong>
                <span class="muted amount" data-testid="budget">
                  {#if c.budgetCents === null}
                    ohne Budget
                  {:else}
                    {formatEuro(c.budgetCents)}
                    {c.period === 'monthly' ? 'pro Monat' : 'pro Jahr'}
                  {/if}
                </span>
                {#if activeSubs(c).length}
                  <span class="muted subs">{activeSubs(c).join(' · ')}</span>
                {/if}
              </div>
              <div class="order">
                <button
                  class="icon-btn"
                  disabled={i === 0}
                  aria-label="{c.name} nach oben"
                  onclick={() => move(group.items, i, -1)}
                >
                  ▲
                </button>
                <button
                  class="icon-btn"
                  disabled={i === group.items.length - 1}
                  aria-label="{c.name} nach unten"
                  onclick={() => move(group.items, i, 1)}
                >
                  ▼
                </button>
              </div>
              <button class="btn secondary small" onclick={() => (editing = c.id)}>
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
      {#each archived as c (c.id)}
        <div class="card row archived">
          <span class="dot" aria-hidden="true">{c.icon ?? '•'}</span>
          <div class="info">
            <strong>{c.name}</strong>
            <span class="muted">
              {c.period === 'monthly' ? 'monatlich' : 'jährlich'} · archiviert
            </span>
          </div>
          <button class="btn secondary small" onclick={() => restore(c)}>Wiederherstellen</button>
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
  .info .subs {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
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
