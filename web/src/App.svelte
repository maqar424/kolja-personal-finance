<script lang="ts">
  import { fly } from 'svelte/transition';
  import { motion } from './lib/motion';
  import { route } from './lib/router.svelte';
  import { connection, toast } from './lib/state.svelte';
  import Overview from './pages/Overview.svelte';
  import ExpenseForm from './pages/ExpenseForm.svelte';
  import CategoryDetail from './pages/CategoryDetail.svelte';
  import ManageCategories from './pages/ManageCategories.svelte';
  import History from './pages/History.svelte';
  import Analysis from './pages/Analysis.svelte';
  import DevNotes from './pages/DevNotes.svelte';
  import Settings from './pages/Settings.svelte';
  import NotFound from './pages/NotFound.svelte';

  // Bottom tab bar. `pages` lists the routes that belong to each tab.
  const tabs = [
    {
      href: '#/',
      label: 'Übersicht',
      pages: ['', 'kategorie'],
      paths: ['M4 11.5 12 5l8 6.5V20h-5.5v-5h-5v5H4z'],
    },
    {
      href: '#/historie',
      label: 'Historie',
      pages: ['historie', 'analyse'],
      paths: ['M5 20V11', 'M12 20V5', 'M19 20v-6', 'M3 20h18'],
    },
    {
      href: '#/kategorien',
      label: 'Kategorien',
      pages: ['kategorien'],
      paths: ['M4 4h6v6H4z', 'M14 4h6v6h-6z', 'M4 14h6v6H4z', 'M14 14h6v6h-6z'],
    },
    {
      href: '#/notizen',
      label: 'Notizen',
      pages: ['notizen'],
      paths: ['M5 19h3.5L19 8.5 15.5 5 5 15.5z', 'M13.5 7l3.5 3.5'],
    },
    {
      href: '#/einstellungen',
      label: 'Einstellungen',
      pages: ['einstellungen'],
      paths: [
        'M4 7h9',
        'M17 7h3',
        'M4 17h3',
        'M11 17h9',
        'M13 7a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
        'M7 17a2 2 0 1 0 4 0a2 2 0 1 0 -4 0',
      ],
    },
  ];

  const page = $derived(route.path[0] ?? '');
  const id = $derived(Number(route.path[1]));
  const showTabs = $derived(page !== 'neu' && page !== 'ausgabe');
</script>

<header class="topbar">
  <a href="#/" class="brand" aria-label="Zur Übersicht">
    Finanzen<span aria-hidden="true">.</span>
  </a>
</header>

{#if connection.offline}
  <div class="offline" role="alert">📡 Pi nicht erreichbar – bitte Verbindung prüfen.</div>
{/if}

<main>
  {#if page === ''}
    <Overview />
  {:else if page === 'neu'}
    {#key route.query.get('kategorie')}<ExpenseForm />{/key}
  {:else if page === 'ausgabe' && id}
    {#key id}<ExpenseForm expenseId={id} />{/key}
  {:else if page === 'kategorie' && id}
    {#key `${id}/${route.path[2] ?? ''}`}
      <CategoryDetail categoryId={id} period={route.path[2]} />
    {/key}
  {:else if page === 'kategorien'}
    <ManageCategories />
  {:else if page === 'notizen'}
    <DevNotes />
  {:else if page === 'einstellungen'}
    <Settings />
  {:else if page === 'historie'}
    <History />
  {:else if page === 'analyse' && /^\d{4}-\d{2}$/.test(route.path[1] ?? '')}
    {#key route.path[1]}<Analysis month={route.path[1]!} />{/key}
  {:else}
    <NotFound />
  {/if}
</main>

{#if showTabs}
  <nav class="tabs" aria-label="Hauptnavigation">
    {#each tabs as tab (tab.href)}
      <a
        href={tab.href}
        class:active={tab.pages.includes(page)}
        aria-current={tab.pages.includes(page) ? 'page' : undefined}
      >
        <svg viewBox="0 0 24 24" aria-hidden="true">
          {#each tab.paths as d (d)}<path {d} />{/each}
        </svg>
        <span>{tab.label}</span>
      </a>
    {/each}
  </nav>
{/if}

{#if toast.text}
  {#key toast.id}
    <div class="toast" role="status" transition:fly={{ y: 20, duration: motion(200) }}>
      {toast.text}
    </div>
  {/key}
{/if}

<style>
  .topbar {
    position: sticky;
    top: 0;
    z-index: 20;
    display: flex;
    align-items: center;
    justify-content: space-between;
    max-width: 560px;
    margin: 0 auto;
    padding: calc(env(safe-area-inset-top, 0px) + 8px) 12px 8px 16px;
    background: color-mix(in srgb, var(--bg) 88%, transparent);
    backdrop-filter: blur(8px);
  }
  .brand {
    font-family: var(--serif);
    font-size: 1.35rem;
    font-weight: 700;
    letter-spacing: -0.01em;
    text-decoration: none;
  }
  .brand span {
    color: var(--accent);
  }
  .tabs {
    position: fixed;
    right: 0;
    bottom: 0;
    left: 0;
    z-index: 25;
    display: grid;
    grid-template-columns: repeat(5, 1fr);
    max-width: 560px;
    margin: 0 auto;
    padding: 6px 4px calc(6px + var(--safe-bottom));
    border-top: 1px solid var(--text);
    background: var(--bg);
  }
  .tabs a {
    display: grid;
    justify-items: center;
    gap: 3px;
    padding: 6px 0 4px;
    color: var(--muted);
    font-size: 0.68rem;
    font-weight: 600;
    letter-spacing: 0.02em;
    text-decoration: none;
  }
  .tabs a.active {
    color: var(--text);
  }
  .tabs a.active svg {
    stroke: var(--accent);
  }
  .tabs svg {
    width: 24px;
    height: 24px;
    fill: none;
    stroke: currentColor;
    stroke-width: 1.7;
    stroke-linecap: round;
    stroke-linejoin: round;
  }
  .offline {
    max-width: 560px;
    margin: 0 auto 4px;
    padding: 10px 16px;
    background: var(--bad-bg);
    color: var(--bad);
    font-weight: 600;
    text-align: center;
  }
  .toast {
    position: fixed;
    left: 50%;
    bottom: calc(100px + var(--safe-bottom));
    z-index: 40;
    transform: translateX(-50%);
    padding: 10px 18px;
    border-radius: 2px;
    background: var(--text);
    color: var(--bg);
    font-weight: 600;
    box-shadow: 4px 4px 0 var(--accent);
    white-space: nowrap;
  }
</style>
