// Timing between a subtitle file and the film: film time = file time × speed + delay.
(() => {
  const SIY = (globalThis.SubtitleItYourself ??= {});

  const FILM = 24000 / 1001; // 23.976 frames a second

  // A disc or a stream can run the same frames at another rate, which stretches every time.
  SIY.SPEEDS = [
    ['Normal', 1],
    ['File 23.976 fps, film 25 fps', FILM / 25],
    ['File 24 fps, film 25 fps', 24 / 25],
    ['File 25 fps, film 23.976 fps', 25 / FILM],
    ['File 25 fps, film 24 fps', 25 / 24],
    ['File 24 fps, film 23.976 fps', 24 / FILM],
    ['File 23.976 fps, film 24 fps', FILM / 24],
  ];

  SIY.newTiming = () => ({ delay: 0, speed: 1, matches: [] });

  SIY.toFile = (film, timing) => (film - timing.delay) / timing.speed;
  SIY.toFilm = (file, timing) => file * timing.speed + timing.delay;

  const round = (value) => Math.round(value * 1000) / 1000;

  SIY.nudge = (timing, by) => ({
    ...timing,
    delay: round(timing.delay + by),
    matches: timing.matches.map(({ file, film }) => ({ file, film: film + by })),
  });

  SIY.setSpeed = (timing, speed) => ({ ...timing, speed, matches: [] });

  const known = SIY.SPEEDS.map(([, speed]) => speed);
  const nearest = (speed) => known.reduce((a, b) => (Math.abs(b - speed) < Math.abs(a - speed) ? b : a));

  // "This line of the file is spoken at this moment of the film." One match sets the delay.
  // A second one at least 10 minutes away also shows whether the file runs at another speed.
  const APART = 600;
  SIY.match = (timing, file, film) => {
    const other = timing.matches.findLast((match) => Math.abs(match.file - file) >= APART);
    const matches = other ? [other, { file, film }] : [{ file, film }];
    let { speed } = timing;
    if (other) {
      const seen = (film - other.film) / (file - other.file);
      // A person clicks within about half a second, so small differences are noise, not speed.
      const fits = (one) => Math.abs(one - seen) <= 1.2 / Math.abs(file - other.file);
      const likely = [speed, nearest(seen)].find((one) => known.includes(one) && fits(one));
      if (likely) speed = likely;
      else if (seen > 0.9 && seen < 1.1) speed = seen;
      else matches.shift(); // the two don't fit one film: trust the new one
    }
    return { speed, matches, delay: round(film - file * speed) };
  };

  // Corrects another file's timing the way a match has changed the first one's.
  SIY.follow = (timing, before, after) => {
    const factor = after.speed / before.speed;
    const moved = (film) => after.delay + (film - before.delay) * factor;
    const speed = timing.speed * factor;
    return {
      speed: Math.abs(nearest(speed) - speed) < 1e-9 ? nearest(speed) : speed,
      delay: round(moved(timing.delay)),
      matches: timing.matches.map(({ file, film }) => ({ file, film: moved(film) })),
    };
  };

  // The cues with what is needed to find the ones on screen quickly.
  SIY.track = (cues) => ({ cues, longest: cues.reduce((max, cue) => Math.max(max, cue.end - cue.start), 0) + 0.001 });

  // The cues on screen at a moment of the file. They are sorted by start; some may overlap.
  SIY.activeAt = ({ cues, longest }, time) => {
    let low = 0;
    let high = cues.length;
    while (low < high) {
      const mid = (low + high) >> 1;
      if (cues[mid].start <= time) low = mid + 1;
      else high = mid;
    }
    const active = [];
    for (let n = low - 1; n >= 0 && cues[n].start > time - longest; n--) {
      if (cues[n].end > time) active.unshift(cues[n]);
    }
    return active;
  };
})();
