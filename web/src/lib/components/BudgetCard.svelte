<script lang="ts">
  import { formatEuro, type BudgetStatusDto } from '@finanz/shared';
  import CashWallet from './CashWallet.svelte';
  import FillBar from './FillBar.svelte';

  let { budget, highlight = false }: { budget: BudgetStatusDto; highlight?: boolean } = $props();
</script>

<a
  href="#/budget/{budget.id}"
  class="card budget-card"
  class:highlight
  style:--budget-color={budget.color ?? 'var(--accent)'}
  data-testid="budget-card"
  data-budget={budget.name}
>
  <div class="head">
    <h3>
      {#if budget.icon}<span class="icon" aria-hidden="true">{budget.icon}</span>{/if}
      {budget.name}
    </h3>
    <span class="chev" aria-hidden="true">›</span>
  </div>

  <CashWallet remainingCents={budget.remainingCents} color={budget.color} label={budget.name} />

  <div class="numbers">
    <div>
      <div class="remaining amount" class:neg={budget.remainingCents < 0} data-testid="remaining">
        {formatEuro(budget.remainingCents)}
      </div>
      <div class="muted of">
        {budget.remainingCents < 0 ? 'überzogen' : 'übrig'} von
        <span class="amount">{formatEuro(budget.amountCents)}</span>
      </div>
    </div>
    <div class="target muted">
      Soll heute:<br /><span class="amount">{formatEuro(budget.targetTodayCents)}</span>
    </div>
  </div>
  <FillBar
    amountCents={budget.amountCents}
    remainingCents={budget.remainingCents}
    targetCents={budget.targetTodayCents}
  />
</a>

<style>
  .budget-card {
    display: grid;
    gap: 10px;
    text-decoration: none;
    border-top: 4px solid var(--budget-color);
    transition:
      transform 0.15s,
      box-shadow 0.3s;
  }
  .budget-card:active {
    transform: scale(0.99);
  }
  .budget-card.highlight {
    box-shadow:
      0 0 0 3px color-mix(in srgb, var(--budget-color) 45%, transparent),
      var(--shadow);
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  h3 {
    font-size: 1.1rem;
  }
  .icon {
    margin-right: 4px;
  }
  .chev {
    font-size: 1.6rem;
    color: var(--muted);
    line-height: 1;
  }
  .numbers {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 12px;
  }
  .remaining {
    font-size: 2rem;
    font-weight: 800;
    letter-spacing: -0.02em;
    line-height: 1.1;
  }
  .of {
    font-size: 0.9rem;
  }
  .target {
    font-size: 0.8rem;
    text-align: right;
  }
  @media (prefers-reduced-motion: reduce) {
    .budget-card {
      transition: none;
    }
  }
</style>
