// Takes the pictures for the store page and the README: the real extension, on the stand-in player,
// over a drawn scene. Run it with: node store/images.mjs
import { mkdirSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { launch } from '../test/browser/launch.mjs';
import { scene } from './scene.mjs';

const folder = path.join(path.dirname(fileURLToPath(import.meta.url)), 'images');
mkdirSync(folder, { recursive: true });

// The invented film. Times are in seconds from 12:00.
const FILM = 720;
const lines = [
  [4, 6, "You're late.", 'Llegas tarde.'],
  [6.5, 9, "The boat wouldn't start.", 'La barca no arrancaba.'],
  [11, 14, 'It never does when you need it.', 'Nunca arranca cuando hace falta.'],
  [17, 19, 'Look. Over there.', 'Mira. Allí.'],
  [21, 25, "That lamp hasn't been lit\nfor thirty years.", 'Esa lámpara no se enciende\ndesde hace treinta años.'],
  [26, 29, 'Then who lit it tonight?', '¿Y quién la ha encendido esta noche?'],
  [31, 34, 'Nobody has a key but you.', 'Nadie tiene llave, solo tú.'],
  [35, 38, 'And I lost mine in the spring.', 'Y yo perdí la mía en primavera.'],
  [40, 42, 'We should go and look.', 'Deberíamos ir a ver.'],
  [43, 44.5, 'In the dark?', '¿A oscuras?'],
  [45, 48, "It isn't dark any more.", 'Ya no está oscuro.'],
  [51, 53, 'Take the lantern anyway.', 'Llévate el farol de todos modos.'],
  [55, 58, 'Careful. The third step is loose.', 'Cuidado. El tercer escalón está suelto.'],
  [61, 64, 'Somebody has swept the stairs.', 'Alguien ha barrido la escalera.'],
  [66, 69, 'And left the kettle on.', 'Y ha dejado el agua al fuego.'],
];
const file = (language) => lines.map((line) => [FILM + line[0], FILM + line[1], line[language]]);

const icons = {
  'captions-toggle': 'M4 6h16v12H4zM8 10.500H7v3h1M13 10.500h-1v3h1',
  'mute-toggle': 'M4 9.500v5h3.500L12 18V6L7.500 9.500zM15.500 9a4 4 0 0 1 0 6M18 6.500a8 8 0 0 1 0 11',
  'fullscreen-toggle': 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4',
};
const svg = (d, size = 24) =>
  `<svg viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="${d}"/></svg>`;

const t = await launch({ width: 1120, height: 630 });
const { page, ui } = t;
await page.addStyleTag({
  content: `
    #dv-web-player * { font-family: system-ui, sans-serif; }
    .surface svg { position: absolute; inset: 0; }
    .bar { top: 18px; }
    .bar button { width: 48px; height: 48px; font-size: 0; }
    #atvwebplayersdk-pip-toggle-button, #atvwebplayersdk-speed-control-button { display: none; }
    .atvwebplayersdk-title-text { left: 32px; top: 28px; font-size: 21px; font-weight: 600; }
    .seek { left: 32px; right: 32px; bottom: 34px; font-size: 13px; }
    .seek input { appearance: none; height: 4px; margin: 0; border-radius: 2px; background: linear-gradient(90deg, #fff 13.5%, #fff5 13.5%); }
    .seek input::-webkit-slider-thumb { appearance: none; width: 14px; height: 14px; border-radius: 50%; background: #fff; }`,
});
await page.evaluate((picture) => document.querySelector('.surface').insertAdjacentHTML('beforeend', picture), scene);
await page.evaluate(() => (mock.title = 'Quiet Harbour'));

const controls = (on) =>
  page.evaluate(([show, paths]) => {
    mock.hide();
    if (!show) return;
    mock.show(600000);
    for (const [name, icon] of Object.entries(paths)) document.getElementById(`atvwebplayersdk-${name}-button`).innerHTML = icon;
  }, [on, Object.fromEntries(Object.entries(icons).map(([name, d]) => [name, svg(d)]))]);
const shot = async () => {
  await page.waitForTimeout(500);
  return `data:image/png;base64,${(await page.screenshot()).toString('base64')}`;
};

await t.open();
await controls(false);
await t.add(['Quiet Harbour-en.srt', file(2)], ['Quiet Harbour-es.srt', file(3)]);
await t.pick('Second line', 'Spanish');
await t.go(FILM + 22);
await t.pause();
await t.go(FILM + 22);
await page.waitForTimeout(7500); // until the messages are gone
const playing = await shot();

await controls(true);
await page.keyboard.press('o');
const panel = await shot();

await ui(':text("Match by a line you hear")').click();
await page.mouse.move(200, 200); // off the list
const match = await shot();
await page.keyboard.press('Escape');
await page.keyboard.press('Escape');

await controls(false);
await t.pick('Second line', 'None');
await t.pick('Subtitle', 'None');
const dragged = await page.evaluateHandle(() => {
  const data = new DataTransfer();
  data.items.add(new File([''], 'Quiet Harbour-en.srt'));
  return data;
});
await page.waitForTimeout(300);
await page.dispatchEvent('#dv-web-player', 'dragover', { dataTransfer: dragged });
const dropping = `data:image/png;base64,${(await page.screenshot()).toString('base64')}`;
await t.end();

// ---- the pictures themselves
const { chromium } = await import('playwright');
const browser = await chromium.launch({ channel: 'chromium' });
const sheet = await browser.newPage();
const draw = async (name, width, height, body) => {
  await sheet.setViewportSize({ width, height });
  await sheet.setContent(`<style>
    * { box-sizing: border-box; margin: 0; }
    body { position: relative; width: ${width}px; height: ${height}px; overflow: hidden; color: #fff; font-family: system-ui, sans-serif;
      background: radial-gradient(120% 90% at 50% 0%, #2f7bf6, #0f47b8 60%, #0a2f86); }
    h1 { position: absolute; left: 0; right: 0; text-align: center; font-weight: 700; letter-spacing: -0.01em; }
    .film { position: absolute; left: 80px; top: 134px; width: 1120px; height: 630px; border-radius: 16px; box-shadow: 0 18px 60px #0009; }
    .file { position: absolute; display: flex; align-items: center; gap: 10px; padding: 11px 16px 11px 12px; border-radius: 10px; background: #fff; color: #1a2233; font-size: 17px; box-shadow: 0 8px 26px #0008; transform: rotate(-3deg); }
  </style>${body}`);
  await sheet.waitForTimeout(150);
  await sheet.screenshot({ path: path.join(folder, `${name}.png`) });
};
const framed = (title, picture, extra = '') => `<h1 style="top: 42px; font-size: 42px">${title}</h1><img class="film" src="${picture}">${extra}`;
const icon = (size) => `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 96 96">
  <rect width="96" height="96" rx="22" fill="#fff"/><path d="M40 18v26l22-13z" fill="#1c63e6" stroke="#1c63e6" stroke-width="6" stroke-linejoin="round"/>
  <g fill="#0a2f86"><rect x="15" y="56" width="30" height="9" rx="4.500"/><rect x="51" y="56" width="30" height="9" rx="4.500"/></g>
  <g fill="#f5b800"><rect x="15" y="71" width="20" height="9" rx="4.500"/><rect x="41" y="71" width="40" height="9" rx="4.500"/></g></svg>`;

await draw('1-playing', 1280, 800, framed('Your own subtitles, right on the picture', playing));
await draw('2-drop', 1280, 800, framed('Drop in a file and it plays along', dropping,
  `<div class="file" style="left: 660px; top: 500px">${svg('M7 3h7l4 4v14H7zM14 3v4h4M10 12h5M10 16h5', 26)} Quiet Harbour-en.srt</div>`));
await draw('3-settings', 1280, 800, framed('Two languages, your size, your colours', panel));
await draw('4-match', 1280, 800, framed('Out of step? Click the line you hear', match));
await draw('tile-440x280', 440, 280, `<div style="position: absolute; left: 0; right: 0; top: 44px; text-align: center">${icon(84)}</div>
  <h1 style="top: 146px; font-size: 34px">Subtitle It Yourself</h1><p style="position: absolute; left: 0; right: 0; top: 196px; text-align: center; font-size: 18px; opacity: 0.9">Add your own subtitles to films and series</p>`);
await draw('marquee-1400x560', 1400, 560, `<img src="${playing}" style="position: absolute; right: -90px; top: 60px; width: 800px; border-radius: 16px; box-shadow: 0 18px 60px #0009">
  <div style="position: absolute; left: 84px; top: 132px">${icon(96)}</div>
  <h1 style="left: 84px; top: 256px; text-align: left; font-size: 58px">Subtitle It Yourself</h1>
  <p style="position: absolute; left: 86px; top: 340px; width: 470px; font-size: 27px; line-height: 1.4; opacity: 0.92">Add your own subtitle files to films and series that come without them</p>`);
await browser.close();
