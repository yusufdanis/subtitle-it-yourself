// Draws the extension's icons. Run it with: node store/icons.mjs
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const folder = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../extension/icons');

const line = (x, y, width, color, height = 9) => `<rect x="${x}" y="${y}" width="${width}" height="${height}" rx="${height / 2}" fill="${color}"/>`;
const base = `
  <defs><linearGradient id="blue" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#3f8fff"/><stop offset="1" stop-color="#1054d6"/></linearGradient></defs>
  <rect width="96" height="96" rx="22" fill="url(#blue)"/>`;
const play = (d, stroke = 6) => `<path d="${d}" fill="#fff" stroke="#fff" stroke-width="${stroke}" stroke-linejoin="round"/>`;

// A film with a line of white and a line of yellow under it
const large = `${base}${play('M40 18v26l22-13z')}
  ${line(15, 56, 30, '#fff')}${line(51, 56, 30, '#fff')}${line(15, 71, 20, '#ffe14a')}${line(41, 71, 40, '#ffe14a')}`;
// The same with less detail, for the toolbar
const small = `${base}${play('M39 17v24l20-12z')}${line(12, 54, 72, '#fff', 12)}${line(24, 72, 48, '#ffe14a', 12)}`;

const browser = await chromium.launch({ channel: 'chromium' });
const page = await browser.newPage();
for (const [size, art, margin] of [[16, small, 0], [32, small, 0], [48, large, 0], [128, large, 16]]) {
  const box = 96 + 2 * margin; // the store wants a margin around the 128 px one
  await page.setViewportSize({ width: size, height: size });
  await page.setContent(`<style>body { margin: 0 } svg { display: block }</style>
    <svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="${-margin} ${-margin} ${box} ${box}">${art}</svg>`);
  await page.screenshot({ path: path.join(folder, `${size}.png`), omitBackground: true });
}
await browser.close();
