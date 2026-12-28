// Keyboard shortcuts, and that the player keeps its own keys.
import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './start.mjs';

const t = await start();
const { page, ui, words, toast, delay, mock, go, soon, add, pause } = t;
const paused = () => page.evaluate(() => document.querySelector('video').paused);
const press = async (...keys) => {
  for (const key of keys) await page.keyboard.press(key);
};

test('no shortcuts while no film is open', async () => {
  await page.locator('#search').pressSequentially('voghv');
  assert.equal(await page.inputValue('#search'), 'voghv');
  assert.equal(await page.locator('subtitle-it-yourself').count(), 0);
  await page.locator('#search').blur();
  await mock(() => (mock.keys.length = 0));
});

test('V, G, H, + and −', async () => {
  await t.open();
  await go(54);
  await press('h');
  assert.equal(await toast(), 'No subtitles here yet. Drop a file on the picture');
  await add(['Quiet Harbour.srt', [[53.9, 70, 'Good evening.']]]);
  await pause();
  await go(54);
  await soon(words, 'Good evening.');

  await press('v');
  await soon(words, '');
  await press('v');
  await soon(words, 'Good evening.');

  await press('h', 'h', 'h');
  assert.deepEqual([await toast(), await delay()], ['Subtitles: 0.3 s later', '+0.3 s']);
  await soon(words, '', 'not there yet at 54.0');
  await go(54.25);
  await soon(words, 'Good evening.');
  await press('Shift+G');
  assert.equal(await delay(), '−0.2 s');
  await press('h', 'h');
  assert.deepEqual([await toast(), await delay()], ['Subtitles: On time', '0.0 s']);

  await press('+');
  assert.equal(await toast(), 'Subtitle size 110 %');
  await press('-', '-');
  assert.equal(await toast(), 'Subtitle size 90 %');
  assert.deepEqual(await mock(() => mock.keys.filter((key) => key !== 'Shift')), [], 'the player saw none of them');
});

test('O opens the panel, and Space still belongs to the player', async () => {
  await press('o');
  assert.equal(await ui('.panel').isVisible(), true);
  await ui('.step').last().click();
  assert.equal(await delay(), '+0.5 s');
  await press('Space');
  assert.equal(await paused(), false, 'after a click in the panel');
  await press('Space');
  await ui('input[aria-label="Size"]').click();
  await press('Space');
  assert.equal(await paused(), false, 'after a slider');
  await press('Space');
  await ui('select[aria-label="Edge"]').selectOption('shadow');
  await press('Space');
  assert.equal(await paused(), false, 'after a menu');
  await press('Space');
});

test('a menu or slider that was only looked at does not keep the keys', async () => {
  await add(['Quiet Harbour.de.srt', [[50, 70, 'Guten Abend.']]]);
  await go(55);
  await soon(words, 'Guten Abend.');
  await t.pick('Subtitle', 'Quiet Harbour');
  await soon(words, 'Good evening.');
  const before = await delay();
  const works = async (what) => {
    await press('g');
    assert.notEqual(await delay(), before, `G ${what}`);
    await press('h');
    assert.equal(await delay(), before, `H ${what}`);
    await soon(words, 'Good evening.', `the same file ${what}`);
    await press('Space');
    assert.equal(await paused(), false, `Space ${what}`);
    await press('Space');
    assert.equal(await paused(), true, `Space again ${what}`);
    await go(55);
  };
  const menu = ui('select[aria-label="Subtitle"]');
  // What is left of it: the focus. The open menu itself takes keys differently in every system.
  const lookAtMenu = async () => {
    await menu.dispatchEvent('pointerdown');
    await menu.focus();
  };
  await ui('.row .name').filter({ hasText: /^Subtitle$/ }).click();
  await works('after a click on the name beside a menu');
  await lookAtMenu();
  await works('after a menu was opened and closed');
  await lookAtMenu();
  await press('Space');
  assert.equal(await paused(), false, 'also when Space comes first');
  await press('Space');
  const { x, y, height } = await t.box('input[aria-label="Background"]');
  await page.mouse.click(x + 8, y + height / 2);
  assert.equal(await ui('input[aria-label="Background"]').inputValue(), '0');
  await works('after a click on a slider\'s knob');
  await lookAtMenu();
  await press('ArrowDown');
  assert.equal(await mock(() => mock.keys.at(-1)), 'ArrowDown', 'the arrows are the player\'s as well');
  await soon(words, 'Good evening.', 'and do not choose another file');
  await lookAtMenu();
  await press('Escape');
  assert.equal(await ui('.panel').isVisible(), false, 'Esc closes the menu and then the panel');
  await press('o');
});

test('the panel works with the keyboard alone', async () => {
  const focused = () => page.evaluate(() => document.querySelector('subtitle-it-yourself').shadowRoot.activeElement?.getAttribute('aria-label') ?? '');
  const reach = async (name) => {
    for (let n = 0; n < 60 && (await focused()) !== name; n++) await press('Tab');
    assert.equal(await focused(), name);
  };
  await reach('Subtitle');
  await press('n');
  await soon(words, '', 'N chooses “None”');
  await page.waitForTimeout(1100); // letters that follow each other faster are one word for Chrome
  await press('q');
  await soon(words, 'Good evening.');
  await reach('Size');
  const size = Number(await ui('input[aria-label="Size"]').inputValue());
  await mock(() => (mock.keys.length = 0));
  await press('ArrowRight', 'ArrowRight');
  assert.equal(Number(await ui('input[aria-label="Size"]').inputValue()), size + 10);
  assert.deepEqual(await mock(() => mock.keys), [], 'the arrow keys move the slider and not the film');
  await press('Space');
  assert.equal(await paused(), false, 'a slider has no use for Space');
  await press('Space', '-');
  assert.deepEqual([await focused(), await ui('input[aria-label="Size"]').inputValue()], ['Size', String(size)], 'and it keeps the focus');
  await press('Escape');
  assert.equal(await ui('.panel').isVisible(), false);
  await press('o');
  assert.equal(await ui('.panel').isVisible(), true, 'the shortcuts are back');
});

test('on a keyboard with another alphabet the letters go by their place', async () => {
  // Russian: the key of V types м
  const type = (key, code) => page.evaluate(([k, c]) => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', { key: k, code: c, bubbles: true, composed: true })), [key, code]);
  await type('м', 'KeyV');
  await soon(toast, 'Subtitles off');
  await type('м', 'KeyV');
  await soon(toast, 'Subtitles on');
});

test('the shortcuts can be switched off, Esc keeps working', async () => {
  await ui('button[aria-label="Keyboard shortcuts"]').click();
  await mock(() => (mock.keys.length = 0));
  await press('v', 'g', 'o');
  assert.deepEqual(await mock(() => mock.keys), ['v', 'g', 'o'], 'now they reach the player');
  assert.equal(await delay(), '+0.5 s');
  await press('Escape');
  assert.equal(await ui('.panel').isVisible(), false);
  assert.ok(!(await mock(() => mock.keys)).includes('Escape'), 'and only the panel closes');
  await mock(() => mock.show(60000));
  await ui('.open').click();
  await ui('button[aria-label="Keyboard shortcuts"]').click();
  await press('o');
  assert.equal(await ui('.panel').isVisible(), false, 'on again');
});

test('no errors in the page', () => assert.deepEqual(t.errors, []));
