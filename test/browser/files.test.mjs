// Choosing, dropping and removing files, and what is remembered.
import test from 'node:test';
import assert from 'node:assert/strict';
import { encode } from '../encode.mjs';
import { start, srt, FILM } from './start.mjs';

const t = await start();
const { page, ui, words, toast, delay, go, soon, add, pick, pause, inside } = t;
const show = async () => {
  await page.goto(FILM);
  await t.open();
  await pause();
  await go(55);
};
const names = () => ui('select[aria-label="Subtitle"] option').allTextContents();
const drop = async (name, text) => {
  const dataTransfer = await page.evaluateHandle(([file, body]) => {
    const data = new DataTransfer();
    data.items.add(new File([body], file));
    return data;
  }, [name, text]);
  await page.dispatchEvent('#dv-web-player', 'dragover', { dataTransfer });
  assert.equal(await ui('.drop').isVisible(), true, 'it shows where to drop');
  await page.dispatchEvent('#dv-web-player', 'drop', { dataTransfer });
};
const kept = () => inside(async () => (await chrome.storage.local.getKeys()).filter((key) => /^(?:film|file):/.test(key)).sort());

test('a film without subtitles offers to choose a file', async () => {
  await show();
  await page.keyboard.press('o');
  assert.deepEqual(await names(), ['No file yet']);
  assert.equal(await ui('.act.main').innerText(), 'Choose a subtitle file…');
  assert.equal(await ui('.steps').isVisible(), false, 'and nothing yet that would need one');
});

test('an old Turkish file: right letters, and another encoding can be forced', async () => {
  await add(['Sessiz Liman.tr.srt', encode(srt([[50, 60, 'Işığı aç, şimdi değil']]), 'windows-1254')]);
  await soon(words, 'Işığı aç, şimdi değil');
  await pick('Letters', 'Western European');
  await soon(words, 'Iþýðý aç, þimdi deðil');
  await pick('Letters', 'Automatic');
  await soon(words, 'Işığı aç, şimdi değil');
});

test('two files in one language are told apart by their names', async () => {
  await add(['Quiet Harbour-tr.srt', [[50, 60, 'İkinci dosya']]]);
  await soon(words, 'İkinci dosya');
  assert.deepEqual(await names(), ['None', 'Turkish: Sessiz Liman.tr.srt', 'Turkish: Quiet Harbour-tr.srt']);
});

test('a dropped file, with markup that stays harmless', async () => {
  await drop('Quiet Harbour.de.vtt', 'WEBVTT\n\n00:50.000 --> 01:00.000\n<img src=x onerror="document.title=1">Hallo <i>du</i>\n');
  await soon(words, '<img src=x onerror="document.title=1">Hallo du');
  assert.deepEqual([await ui('.cue img').count(), await ui('.cue i').innerText(), await page.title()], [0, 'du', 'Prime Video: Quiet Harbour']);
});

test('wrong files are refused with a reason, and the good one stays', async () => {
  await drop('holiday.zip', 'PK');
  await soon(toast, 'Unpack it first, then add the subtitle file inside');
  await drop('notes.txt', 'just some text');
  await soon(toast, 'No subtitles found in notes.txt');
  await add(['film.srt', 'x'.repeat(5.1e6)]);
  await soon(toast, 'film.srt is too big to be a subtitle file');
  assert.match(await words(), /Hallo du$/);
});

test('after a reload the film has its files, timing and look again', async () => {
  await pick('Subtitle', 'Turkish: Sessiz');
  await page.keyboard.press('Escape');
  await page.keyboard.press('h');
  await page.keyboard.press('-');
  await page.waitForTimeout(200);
  await show();
  await soon(words, 'Işığı aç, şimdi değil');
  assert.equal((await names()).length, 4);
  assert.deepEqual([await delay(), await ui('input[aria-label="Size"]').inputValue()], ['+0.1 s', '90']);
});

test('a removed file is gone, unless another film uses it', async () => {
  const remove = () => ui('button:has-text("Remove “")').evaluate((button) => button.click());
  assert.equal(await ui('button:has-text("Remove “")').textContent(), 'Remove “Turkish: Sessiz Liman.tr.srt”');
  await remove();
  await soon(words, '');
  await soon(async () => (await kept()).length, 3, 'one film and its two other files');

  await page.evaluate(() => {
    mock.title = 'Another Harbour';
    mock.hide();
    mock.show();
  });
  await soon(() => ui('.film').textContent(), 'Another Harbour');
  await add(['Quiet Harbour-tr.srt', [[50, 60, 'İkinci dosya']]]);
  await soon(words, 'İkinci dosya');
  await soon(async () => (await kept()).length, 4, 'two films, still two files');
  await remove();
  await soon(words, '');
  await page.waitForTimeout(200);
  const files = await inside(async () => {
    const all = await chrome.storage.local.get(null);
    return Object.entries(all).filter(([key]) => key.startsWith('file:')).map(([, file]) => file.name).sort();
  });
  assert.deepEqual(files, ['Quiet Harbour-tr.srt', 'Quiet Harbour.de.vtt'], 'the first film still needs it');
  assert.deepEqual((await kept()).filter((key) => key.startsWith('film:')), ['film:quiet harbour'], 'a film without files is not remembered');
  assert.equal(await ui('.film').textContent(), 'Another Harbour', 'but it goes on');
});

test('deleted elsewhere while the film is open: gone here too, and the same file can come back', async () => {
  const file = ['Quiet Harbour-tr.srt', [[50, 60, 'İkinci dosya']]];
  await add(file);
  await soon(words, 'İkinci dosya');
  await inside(async () => chrome.storage.local.remove(await chrome.storage.local.getKeys()));
  await soon(words, '');
  assert.deepEqual(await kept(), []);
  await page.evaluate(() => mock.show());
  await soon(names, ['No file yet']);
  await add(file);
  await soon(words, 'İkinci dosya');
  await soon(async () => (await kept()).map((key) => key.split(':')[0]), ['file', 'film']);
});

test('no errors in the page', () => assert.deepEqual(t.errors, []));
