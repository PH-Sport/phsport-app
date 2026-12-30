/**
 * Las imágenes de arranque del iPhone (public/splash), una por tamaño de pantalla y tema.
 * Para qué sirven y cuándo las lee iOS: lib/pwa/splash.ts.
 *
 *   node scripts/generate-splash.mjs
 *
 * Es la silueta que comparten todas las pantallas —título, campana y foto, una tarjeta con
 * filas y la barra de abajo—, porque iOS guarda una sola y la app abre en un sitio distinto
 * para cada puesto. Medidas y colores, los de `DashboardSkeleton`, medidos el 2026-12-23.
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const root = new URL('..', import.meta.url).pathname;
const sizes = JSON.parse(readFileSync(`${root}lib/pwa/splash-sizes.json`, 'utf8'));
const out = `${root}public/splash`;
mkdirSync(out, { recursive: true });

const THEMES = {
  light: { page: '#ffffff', card: '#ffffff', edge: '#e4e4e7', bar: '#ebebeb', icon: '#66666a' },
  dark: { page: '#121317', card: '#1b1d23', edge: '#262a31', bar: '#2c2e33', icon: '#949aa5' },
};

const bar = (width, height, extra = '') =>
  `<i style="display:block;width:${width}px;height:${height}px;border-radius:14px;background:var(--bar);${extra}"></i>`;

const row = `<div style="display:flex;align-items:center;gap:12px;height:56px">
  ${bar(32, 32, 'border-radius:50%')}
  <div style="flex:1">${bar(160, 16)}${bar(112, 12, 'margin-top:8px')}</div>${bar(64, 12)}</div>`;

const html = ({ width, height, top }, c) => {
  // El botón de inicio del SE no deja zona segura abajo; los demás, 34 px.
  const bottom = top === 20 ? 12 : 34;
  return `<body style="margin:0;width:${width}px;height:${height}px;position:relative;overflow:hidden;background:${c.page};--bar:${c.bar}">
  <div style="position:absolute;left:16px;top:${top + 17}px">${bar(180, 32)}${bar(128, 14, 'margin-top:3px')}</div>
  <svg style="position:absolute;right:76px;top:${top + 18}px" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="${c.icon}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.268 21a2 2 0 0 0 3.464 0"/><path d="M3.262 15.326A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.673C19.41 13.956 18 12.499 18 8A6 6 0 0 0 6 8c0 4.499-1.411 5.956-2.738 7.326"/></svg>
  <div style="position:absolute;right:18px;top:${top + 12}px">${bar(32, 32, 'border-radius:50%')}</div>
  <div style="position:absolute;left:16px;right:16px;top:${top + 101}px;box-sizing:border-box;padding:16px;border-radius:32px;border:1px solid ${c.edge};background:${c.card};box-shadow:0 1px 1.5px rgba(0,0,0,.06),0 10px 28px -10px rgba(0,0,0,.18)">
    ${bar(112, 16)}${bar(128, 20, 'margin:6px 0 12px')}${row.repeat(5)}
  </div>
  <div style="position:absolute;left:12px;right:12px;bottom:${bottom}px;height:64px;border-radius:32px;background:${c.card};box-shadow:inset 0 0 0 1px ${c.edge},0 24px 60px -12px rgba(0,0,0,.3),0 2px 6px rgba(0,0,0,.08)"></div>
</body>`;
};

const browser = await chromium.launch();
for (const size of sizes) {
  const page = await browser.newPage({
    viewport: { width: size.width, height: size.height },
    deviceScaleFactor: size.scale,
  });
  for (const [theme, colors] of Object.entries(THEMES)) {
    await page.setContent(html(size, colors));
    await page.screenshot({ path: `${out}/${size.width * size.scale}x${size.height * size.scale}-${theme}.png` });
  }
  await page.close();
}
await browser.close();
console.log(`${sizes.length * 2} imágenes en public/splash`);
