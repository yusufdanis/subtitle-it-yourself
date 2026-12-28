// Matching by a line that is heard, and full screen.
import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './start.mjs';

const t = await start();
const { page, ui, words, toast, delay, open, go, soon, add, pause, pick } = t;
const lines = Array.from({ length: 550 }, (_, n) => [n * 10, n * 10 + 8, `Line ${n}`]);
const choose = async (n) => {
  await ui('.lines button').filter({ hasText: new RegExp(`Line ${n}$`) }).click();
  await soon(words, `Line ${n}`);
};

test('a click on a line brings it to where the film is', async () => {
  await open();
  await add(['Quiet Harbour-en.srt', lines]);
  await pause();
  await go(141);
  await soon(words, 'Line 14');
  await page.keyboard.press('o');
  await ui(':text("Match by a line you hear")').click();
  assert.equal(await ui('.lines button').count(), lines.length);
  await soon(() => ui('.lines .now span').textContent(), 'Line 14', 'the list is where the film is');
  await choose(12);
  assert.equal(await toast(), 'Matched. Subtitles: 20.9 s later');
});

test('a second line further on finds the speed', async () => {
  // Line 12 sits at 140.95 s. At 25 instead of 23.976 fps line 500 comes 4880 × 0.95904 s later.
  await go(140.95 + 4880 * (24000 / 1001 / 25) + 0.05);
  await choose(500);
  await page.keyboard.press('Escape');
  assert.equal(await ui('.panel').isVisible(), true, 'Esc goes back');
  assert.equal(await ui('select[aria-label="Speed"]').evaluate((node) => node.selectedOptions[0].textContent), 'File 23.976 fps, film 25 fps');
  await page.keyboard.press('Escape');
  assert.equal(await ui('.panel').isVisible(), false, 'and then closes');
  await pick('Speed', 'Normal');
  assert.equal(await ui('.hint').filter({ hasText: 'than in the file' }).count(), 1);
});

test('a few hundredths of a second are no shift', async () => {
  await go(120.02);
  await page.keyboard.press('o');
  await ui(':text("Match by a line you hear")').click();
  await choose(12);
  await page.keyboard.press('Escape');
  assert.deepEqual([await toast(), await delay()], ['Matched. Subtitles: On time', '0.0 s']);
  await page.keyboard.press('Escape');
});

test('full screen keeps the subtitles', async () => {
  await page.locator('#atvwebplayersdk-fullscreen-toggle-button').click();
  await page.waitForTimeout(300);
  assert.equal(await page.evaluate(() => document.fullscreenElement?.contains(document.querySelector('subtitle-it-yourself'))), true);
});

test('no errors in the page', () => assert.deepEqual(t.errors, []));
