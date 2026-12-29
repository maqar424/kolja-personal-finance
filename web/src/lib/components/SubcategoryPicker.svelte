<script lang="ts">
  import type { SubcategoryDto } from '@finanz/shared';
  import { tick } from 'svelte';

  interface Props {
    /** Subcategories to offer, in display order. */
    subcategories: SubcategoryDto[];
    /** Selected subcategory; null = none (optional). */
    value?: number | null;
    color?: string | null;
    /** Offers "+ neu" (not for archived categories). */
    canAdd?: boolean;
    /** Creates a new subcategory (quick add) and returns it. */
    onadd: (name: string) => Promise<SubcategoryDto>;
  }

  let {
    subcategories,
    value = $bindable(null),
    color = null,
    canAdd = true,
    onadd,
  }: Props = $props();

  let adding = $state(false);
  let newName = $state('');
  let busy = $state(false);
  let error = $state<string | null>(null);
  let input = $state<HTMLInputElement | null>(null);

  async function startAdding() {
    adding = true;
    error = null;
    await tick();
    input?.focus();
  }

  function cancel() {
    adding = false;
    newName = '';
    error = null;
  }

  async function add() {
    const name = newName.trim();
    if (!name) {
      cancel();
      return;
    }
    busy = true;
    error = null;
    try {
      const sub = await onadd(name);
      value = sub.id;
      cancel();
    } catch (e) {
      error = (e as Error).message;
    } finally {
      busy = false;
    }
  }

  function onKeydown(e: KeyboardEvent) {
    // Enter must not submit the whole expense form.
    if (e.key === 'Enter') {
      e.preventDefault();
      void add();
    } else if (e.key === 'Escape') {
      e.preventDefault();
      cancel();
    }
  }
</script>

<fieldset class="subcategory-picker" style:--c={color ?? 'var(--accent)'}>
  <legend>Unterkategorie <span class="muted">(optional)</span></legend>
  <div class="chips">
    {#each subcategories as s (s.id)}
      <button
        type="button"
        class="chip"
        class:selected={value === s.id}
        aria-pressed={value === s.id}
        onclick={() => (value = value === s.id ? null : s.id)}
      >
        {s.name}
        {#if s.archivedAt}<small>(archiviert)</small>{/if}
      </button>
    {/each}
    {#if adding}
      <span class="new">
        <input
          bind:this={input}
          bind:value={newName}
          class="input"
          maxlength="40"
          placeholder="Neue Unterkategorie"
          aria-label="Name der neuen Unterkategorie"
          onkeydown={onKeydown}
          disabled={busy}
        />
        <button type="button" class="btn small" onclick={add} disabled={busy}>Hinzufügen</button>
        <button type="button" class="btn secondary small" onclick={cancel} disabled={busy}>
          Abbrechen
        </button>
      </span>
    {:else if canAdd}
      <button type="button" class="chip add" onclick={startAdding}>+ neu</button>
    {/if}
  </div>
  {#if error}<p class="error" role="alert">{error}</p>{/if}
</fieldset>

<style>
  fieldset {
    margin: 0;
    padding: 0;
    border: 0;
  }
  legend {
    margin-bottom: 8px;
    font-weight: 700;
  }
  legend .muted {
    font-weight: 400;
  }
  .chips {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
  }
  .chip {
    min-height: 42px;
    padding: 6px 14px;
    border: 2px solid var(--line);
    border-radius: 999px;
    background: var(--card);
    font-weight: 600;
  }
  .chip.selected {
    border-color: var(--c);
    background: color-mix(in srgb, var(--c) 14%, var(--card));
  }
  .chip.add {
    border-style: dashed;
    color: var(--muted);
  }
  .new {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
    width: 100%;
  }
  .new .input {
    flex: 1 1 160px;
    min-height: 42px;
  }
  .new .btn {
    min-height: 42px;
  }
  .error {
    margin: 8px 0 0;
  }
</style>
