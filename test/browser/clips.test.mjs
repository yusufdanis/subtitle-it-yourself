// An opening clip in the film's video, and ads in a video of their own.
import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './start.mjs';

const t = await start();
const { page, words, open, close, mock, go, soon, add } = t;
const lines = Array.from({ length: 20 }, (_, n) => [n * 10, n * 10 + 8, `Line ${n}`]);

test('an opening clip does not shift the subtitles', async () => {
  await open({ ads: 6 });
  await add(['Quiet Harbour-en.srt', lines]);
  await go(20); // the clip is over and the seek bar on screen
  await page.waitForTimeout(1200);
  await go(122);
  await mock(() => mock.hide());
  await soon(words, 'Line 12');
});

test('an ad in a video of its own', async () => {
  const ad = mock(() => mock.adVideo(1.2));
  await soon(words, '', 'no subtitles over the ad');
  const seen = await t.record();
  await ad;
  await soon(words, 'Line 12');
  assert.deepEqual(await seen(), ['Line 12'], 'and no other line in between');
});

test('an ad before the film, while the film\'s name is on screen', async () => {
  await close();
  await page.evaluate(async () => {
    mock.ads = 0;
    await mock.open();
    const ad = mock.adVideo(1);
    mock.show(500); // and not again afterwards
    await ad;
  });
  await go(141);
  await soon(words, 'Line 14');
});

test('no errors in the page', () => assert.deepEqual(t.errors, []));
