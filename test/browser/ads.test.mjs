// Ads inside the film's own video, which leave the player's clock ahead of the film.
import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './start.mjs';

const t = await start();
const { page, words, open, mock, go, soon, add } = t;
const lines = Array.from({ length: 20 }, (_, n) => [n * 10, n * 10 + 8, `Line ${n}`]);

test('the right line after the ad, with the seek bar hidden', async () => {
  await open();
  await add(['Quiet Harbour-en.srt', lines]);
  await mock(() => mock.hide());
  await go(101);
  await page.waitForTimeout(2700); // an ad right after a jump is another case
  await soon(words, 'Line 10');
  const ad = mock(() => mock.ad(1.5));
  await soon(words, '', 'no subtitles over the ad');
  const seen = await t.record();
  await ad;
  assert.ok(await page.evaluate(() => mock.ads > 60 && document.querySelector('video').currentTime > 160), 'the video\'s clock now runs ahead');
  await soon(words, 'Line 10');
  assert.deepEqual(await seen(), ['Line 10'], 'and no other line in between');
  await go(122);
  await soon(words, 'Line 12');
});

test('and still the right one once the seek bar is back', async () => {
  await mock(() => mock.show(3000));
  await page.waitForTimeout(1200);
  await go(131);
  await soon(words, 'Line 13');
});

test('an ad that ends while another tab is in front', async () => {
  await add(['Every second.srt', Array.from({ length: 300 }, (_, n) => [n, n + 1, `${n}`])]);
  await mock(() => mock.hide());
  await go(145);
  await page.waitForTimeout(2700);
  const ad = mock(() => mock.ad(1.5));
  await soon(words, '');
  // Chrome draws nothing in a tab behind, so it doesn't ask for frames there.
  await t.script(() => {
    Object.defineProperty(document, 'hidden', { value: true, configurable: true });
    const draw = globalThis.requestAnimationFrame;
    let waiting;
    globalThis.requestAnimationFrame = (run) => (waiting = run);
    globalThis.comeBack = () => {
      delete document.hidden;
      globalThis.requestAnimationFrame = draw;
      draw(waiting);
    };
  });
  await ad;
  await page.waitForTimeout(3000); // unnoticed, the ad's end would now seem to be 3 s later than it was
  await t.script(() => globalThis.comeBack());
  await page.waitForTimeout(300);
  const off = await page.evaluate(() => {
    const line = document.querySelector('subtitle-it-yourself').shadowRoot.querySelector('.first .cue');
    return video.currentTime - mock.ads - Number(line.innerText);
  });
  assert.ok(off > -0.5 && off < 2, `the line of ${off.toFixed(1)} s ago`);
});

test('no errors in the page', () => assert.deepEqual(t.errors, []));
