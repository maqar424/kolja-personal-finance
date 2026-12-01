<script lang="ts">
  import type { BudgetDto } from '@finanz/shared';

  let { budgets, value = $bindable(null) }: { budgets: BudgetDto[]; value?: number | null } =
    $props();
</script>

<fieldset class="budget-picker">
  <legend>Budget</legend>
  <div class="options" role="radiogroup">
    {#each budgets as b (b.id)}
      <button
        type="button"
        role="radio"
        aria-checked={value === b.id}
        class:selected={value === b.id}
        style:--c={b.color ?? 'var(--accent)'}
        onclick={() => (value = b.id)}
      >
        {#if b.icon}<span aria-hidden="true">{b.icon}</span>{/if}
        <span>{b.name}</span>
        {#if b.archivedAt}<small>(archiviert)</small>{/if}
      </button>
    {/each}
  </div>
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
  .options {
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 8px;
  }
  button {
    display: flex;
    align-items: center;
    gap: 8px;
    min-height: 54px;
    padding: 8px 14px;
    border: 2px solid var(--line);
    border-radius: 14px;
    background: var(--card);
    font-weight: 600;
    text-align: left;
  }
  button.selected {
    border-color: var(--c);
    background: color-mix(in srgb, var(--c) 10%, var(--card));
  }
</style>
