<script lang="ts">
  import { formatEuro, monthName, type CategoryStatusDto } from '@finanz/shared';
  import FillBar from './FillBar.svelte';

  let { category, highlight = false }: { category: CategoryStatusDto; highlight?: boolean } =
    $props();

  const when = $derived(
    category.period === 'monthly' ? `im ${monthName(category.periodKey)}` : category.periodKey,
  );
</script>

<!-- One row of the grouped category list on the overview. -->
<div
  class="category-row"
  class:highlight
  style:--category-color={category.color ?? 'var(--accent)'}
  data-testid="category-card"
  data-category={category.name}
>
  <a class="main" href="#/kategorie/{category.id}">
    <span class="tile" aria-hidden="true">{category.icon ?? category.name.slice(0, 1)}</span>
    <span class="text">
      <span class="name">{category.name}</span>
      <span class="sub">
        {#if category.budgetCents !== null}
          Soll heute <span class="amount">{formatEuro(category.targetTodayCents ?? 0)}</span>
        {:else}
          ohne Budget · {when}
        {/if}
      </span>
    </span>

    {#if category.budgetCents !== null && category.remainingCents !== null}
      <span class="value">
        <span class="big amount" class:neg={category.remainingCents < 0} data-testid="remaining">
          {formatEuro(category.remainingCents)}
        </span>
        <span class="of">
          {category.remainingCents < 0 ? 'über' : 'von'}
          <span class="amount">{formatEuro(category.budgetCents)}</span>
        </span>
      </span>
      <span class="bar">
        <FillBar
          amountCents={category.budgetCents}
          remainingCents={category.remainingCents}
          targetCents={category.targetTodayCents ?? 0}
        />
      </span>
    {:else}
      <span class="value">
        <span class="big amount" data-testid="spent">{formatEuro(category.spentCents)}</span>
        <span class="of">ausgegeben</span>
      </span>
    {/if}
  </a>

  {#if !category.archivedAt}
    <a
      class="add"
      href="#/neu?kategorie={category.id}"
      aria-label="Ausgabe in {category.name} erfassen"
      data-testid="add-expense"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true">
        <path d="M12 5v14M5 12h14" />
      </svg>
    </a>
  {/if}
</div>

<style>
  .category-row {
    display: flex;
    align-items: center;
    gap: 4px;
    padding-right: 12px;
    transition: background-color 0.4s;
  }
  .category-row.highlight {
    background: color-mix(in srgb, var(--category-color) 9%, var(--card));
  }
  .main {
    display: grid;
    flex: 1;
    grid-template-columns: 44px minmax(0, 1fr) auto;
    align-items: center;
    gap: 4px 12px;
    min-width: 0;
    padding: 14px 4px 14px 14px;
    text-decoration: none;
  }
  .main:active {
    background: var(--track);
  }
  .tile {
    display: grid;
    place-items: center;
    width: 44px;
    height: 44px;
    border-radius: 13px;
    background: color-mix(in srgb, var(--category-color) 14%, var(--card));
    color: var(--category-color);
    font-size: 1.35rem;
    font-weight: 700;
  }
  .text {
    display: grid;
    min-width: 0;
  }
  .name {
    overflow: hidden;
    font-weight: 600;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .sub,
  .of {
    color: var(--muted);
    font-size: 0.8rem;
    white-space: nowrap;
  }
  .sub {
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .value {
    display: grid;
    justify-items: end;
  }
  .big {
    font-size: 1.15rem;
    font-weight: 700;
    letter-spacing: -0.02em;
  }
  .bar {
    grid-column: 2 / -1;
    padding-top: 6px;
  }
  .add {
    display: grid;
    flex: none;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: var(--category-color);
    color: #fff;
    box-shadow: 0 2px 6px color-mix(in srgb, var(--category-color) 35%, transparent);
  }
  .add svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.4;
    stroke-linecap: round;
  }
  .add:active {
    transform: scale(0.92);
  }
  @media (prefers-reduced-motion: reduce) {
    .category-row {
      transition: none;
    }
  }
</style>
