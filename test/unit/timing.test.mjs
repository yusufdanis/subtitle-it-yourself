import test from 'node:test';
import assert from 'node:assert/strict';
import '../../extension/src/timing.js';

const { newTiming, nudge, setSpeed, match, follow, toFile, toFilm, track, activeAt } = globalThis.SubtitleItYourself;
const FILM = 24000 / 1001;

test('a delay, step by step', () => {
  const timing = nudge(nudge(newTiming(), 0.1), 0.2);
  assert.equal(timing.delay, 0.3);
  assert.equal(toFile(toFilm(100, timing), timing), 100);
});

test('one matched line sets the delay, a second one half a second off is no speed', () => {
  let timing = match(newTiming(), 60, 62.4);
  assert.deepEqual([timing.delay, timing.speed], [2.4, 1]);
  timing = match(timing, 3000, 3002.9);
  assert.deepEqual([timing.delay, timing.speed], [2.9, 1]);
});

// 24 and 23.976 fps differ by only 0.1 %, which over ten minutes is as much as a slow click.
test('a speed that fits is not changed by two matches a few minutes apart', () => {
  for (const speed of [1, 24 / 25, 25 / FILM]) {
    for (const [one, other] of [[0.4, -0.4], [-0.4, 0.4], [0, 0.5]]) {
      const timing = match(match(setSpeed(newTiming(), speed), 100, 100 * speed + one), 800, 800 * speed + other);
      assert.equal(timing.speed, speed);
      assert.ok(Math.abs(toFilm(800, timing) - 800 * speed - other) < 0.001);
    }
  }
});

test('a small difference in speed is found once the lines are far enough apart', () => {
  const k = 24 / FILM;
  let timing = match(newTiming(), 300, 300 * k);
  for (const at of [900, 4800]) timing = match(timing, at, at * k);
  assert.equal(timing.speed, k);
});

test('another file gets the same correction as the one that was matched', () => {
  const k = FILM / 25;
  const [before, second] = [nudge(newTiming(), 1), match(nudge(newTiming(), 3), 50, 60)];
  const after = match(match(before, 100, 100 * k + 7), 5000, 5000 * k + 7);
  const moved = follow(second, before, after);
  assert.equal(moved.speed, k);
  // Where both showed a line at the same moment before, they still do.
  for (const film of [60, 3000]) assert.ok(Math.abs(toFilm(toFile(film, second), moved) - toFilm(toFile(film, before), after)) < 0.002);
  assert.ok(Math.abs(moved.matches[0].film - toFilm(50, moved)) < 0.002);
  const same = follow(before, before, after);
  assert.deepEqual([same.speed, same.delay], [after.speed, after.delay]);
});

test('a 23.976 fps file on a 25 fps film is found from two lines, each up to 0.4 s off', () => {
  const k = FILM / 25;
  const timing = match(match(newTiming(), 100, 100 * k + 5.3), 5000, 5000 * k + 4.6);
  assert.equal(timing.speed, k);
  for (const at of [100, 2500, 5000]) assert.ok(Math.abs(toFilm(at, timing) - (at * k + 5)) < 0.5);
});

test('of two lines that cannot belong together the new one counts', () => {
  const timing = match(match(newTiming(), 100, 100), 3000, 100);
  assert.deepEqual([timing.speed, timing.delay, timing.matches.length], [1, -2900, 1]);
});

test('what is on screen, also with overlaps', () => {
  const cues = track([{ start: 0, end: 100, n: 'long' }, { start: 10, end: 12, n: 'a' }, { start: 11, end: 13, n: 'b' }, { start: 20, end: 21, n: 'c' }]);
  const at = (time) => activeAt(cues, time).map((cue) => cue.n).join();
  assert.deepEqual([-1, 0, 11.5, 12, 13, 20.5, 100].map(at), ['', 'long', 'long,a,b', 'long,b', 'long', 'long,c', '']);
  assert.deepEqual(activeAt(track([]), 5), []);
});
