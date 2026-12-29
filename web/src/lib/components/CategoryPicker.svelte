<script lang="ts">
  import type { CategoryDto } from '@finanz/shared';

  let {
    categories,
    value = $bindable(null),
    onpick,
  }: { categories: CategoryDto[]; value?: number | null; onpick?: (id: number) => void } = $props();
</script>

<fieldset class="category-picker">
  <legend>Kategorie</legend>
  <div class="options" role="radiogroup">
    {#each categories as c (c.id)}
      <button
        type="button"
        role="radio"
        aria-checked={value === c.id}
        class:selected={value === c.id}
        style:--c={c.color ?? 'var(--accent)'}
        onclick={() => {
          value = c.id;
          onpick?.(c.id);
        }}
      >
        {#if c.icon}<span aria-hidden="true">{c.icon}</span>{/if}
        <span>{c.name}</span>
        {#if c.archivedAt}<small>(archiviert)</small>{/if}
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
