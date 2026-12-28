// The day the site changes: no name and no buttons can be found any more.
import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './start.mjs';

const t = await start();
const { page, ui, words, open, go, soon } = t;

test('the button moves to the corner, and files still work', async () => {
  await page.evaluate(() => {
    document.title = '';
    mock.show = () => {};
  });
  await open();
  await go(125);
  await page.waitForTimeout(4000);
  await page.mouse.move(500, 500);
  await page.waitForTimeout(400);
  assert.equal(await ui('.open').isVisible(), false, 'the site gets a moment to show its own buttons');
  await page.mouse.move(520, 510);
  await page.waitForTimeout(200);
  await page.mouse.move(540, 520);
  await soon(() => ui('.open').isVisible(), true);
  await ui('.open').click();
  await t.add(['any.srt', [[120, 140, 'Without a name']]]);
  await soon(words, 'Without a name');
  await page.keyboard.press('h');
  assert.equal(await t.delay(), '+0.1 s');
});

test('no errors in the page', () => assert.deepEqual(t.errors, []));
