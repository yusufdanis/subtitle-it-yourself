// Two films open in two tabs, and an update of the extension while a film is open.
import test from 'node:test';
import assert from 'node:assert/strict';
import { start, FILM } from './start.mjs';

const t = await start();
const { page, context, ui, words, toast, delay, open, go, soon } = t;
const size = () => ui('input[aria-label="Size"]').inputValue();

test('settings made in one tab count in the other one too', async () => {
  await open();
  // In a test every page believes it has the focus.
  await t.script(() => (document.hasFocus = () => false));
  const other = await context.newPage();
  await other.goto(FILM);
  await other.evaluate(() => mock.open());
  await other.locator('subtitle-it-yourself .open').waitFor();
  await other.keyboard.press('o');
  await other.locator('subtitle-it-yourself [aria-label="Colour"] [aria-label="Yellow"]').click();
  for (const key of ['+', '+', 'v']) await other.keyboard.press(key);
  await soon(size, '120');
  await soon(() => ui('button[aria-label="Show subtitles"]').getAttribute('aria-checked'), 'false');
  await other.close();

  await page.keyboard.press('+');
  await page.keyboard.press('v');
  await page.waitForTimeout(200);
  const { look, on } = await t.inside(() => chrome.storage.local.get(['look', 'on']));
  assert.deepEqual([look.size, look.color, on], [130, '#ffe14a', true], 'and nothing of it is lost');
});

test('after an update the open film goes on, and says that nothing is saved any more', async () => {
  await t.add(['Quiet Harbour.srt', [[50, 100, 'The film']]]);
  await go(55);
  await soon(words, 'The film');
  await page.waitForTimeout(200);
  await t.inside(() => chrome.runtime.reload()).catch(() => {});
  await page.waitForTimeout(1500);
  assert.equal(await words(), 'The film');
  await page.keyboard.press('h');
  await soon(toast, "The extension was updated. It can't save or load anything until you reload the page");
  await page.keyboard.press('h');
  await page.waitForTimeout(200);
  assert.deepEqual([await toast(), await delay()], ['Subtitles: 0.2 s later', '+0.2 s'], 'it says so once');
  await t.add(['Another file.srt', [[50, 100, 'Another file']]]);
  await soon(words, 'Another file', 'files can still be added');
});

test('no errors in the page', () => assert.deepEqual(t.errors, []));
