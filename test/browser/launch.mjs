// Opens the extension in a separate browser, on a stand-in for a site's player.
import { createHash } from 'node:crypto';
import { cpSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const here = path.dirname(fileURLToPath(import.meta.url));

// The page can't look into what the extension draws, and so the tests couldn't either. They use a copy
// that is the same except for this.
const copy = (folder, closed) => {
  cpSync(path.resolve(here, '../../extension'), folder, { recursive: true });
  if (closed) return;
  const file = path.join(folder, 'src/ui.js');
  const code = readFileSync(file, 'utf8');
  writeFileSync(file, code.replace(/(?<=attachShadow\(\{ mode: ')closed/, 'open'));
};

// Chrome gives an unpacked extension an id made from its folder's path.
const idOf = (folder) =>
  createHash('sha256')
    .update(Buffer.from(folder, process.platform === 'win32' ? 'utf16le' : 'utf8'))
    .digest('hex')
    .slice(0, 32)
    .replace(/./g, (digit) => 'abcdefghijklmnop'[parseInt(digit, 16)]);

export const FILM = 'https://www.primevideo.com/region/eu/detail/0QUIETHARBOUR0000000000001';

// [[start, end, text], …] in seconds → the text of an .srt file
export const srt = (cues) => {
  const stamp = (t) => new Date(t * 1000).toISOString().slice(11, 23).replace('.', ',');
  return cues.map(([start, end, text], n) => `${n + 1}\n${stamp(start)} --> ${stamp(end)}\n${text}\n`).join('\n');
};

export async function launch({ width, height, url = FILM, closed = false }) {
  const temporary = realpathSync(mkdtempSync(path.join(tmpdir(), 'subtitle-it-yourself-')));
  const extension = path.join(temporary, 'extension');
  copy(extension, closed);
  const context = await chromium.launchPersistentContext(path.join(temporary, 'profile'), {
    channel: 'chromium',
    viewport: { width, height },
    args: [`--disable-extensions-except=${extension}`, `--load-extension=${extension}`],
  });
  // Nothing here goes to the real site.
  await context.route(/^https:\/\/[^/]*\.(?:primevideo|amazon)\./, (route) => {
    const { pathname } = new URL(route.request().url());
    const clip = pathname.endsWith('.webm');
    route.fulfill({
      body: readFileSync(path.join(here, clip ? `../clips${pathname}` : '../sites/prime-video.html')),
      contentType: clip ? 'video/webm' : 'text/html; charset=utf-8',
    });
  });

  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (error) => errors.push(String(error)));
  page.on('console', (message) => message.type() === 'error' && errors.push(message.text()));
  await page.goto(url);

  const ui = (selector) => page.locator(`subtitle-it-yourself ${selector}`);
  return {
    page,
    context,
    errors,
    ui,
    popup: `chrome-extension://${idOf(extension)}/popup/popup.html`,
    async end() {
      await context.close();
      rmSync(temporary, { recursive: true, force: true });
    },

    // Opens the player, or shows something else in the open one, and waits until the extension has seen it.
    async open(values = {}, clip) {
      await page.evaluate(([now, file]) => {
        mock.hide();
        Object.assign(mock, now);
        return mock.open(file);
      }, [values, clip]);
      // Once it follows the player, its button shows together with the site's.
      await page.waitForFunction(() => {
        const button = document.querySelector('subtitle-it-yourself')?.shadowRoot.querySelector('.open');
        return button && (!button.hidden || !document.querySelector('.bar'));
      });
    },
    async go(time) {
      await page.evaluate((to) => mock.go(to), time);
      await page.waitForTimeout(160);
    },
    pause: () => page.evaluate(() => document.querySelector('video').pause()),

    // Files are [name, content]: a list of cues, or the text or the bytes of a file.
    add: (...files) =>
      ui('input[type=file]').setInputFiles(
        files.map(([name, content]) => ({
          name,
          mimeType: 'text/plain',
          buffer: Buffer.from(typeof content === 'string' || content instanceof Uint8Array ? content : srt(content)),
        })),
      ),
    // Changes a menu, even one that is scrolled out of sight
    pick: (name, label) =>
      ui(`select[aria-label="${name}"]`).evaluate((node, text) => {
        node.value = [...node.options].find((option) => option.textContent.startsWith(text)).value;
        node.dispatchEvent(new Event('change', { bubbles: true }));
      }, label),
  };
}
