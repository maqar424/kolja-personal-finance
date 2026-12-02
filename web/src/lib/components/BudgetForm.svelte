<script lang="ts">
  import { formatEuro, parseEuroToCents, type BudgetDto, type PeriodType } from '@finanz/shared';

  export interface BudgetFormValue {
    name: string;
    amountCents: number;
    period: PeriodType;
    color: string;
    icon: string | null;
  }

  interface Props {
    budget?: BudgetDto | null;
    onsave: (value: BudgetFormValue) => Promise<void>;
    oncancel: () => void;
    onarchive?: () => void;
  }

  let { budget = null, onsave, oncancel, onarchive }: Props = $props();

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
  const ICONS = ['🛒', '🎉', '🏖️', '👕', '🍽️', '🚲', '🎁', '📚', '💊', '🏠', '🐾', '🎮', '💪'];

  // The form keeps its own copy of the budget values.
  // svelte-ignore state_referenced_locally
  const initial = budget;
  let name = $state(initial?.name ?? '');
  let amountText = $state(
    initial
      ? formatEuro(initial.amountCents)
          .replace(/\s?€/, '')
          .replace(/\u00a0/g, '')
      : '',
  );
  let period = $state<PeriodType>(initial?.period ?? 'monthly');
  let color = $state(initial?.color ?? COLORS[0]!);
  let icon = $state(initial?.icon ?? '');
  let error = $state<string | null>(null);
  let saving = $state(false);

  const editing = initial !== null;

  async function submit(e: SubmitEvent) {
    e.preventDefault();
    error = null;
    const amountCents = parseEuroToCents(amountText);
    if (!name.trim()) {
      error = 'Bitte einen Namen eingeben.';
      return;
    }
    if (amountCents === null || amountCents <= 0) {
      error = 'Bitte einen gültigen Betrag eingeben, z. B. 300 oder 12,50.';
      return;
    }
    saving = true;
    try {
      await onsave({ name: name.trim(), amountCents, period, color, icon: icon.trim() || null });
    } catch (err) {
      error = (err as Error).message;
    } finally {
      saving = false;
    }
  }
</script>

<form class="card stack budget-form" onsubmit={submit} novalidate>
  <h2>{editing ? `${initial?.name} bearbeiten` : 'Neues Budget'}</h2>

  <label class="field">
    <span>Name</span>
    <input class="input" bind:value={name} maxlength="40" placeholder="z. B. Bücher" required />
  </label>

  <label class="field">
    <span>Betrag in Euro</span>
    <input
      class="input"
      bind:value={amountText}
      inputmode="decimal"
      placeholder="z. B. 300"
      required
    />
  </label>

  <fieldset class="field plain">
    <span>Zeitraum</span>
    <div class="seg" role="radiogroup">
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
        das Budget entfernen und neu anlegen.
      </p>
      <p class="hint">
        Ein neuer Betrag gilt ab {period === 'monthly' ? 'diesem Monat' : 'diesem Jahr'}; vergangene
        Zeiträume bleiben unverändert.
      </p>
    {/if}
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
    <button class="btn danger" type="button" onclick={onarchive}>Budget entfernen</button>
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
  .actions {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
</style>
