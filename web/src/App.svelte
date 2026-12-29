<script lang="ts">
  import { fade, fly } from 'svelte/transition';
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

  let menuOpen = $state(false);

  const menu = [
    { href: '#/', label: 'Übersicht', icon: '🏠' },
    { href: '#/historie', label: 'Historie & Analyse', icon: '📊' },
    { href: '#/kategorien', label: 'Kategorien verwalten', icon: '🗂️' },
    { href: '#/notizen', label: 'Entwicklungsnotizen', icon: '📝' },
    { href: '#/einstellungen', label: 'Einstellungen & Export', icon: '⚙️' },
  ];

  const page = $derived(route.path[0] ?? '');
  const id = $derived(Number(route.path[1]));

  $effect(() => {
    void route.path;
    menuOpen = false;
  });
</script>

<header class="topbar">
  <a href="#/" class="brand" aria-label="Zur Übersicht">
    <span class="logo" aria-hidden="true">€</span> <span>Finanzen</span>
  </a>
  <button
    class="menu-btn"
    aria-expanded={menuOpen}
    aria-controls="main-menu"
    onclick={() => (menuOpen = !menuOpen)}
  >
    <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h10" /></svg>
    <span class="visually-hidden">Menü</span>
  </button>
</header>

{#if menuOpen}
  <button
    class="backdrop"
    aria-label="Menü schließen"
    onclick={() => (menuOpen = false)}
    transition:fade={{ duration: motion(150) }}
  ></button>
  <nav id="main-menu" class="menu" transition:fly={{ y: -8, duration: motion(180) }}>
    {#each menu as item (item.href)}
      <a href={item.href} class:active={item.href === `#/${page}`}>
        <span class="menu-icon" aria-hidden="true">{item.icon}</span>
        {item.label}
      </a>
    {/each}
  </nav>
{/if}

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
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-weight: 600;
    font-size: 1rem;
    text-decoration: none;
  }
  .logo {
    display: grid;
    place-items: center;
    width: 28px;
    height: 28px;
    border-radius: 9px;
    background: var(--accent);
    color: var(--accent-text);
    font-weight: 700;
    font-size: 0.95rem;
  }
  .menu-btn {
    display: grid;
    place-items: center;
    width: 40px;
    height: 40px;
    border: 0;
    border-radius: 50%;
    background: var(--card);
    box-shadow: var(--shadow);
  }
  .menu-btn svg {
    width: 20px;
    height: 20px;
    fill: none;
    stroke: currentColor;
    stroke-width: 2;
    stroke-linecap: round;
  }
  .backdrop {
    position: fixed;
    inset: 0;
    z-index: 30;
    border: 0;
    background: rgb(0 0 0 / 20%);
  }
  .menu {
    position: fixed;
    z-index: 31;
    top: calc(env(safe-area-inset-top, 0px) + 56px);
    right: max(12px, calc(50vw - 268px));
    display: grid;
    min-width: 250px;
    padding: 6px;
    border-radius: 18px;
    background: var(--card);
    box-shadow:
      0 0 0 1px rgb(16 24 40 / 6%),
      0 16px 40px rgb(16 24 40 / 14%);
  }
  .menu a {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px 10px;
    border-radius: 12px;
    text-decoration: none;
    font-weight: 500;
  }
  .menu a:hover,
  .menu a.active {
    background: var(--track);
  }
  .menu-icon {
    display: grid;
    place-items: center;
    width: 32px;
    height: 32px;
    border-radius: 9px;
    background: var(--bg);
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
    border-radius: 999px;
    background: var(--text);
    color: #fff;
    font-weight: 500;
    box-shadow: 0 6px 20px rgb(0 0 0 / 25%);
    white-space: nowrap;
  }
</style>
