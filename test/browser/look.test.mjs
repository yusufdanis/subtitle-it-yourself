// What the film looks like with subtitles, and every setting of the look.
import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './start.mjs';

const t = await start();
const { page, ui, words, mock, go, soon, css, box, add, pick } = t;
const bottom = async (slot) => {
  const at = await box(`${slot} .cue`); // null in the moment in which the film loads another place
  return at ? at.y + at.height : NaN;
};
const near = (actual, expected, by = 1) => assert.ok(Math.abs(actual - expected) <= by, `${actual} instead of ${expected}`);

// Long lines, so that a slow computer gets through the settings while they are on screen
const english = [[30, 50, 'Good evening.\nIs anybody there?'], [60, 100, 'Nobody lives here\nany more.'], [120, 150, 'Mother?\n(speaks quietly)']];
const german = [[30, 50, 'Guten Abend.\nIst da jemand?'], [60, 100, 'Hier wohnt\nniemand mehr.']];

test('a chosen file shows at once', async () => {
  await t.open();
  await go(31);
  await add(['Quiet Harbour-en.srt', english], ['Quiet Harbour-de.srt', german]);
  await soon(words, 'Good evening.\nIs anybody there?');
  assert.equal(await words('second'), '');
  await go(51);
  assert.equal(await words(), '', 'nothing between two lines');
});

test('it keeps clear of the controls, and the button sits beside the site\'s own', async () => {
  await mock(() => mock.show(60000));
  await go(61);
  await soon(words, 'Nobody lives here\nany more.');
  const time = await page.locator('#atvwebplayersdk-time-indicator').boundingBox();
  await soon(async () => (await bottom('.first')) < time.y, true);
  const own = await box('.open');
  const theirs = await page.locator('#atvwebplayersdk-captions-toggle-button').boundingBox();
  near(own.x + own.width, theirs.x);
  near(own.y, theirs.y);
  near(own.width, theirs.width);
});

test('the panel offers both files, and shows the second one below the first', async () => {
  await ui('.open').click();
  assert.equal(await ui('.film').innerText(), 'Quiet Harbour');
  assert.deepEqual(await ui('select[aria-label="Subtitle"] option').allInnerTexts(), ['None', 'English', 'German']);
  await pick('Second line', 'German');
  await go(61);
  await soon(() => words('second'), 'Hier wohnt\nniemand mehr.');
  const panel = await box('.panel');
  assert.ok(panel.y + panel.height <= 987 && panel.x + panel.width <= 1800, 'it fits in the window');
});

test('size, colours, background, edge, font, bold, height', async () => {
  const clicks = await mock(() => mock.clicks);
  const usual = parseFloat(await css('.bottom', 'fontSize'));
  near(usual, 987 * 0.047);
  await ui('input[aria-label="Size"]').fill('150');
  near(parseFloat(await css('.bottom', 'fontSize')), usual * 1.5);
  await ui('[aria-label="Colour"] [aria-label="Yellow"]').click();
  assert.equal(await css('.first .line', 'color'), 'rgb(255, 225, 74)');
  await ui('[aria-label="Second line colour"] [aria-label="Green"]').click();
  assert.equal(await css('.second .line', 'color'), 'rgb(141, 255, 154)');
  await ui('input[aria-label="Background"]').fill('70');
  assert.equal(await css('.first .line', 'backgroundColor'), 'rgba(0, 0, 0, 0.7)');
  await pick('Edge', 'None');
  assert.deepEqual([await css('.first .line', 'webkitTextStrokeWidth'), await css('.first .line', 'textShadow')], ['0px', 'none']);
  await pick('Font', 'Serif');
  assert.ok((await css('.first .line', 'fontFamily')).startsWith('Georgia'));
  await ui('button[aria-label="Bold"]').click();
  assert.equal(await css('.first .line', 'fontWeight'), '700');
  const { y } = await box('.first .cue');
  await ui('input[aria-label="Height on screen"]').fill('60');
  await soon(async () => (await box('.first .cue'))?.y < y - 200, true);
  await ui(':text("Reset the look")').click();
  near(parseFloat(await css('.bottom', 'fontSize')), usual);
  assert.equal(await css('.first .line', 'color'), 'rgb(255, 255, 255)');
  assert.equal(await mock(() => mock.clicks), clicks, 'none of this reached the player');
  assert.equal(await page.evaluate(() => document.querySelector('video').paused), false, 'so the film kept running');
});

test('while nobody speaks, a sample shows what is being changed', async () => {
  await t.pause();
  await go(110);
  await soon(words, '');
  await ui('input[aria-label="Size"]').fill('120');
  await soon(words, 'This is how your\nsubtitles look');
  assert.equal(await words('second'), 'and this is the second line');
  await page.waitForTimeout(2600);
  assert.equal(await words(), '');
  await ui(':text("Reset the look")').click();
  await page.evaluate(() => document.querySelector('video').play());
});

test('sound notes can be hidden', async () => {
  await ui('button[aria-label="Hide sound notes"]').click();
  await go(121);
  await soon(words, 'Mother?');
  await ui('button[aria-label="Hide sound notes"]').click();
  await soon(words, 'Mother?\n(speaks quietly)');
});

test('the button fades and hides with the site\'s bar, and the text goes back down', async () => {
  await ui('.panel button[aria-label="Close"]').first().click();
  await page.mouse.move(400, 500);
  await mock(() => (document.querySelector('.bar').style.opacity = 0.4));
  await soon(() => css('.open', 'opacity'), '0.34');
  await mock(() => mock.hide());
  await go(61);
  await soon(async () => 987 - (await bottom('.second')) < 65, true);
  assert.equal(await ui('.open').isVisible(), false);
});

test('Arabic beside English: each line runs its own way', async () => {
  await add(['Quiet Harbour-ar.srt', [[60, 100, 'لا أحد يعيش هنا.\nNobody lives here.']]]);
  await go(61);
  await soon(words, 'لا أحد يعيش هنا.\nNobody lives here.');
  assert.deepEqual(await ui('.first .cue > div').evaluateAll((lines) => lines.map((line) => getComputedStyle(line).direction)), ['rtl', 'ltr']);
});

test('no errors in the page', () => assert.deepEqual(t.errors, []));
