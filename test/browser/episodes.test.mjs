// Series: each episode has its own subtitles.
import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './start.mjs';

const t = await start();
const { page, words, film, open, close, go, soon } = t;
const add = (file, line) => t.add([file, [[120, 140, line]]]);

test('a series does not get the subtitles of the film before it', async () => {
  await open();
  await go(125);
  await add('Quiet Harbour.srt', 'The film');
  await soon(words, 'The film');
  await open({ title: 'Harbour Street', episode: 'S5 E6 The storm' });
  await go(125);
  await soon(film, 'Harbour Street · S5 E6 The storm');
  assert.equal(await words(), '');
});

test('each episode has its own', async () => {
  await add('E06.srt', 'Episode six');
  await soon(words, 'Episode six');
  await open({ episode: 'S5 E7 Low tide' });
  await go(125);
  await soon(film, 'Harbour Street · S5 E7 Low tide');
  assert.equal(await words(), '');
  await open({ episode: 'S5 E6 The storm' });
  await go(125);
  await soon(words, 'Episode six');
});

test('opened again with the age rating in the name\'s place, it goes on where it was', async () => {
  await close();
  await open({ rating: true });
  await go(127);
  await soon(words, 'Episode six');
});

test('closed near its start, it waits for the name: this could be another episode', async () => {
  await go(20);
  await close();
  await open({ rating: true });
  await go(21);
  await page.waitForTimeout(300);
  assert.equal(await film(), '');
  await t.named();
  await go(125);
  await soon(words, 'Episode six');
});

test('no errors in the page', () => assert.deepEqual(t.errors, []));
