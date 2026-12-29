<div class="page">
  <h1 class="title">Einstellungen</h1>

  <h2 class="section-title">Export</h2>
  <div class="card stack">
    <p class="hint">
      Alle Kategorien und Ausgaben als Datei herunterladen, z. B. für eine Tabellenkalkulation oder
      als eigene Sicherung.
    </p>
    <div class="buttons">
      <a class="btn secondary" href="/api/export.csv" download>⬇ CSV</a>
      <a class="btn secondary" href="/api/export.json" download>⬇ JSON</a>
    </div>
  </div>

  <h2 class="section-title">Über</h2>
  <div class="card">
    <p class="hint">
      Läuft auf deinem Raspberry Pi und ist nur über dein Tailnet erreichbar. Kein Login, keine
      Cloud.
    </p>
  </div>
</div>

<style>
  .title {
    margin: 8px 4px 4px;
    font-size: 1.4rem;
  }
  .buttons {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 8px;
  }
  .hint {
    margin: 0;
  }
</style>
