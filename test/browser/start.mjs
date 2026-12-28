// What the browser tests have in common: the open extension, and short ways to read what it shows.
import assert from 'node:assert/strict';
import { after } from 'node:test';
import { launch } from './launch.mjs';

export { FILM, srt } from './launch.mjs';

export async function start(options) {
  const t = await launch({ width: 1800, height: 987, ...options });
  after(t.end);
  const { page, context, ui } = t;

  return Object.assign(t, {
    // What is on screen, on the first or the second line
    words: async (slot = 'first') => (await ui(`.${slot} .cue`).allInnerTexts()).join(' | '),
    film: () => ui('.film').textContent(),
    toast: () => ui('.toast').innerText(),
    delay: () => ui('.steps output').textContent(),
    css: (selector, name) => ui(selector).first().evaluate((node, key) => getComputedStyle(node)[key], name),
    box: (selector) => ui(selector).first().boundingBox(),

    mock: (run, arg) => page.evaluate(run, arg),
    close: async () => {
      await page.evaluate(() => mock.close());
      await page.waitForTimeout(400);
    },
    // Shows the site's controls again, now with the film's name instead of the age rating
    named: () =>
      page.evaluate(() => {
        mock.hide();
        mock.rating = false;
        mock.show();
      }),

    // Waits up to 3 s for a value, for things that follow the player with a short delay.
    async soon(read, expected, message) {
      let actual;
      for (let n = 0; n < 60; n++) {
        actual = await read();
        if (JSON.stringify(actual) === JSON.stringify(expected)) return;
        await page.waitForTimeout(50);
      }
      assert.deepEqual(actual, expected, ...(message ? [message] : []));
    },

    // Notes every first line that appears from now on, so that a wrong one can't flash by unseen.
    async record() {
      await page.evaluate(() => {
        const root = document.querySelector('subtitle-it-yourself').shadowRoot;
        window.seen = new Set();
        const note = () => root.querySelectorAll('.first .cue').forEach((cue) => window.seen.add(cue.innerText));
        new MutationObserver(note).observe(root, { childList: true, subtree: true });
      });
      return () => page.evaluate(() => [...window.seen]);
    },

    // Runs in the extension's own script on the page.
    async script(run) {
      const session = await context.newCDPSession(page);
      const world = new Promise((found) => {
        session.on('Runtime.executionContextCreated', ({ context: { id, name } }) => name === 'Subtitle It Yourself' && found(id));
      });
      await session.send('Runtime.enable');
      const { exceptionDetails } = await session.send('Runtime.evaluate', { contextId: await world, expression: `(${run})()` });
      assert.equal(exceptionDetails, undefined);
      await session.detach();
    },

    // Runs in one of the extension's own pages, where its storage can be read.
    async inside(run, arg) {
      const own = await context.newPage();
      await own.goto(t.popup);
      const result = await own.evaluate(run, arg);
      await own.close();
      return result;
    },
  });
}
