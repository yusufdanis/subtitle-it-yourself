// Ties it together: follows the site's player, keeps the film's subtitles and settings, and reacts to
// clicks, keys and dropped files.
(async () => {
  const SIY = globalThis.SubtitleItYourself;
  const { library, site } = SIY;

  const saved = await library.settings();
  const state = {
    on: saved.on ?? true,
    shortcuts: saved.shortcuts ?? true,
    look: { ...SIY.LOOK, ...saved.look },
    film: null, // the one on screen, once it is known: { key, name, guess, length, subs, first, second, … }
    target: 'both', // which subtitle the timing buttons move
  };

  let visit = null; // from opening the player to closing it: { since, astray }, see below
  let live = null; // what plays in it: { player, video, src, since, length, … }
  let clock = SIY.newClock();
  let last = null; // the film from before, which may go on after an ad or when the player opens again
  let opening = ''; // key of the film being looked up
  let list = null; // the cues in the "match" list
  let dragging = false;
  let moving = 0; // when the mouse began to move, and when it last did
  let moved = 0;
  let sampleUntil = 0;

  // Shown for a moment when the look is changed while nobody speaks.
  const SAMPLE = {
    first: SIY.parse('1\n00:00:00,000 --> 00:00:01,000\nThis is how your\nsubtitles look'),
    second: SIY.parse('1\n00:00:00,000 --> 00:00:01,000\nand this is the second line'),
  };

  // ---- the film's subtitles
  const sub = (slot) => state.film?.subs.find(({ id }) => id === state.film[slot]) ?? null;
  const targets = () => {
    const both = [sub('first'), sub('second')];
    const wanted = both[0] && both[1] ? { both, first: [both[0]], second: [both[1]] }[state.target] : both;
    return wanted.filter(Boolean);
  };

  const tracks = new Map(); // file, encoding, notes → cues ready to show
  const track = (item) => {
    const bytes = item && library.bytes(item.id);
    if (!bytes) return null;
    const { hideNotes } = state.look;
    const key = `${item.id} ${item.encoding} ${hideNotes}`;
    if (!tracks.has(key)) tracks.set(key, SIY.track(SIY.parse(SIY.decode(bytes, item.encoding), { hideNotes })));
    return tracks.get(key);
  };

  const refresh = () => {
    const { film, on, shortcuts, look, target } = state;
    const [item] = targets();
    ui.update({ on, shortcuts, look, target, film, item });
  };

  let told = false;
  const failed = () => {
    if (!library.gone()) ui.toast("Couldn't save this. Is the disk full?");
    else if (!told) ui.toast("The extension was updated. It can't save or load anything until you reload the page", 7000);
    told ||= library.gone();
  };
  const keep = (settings) => library.keep(settings).catch(failed);
  const save = async () => !!state.film && library.save(state.film).then(() => true, failed); // true once it is saved

  // ---- which film is it?
  const setFilm = (film) => {
    if (film === state.film) return;
    state.film = film;
    if (ui.linesOpen) actions.lines(false);
    refresh();
  };

  const newFilm = (values) => ({ key: '', name: '', episode: '', length: 0, subs: [], first: null, second: null, ...values });

  // What another tab or the popup changes counts here as well.
  library.watch(
    ({ on = state.on, shortcuts = state.shortcuts, look = state.look }) => {
      if (document.hasFocus()) return; // this page's own changes, coming back
      Object.assign(state, { on, shortcuts, look: { ...SIY.LOOK, ...look } });
      refresh();
    },
    (key) => {
      if (last?.key === key) last = null;
      if (state.film?.key === key && state.film.subs.length) setFilm(null);
    },
  );

  const sameLength = (one, other, by = 3) => Math.abs(one - other) <= by;

  // What this page remembers is newer than the storage, which may still be busy saving it.
  const known = async (key) => (last?.key === key ? last : library.film(key).catch(() => null));

  // The files that were saved under the page's name, because the site hadn't shown the film's own. All
  // episodes of a series share that one, so they belong to the episode that is exactly as long.
  const leftBehind = async (key, length) => {
    const page = library.key({ title: site.page() });
    const other = state.film?.key || (visit?.astray && last?.key); // what played until now
    if (page === key || page === other) return null;
    const film = await known(page);
    return film?.guess && sameLength(film.length, length, 0.1) ? film : null;
  };

  // Gives a film the files that were added before its name was known. They were chosen last, so they
  // are the ones to show. A file that the film already had keeps its timing, unless it got a new one.
  const join = (film, early) => {
    for (const item of early.subs) {
      const same = film.subs.find(({ id }) => id === item.id);
      if (!same) film.subs = [...film.subs, item];
      else if (item.encoding !== 'auto' || item.timing.delay || item.timing.speed !== 1) Object.assign(same, item);
    }
    film.first = early.first ?? film.first;
    film.second = early.second ?? film.second;
    if (film.second === film.first) film.second = null;
  };

  // guess: the name is only the page's, because the site hasn't shown the film's own yet.
  const open = async (title, guess = false) => {
    const key = library.key(title);
    if (state.film?.key === key) {
      opening = '';
      if (guess || !state.film.guess) return;
      state.film.guess = false;
      if (state.film.subs.length) save();
      return;
    }
    if (opening === key) return;
    opening = key;
    const started = live; // an ad can begin in the meantime
    let before = await known(key);
    const left = guess ? null : await leftBehind(key, started.length);
    if (opening !== key) return; // the player has moved on
    opening = '';
    if (library.gone()) failed();
    // Another film can be playing than the one the page is about. Its length tells.
    const fits = !before?.length || sameLength(before.length, started.length, guess && before.guess ? 0.1 : 3);
    if (guess && !fits) {
      started.other = true;
      return;
    }
    // Or it was another one when these files were saved, unless that was only the trailer.
    if (before?.guess && !fits && before.length > started.length * 0.6) before = null;
    const { title: name, episode = '' } = title;
    const early = [left, state.film?.guess ? state.film : null].filter((film) => film?.subs.length);
    const film = newFilm({ ...before, key, guess: guess && before?.guess !== false, episode, name: episode ? `${name} · ${episode}` : name, src: started.src });
    for (const other of early) join(film, other);
    // The trailer has the film's name as well, but it is shorter.
    const longer = started.length > film.length + 3;
    if (longer) film.length = started.length;
    setFilm(film);
    if (film.subs.length && (early.length || longer) && (await save())) {
      for (const { key: old } of early) if (old) library.drop(old).catch(() => {});
    }
  };

  // Is this video the film from before, back from an ad or opened again?
  const goesOn = (film, length, now) => {
    if (!film) return false;
    // The same video goes on when it plays. Before that it may only be what is left of the last film,
    // in a player that opens with another one.
    if (live.src && live.src === film.src) return !live.video.paused;
    if (!length || !sameLength(length, film.length)) return false;
    if (!film.guess && !film.episode) return true;
    // Episodes can be equally long, so this one must also go on where it was. Near the start that
    // says nothing, because that is where the next episode starts as well.
    return film.at > 60 && now - live.since < 10000 && Math.abs(live.video.currentTime - film.at) < 15;
  };

  // ---- what the buttons and keys do
  const actions = {
    toggle() {
      state.on = !state.on;
      keep({ on: state.on });
      ui.toast(state.on ? 'Subtitles on' : 'Subtitles off');
      refresh();
    },

    panel(on = !ui.panelOpen) {
      ui.panel(on);
      if (!on) list = null;
      refresh();
    },

    look(change) {
      state.look = { ...state.look, ...change };
      keep({ look: state.look });
      sampleUntil = performance.now() + 2500;
      refresh();
    },

    shortcuts() {
      state.shortcuts = !state.shortcuts;
      keep({ shortcuts: state.shortcuts });
      refresh();
    },

    choose(slot, id) {
      const { film } = state;
      const other = slot === 'first' ? 'second' : 'first';
      if (id && film[other] === id) film[other] = film[slot]; // swap instead of showing one twice
      film[slot] = id || null;
      if (!film.first && film.second) [film.first, film.second] = [film.second, null];
      if (id && !state.on) actions.toggle();
      save();
      refresh();
    },

    async add(chosen) {
      const added = [];
      let problem = '';
      for (const file of chosen.slice(0, 20)) {
        if (file.size > 5e6) {
          problem = `${file.name} is too big to be a subtitle file`;
          continue;
        }
        const bytes = await file.arrayBuffer().then((data) => new Uint8Array(data), () => null); // a folder can't be read
        if (!bytes) problem = `${file.name} can't be read. Add the files themselves`;
        else if (SIY.parse(SIY.decode(bytes)).length) added.push(await library.add(file.name, bytes));
        else if (/\.(?:zip|rar|7z|gz)$/i.test(file.name)) problem = 'Unpack it first, then add the subtitle file inside';
        else problem = `No subtitles found in ${file.name}`;
      }
      if (!live) return; // the player was closed in the meantime
      if (added.length) {
        if (!state.film) setFilm(newFilm({ guess: true, src: live.src })); // it gets its name as soon as the site shows it
        const { film } = state;
        film.subs.push(...added.filter(({ id }, n) => !film.subs.some((item) => item.id === id) && added.findIndex((item) => item.id === id) === n));
        film.first = added[0].id;
        if (film.second === film.first) film.second = null;
        film.length ||= live.length ?? 0;
        if (!state.on) actions.toggle();
        save();
      }
      ui.toast(problem || (added.length > 1 ? `${added.length} subtitles added` : 'Subtitle added'));
      refresh();
    },

    async remove() {
      const { film } = state;
      const [item] = targets();
      if (!item) return;
      film.subs = film.subs.filter(({ id }) => id !== item.id);
      if (film.first === item.id) [film.first, film.second] = [film.second, null];
      if (film.second === item.id) film.second = null;
      ui.toast('Removed from this film');
      refresh();
      if (await save()) library.clean(item.id).catch(() => {});
    },

    encoding(value) {
      const [item] = targets();
      if (!item) return;
      item.encoding = value;
      save();
      refresh();
    },

    target(value) {
      state.target = value;
      refresh();
    },

    nudge(by) {
      const items = targets();
      if (!items.length) return ui.toast('No subtitles here yet. Drop a file on the picture');
      for (const item of items) item.timing = SIY.nudge(item.timing, by);
      save();
      ui.toast(`Subtitles: ${SIY.describe(items[0].timing)}`);
      refresh();
    },

    speed(value) {
      for (const item of targets()) item.timing = SIY.setSpeed(item.timing, value);
      save();
      refresh();
    },

    lines(on) {
      const [item] = targets();
      const cues = on && track(item)?.cues;
      list = cues ? { cues, item } : null;
      ui.lines(cues ? cues.map((cue) => ({ cue, time: SIY.toFilm(cue.start, item.timing) })) : null);
    },

    match(cue) {
      const items = targets();
      const [item] = items;
      if (!item || !live) return;
      // While the film runs, the click comes a moment after the words. Paused, the line should show at once.
      const film = clock.film(live.video) - (live.video.paused ? 0.05 : 0.3);
      const before = item.timing;
      const after = SIY.match(before, cue.start, film);
      for (const other of items) other.timing = other === item ? after : SIY.follow(other.timing, before, after);
      save();
      ui.toast(`Matched. Subtitles: ${SIY.describe(after)}`);
      refresh();
      actions.lines(true);
    },
  };

  const ui = SIY.newUi(actions);
  refresh();

  // ---- keys
  const size = (by) => {
    actions.look({ size: Math.min(220, Math.max(50, state.look.size + by)) });
    ui.toast(`Subtitle size ${state.look.size} %`);
  };
  const KEYS = {
    v: () => actions.toggle(),
    g: (big) => actions.nudge(big ? -0.5 : -0.1), // G and H as in VLC
    h: (big) => actions.nudge(big ? 0.5 : 0.1),
    o: () => actions.panel(),
    '+': () => size(10),
    '=': () => size(10),
    '-': () => size(-10),
  };
  // With another alphabet on the keyboard, a letter goes by its place on the keys.
  const letter = ({ key, code }) => (key.length === 1 && key > '\x7f' ? code.replace(/^Key/, '') : key).toLowerCase();

  addEventListener(
    'keydown',
    (event) => {
      if (!live || !event.key || event.metaKey || event.ctrlKey || event.altKey || event.isComposing) return;
      const target = event.composedPath()[0];
      if (ui.focused && event.isTrusted) {
        if (ui.takes(event.key)) return;
        live.player.dispatchEvent(new KeyboardEvent('keydown', event)); // comes by here again, as a key for the player
      } else if (target?.isContentEditable || (/^(?:INPUT|TEXTAREA|SELECT)$/.test(target?.tagName) && target.type !== 'range')) {
        return; // somebody writes something
      } else if (event.key === 'Escape' && ui.panelOpen) {
        if (ui.linesOpen) actions.lines(false);
        else actions.panel(false);
      } else {
        const name = letter(event);
        if (!state.shortcuts || !Object.hasOwn(KEYS, name)) return;
        KEYS[name](event.shiftKey);
      }
      event.preventDefault();
      event.stopImmediatePropagation();
    },
    true,
  );

  // ---- files dropped on the picture
  let leaving = 0;
  const carriesFiles = (event) => live && event.dataTransfer?.types.includes('Files');
  addEventListener('dragover', (event) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    event.stopPropagation();
    ui.drop(true);
    clearTimeout(leaving);
    leaving = setTimeout(() => ui.drop(false), 300); // dragover repeats while the file is over the page
  }, true);
  addEventListener('drop', (event) => {
    if (!carriesFiles(event)) return;
    event.preventDefault();
    event.stopPropagation();
    ui.drop(false);
    actions.add([...event.dataTransfer.files]);
  }, true);

  // While the seek bar is being dragged it shows where the hand is, not where the film is.
  addEventListener('pointerdown', () => (dragging = true), true);
  for (const type of ['pointerup', 'pointercancel', 'blur']) addEventListener(type, () => (dragging = false), true);
  addEventListener('pointermove', () => {
    const now = performance.now();
    if (now - moved > 3000) moving = now;
    moved = now;
  }, { capture: true, passive: true });

  // The extension's icon in the toolbar: opens the settings, or answers that no film is open.
  globalThis.chrome?.runtime?.onMessage?.addListener((message, sender, answer) => {
    if (message !== 'panel') return;
    if (live) actions.panel();
    answer(!!live);
  });

  // ---- follow the player
  const stop = () => {
    live = null;
    opening = '';
    actions.panel(false);
    ui.place(null);
    ui.cues('first', []);
    ui.cues('second', []);
  };
  const leave = () => {
    visit = null;
    last = state.film ?? last;
    setFilm(null);
  };

  const follow = (now) => {
    const player = site.player();
    const video = player && site.video(player);
    if (live && !video) stop();
    if (visit && !player) leave();
    if (!video) return;
    visit ??= { since: now, astray: false };
    if (ui.host.parentNode !== player) player.append(ui.host);

    const src = video.currentSrc;
    const ad = site.ad(player);
    if (live?.player !== player || live.video !== video || live.src !== src) {
      const before = [state.film, last].find((film) => src && film?.src === src);
      clock = before?.clock ?? SIY.newClock();
      live = { player, video, src, since: now };
      if (!ad) opening = '';
    }

    const controls = site.controls(player);
    const length = site.length(player, video);
    // Without the times beside the seek bar, the length can be the video's, with ads in it.
    if (!ad && length && (controls || !live.length)) live.length = length;
    clock.tick({ video, bar: controls && site.bar(player), length, ad, dragging, now });

    // If a site's buttons can't be found, ours still shows up when the mouse has moved for a moment.
    live.seen ||= !!controls;
    const alone = !live.seen && now - live.since > 4000 && now - moved < 3000 && moved - moving > 500;
    ui.place(controls, player.getBoundingClientRect(), alone);

    // Sites show a film's name only now and then. A new video must not get the last film's
    // subtitles, so until its name shows it has to be the same film as before, or go by the page's
    // name. That one counts only as long as the player hasn't gone astray, which is to say on to
    // something else by itself, such as the next episode.
    if (!ad && state.film && state.film.src !== src) {
      const { film } = state;
      const begun = !film.guess || film.at > 60; // and not just a trailer, or what else comes before a film
      // A name can show before its video is there, and files can be dropped before there is a name.
      if (!film.src || (!film.key && !begun)) film.src = src;
      else {
        last = film;
        // In the first moments it is only the player that opens, with the last video still in it.
        visit.astray ||= begun && now - visit.since > 3000;
        setFilm(null);
      }
    }
    const title = site.title(player);
    if (title) open(title);
    else if (!state.film?.key && !opening && !ad) {
      const page = site.page();
      if (!state.film && goesOn(last, length, now)) setFilm(Object.assign(last, { src }));
      else if (page && length && !visit.astray && !live.other && now - live.since > 2500) open({ title: page }, true);
    }

    const { film } = state;
    if (film && !ad && video.readyState) Object.assign(film, { src, clock, at: clock.film(video) });
    // Not over a trailer, which carries the film's name but is much shorter.
    live.show = !!film && !ad && (!film.length || !length || length > film.length * 0.6);

    if (!saved.greeted && !ad && now - live.since > 3000) {
      saved.greeted = true;
      library.keep({ greeted: true }).catch(() => {});
      if (!film?.subs.length) ui.toast('Drop a subtitle file here, or press O to choose one', 7000);
    }
  };

  let next = 0;
  const frame = (now) => {
    if (live) requestAnimationFrame(frame);
    else setTimeout(() => frame(performance.now()), 300); // nothing to draw: leave the page alone
    if (live && now < next) return draw();
    next = now + 60;
    follow(now);
    draw();
  };
  const draw = () => {
    if (!live) return;
    const { video, src, show } = live;
    const time = clock.film(video);
    // Not while the video is empty or loading, or is already another one than at the last look.
    const visible = show && state.on && video.readyState > 1 && video.currentSrc === src;
    const shown = ['first', 'second'].map((slot) => {
      const item = visible ? sub(slot) : null;
      const cues = track(item);
      return cues ? SIY.activeAt(cues, SIY.toFile(time, item.timing)) : [];
    });
    const sample = performance.now() < sampleUntil && !shown.flat().length;
    ui.cues('first', sample ? SAMPLE.first : shown[0]);
    ui.cues('second', sample && sub('second') ? SAMPLE.second : shown[1]);
    if (list) {
      const at = SIY.toFile(time, list.item.timing);
      ui.markLine(list.cues.findLastIndex((cue) => cue.start <= at));
    }
  };
  frame(performance.now());

  // In a tab behind others nothing is drawn, but an ad that begins or ends there must not go unnoticed.
  addEventListener('timeupdate', () => document.hidden && live && follow(performance.now()), true);
})();
