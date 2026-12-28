// What plays next by itself, before the site has shown a name for it.
import test from 'node:test';
import assert from 'node:assert/strict';
import { start, FILM } from './start.mjs';

const t = await start();
const { page, words, film, open, close, named, go, soon, inside } = t;
const add = (file, line) => t.add([file, [[120, 140, line]]]);
// Longer than the wait before going by the page's name
const wait = () => page.waitForTimeout(3200);
// To the end of an episode, but not right after the player has opened: then it would look like the last
// video, still in it.
const finish = async () => {
  await page.waitForTimeout(1500);
  await go(5000);
  await page.waitForTimeout(500);
};

test('the next episode does not get the last one\'s subtitles', async () => {
  await page.evaluate(() => (document.title = 'Prime Video: Harbour Street - Season 5'));
  await open({ title: 'Harbour Street', episode: 'S5 E6 The storm' });
  await go(125);
  await add('E06.srt', 'Episode six');
  await soon(words, 'Episode six');
  await finish();
  await page.evaluate(async () => {
    mock.hide();
    mock.episode = 'S5 E7 Low tide';
    await mock.next();
  });
  await wait();
  await go(125);
  assert.equal(await words(), '');
});

test('nor does a file added at that moment end up with the last one', async () => {
  await add('E07.srt', 'Episode seven');
  await soon(words, 'Episode seven');
  await named();
  await soon(film, 'Harbour Street · S5 E7 Low tide');
  await soon(words, 'Episode seven');
});

test('opened with the age rating, an episode goes by the page\'s name until its own shows', async () => {
  await close();
  await open({ rating: true, episode: 'S5 E8 Landfall' });
  await soon(film, 'Harbour Street - Season 5');
  await go(125);
  await add('E08.srt', 'Episode eight');
  await soon(words, 'Episode eight');
  await named();
  await soon(film, 'Harbour Street · S5 E8 Landfall');
  await soon(words, 'Episode eight');
  await page.waitForTimeout(200);
  const films = await inside(async () => (await chrome.storage.local.getKeys()).filter((key) => key.startsWith('film:')).sort());
  assert.deepEqual(films, ['film:harbour street | s5 e6 the storm', 'film:harbour street | s5 e7 low tide', 'film:harbour street | s5 e8 landfall']);
});

test('an ad right after an episode was recognised, and then at once the next one', async () => {
  // Looking up what is known takes a moment. Here it takes long enough for the ad to begin.
  await t.script(() => {
    const { library } = globalThis.SubtitleItYourself;
    const { film: find } = library;
    library.film = async (key) => {
      await new Promise((done) => setTimeout(done, 1500));
      library.film = find;
      return find(key);
    };
  });
  await close();
  await page.evaluate(() => {
    video.removeAttribute('src');
    video.load();
  });
  await open({ rating: false, episode: 'S5 E6 The storm' });
  await page.evaluate(async () => {
    const clip = await (await fetch('/film.webm')).blob();
    await mock.adVideo(2);
    video.src = URL.createObjectURL(clip);
    await once('loadedmetadata');
    await mock.go(125);
  });
  await page.waitForTimeout(500);
  assert.equal(await words(), '');
});

// Season six: a new page, on which the site doesn't get to show the episode's name
const season = async (episode, rating, length = 5572) => {
  await page.goto(FILM);
  await page.evaluate(() => (document.title = 'Prime Video: Harbour Street - Season 6'));
  await open({ title: 'Harbour Street', episode, rating, length });
};
const files = () => t.ui('select[aria-label="Subtitle"] option').allTextContents();
const saved = () => inside(async () => (await chrome.storage.local.getKeys()).filter((key) => key.includes(' s6 ') || key.includes('season 6')));

test('a file added while only the page\'s name was known still finds its episode another day', async () => {
  await season('S6 E1 Fog', true);
  await soon(film, 'Harbour Street - Season 6');
  await go(125);
  await add('S6E1.srt', 'Season six, one');
  await soon(words, 'Season six, one');
  await page.waitForTimeout(200);
  assert.deepEqual(await saved(), ['film:harbour street - season 6']);

  await season('S6 E1 Fog', true);
  await go(125);
  await soon(words, 'Season six, one', 'by the page\'s name');
  await season('S6 E1 Fog', false);
  await go(125);
  await soon(film, 'Harbour Street · S6 E1 Fog');
  await soon(words, 'Season six, one', 'and by its own');
  await soon(saved, ['film:harbour street | s6 e1 fog']);
});

test('and no other episode gets it', async () => {
  await season('S6 E2 Tide', true);
  await soon(film, 'Harbour Street - Season 6');
  await go(125);
  await add('S6E2.srt', 'Season six, two');
  await soon(words, 'Season six, two');
  await finish();
  await page.evaluate(async () => {
    mock.hide();
    mock.episode = 'S6 E3 Wind';
    await mock.next();
  });
  await wait();
  await go(125);
  assert.deepEqual([await film(), await words()], ['', ''], 'nobody knows yet what is playing');
  await named();
  await soon(film, 'Harbour Street · S6 E3 Wind');
  await page.waitForTimeout(200);
  assert.deepEqual([await words(), await files()], ['', ['No file yet']]);

  // One that is two seconds longer
  const stretch = (by) =>
    inside(async (seconds) => {
      const key = 'film:harbour street - season 6';
      const { [key]: known } = await chrome.storage.local.get(key);
      await chrome.storage.local.set({ [key]: { ...known, length: known.length + seconds } });
    }, by);
  await stretch(2);
  await season('S6 E4 Rain', true);
  await go(125);
  await wait();
  assert.deepEqual([await film(), await words()], ['', '']);
  await named();
  await soon(film, 'Harbour Street · S6 E4 Rain');
  await page.waitForTimeout(200);
  assert.equal(await words(), '');

  await stretch(-2);
  await season('S6 E2 Tide', false);
  await go(125);
  await soon(film, 'Harbour Street · S6 E2 Tide');
  await soon(words, 'Season six, two', 'but its own does');
});

test('back to that episode in the same player, where its name shows a moment before its video', async () => {
  await season('S6 E5 Ice', true);
  await soon(film, 'Harbour Street - Season 6');
  await go(125);
  await add('S6E5.srt', 'Season six, five');
  await soon(words, 'Season six, five');
  await finish();
  const next = (episode, first) =>
    page.evaluate(async ([name, early]) => {
      mock.hide();
      Object.assign(mock, { episode: name, rating: false });
      if (early) mock.show();
      await mock.next();
      mock.show();
    }, [episode, first]);
  await next('S6 E6 Sun', false);
  await soon(film, 'Harbour Street · S6 E6 Sun');
  await next('S6 E5 Ice', true);
  await go(125);
  await soon(film, 'Harbour Street · S6 E5 Ice');
  await soon(words, 'Season six, five');
});

test('a player that takes its video away before the next one', async () => {
  await season('S6 E7 Moss', true);
  await soon(film, 'Harbour Street - Season 6');
  await go(125);
  await add('S6E7.srt', 'Season six, seven');
  await soon(words, 'Season six, seven');
  await finish();
  await page.evaluate(() => {
    mock.hide();
    Object.assign(mock, { replace: 0.5, episode: 'S6 E8 Dew' });
    return mock.next();
  });
  await wait();
  await go(125);
  assert.deepEqual([await film(), await words()], ['', '']);
});

test('opened again, with the last video still in it for a moment', async () => {
  await season('S6 E9 Frost', false, 5500);
  await soon(film, 'Harbour Street · S6 E9 Frost');
  await go(125);
  await close();
  await page.evaluate(async () => {
    Object.assign(mock, { rating: true, episode: 'S6 E7 Moss', length: 5572 });
    player.className = 'dv-player-fullscreen';
    await wait(1);
    mock.show(4000);
    await mock.next();
  });
  await soon(film, 'Harbour Street - Season 6', 'only the page can tell what this is');
  await go(125);
  await soon(words, 'Season six, seven');
});

test('no errors in the page', () => assert.deepEqual(t.errors, []));
