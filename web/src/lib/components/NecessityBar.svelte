<script lang="ts">
  import { NECESSITY_LABELS, type NecessityShare } from '@finanz/shared';
  import NecessityIcon from './NecessityIcon.svelte';

  /** Stacked bar in three colours: share per necessity level. */
  let { shares, by }: { shares: NecessityShare[]; by: 'amount' | 'count' } = $props();

  const value = (s: NecessityShare) => (by === 'amount' ? s.shareByAmount : s.shareByCount);
  const pct = (s: NecessityShare) => Math.round(value(s) * 100);
  const description = $derived(
    shares.map((s) => `${NECESSITY_LABELS[s.level]} ${pct(s)} %`).join(', '),
  );
</script>

<div
  class="stacked"
  role="img"
  aria-label="{by === 'amount' ? 'Nach Betrag' : 'Nach Anzahl'}: {description}"
>
  {#each shares as s (s.level)}
    {#if value(s) > 0}
      <div class="seg level-{s.level}" style:flex-grow={value(s)}>
        {#if value(s) >= 0.14}
          <span class="label">
            <NecessityIcon level={s.level} size={14} colored={false} />
            {pct(s)} %
          </span>
        {/if}
      </div>
    {/if}
  {/each}
</div>

<style>
  .stacked {
    display: flex;
    height: 30px;
    overflow: hidden;
    border-radius: 9px;
    background: var(--track);
  }
  .seg {
    display: grid;
    place-items: center;
    flex-basis: 0;
    min-width: 3px;
    color: #fff;
    font-size: 0.78rem;
    font-weight: 700;
    white-space: nowrap;
    overflow: hidden;
  }
  .level-1 {
    background: var(--n1);
  }
  .level-2 {
    background: var(--n2);
    color: #3a2c00;
  }
  .level-3 {
    background: var(--n3);
  }
  .label {
    display: inline-flex;
    align-items: center;
    gap: 4px;
  }
</style>
