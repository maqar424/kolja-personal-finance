<script lang="ts">
  import {
    berlinDate,
    type CategoryDto,
    type Necessity,
    type SubcategoryDto,
  } from '@finanz/shared';
  import { onMount } from 'svelte';
  import { api } from '../lib/api';
  import AmountPad from '../lib/components/AmountPad.svelte';
  import CategoryPicker from '../lib/components/CategoryPicker.svelte';
  import NecessityPicker from '../lib/components/NecessityPicker.svelte';
  import SubcategoryPicker from '../lib/components/SubcategoryPicker.svelte';
  import { goBack, navigate, route } from '../lib/router.svelte';
  import { overviewCache, showToast } from '../lib/state.svelte';

  /** Set when editing an existing expense. */
  let { expenseId }: { expenseId?: number } = $props();

  let categories = $state<CategoryDto[]>([]);
  let amountCents = $state(0);
  let categoryId = $state<number | null>(null);
  let subcategoryId = $state<number | null>(null);
  /** Subcategory the edited expense had when loaded (may be archived). */
  let originalSubcategoryId = $state<number | null>(null);
  let necessity = $state<Necessity | null>(null);
  let date = $state(berlinDate());
  let note = $state('');
  let error = $state<string | null>(null);
  let missingNecessity = $state(false);
  let saving = $state(false);
  let loaded = $state(false);
  /** Shows the full category picker instead of the fixed category. */
  let pickingCategory = $state(false);

  const back = $derived(route.query.get('back'));
  const category = $derived(categories.find((c) => c.id === categoryId) ?? null);
  const subcategories = $derived(
    category?.subcategories.filter(
      (s) => s.archivedAt === null || s.id === originalSubcategoryId,
    ) ?? [],
  );

  onMount(async () => {
    try {
      if (expenseId) {
        const [e, all] = await Promise.all([api.expense(expenseId), api.categories(true)]);
        categories = all.filter((c) => c.archivedAt === null || c.id === e.categoryId);
        amountCents = e.amountCents;
        categoryId = e.categoryId;
        subcategoryId = e.subcategoryId;
        originalSubcategoryId = e.subcategoryId;
        necessity = e.necessity;
        date = e.date;
        note = e.note ?? '';
      } else {
        const active = await api.categories();
        categories = [...active].sort(
          (a, b) =>
            Number(a.period === 'yearly') - Number(b.period === 'yearly') ||
            a.sortOrder - b.sortOrder,
        );
        const wanted = Number(route.query.get('kategorie'));
        categoryId = categories.find((c) => c.id === wanted)?.id ?? null;
        pickingCategory = categoryId === null;
      }
      loaded = true;
    } catch (e) {
      error = (e as Error).message;
    }
  });

  $effect(() => {
    if (necessity !== null) missingNecessity = false;
  });

  function pickCategory(id: number) {
    // Subcategories belong to one category: drop a selection from another one.
    const picked = categories.find((c) => c.id === id);
    if (!picked?.subcategories.some((s) => s.id === subcategoryId)) subcategoryId = null;
    pickingCategory = false;
  }

  async function addSubcategory(name: string): Promise<SubcategoryDto> {
    const c = category!;
    const sub = await api.addSubcategory(c.id, name);
    // New or restored subcategories come last, like their sort order on the server.
    c.subcategories = [...c.subcategories.filter((s) => s.id !== sub.id), sub];
    return sub;
  }

  async function save(event: SubmitEvent) {
    event.preventDefault();
    error = null;
    if (amountCents <= 0) {
      error = 'Bitte einen Betrag eingeben.';
      return;
    }
    if (categoryId === null) {
      error = 'Bitte eine Kategorie wählen.';
      return;
    }
    if (necessity === null) {
      missingNecessity = true;
      error = 'Bitte angeben, wie notwendig die Ausgabe war.';
      return;
    }
    saving = true;
    try {
      const body = {
        categoryId,
        subcategoryId,
        amountCents,
        necessity,
        date,
        note: note.trim() || null,
      };
      if (expenseId) await api.updateExpense(expenseId, body);
      else await api.createExpense(body);
      overviewCache.highlightId = categoryId;
      showToast(expenseId ? 'Ausgabe geändert' : 'Ausgabe gespeichert');
      navigate(back ?? '/');
    } catch (e) {
      error = (e as Error).message;
    } finally {
      saving = false;
    }
  }

  async function remove() {
    if (!expenseId || !confirm('Diese Ausgabe wirklich löschen?')) return;
    try {
      await api.deleteExpense(expenseId);
      overviewCache.highlightId = categoryId;
      showToast('Ausgabe gelöscht');
      navigate(back ?? '/');
    } catch (e) {
      error = (e as Error).message;
    }
  }
</script>

<div class="page">
  <div class="title-row">
    <h1>{expenseId ? 'Ausgabe bearbeiten' : 'Ausgabe erfassen'}</h1>
    <button type="button" class="btn secondary small" onclick={() => goBack(back ?? '/')}>
      Abbrechen
    </button>
  </div>

  {#if loaded}
    <form class="stack form" onsubmit={save} novalidate>
      {#if category && !pickingCategory}
        <div class="card chosen" style:--c={category.color ?? 'var(--accent)'}>
          <span class="name" data-testid="chosen-category">
            {#if category.icon}<span aria-hidden="true">{category.icon}</span>{/if}
            {category.name}
            {#if category.archivedAt}<small class="muted">(archiviert)</small>{/if}
          </span>
          <button
            type="button"
            class="btn secondary small"
            aria-label="Kategorie ändern"
            onclick={() => (pickingCategory = true)}
          >
            ändern
          </button>
        </div>
      {:else}
        <CategoryPicker {categories} bind:value={categoryId} onpick={pickCategory} />
      {/if}

      <div class="card"><AmountPad bind:value={amountCents} /></div>

      {#if category && (subcategories.length || !category.archivedAt)}
        <SubcategoryPicker
          {subcategories}
          bind:value={subcategoryId}
          color={category.color}
          canAdd={!category.archivedAt}
          onadd={addSubcategory}
        />
      {/if}

      <NecessityPicker bind:value={necessity} invalid={missingNecessity} />

      <div class="row">
        <label class="field">
          <span>Datum</span>
          <input class="input" type="date" bind:value={date} required />
        </label>
        <label class="field note">
          <span>Notiz (optional)</span>
          <input
            class="input"
            type="text"
            bind:value={note}
            maxlength="500"
            placeholder="z. B. Wocheneinkauf"
          />
        </label>
      </div>

      {#if error}<p class="error" role="alert">{error}</p>{/if}

      <button class="btn save" type="submit" disabled={saving}>
        {saving ? 'Speichere …' : 'Speichern'}
      </button>

      {#if expenseId}
        <button type="button" class="btn danger" onclick={remove}>Ausgabe löschen</button>
      {/if}
    </form>
  {:else if error}
    <p class="error">{error}</p>
  {:else}
    <p class="muted">Lade …</p>
  {/if}
</div>

<style>
  .title-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    margin: 8px 0 14px;
  }
  h1 {
    font-size: 1.4rem;
  }
  .form {
    gap: 18px;
  }
  .row {
    display: grid;
    grid-template-columns: minmax(0, 0.9fr) minmax(0, 1.1fr);
    gap: 10px;
  }
  .chosen {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding: 10px 12px 10px 16px;
    border-left: 5px solid var(--c);
  }
  .chosen .name {
    font-size: 1.1rem;
    font-weight: 700;
  }
  .save {
    min-height: 56px;
    font-size: 1.1rem;
  }
</style>
