// Other versions of the site's player that have been seen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './start.mjs';

const t = await start();
const { page, words, open, mock, go, soon } = t;
const lines = Array.from({ length: 20 }, (_, n) => [n * 10, n * 10 + 8, `Line ${n}`]);

test('a numbered player, with an unused one still in the page', async () => {
  await page.evaluate(() => {
    player.id = 'dv-web-player-2';
    document.body.prepend(make('div', { id: 'dv-web-player' }));
  });
  await open();
  await t.add(['Quiet Harbour.srt', lines]);
  await go(125);
  await soon(words, 'Line 12');
});

test('the older layout: an empty ad box in the page, and no times that say how long the film is', async () => {
  // Here the video is longer than the film, as it is with ads in it.
  await open({ older: true, length: 5000 });
  await go(133);
  await page.waitForTimeout(1200);
  await soon(words, 'Line 13');
  const ad = mock(() => mock.adVideo(0.8));
  await soon(words, '', 'a real ad is still noticed');
  await ad;
  await soon(words, 'Line 13');
});

test('no errors in the page', () => assert.deepEqual(t.errors, []));
