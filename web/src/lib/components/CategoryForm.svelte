<script lang="ts">
  import {
    MAX_SUBCATEGORIES,
    duplicateName,
    formatEuro,
    parseEuroToCents,
    type CategoryDto,
    type PeriodType,
  } from '@finanz/shared';

  export interface CategoryFormValue {
    name: string;
    period: PeriodType;
    /** null = no budget. */
    budgetCents: number | null;
    color: string;
    icon: string | null;
    /** Active subcategories in display order; entries without id are new. */
    subcategories: { id?: number; name: string }[];
  }

  interface Props {
    category?: CategoryDto | null;
    onsave: (value: CategoryFormValue) => Promise<void>;
    oncancel: () => void;
    onarchive?: () => void;
  }

  let { category = null, onsave, oncancel, onarchive }: Props = $props();

  const COLORS = [
    '#2e7d32',
    '#c2185b',
    '#0277bd',
    '#6a1b9a',
    '#ef6c00',
    '#00838f',
    '#5d4037',
    '#455a64',
  ];
  const ICONS = [
    '🛒',
    '🛍️',
    '🎉',
    '🏖️',
    '👕',
    '🍽️',
    '🚲',
    '🎁',
    '📚',
    '💊',
    '🏠',
    '🐾',
    '🎮',
    '💪',
  ];

  const euroText = (cents: number) =>
    formatEuro(cents)
      .replace(/\s?€/, '')
      .replace(/\u00a0/g, '');

  // The form keeps its own copy of the category values.
  // svelte-ignore state_referenced_locally
  const initial = category;
  let name = $state(initial?.name ?? '');
  let period = $state<PeriodType>(initial?.period ?? 'monthly');
  let withBudget = $state(initial ? initial.budgetCents !== null : true);
  let budgetText = $state(initial?.budgetCents ? euroText(initial.budgetCents) : '');
  let color = $state(initial?.color ?? COLORS[0]!);
  let icon = $state(initial?.icon ?? '');

  /** `key` only identifies rows in the list; new rows have no id yet. */
  let nextKey = 0;
  let subs = $state(
    (initial?.subcategories ?? [])
      .filter((s) => s.archivedAt === null)
      .map((s) => ({ key: nextKey++, id: s.id as number | undefined, name: s.name })),
  );
  let newSub = $state('');

  let error = $state<string | null>(null);
  let saving = $state(false);

  const editing = initial !== null;
  const periodWord = $derived(period === 'monthly' ? 'Monat' : 'Jahr');

  function addSub() {
    const n = newSub.trim();
    if (!n) return;
    if (duplicateName([...subs.map((s) => s.name), n])) {
      error = `„${n}“ gibt es schon.`;
      return;
    }
    error = null;
    subs.push({ key: nextKey++, id: undefined, name: n });
    newSub = '';
  }

  function onNewSubKeydown(e: KeyboardEvent) {
    // Enter adds the subcategory instead of submitting the form.
    if (e.key === 'Enter') {
      e.preventDefault();
      addSub();
    }
  }

  function moveSub(index: number, dir: -1 | 1) {
    const other = subs[index + dir];
    const current = subs[index];
    if (!other || !current) return;
    subs[index] = other;
    subs[index + dir] = current;
  }

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    error = null;
    if (!name.trim()) {
      error = 'Bitte einen Namen eingeben.';
      return;
    }
    let budgetCents: number | null = null;
    if (withBudget) {
      budgetCents = parseEuroToCents(budgetText);
      if (budgetCents === null || budgetCents <= 0) {
        error = 'Bitte ein gültiges Budget eingeben, z. B. 300 oder 12,50.';
        return;
      }
    }
    // A name typed into the "new" field but not added yet still counts.
    if (newSub.trim()) addSub();
    if (error) return;
    const subcategories = subs
      .map((s) => ({ ...(s.id === undefined ? {} : { id: s.id }), name: s.name.trim() }))
      .filter((s) => s.name !== '');
    const dup = duplicateName(subcategories.map((s) => s.name));
    if (dup) {
      error = `Die Unterkategorie „${dup}“ steht doppelt in der Liste.`;
      return;
    }
    saving = true;
    try {
      await onsave({
        name: name.trim(),
        period,
        budgetCents,
        color,
        icon: icon.trim() || null,
        subcategories,
      });
    } catch (err) {
      error = (err as Error).message;
    } finally {
      saving = false;
    }
  }
</script>

<form class="card stack category-form" onsubmit={submit} novalidate>
  <h2>{editing ? `${initial?.name} bearbeiten` : 'Neue Kategorie'}</h2>

  <label class="field">
    <span>Name</span>
    <input class="input" bind:value={name} maxlength="40" placeholder="z. B. Haushalt" required />
  </label>

  <fieldset class="field plain">
    <span>Zeitraum</span>
    <div class="seg" role="radiogroup" aria-label="Zeitraum">
      {#each [['monthly', 'monatlich'], ['yearly', 'jährlich']] as [value, label] (value)}
        <button
          type="button"
          role="radio"
          aria-checked={period === value}
          class:selected={period === value}
          disabled={editing}
          onclick={() => (period = value as PeriodType)}
        >
          {label}
        </button>
      {/each}
    </div>
    {#if editing}
      <p class="hint">
        Der Zeitraum ist nach dem Anlegen fest, damit die Historie vergleichbar bleibt. Zum Wechseln
        die Kategorie entfernen und neu anlegen.
      </p>
    {:else}
      <p class="hint">
        Bestimmt, ob Übersicht und Budget pro Monat oder pro Jahr zählen. Später nicht mehr
        änderbar.
      </p>
    {/if}
  </fieldset>

  <fieldset class="field plain">
    <span>Budget</span>
    <div class="seg" role="radiogroup" aria-label="Budget">
      <button
        type="button"
        role="radio"
        aria-checked={withBudget}
        class:selected={withBudget}
        onclick={() => (withBudget = true)}
      >
        Mit Budget
      </button>
      <button
        type="button"
        role="radio"
        aria-checked={!withBudget}
        class:selected={!withBudget}
        onclick={() => (withBudget = false)}
      >
        Ohne Budget
      </button>
    </div>
    {#if withBudget}
      <label class="field">
        <span>Budget in Euro pro {periodWord}</span>
        <input
          class="input"
          bind:value={budgetText}
          inputmode="decimal"
          placeholder="z. B. 300"
          required
        />
      </label>
    {:else}
      <p class="hint">Ohne Budget zeigt die App nur, wie viel du pro {periodWord} ausgibst.</p>
    {/if}
    {#if editing}
      <p class="hint">
        Eine Budget-Änderung gilt ab {period === 'monthly' ? 'diesem Monat' : 'diesem Jahr'};
        vergangene Zeiträume bleiben unverändert.
      </p>
    {/if}
  </fieldset>

  <fieldset class="field plain">
    <span>Unterkategorien (optional)</span>
    {#if subs.length}
      <ul class="subs">
        {#each subs as s, i (s.key)}
          <li>
            <input
              class="input"
              bind:value={s.name}
              maxlength="40"
              aria-label="Unterkategorie {i + 1}"
            />
            <span class="order">
              <button
                type="button"
                class="icon-btn"
                disabled={i === 0}
                aria-label="{s.name} nach oben"
                onclick={() => moveSub(i, -1)}
              >
                ▲
              </button>
              <button
                type="button"
                class="icon-btn"
                disabled={i === subs.length - 1}
                aria-label="{s.name} nach unten"
                onclick={() => moveSub(i, 1)}
              >
                ▼
              </button>
            </span>
            <button
              type="button"
              class="remove"
              aria-label="{s.name} entfernen"
              onclick={() => subs.splice(i, 1)}
            >
              ×
            </button>
          </li>
        {/each}
      </ul>
    {/if}
    {#if subs.length < MAX_SUBCATEGORIES}
      <div class="add-sub">
        <input
          class="input"
          bind:value={newSub}
          maxlength="40"
          placeholder="z. B. Drogerie"
          aria-label="Neue Unterkategorie"
          onkeydown={onNewSubKeydown}
        />
        <button type="button" class="btn secondary" onclick={addSub}>Hinzufügen</button>
      </div>
    {/if}
    <p class="hint">
      Beim Erfassen einer Ausgabe schnell auswählbar. Entfernte Unterkategorien bleiben bei alten
      Ausgaben erhalten.
    </p>
  </fieldset>

  <fieldset class="field plain">
    <span>Farbe</span>
    <div class="swatches">
      {#each COLORS as c (c)}
        <button
          type="button"
          class="swatch"
          class:selected={color === c}
          style:background={c}
          aria-label="Farbe {c}"
          aria-pressed={color === c}
          onclick={() => (color = c)}
        ></button>
      {/each}
    </div>
  </fieldset>

  <fieldset class="field plain">
    <span>Symbol</span>
    <div class="icons">
      {#each ICONS as i (i)}
        <button
          type="button"
          class="icon"
          class:selected={icon === i}
          aria-pressed={icon === i}
          onclick={() => (icon = icon === i ? '' : i)}
        >
          {i}
        </button>
      {/each}
      <input class="input icon-input" bind:value={icon} maxlength="8" aria-label="Eigenes Symbol" />
    </div>
  </fieldset>

  {#if error}<p class="error" role="alert">{error}</p>{/if}

  <div class="actions">
    <button class="btn" type="submit" disabled={saving}>Speichern</button>
    <button class="btn secondary" type="button" onclick={oncancel}>Abbrechen</button>
  </div>
  {#if editing && onarchive}
    <button class="btn danger" type="button" onclick={onarchive}>Kategorie entfernen</button>
  {/if}
</form>

<style>
  h2 {
    font-size: 1.15rem;
  }
  .plain {
    margin: 0;
    padding: 0;
    border: 0;
  }
  .seg {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 6px;
    padding: 4px;
    border-radius: 12px;
    background: var(--bg);
  }
  .seg button {
    min-height: 42px;
    border: 0;
    border-radius: 9px;
    background: transparent;
    font-weight: 600;
  }
  .seg button.selected {
    background: var(--card);
    box-shadow: var(--shadow);
  }
  .seg button:disabled:not(.selected) {
    opacity: 0.4;
  }
  .swatches,
  .icons {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .swatch {
    width: 36px;
    height: 36px;
    border: 3px solid transparent;
    border-radius: 50%;
    box-shadow: inset 0 0 0 2px rgb(255 255 255 / 60%);
  }
  .swatch.selected {
    border-color: var(--text);
  }
  .icon {
    width: 42px;
    height: 42px;
    border: 2px solid var(--line);
    border-radius: 10px;
    background: var(--card);
    font-size: 1.3rem;
  }
  .icon.selected {
    border-color: var(--accent);
    background: color-mix(in srgb, var(--accent) 10%, var(--card));
  }
  .icon-input {
    width: 70px;
    min-height: 42px;
    text-align: center;
  }
  .subs {
    display: grid;
    gap: 6px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .subs li {
    display: flex;
    align-items: center;
    gap: 6px;
  }
  .subs .input {
    flex: 1;
    min-height: 42px;
  }
  .order {
    display: grid;
    gap: 2px;
  }
  .icon-btn {
    width: 32px;
    height: 20px;
    border: 0;
    border-radius: 6px;
    background: var(--bg);
    font-size: 0.6rem;
    color: var(--muted);
  }
  .icon-btn:disabled {
    opacity: 0.3;
  }
  .remove {
    width: 42px;
    height: 42px;
    border: 0;
    border-radius: 10px;
    background: var(--bad-bg);
    color: var(--bad);
    font-size: 1.3rem;
  }
  .add-sub {
    display: flex;
    gap: 6px;
  }
  .add-sub .input {
    flex: 1;
  }
  .actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
</style>
