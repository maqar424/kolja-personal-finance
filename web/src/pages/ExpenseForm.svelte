<script lang="ts">
  import { berlinDate, type BudgetDto, type Necessity } from '@finanz/shared';
  import { onMount } from 'svelte';
  import { api } from '../lib/api';
  import AmountPad from '../lib/components/AmountPad.svelte';
  import BudgetPicker from '../lib/components/BudgetPicker.svelte';
  import NecessityPicker from '../lib/components/NecessityPicker.svelte';
  import { goBack, navigate, route } from '../lib/router.svelte';
  import { overviewCache, showToast } from '../lib/state.svelte';

  /** Set when editing an existing expense. */
  let { expenseId }: { expenseId?: number } = $props();

  let budgets = $state<BudgetDto[]>([]);
  let amountCents = $state(0);
  let budgetId = $state<number | null>(null);
  let necessity = $state<Necessity | null>(null);
  let date = $state(berlinDate());
  let note = $state('');
  let error = $state<string | null>(null);
  let missingNecessity = $state(false);
  let saving = $state(false);
  let loaded = $state(false);

  const back = $derived(route.query.get('back'));

  onMount(async () => {
    try {
      if (expenseId) {
        const [e, all] = await Promise.all([api.expense(expenseId), api.budgets(true)]);
        budgets = all.filter((b) => b.archivedAt === null || b.id === e.budgetId);
        amountCents = e.amountCents;
        budgetId = e.budgetId;
        necessity = e.necessity;
        date = e.date;
        note = e.note ?? '';
      } else {
        const [active, overview] = await Promise.all([
          api.budgets(),
          overviewCache.data ? Promise.resolve(overviewCache.data) : api.overview(),
        ]);
        budgets = [...active].sort(
          (a, b) =>
            Number(a.period === 'yearly') - Number(b.period === 'yearly') ||
            a.sortOrder - b.sortOrder,
        );
        const wanted = Number(route.query.get('budget'));
        budgetId =
          budgets.find((b) => b.id === wanted)?.id ??
          budgets.find((b) => b.id === overview.lastUsedBudgetId)?.id ??
          budgets[0]?.id ??
          null;
      }
      loaded = true;
    } catch (e) {
      error = (e as Error).message;
    }
  });

  $effect(() => {
    if (necessity !== null) missingNecessity = false;
  });

  async function save(event: SubmitEvent) {
    event.preventDefault();
    error = null;
    if (amountCents <= 0) {
      error = 'Bitte einen Betrag eingeben.';
      return;
    }
    if (budgetId === null) {
      error = 'Bitte ein Budget wählen.';
      return;
    }
    if (necessity === null) {
      missingNecessity = true;
      error = 'Bitte angeben, wie notwendig die Ausgabe war.';
      return;
    }
    saving = true;
    try {
      const body = { budgetId, amountCents, necessity, date, note: note.trim() || null };
      if (expenseId) await api.updateExpense(expenseId, body);
      else await api.createExpense(body);
      overviewCache.highlightId = budgetId;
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
      overviewCache.highlightId = budgetId;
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
      <div class="card"><AmountPad bind:value={amountCents} /></div>

      <BudgetPicker {budgets} bind:value={budgetId} />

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
  .save {
    min-height: 56px;
    font-size: 1.1rem;
  }
</style>
