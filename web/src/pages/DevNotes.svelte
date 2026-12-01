<script lang="ts">
  import { berlinDate, formatDate, type DevNoteDto } from '@finanz/shared';
  import { onMount } from 'svelte';
  import { api } from '../lib/api';
  import { showToast } from '../lib/state.svelte';

  // Pure notes: the app never evaluates them (SPEC 3.6).
  let notes = $state<DevNoteDto[]>([]);
  let text = $state('');
  let error = $state<string | null>(null);
  let editingId = $state<number | null>(null);
  let editText = $state('');

  const open = $derived(notes.filter((n) => n.status === 'open'));
  const done = $derived(notes.filter((n) => n.status === 'done'));

  async function load() {
    try {
      notes = await api.devNotes();
    } catch (e) {
      error = (e as Error).message;
    }
  }
  onMount(load);

  async function run(fn: () => Promise<unknown>, message?: string) {
    error = null;
    try {
      await fn();
      if (message) showToast(message);
      await load();
    } catch (e) {
      error = (e as Error).message;
    }
  }

  function add(e: SubmitEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    void run(async () => {
      await api.createDevNote(text);
      text = '';
    }, 'Notiz gespeichert');
  }

  function saveEdit(n: DevNoteDto) {
    void run(async () => {
      await api.updateDevNote(n.id, { text: editText });
      editingId = null;
    }, 'Notiz geändert');
  }

  function remove(n: DevNoteDto) {
    if (confirm('Diese Notiz löschen?')) void run(() => api.deleteDevNote(n.id), 'Notiz gelöscht');
  }

  const dateOf = (iso: string) => formatDate(berlinDate(new Date(iso)));
</script>

{#snippet noteItem(n: DevNoteDto)}
  <li class="card note" class:done={n.status === 'done'}>
    {#if editingId === n.id}
      <textarea class="input" rows="4" bind:value={editText}></textarea>
      <div class="actions">
        <button class="btn small" onclick={() => saveEdit(n)}>Speichern</button>
        <button class="btn small secondary" onclick={() => (editingId = null)}>Abbrechen</button>
      </div>
    {:else}
      <div class="meta muted">
        #{n.id} · {dateOf(n.createdAt)}{n.doneAt ? ` · erledigt ${dateOf(n.doneAt)}` : ''}
      </div>
      <p class="text">{n.text}</p>
      <div class="actions">
        {#if n.status === 'open'}
          <button
            class="btn small"
            onclick={() =>
              run(() => api.updateDevNote(n.id, { status: 'done' }), 'Als erledigt markiert')}
          >
            ✓ Erledigt
          </button>
        {:else}
          <button
            class="btn small secondary"
            onclick={() => run(() => api.updateDevNote(n.id, { status: 'open' }))}
          >
            Wieder öffnen
          </button>
        {/if}
        <button
          class="btn small secondary"
          onclick={() => ((editingId = n.id), (editText = n.text))}
        >
          Bearbeiten
        </button>
        <button class="btn small danger" onclick={() => remove(n)}>Löschen</button>
      </div>
    {/if}
  </li>
{/snippet}

<div class="page">
  <h1 class="title">Entwicklungsnotizen</h1>
  <p class="hint intro">
    Ideen und Änderungswünsche für die App. Sie werden zu Beginn der nächsten Entwicklungs-Session
    mit <code>npm run notes:pull</code> abgeholt.
  </p>

  <form class="card stack" onsubmit={add}>
    <label class="field">
      <span>Neue Notiz</span>
      <textarea
        class="input"
        rows="5"
        bind:value={text}
        placeholder="z. B. Die Zahl auf der Karte könnte größer sein."></textarea>
    </label>
    <button class="btn" type="submit" disabled={!text.trim()}>Speichern</button>
  </form>

  {#if error}<p class="error" role="alert">{error}</p>{/if}

  <h2 class="section-title">Offen ({open.length})</h2>
  {#if open.length}
    <ul class="list">
      {#each open as n (n.id)}{@render noteItem(n)}{/each}
    </ul>
  {:else}
    <p class="muted">Keine offenen Notizen.</p>
  {/if}

  {#if done.length}
    <details class="done-list">
      <summary class="section-title">Erledigt ({done.length})</summary>
      <ul class="list">
        {#each done as n (n.id)}{@render noteItem(n)}{/each}
      </ul>
    </details>
  {/if}
</div>

<style>
  .title {
    margin: 8px 4px 4px;
    font-size: 1.4rem;
  }
  .intro {
    margin: 0 4px 14px;
  }
  textarea.input {
    resize: vertical;
  }
  .list {
    display: grid;
    gap: 10px;
    margin: 0;
    padding: 0;
    list-style: none;
  }
  .note {
    display: grid;
    gap: 8px;
  }
  .note.done {
    opacity: 0.7;
  }
  .note.done .text {
    text-decoration: line-through;
    text-decoration-color: var(--muted);
  }
  .meta {
    font-size: 0.8rem;
  }
  .text {
    margin: 0;
    white-space: pre-wrap;
    overflow-wrap: anywhere;
  }
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 6px;
  }
  summary {
    cursor: pointer;
  }
</style>
