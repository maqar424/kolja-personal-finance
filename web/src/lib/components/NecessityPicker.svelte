<script lang="ts">
  import {
    NECESSITY_EMOJI,
    NECESSITY_LABELS,
    NECESSITY_LEVELS,
    type Necessity,
  } from '@finanz/shared';

  // OPEN(O15, O16): three levels, mandatory, no preselection.
  let {
    value = $bindable(null),
    invalid = false,
  }: { value?: Necessity | null; invalid?: boolean } = $props();
</script>

<fieldset class="necessity" class:invalid>
  <legend>Wie notwendig war das?</legend>
  <div class="options" role="radiogroup" aria-required="true">
    {#each NECESSITY_LEVELS as level (level)}
      <button
        type="button"
        role="radio"
        aria-checked={value === level}
        class="opt level-{level}"
        class:selected={value === level}
        onclick={() => (value = level)}
      >
        <span class="emoji" aria-hidden="true">{NECESSITY_EMOJI[level]}</span>
        <span class="label">{NECESSITY_LABELS[level]}</span>
      </button>
    {/each}
  </div>
</fieldset>

<style>
  .necessity {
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
    grid-template-columns: repeat(3, 1fr);
    gap: 8px;
  }
  .opt {
    --c: var(--n2);
    display: grid;
    justify-items: center;
    align-content: center;
    gap: 4px;
    min-height: 92px;
    padding: 10px 6px;
    border: 2px solid var(--line);
    border-radius: 16px;
    background: var(--card);
    text-align: center;
    transition:
      border-color 0.15s,
      background-color 0.15s,
      transform 0.1s;
  }
  .level-1 {
    --c: var(--n1);
  }
  .level-3 {
    --c: var(--n3);
  }
  .opt:active {
    transform: scale(0.97);
  }
  .opt.selected {
    border-color: var(--c);
    background: color-mix(in srgb, var(--c) 12%, var(--card));
  }
  .emoji {
    font-size: 1.8rem;
    line-height: 1;
  }
  .label {
    font-size: 0.85rem;
    font-weight: 600;
    line-height: 1.2;
  }
  .invalid .opt {
    border-color: color-mix(in srgb, var(--bad) 55%, var(--line));
  }
  .invalid legend {
    color: var(--bad);
  }
  @media (prefers-reduced-motion: no-preference) {
    .invalid .options {
      animation: nudge 0.35s;
    }
  }
  @keyframes nudge {
    25% {
      transform: translateX(-6px);
    }
    75% {
      transform: translateX(6px);
    }
  }
</style>
