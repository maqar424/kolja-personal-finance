// Renders web/public/icons/icon.svg to the PNG sizes the PWA manifest needs.
// Dev-only helper (uses the Playwright Chromium): node scripts/render-icons.mjs
import { chromium } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../web/public/icons/', import.meta.url));
const svg = readFileSync(`${dir}icon.svg`, 'utf8');

const targets = [
  { file: 'icon-192.png', size: 192, inset: 0, radius: 0.22 },
  { file: 'icon-512.png', size: 512, inset: 0, radius: 0.22 },
  // Maskable: full-bleed background, artwork inside the 80 % safe zone
  { file: 'maskable-512.png', size: 512, inset: 0.1, radius: 0 },
  { file: 'apple-touch-icon.png', size: 180, inset: 0, radius: 0 },
];

const browser = await chromium.launch();
const page = await browser.newPage();
for (const t of targets) {
  const inner = t.size * (1 - 2 * t.inset);
  await page.setViewportSize({ width: t.size, height: t.size });
  await page.setContent(`<html><body style="margin:0;background:${t.radius ? 'transparent' : '#1f5f4a'}">
    <div style="width:${t.size}px;height:${t.size}px;display:grid;place-items:center;
      border-radius:${t.radius * 100}%;overflow:hidden;background:#1f5f4a">
      <div style="width:${inner}px;height:${inner}px">${svg.replace('<svg ', '<svg width="100%" height="100%" ')}</div>
    </div></body></html>`);
  await page.screenshot({ path: `${dir}${t.file}`, omitBackground: t.radius > 0 });
  console.log(`wrote ${t.file}`);
}
await browser.close();
