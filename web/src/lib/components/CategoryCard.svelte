<script lang="ts">
  import { formatEuro, monthName, type CategoryStatusDto } from '@finanz/shared';
  import FillRing from './FillRing.svelte';

  let { category, highlight = false }: { category: CategoryStatusDto; highlight?: boolean } =
    $props();

  const when = $derived(
    category.period === 'monthly' ? `im ${monthName(category.periodKey)}` : category.periodKey,
  );
</script>

<!-- Overview tile: ring for categories with a budget, plain total otherwise. -->
<div
  class="tile"
  class:highlight
  style:--category-color={category.color ?? 'var(--accent)'}
  data-testid="category-card"
  data-category={category.name}
>
  <a class="main" href="#/kategorie/{category.id}">
    <span class="icon" aria-hidden="true">{category.icon ?? category.name.slice(0, 1)}</span>
    <span class="name">{category.name}</span>

    {#if category.budgetCents !== null && category.remainingCents !== null}
      <span class="visual">
        <FillRing
          amountCents={category.budgetCents}
          remainingCents={category.remainingCents}
          targetCents={category.targetTodayCents ?? 0}
        >
          <span
            class="value amount"
            class:neg={category.remainingCents < 0}
            data-testid="remaining"
          >
            {formatEuro(category.remainingCents)}
          </span>
          <span class="label">{category.remainingCents < 0 ? 'überzogen' : 'übrig'}</span>
        </FillRing>
      </span>
      <span class="foot">
        <span>von <span class="amount">{formatEuro(category.budgetCents)}</span></span>
        <span>Soll <span class="amount">{formatEuro(category.targetTodayCents ?? 0)}</span></span>
      </span>
    {:else}
      <span class="visual">
        <span class="disk">
          <span class="value amount" data-testid="spent">{formatEuro(category.spentCents)}</span>
          <span class="label">ausgegeben</span>
        </span>
      </span>
      <span class="foot">ohne Budget · {when}</span>
    {/if}
  </a>

  {#if !category.archivedAt}
    <a
      class="add"
      href="#/neu?kategorie={category.id}"
      aria-label="Ausgabe in {category.name} erfassen"
      data-testid="add-expense"
    >
      <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
    </a>
  {/if}
</div>

<style>
  .tile {
    --tint: color-mix(in srgb, var(--category-color) 55%, #fff);
    position: relative;
    height: 100%;
    border-radius: 26px;
    background:
      radial-gradient(
        120% 70% at 50% 0%,
        color-mix(in srgb, var(--category-color) 24%, transparent),
        transparent 70%
      ),
      var(--card);
    box-shadow: inset 0 0 0 1px var(--line);
    transition: box-shadow 0.4s;
  }
  .tile.highlight {
    box-shadow:
      inset 0 0 0 2px var(--tint),
      0 0 28px color-mix(in srgb, var(--category-color) 45%, transparent);
  }
  .main {
    display: grid;
    align-content: space-between;
    gap: 10px;
    height: 100%;
    padding: 16px 14px 14px;
    text-decoration: none;
  }
  .icon {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: color-mix(in srgb, var(--category-color) 22%, var(--track));
    font-size: 1.2rem;
  }
  .name {
    min-width: 0;
    margin-top: -2px;
    overflow: hidden;
    font-size: 1.05rem;
    font-weight: 700;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .visual {
    display: block;
    width: 80%;
    margin: 0 auto;
  }
  .disk {
    display: grid;
    place-content: center;
    justify-items: center;
    aspect-ratio: 1;
    border-radius: 50%;
    background: color-mix(in srgb, var(--category-color) 18%, var(--track));
  }
  .value {
    font-size: 1.05rem;
    font-weight: 800;
    letter-spacing: -0.02em;
  }
  .label {
    color: var(--muted);
    font-size: 0.68rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }
  .foot {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    gap: 2px 8px;
    color: var(--muted);
    font-size: 0.78rem;
  }
  .add {
    position: absolute;
    top: 10px;
    right: 10px;
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: var(--accent);
    color: var(--accent-text);
  }
  .add svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2.6;
    stroke-linecap: round;
  }
  .add:active {
    transform: scale(0.92);
  }
  @media (prefers-reduced-motion: reduce) {
    .tile {
      transition: none;
    }
  }
</style>
