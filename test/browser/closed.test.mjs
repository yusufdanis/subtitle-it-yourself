// The page has no way to read which files somebody uses. This runs the extension as it is, not the copy
// for tests.
import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './start.mjs';

const { page, context, errors } = await start({ closed: true });

test('the page sees neither the lines nor the names of the files', async () => {
  await page.evaluate(() => mock.open());
  await page.locator('subtitle-it-yourself').waitFor({ state: 'attached' });
  await page.evaluate(async () => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File(['1\n00:00:50,000 --> 00:01:40,000\nNobody else sees this\n'], 'my-file.srt'));
    player.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, composed: true, dataTransfer }));
    await mock.go(55);
  });
  const session = await context.newCDPSession(page);
  const everything = async () => JSON.stringify(await session.send('DOM.getDocument', { depth: -1, pierce: true }));
  let all = '';
  for (let n = 0; n < 60 && !all.includes('Nobody else sees this'); n++) {
    await page.waitForTimeout(50);
    all = await everything();
  }
  assert.ok(all.includes('Nobody else sees this') && all.includes('my-file.srt'), 'they are on screen');
  assert.equal(await page.evaluate(() => document.querySelector('subtitle-it-yourself').shadowRoot), null);
  const readable = await page.evaluate(() => document.documentElement.outerHTML + document.documentElement.innerText);
  assert.ok(!/Nobody else|my-file/.test(readable));
});

test('no errors in the page', () => assert.deepEqual(errors, []));
