// Films: the trailer, the page's name, the film after the film, closing the player.
import test from 'node:test';
import assert from 'node:assert/strict';
import { start, FILM } from './start.mjs';

const t = await start();
const { page, words, film, open, close, named, mock, go, soon, inside } = t;
const wait = () => page.waitForTimeout(3200);

test('no film subtitles over its trailer', async () => {
  await open();
  await t.add(['Quiet Harbour.srt', [[110, 140, 'The film']]]);
  await go(115);
  await soon(words, 'The film');
  await open({ length: 120 }, '/trailer.webm');
  await go(115);
  await page.waitForTimeout(300);
  assert.deepEqual([await film(), await words()], ['Quiet Harbour', '']);
  await open({ length: 5572 });
  await go(115);
  await soon(words, 'The film');
});

test('closing the player clears the screen', async () => {
  await close();
  assert.equal(await words(), '');
  assert.equal(await t.ui('.open').getAttribute('hidden'), '', 'the button does not flash when the player opens again');
});

test('a film goes by the page\'s name at first, but not the one that plays after it', async () => {
  await page.goto(FILM);
  await open({ rating: true });
  await go(125);
  await soon(film, 'Quiet Harbour');
  await soon(words, 'The film');
  await named();
  await page.waitForTimeout(200);
  await page.evaluate(async () => {
    mock.hide();
    Object.assign(mock, { title: 'Short Harbour', length: 120 });
    await mock.next('/trailer.webm');
  });
  await wait();
  assert.deepEqual([await film(), await words()], ['', '']);
  await mock(() => mock.show());
  await soon(film, 'Short Harbour');
});

test('another film than the one the page is about', async () => {
  await inside(async () => {
    const { 'film:quiet harbour': known } = await chrome.storage.local.get('film:quiet harbour');
    await chrome.storage.local.set({ 'film:quiet harbour': { ...known, length: 5000 } });
  });
  await page.goto(FILM);
  await open({ rating: true });
  await go(125);
  await wait();
  assert.deepEqual([await film(), await words()], ['', ''], 'not this film: it has another length');
  await t.add(['Another Harbour.srt', [[110, 160, 'Another film']]]);
  await soon(words, 'Another film');
  await mock(() => (mock.title = 'Another Harbour'));
  await named();
  await soon(film, 'Another Harbour');
  await soon(words, 'Another film');
  const kept = await inside(() => chrome.storage.local.get(['film:quiet harbour', 'film:another harbour']));
  assert.deepEqual(Object.values(kept).map(({ subs }) => subs.map(({ name }) => name)), [['Another Harbour.srt'], ['Quiet Harbour.srt']]);
});

for (const replace of [0, 0.5]) {
  test(`a file dropped at the end of a trailer, before any name was known, is for the film${replace ? ' in a new video' : ''}`, async () => {
    await page.goto(FILM);
    await mock(() => (document.title = 'Prime Video: Last Harbour'));
    await open({ title: 'Last Harbour', length: 120, rating: true }, '/trailer.webm');
    await t.add([`Last ${replace}.srt`, [[110, 160, `Last bird ${replace}`]]]);
    await page.waitForTimeout(300);
    await mock((seconds) => {
      mock.hide();
      Object.assign(mock, { length: 5572, replace: seconds });
      return mock.next();
    }, replace);
    await go(125);
    await soon(words, `Last bird ${replace}`);
    await soon(film, 'Last Harbour');
    assert.equal(await words(), `Last bird ${replace}`);
  });
}

test('a film whose name shows only before its video is there', async () => {
  await page.goto(FILM);
  await mock(async () => {
    Object.assign(mock, { title: 'Harbour Lights', episode: 'S1 E1 Dusk' });
    player.className = 'dv-player-fullscreen';
    mock.show(1000);
    await wait(3.5); // a slow connection
    await mock.next();
  });
  await go(125);
  await soon(film, 'Harbour Lights · S1 E1 Dusk');
});

test('or only while the last video is still in the player', async () => {
  await close();
  await mock(async () => {
    document.title = 'Prime Video: Slow Harbour';
    Object.assign(mock, { title: 'Slow Harbour', episode: '' });
    player.className = 'dv-player-fullscreen';
    mock.show(700);
    await wait(1);
    await mock.next();
  });
  await soon(film, 'Slow Harbour');
  await page.waitForTimeout(3000);
  assert.equal(await film(), 'Slow Harbour');
});

test('a file dropped before there was a name does not go to the film that is opened next', async () => {
  for (const byPage of [false, true]) {
    await page.goto(FILM);
    await mock(() => (document.title = 'Prime Video: Lost Harbour'));
    await open({ title: 'Lost Harbour', rating: true });
    if (byPage) await soon(film, 'Lost Harbour', 'the page\'s name is no better');
    await t.add(['Lost.srt', [[0, 5000, 'Lost bird']]]);
    await soon(words, 'Lost bird');
    await close();
    await mock(async () => {
      document.title = 'Prime Video: Found Harbour';
      Object.assign(mock, { title: 'Found Harbour', length: 6000, rating: false });
      player.className = 'dv-player-fullscreen';
      await wait(0.6); // the last video is still in the player
      mock.show(4000);
      await wait(0.3);
      await mock.next();
    });
    await soon(film, 'Found Harbour');
    await page.waitForTimeout(300);
    assert.deepEqual([await film(), await words()], ['Found Harbour', '']);
  }
});

test('a file for another film that was started on this film\'s page', async () => {
  const start = async (values) => {
    await page.goto(FILM);
    await mock(() => (document.title = 'Prime Video: Calm Harbour'));
    await open(values);
    await go(125);
  };
  await start({ title: 'Stormy Harbour', length: 6000, rating: true });
  await soon(film, 'Calm Harbour', 'the site shows no name, so this one has to do');
  await t.add(['Stormy.srt', [[110, 160, 'Stormy']]]);
  await soon(words, 'Stormy');
  await page.waitForTimeout(200);
  await start({ title: 'Calm Harbour' });
  await soon(film, 'Calm Harbour');
  await page.waitForTimeout(200);
  assert.equal(await words(), '', 'as long as another film, so it is for another film');
  await start({ title: 'Stormy Harbour', length: 6000 });
  await soon(film, 'Stormy Harbour');
  await soon(words, 'Stormy');
});

test('no line flashes up while the player changes its video', async () => {
  await page.goto(FILM);
  await open({ title: 'Harbour Street', episode: 'S1 E1 Dawn' });
  await t.add(['Dawn.srt', [[0, 5, 'The very first line'], [100, 5000, 'A long one']]]);
  await go(125);
  await soon(words, 'A long one');
  const seen = await t.record();
  for (const empty of [0, 0.2, 0, 0.2, 0, 0.2]) {
    await mock(async (seconds) => {
      mock.hide();
      if (seconds) {
        video.removeAttribute('src');
        video.load();
        await wait(seconds);
      }
      video.src = URL.createObjectURL(await (await fetch('/film.webm')).blob());
      await once('loadeddata');
      await wait(0.3); // at its start, and nobody knows yet what it is
      await mock.go(125);
      mock.show();
    }, empty);
    await soon(words, 'A long one');
  }
  assert.deepEqual(await seen(), ['A long one']);
});

test('a file added right before the site changes the video\'s source', async () => {
  // Saving takes a moment. Here it takes five seconds.
  await t.script(() => {
    const { library } = globalThis.SubtitleItYourself;
    const { save } = library;
    library.save = async (item) => {
      library.save = save;
      await new Promise((done) => setTimeout(done, 5000));
      return save(item);
    };
  });
  await t.add(['New.srt', [[0, 200, 'New file']]]);
  await soon(words, 'New file');
  await mock(() => {
    mock.show();
    return mock.next();
  });
  await page.waitForTimeout(400);
  await soon(words, 'New file');
});

test('a file dropped right at the start is remembered, although the site has shown no name yet', async () => {
  const early = async () => {
    await page.goto(FILM);
    await mock(() => (document.title = 'Prime Video: Early Harbour'));
    await open({ title: 'Early Harbour', rating: true });
  };
  await early();
  await t.add(['Early.en.srt', [[110, 160, 'Early bird']]], ['Early.de.srt', [[110, 160, 'Früher Vogel']]]);
  assert.equal(await film(), '');
  await go(125);
  await soon(film, 'Early Harbour');
  await soon(words, 'Early bird');
  await t.pick('Second line', 'German');
  for (let n = 0; n < 3; n++) await page.keyboard.press('h');
  await page.waitForTimeout(200);

  // The next day the same file is dropped again, before the film is recognised.
  await early();
  await t.add(['Early (1).srt', [[110, 160, 'Early bird']]]);
  await go(125);
  await soon(film, 'Early Harbour');
  await soon(() => words('second'), 'Früher Vogel');
  assert.deepEqual([await words(), await t.delay()], ['Early bird', '+0.3 s'], 'its timing is still known');
});

test('a file added during the trailer: the film is still recognised by its own length afterwards', async () => {
  const start = async (values, clip) => {
    await page.goto(FILM);
    await mock(() => (document.title = 'Prime Video: Late Harbour'));
    await open({ title: 'Late Harbour', ...values }, clip);
  };
  await start({ length: 120 }, '/trailer.webm');
  await soon(film, 'Late Harbour');
  await t.add(['Late.srt', [[100, 160, 'Late bird']]]);
  await go(105);
  await soon(words, 'Late bird');
  await mock(() => {
    mock.hide();
    mock.length = 5572;
    return mock.next();
  });
  await named();
  await go(125);
  await soon(words, 'Late bird');
  await page.waitForTimeout(200);

  await start({ rating: true });
  await go(125);
  await soon(film, 'Late Harbour');
  await soon(words, 'Late bird', 'also while the site shows no name');
});

test('nothing shows while a film is still loading', async () => {
  await page.goto(FILM);
  await t.open({ title: 'Slow Harbour' });
  await t.add(['Slow Harbour.srt', [[0, 40, 'From the very start']]]);
  await go(5);
  await soon(words, 'From the very start');
  await close();
  // As on the real site when it opens again: the length is known, but there is no picture yet.
  await mock(async () => {
    const bytes = new Uint8Array(await (await fetch('/film.webm')).arrayBuffer());
    const cluster = bytes.findIndex((_, n) => [0x1f, 0x43, 0xb6, 0x75].every((byte, k) => bytes[n + k] === byte));
    const source = new MediaSource();
    const video = document.querySelector('video');
    video.src = URL.createObjectURL(source);
    player.className = 'dv-player-fullscreen';
    await new Promise((done) => source.addEventListener('sourceopen', done, { once: true }));
    const buffer = source.addSourceBuffer('video/webm; codecs="vp8"');
    buffer.appendBuffer(bytes.slice(0, cluster));
    await new Promise((done) => buffer.addEventListener('updateend', done, { once: true }));
  });
  await soon(film, 'Slow Harbour', 'it knows the film by its length');
  assert.equal(await words(), '');
  await t.open();
  await go(5);
  await soon(words, 'From the very start');
});

test('no errors in the page', () => assert.deepEqual(t.errors, []));
