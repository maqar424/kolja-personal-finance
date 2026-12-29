<script lang="ts">
  import { formatEuro, monthName, type CategoryStatusDto } from '@finanz/shared';
  import FillBar from './FillBar.svelte';

  let { category, highlight = false }: { category: CategoryStatusDto; highlight?: boolean } =
    $props();

  const when = $derived(
    category.period === 'monthly' ? `im ${monthName(category.periodKey)}` : category.periodKey,
  );
</script>

<div
  class="card category-card"
  class:highlight
  style:--category-color={category.color ?? 'var(--accent)'}
  data-testid="category-card"
  data-category={category.name}
>
  <a class="main" href="#/kategorie/{category.id}">
    <h3>
      {#if category.icon}<span class="icon" aria-hidden="true">{category.icon}</span>{/if}
      {category.name}
      <span class="chev" aria-hidden="true">›</span>
    </h3>

    {#if category.budgetCents !== null && category.remainingCents !== null}
      <div class="numbers">
        <div>
          <div class="big amount" class:neg={category.remainingCents < 0} data-testid="remaining">
            {formatEuro(category.remainingCents)}
          </div>
          <div class="muted sub">
            {category.remainingCents < 0 ? 'überzogen' : 'übrig'} von
            <span class="amount">{formatEuro(category.budgetCents)}</span>
          </div>
        </div>
        <div class="target muted">
          Soll heute:<br /><span class="amount">{formatEuro(category.targetTodayCents ?? 0)}</span>
        </div>
      </div>
      <FillBar
        amountCents={category.budgetCents}
        remainingCents={category.remainingCents}
        targetCents={category.targetTodayCents ?? 0}
      />
    {:else}
      <div>
        <div class="big amount" data-testid="spent">{formatEuro(category.spentCents)}</div>
        <div class="muted sub">{when} ausgegeben</div>
      </div>
    {/if}
  </a>

  {#if !category.archivedAt}
    <a
      class="add"
      href="#/neu?kategorie={category.id}"
      aria-label="Ausgabe in {category.name} erfassen"
      data-testid="add-expense"
    >
      <span aria-hidden="true">+</span>
    </a>
  {/if}
</div>

<style>
  .category-card {
    position: relative;
    padding: 0;
    border-top: 4px solid var(--category-color);
    transition: box-shadow 0.3s;
  }
  .category-card.highlight {
    box-shadow:
      0 0 0 3px color-mix(in srgb, var(--category-color) 45%, transparent),
      var(--shadow);
  }
  .main {
    display: grid;
    gap: 10px;
    padding: 14px 76px 16px 16px;
    border-radius: var(--radius);
    text-decoration: none;
  }
  .main:active {
    background: color-mix(in srgb, var(--category-color) 5%, transparent);
  }
  h3 {
    font-size: 1.1rem;
  }
  .icon {
    margin-right: 4px;
  }
  .chev {
    margin-left: 2px;
    color: var(--muted);
  }
  .numbers {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 12px;
  }
  .big {
    font-size: 1.8rem;
    font-weight: 800;
    letter-spacing: -0.02em;
    line-height: 1.1;
  }
  .sub {
    font-size: 0.9rem;
  }
  .target {
    font-size: 0.8rem;
    text-align: right;
  }
  /* The fill bar spans the whole card width, under the "+" button. */
  .main :global(.bar) {
    margin-right: -60px;
  }
  .add {
    position: absolute;
    top: 12px;
    right: 12px;
    display: grid;
    place-items: center;
    width: 52px;
    height: 52px;
    border-radius: 50%;
    background: var(--category-color);
    color: #fff;
    font-size: 2rem;
    font-weight: 300;
    line-height: 1;
    text-decoration: none;
    box-shadow: 0 3px 10px color-mix(in srgb, var(--category-color) 40%, transparent);
  }
  .add:active {
    transform: scale(0.94);
  }
  @media (prefers-reduced-motion: reduce) {
    .category-card {
      transition: none;
    }
  }
</style>
