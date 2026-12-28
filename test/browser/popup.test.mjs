// The toolbar icon, and the hint for people who are here for the first time.
import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './start.mjs';

const t = await start();
const { page, context, ui, open, close, go, soon, toast } = t;

// The popup as it opens over the film's page. A test can't click the toolbar, so it runs as a page of
// its own that is told which tab is in front.
const popup = async () => {
  const own = await context.newPage();
  await own.addInitScript(() => {
    const { query } = chrome.tabs;
    chrome.tabs.query = async () => (await query({})).filter((tab) => !tab.url?.startsWith('chrome-extension:')).slice(-1);
    window.close = () => (document.title = 'closed');
  });
  await own.goto(t.popup);
  await own.waitForFunction(() => document.title === 'closed' || !document.body.hidden);
  return own;
};

test('without a film it says how to start', async () => {
  const own = await popup();
  assert.match(await own.innerText('body'), /Start a film or an episode on Prime Video/);
  assert.match(await own.innerText('footer'), /No films saved yet/);
  await own.close();
});

test('the first film ever gets a hint, once', async () => {
  await open();
  await page.waitForTimeout(2500);
  await soon(toast, 'Drop a subtitle file here, or press O to choose one');
});

test('with a film open it opens and closes the settings', async () => {
  await (await popup()).close();
  assert.equal(await ui('.panel').isVisible(), true);
  await (await popup()).close();
  assert.equal(await ui('.panel').isVisible(), false);
});

test('what is saved can be deleted there, and the settings stay', async () => {
  await t.add(['Quiet Harbour.srt', [[50, 60, 'The film']]]);
  await page.keyboard.press('+');
  await go(55);
  await close();
  const own = await popup();
  await own.waitForFunction(() => document.getElementById('saved').textContent === '1 film saved');
  await own.click('#forget');
  assert.equal(await own.innerText('#forget'), 'Delete them and their files?');
  await own.click('#forget');
  await own.waitForFunction(() => document.getElementById('saved').textContent === 'No films saved yet');
  const left = await own.evaluate(async () => [await chrome.storage.local.getKeys(), (await chrome.storage.local.get('look')).look.size]);
  assert.deepEqual([left[0].filter((key) => /^(?:film|file):/.test(key)), left[1]], [[], 110]);
  await own.close();
  await open();
  await go(55);
  await soon(() => ui('.film').textContent(), 'Quiet Harbour');
  assert.deepEqual(await ui('select[aria-label="Subtitle"] option').allTextContents(), ['No file yet'], 'forgotten in the open page as well');
});

test('no errors in the page', () => assert.deepEqual(t.errors, []));
