<script lang="ts">
  import { formatEuro, monthName, type CategoryStatusDto } from '@finanz/shared';
  import FillBar from './FillBar.svelte';

  let { category, highlight = false }: { category: CategoryStatusDto; highlight?: boolean } =
    $props();

  const when = $derived(
    category.period === 'monthly' ? `im ${monthName(category.periodKey)}` : category.periodKey,
  );
</script>

<!-- A ledger entry on the overview: name line, large serif amount, thin bar, ruled below. -->
<article
  class="entry"
  class:highlight
  style:--category-color={category.color ?? 'var(--accent)'}
  data-testid="category-card"
  data-category={category.name}
>
  <a class="main" href="#/kategorie/{category.id}">
    <span class="name">
      <span class="swatch" aria-hidden="true"></span>
      {category.name}
      <span class="icon" aria-hidden="true">{category.icon ?? ''}</span>
    </span>

    {#if category.budgetCents !== null && category.remainingCents !== null}
      <span class="figures">
        <span class="big amount" class:neg={category.remainingCents < 0} data-testid="remaining">
          {formatEuro(category.remainingCents)}
        </span>
        <span class="of">
          {category.remainingCents < 0 ? 'überzogen' : 'übrig'} von
          <span class="amount">{formatEuro(category.budgetCents)}</span>
        </span>
      </span>
      <FillBar
        amountCents={category.budgetCents}
        remainingCents={category.remainingCents}
        targetCents={category.targetTodayCents ?? 0}
      />
      <span class="note">
        Soll heute <span class="amount">{formatEuro(category.targetTodayCents ?? 0)}</span>
      </span>
    {:else}
      <span class="figures">
        <span class="big amount" data-testid="spent">{formatEuro(category.spentCents)}</span>
        <span class="of">{when} ausgegeben</span>
      </span>
      <span class="note">ohne Budget</span>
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
</article>

<style>
  .entry {
    position: relative;
    border-bottom: 1px solid var(--line);
    transition: background-color 0.4s;
  }
  .entry.highlight {
    background: color-mix(in srgb, var(--accent) 8%, transparent);
  }
  .main {
    display: grid;
    gap: 6px;
    padding: 16px 60px 16px 0;
    text-decoration: none;
  }
  .name {
    display: flex;
    align-items: center;
    gap: 8px;
    font-size: 0.78rem;
    font-weight: 700;
    letter-spacing: 0.12em;
    text-transform: uppercase;
  }
  .swatch {
    width: 10px;
    height: 10px;
    background: var(--category-color);
  }
  .icon {
    font-size: 0.95rem;
    letter-spacing: 0;
  }
  .figures {
    display: flex;
    flex-wrap: wrap;
    align-items: baseline;
    gap: 2px 10px;
  }
  .big {
    font-size: 2.3rem;
    font-weight: 700;
    letter-spacing: -0.02em;
    line-height: 1.05;
  }
  .of {
    color: var(--muted);
    font-family: var(--serif);
    font-size: 0.95rem;
    font-style: italic;
  }
  .note {
    color: var(--muted);
    font-size: 0.78rem;
  }
  .add {
    position: absolute;
    top: 50%;
    right: 0;
    display: grid;
    place-items: center;
    width: 46px;
    height: 46px;
    margin-top: -23px;
    border: 1.5px solid var(--text);
    border-radius: 50%;
    color: var(--text);
    font-family: var(--serif);
    font-size: 1.8rem;
    line-height: 1;
    text-decoration: none;
  }
  .add span {
    margin-top: -3px;
  }
  .add:active {
    background: var(--text);
    color: var(--bg);
  }
  @media (prefers-reduced-motion: reduce) {
    .entry {
      transition: none;
    }
  }
</style>
