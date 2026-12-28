import test from 'node:test';
import assert from 'node:assert/strict';
import '../../extension/src/clock.js';

// A pretend player: `ads` seconds of advertising are stitched into the video's clock.
const pretend = () => {
  const clock = globalThis.SubtitleItYourself.newClock();
  const video = { currentTime: 0, paused: false, seeking: false, readyState: 4, playbackRate: 1 };
  const length = 5572;
  let now = 0;
  const world = {
    video, film: 0, ads: 0, bar: true, dragging: false, hand: null,
    run(seconds, { ad = false } = {}) {
      for (let n = 0; n < seconds * 20; n++) {
        now += 50;
        if (!video.paused) {
          const step = 0.05 * video.playbackRate;
          video.currentTime += step;
          if (ad) world.ads += step;
          else world.film += step;
        }
        const seen = Math.floor(world.film * 4) / 4; // the bar moves four times a second
        const place = (world.hand ?? (video.paused ? world.film : seen)) / length;
        clock.tick({ video, bar: world.bar && !ad ? place : null, length, ad, dragging: world.dragging, now });
      }
    },
    jump(film) {
      video.seeking = true;
      world.film = film;
      video.currentTime = film + world.ads;
      world.run(0.2);
      video.seeking = false;
    },
    // The tab is in the background: the film plays on, but nobody looks.
    away(seconds) {
      now += seconds * 1000;
      video.currentTime += seconds * video.playbackRate;
      world.film += seconds * video.playbackRate;
    },
    off: () => Math.abs(clock.film(video) - world.film),
  };
  return world;
};
const within = (world, limit) => assert.ok(world.off() < limit, `off by ${world.off()} s`);

test('without ads film time is the video\'s own time', () => {
  const world = pretend();
  world.run(5);
  within(world, 0.001);
  world.jump(3000);
  world.run(3);
  within(world, 0.001);
});

test('ads inside the video, with the seek bar hidden', () => {
  const world = pretend();
  world.run(5);
  world.bar = false;
  world.run(20);
  world.run(30, { ad: true });
  world.run(1);
  within(world, 0.15);
  world.run(20);
  world.run(15, { ad: true });
  world.run(10);
  within(world, 0.25);
});

test('the seek bar corrects a shift that nobody saw happen', () => {
  const world = pretend();
  world.run(5);
  world.ads = 47.5;
  world.video.currentTime += 47.5;
  world.run(2);
  within(world, 0.3);
  world.video.paused = true;
  world.run(1.5);
  within(world, 0.01);
});

test('dragging the bar while paused changes nothing', () => {
  const world = pretend();
  world.run(5);
  world.video.paused = true;
  world.dragging = true;
  world.hand = 4000;
  world.run(3);
  within(world, 0.001);
});

test('a jump that is over before anybody looks, with the seek bar late', () => {
  const world = pretend();
  world.run(5);
  world.video.paused = true;
  world.run(1);
  world.hand = world.film;
  world.film = world.video.currentTime = 4800;
  world.run(2);
  within(world, 0.001);
  world.hand = null;
  world.run(2);
  within(world, 0.001);
});

test('an ad right after the tab was in the background, at double speed', () => {
  const world = pretend();
  world.video.playbackRate = 2;
  world.run(5);
  world.bar = false;
  world.away(60);
  world.run(0.1);
  world.run(30, { ad: true });
  world.run(1);
  within(world, 0.3);
});

test('an ad that starts because of a jump nobody saw', () => {
  const world = pretend();
  world.run(5);
  world.bar = false;
  world.film = world.video.currentTime = 1300;
  world.run(20, { ad: true });
  world.run(2);
  assert.ok(world.off() < 21, 'without the seek bar it is off by the ad at most');
  world.bar = true;
  world.run(2);
  within(world, 0.3);
});

test('an ad that starts because of a jump', () => {
  const world = pretend();
  world.run(5);
  world.jump(1300);
  world.run(20, { ad: true });
  world.run(2);
  within(world, 0.3);
});
