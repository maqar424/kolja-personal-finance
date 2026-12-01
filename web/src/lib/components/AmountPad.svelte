<script lang="ts">
  import { formatEuro } from '@finanz/shared';

  /** Amount entry like a card terminal: digits are appended as cents. */
  let { value = $bindable(0) }: { value?: number } = $props();

  /** Up to 99.999,99 € */
  const MAX_DIGITS = 7;

  function press(key: string) {
    if (key === 'back') {
      value = Math.floor(value / 10);
      return;
    }
    const digits = String(value === 0 ? '' : value) + key;
    if (digits.replace(/^0+/, '').length > MAX_DIGITS) return;
    value = Number(digits);
  }

  function onKeydown(e: KeyboardEvent) {
    const target = e.target as HTMLElement | null;
    if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
    if (/^\d$/.test(e.key)) {
      press(e.key);
      e.preventDefault();
    } else if (e.key === 'Backspace') {
      press('back');
      e.preventDefault();
    }
  }

  const keys = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '00', '0', 'back'];
</script>

<svelte:window onkeydown={onKeydown} />

<div class="pad">
  <output class="display amount" class:zero={value === 0} aria-live="polite" data-testid="amount">
    {formatEuro(value)}
  </output>
  <div class="keys">
    {#each keys as key (key)}
      <button
        type="button"
        class="key"
        class:back={key === 'back'}
        onclick={() => press(key)}
        aria-label={key === 'back' ? 'Letzte Ziffer löschen' : key}
      >
        {key === 'back' ? '⌫' : key}
      </button>
    {/each}
  </div>
</div>

<style>
  .pad {
    display: grid;
    gap: 10px;
  }
  .display {
    display: block;
    padding: 6px 4px;
    font-size: 2.6rem;
    font-weight: 800;
    text-align: right;
    letter-spacing: -0.02em;
  }
  .display.zero {
    color: var(--muted);
  }
  .keys {
    display: grid;
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }
  .key {
    height: 54px;
    border: 0;
    border-radius: 14px;
    background: var(--card);
    box-shadow:
      0 1px 0 var(--line),
      0 1px 3px rgb(0 0 0 / 6%);
    font-size: 1.4rem;
    font-weight: 600;
    font-variant-numeric: tabular-nums;
    touch-action: manipulation;
  }
  .key:active {
    background: var(--track);
  }
  .key.back {
    font-size: 1.3rem;
    color: var(--muted);
  }
</style>
