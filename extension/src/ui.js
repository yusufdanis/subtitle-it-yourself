// What is on screen: the subtitles, the button in the player's bar, and the settings panel.
// It only draws, and reports clicks through `actions`; main.js decides what happens.
(() => {
  const SIY = (globalThis.SubtitleItYourself ??= {});
  const { el, icon, row, select, slider, toggle, choice, swatches } = SIY.widgets;

  const NAME = 'Subtitle It Yourself';

  const none = (delay) => Math.abs(delay) < 0.05;
  const early = (delay) => (delay > 0 ? 'later' : 'earlier');
  const signed = (delay) => `${none(delay) ? '' : delay > 0 ? '+' : '−'}${Math.abs(delay).toFixed(1)} s`;

  SIY.describe = ({ delay, speed }) => {
    const shift = none(delay) ? 'On time' : `${Math.abs(delay).toFixed(1)} s ${early(delay)}`;
    const known = SIY.SPEEDS.find(([, k]) => Math.abs(k - speed) < 1e-6);
    return speed === 1 ? shift : `${shift}, ${known ? known[0].toLowerCase() : `speed ${(speed * 100).toFixed(2)} %`}`;
  };

  // 3725.4 → "1:02:05"
  const stamp = (time) => {
    const t = Math.max(0, Math.floor(time));
    const two = (n) => String(n).padStart(2, '0');
    return `${Math.floor(t / 3600)}:${two(Math.floor(t / 60) % 60)}:${two(t % 60)}`;
  };

  // The language if the file's name tells it, and the file's name if not, or if there are several.
  const label = ({ language, name }, subs) =>
    !language ? name : subs.filter((sub) => sub.language === language).length > 1 ? `${language}: ${name}` : language;

  SIY.newUi = (actions) => {
    const host = document.createElement('subtitle-it-yourself');
    host.style.cssText = 'position: absolute; inset: 0; z-index: 2147483000; display: block; pointer-events: none;';
    const shadow = host.attachShadow({ mode: 'closed' }); // the site must not read which files somebody uses
    const sheet = new CSSStyleSheet();
    sheet.replaceSync(SIY.CSS);
    shadow.adoptedStyleSheets = [sheet];

    // Clicks and keys in the panel are ours: the player must not pause or seek because of them.
    for (const type of ['click', 'dblclick', 'mousedown', 'mouseup', 'pointerdown', 'pointerup', 'touchstart', 'touchend', 'wheel', 'contextmenu', 'keydown', 'keyup', 'keypress']) {
      host.addEventListener(type, (event) => event.stopPropagation());
    }

    // ---- the subtitles, at the bottom or, when the file says so, at the top
    const place = (name) => {
      const slots = { first: el('div', { class: 'first' }), second: el('div', { class: 'second' }) };
      return { node: el('div', { class: `cues ${name}` }, slots.first, slots.second), slots };
    };
    const bottom = place('bottom');
    const top = place('top');
    const drawn = { first: [], second: [] };

    const words = ({ t, i, b, u }) => {
      let node = document.createTextNode(t);
      for (const [on, tag] of [[i, 'i'], [b, 'b'], [u, 'u']]) if (on) node = el(tag, {}, node);
      return node;
    };
    const block = (cue) =>
      el('div', { class: 'cue' }, ...cue.lines.map((line) => el('div', { dir: 'auto' }, el('span', { class: 'line' }, ...line.map(words)))));

    // ---- the panel: which files
    const power = toggle('Show subtitles', () => actions.toggle());
    const filmName = el('span', { class: 'film' });
    const first = select('Subtitle', (value) => actions.choose('first', value));
    const second = select('Second line', (value) => actions.choose('second', value));
    const secondRow = row('Second line', second);
    const file = el('input', { type: 'file', multiple: '', accept: '.srt,.vtt,.ass,.ssa,.sub,.txt', hidden: '' });
    file.addEventListener('change', () => {
      const files = [...file.files];
      file.value = '';
      if (files.length) actions.add(files);
    });
    const add = el('button', { class: 'act wide', onclick: () => file.click() });
    const empty = el('p', { class: 'hint' }, 'Or drop a .srt, .vtt or .ass file on the picture. It is remembered for this film, on this computer only.');
    const files = el('section', {}, row('Subtitle', first), secondRow, add, empty, file);

    // ---- when they show
    const target = choice('Applies to', [['both', 'Both'], ['first', 'First'], ['second', 'Second']], (value) => actions.target(value));
    const targetRow = row('Applies to', target);
    const delay = el('output');
    const step = (by) =>
      el('button', { class: 'step', 'aria-label': `${Math.abs(by)} seconds ${early(by)}`, onclick: () => actions.nudge(by) }, `${by < 0 ? '−' : '+'}${Math.abs(by)}`);
    const steps = el('span', { class: 'steps' }, step(-0.5), step(-0.1), delay, step(0.1), step(0.5));
    const timingHint = el('p', { class: 'hint' });
    const match = el('button', { class: 'act wide gap', onclick: () => actions.lines(true) }, 'Match by a line you hear…');
    const speed = select('Speed', (value) => actions.speed(Number(value)));
    const timing = el('section', {}, targetRow, row('Timing', steps), timingHint, match, row('Speed', speed));

    // ---- how they look
    const look = (name) => (value) => actions.look({ [name]: value });
    const size = slider('Size', 50, 220, 5, look('size'));
    const height = slider('Height on screen', 0, 100, 1, look('height'));
    const color = swatches('Colour', look('color'));
    const color2 = swatches('Second line colour', look('color2'));
    const color2Row = row('Second colour', color2);
    const back = slider('Background', 0, 100, 5, look('box'));
    const edge = select('Edge', look('edge'));
    const font = select('Font', look('font'));
    const bold = toggle('Bold', look('bold'));
    const notes = toggle('Hide sound notes', look('hideNotes'));
    const looks = el(
      'section',
      {},
      row('Size', size),
      row('Height', height),
      row('Colour', color),
      color2Row,
      row('Background', back),
      row('Edge', edge),
      row('Font', font),
      row('Bold', bold),
      row('Hide notes like (music)', notes),
      el('button', { class: 'act plain wide', onclick: () => actions.look({ ...SIY.LOOK }) }, 'Reset the look'),
    );

    // ---- the file itself
    const encoding = select('Letters', (value) => actions.encoding(value));
    const remove = el('button', { class: 'act plain wide', onclick: () => actions.remove() });
    const fileBox = el('section', {}, row('Letters look wrong?', encoding), remove);

    // ---- the keys
    const shortcuts = toggle('Keyboard shortcuts', () => actions.shortcuts());
    const keys = el('p', { class: 'keys' });
    for (const [names, what] of [[['V'], 'on / off'], [['G', 'H'], 'earlier / later'], [['−', '+'], 'size'], [['O'], 'this panel']]) {
      keys.append(el('span', {}, ...names.flatMap((name) => [el('kbd', {}, name), ' ']), what));
    }
    const keyBox = el('section', {}, row('Keyboard shortcuts', shortcuts), keys);

    const closer = () => el('button', { class: 'round', 'aria-label': 'Close', onclick: () => actions.panel(false) }, icon('M6 6l12 12M18 6L6 18'));
    const settings = el(
      'div',
      { class: 'page' },
      el('div', { class: 'head' }, el('h2', {}, NAME, filmName), power, closer()),
      el('div', { class: 'scroll' }, files, timing, looks, fileBox, keyBox),
    );

    // ---- the list for matching by a line
    const list = el('div', { class: 'lines' });
    const lines = el(
      'div',
      { class: 'page', hidden: '' },
      el(
        'div',
        { class: 'head' },
        el('button', { class: 'round', 'aria-label': 'Back', onclick: () => actions.lines(false) }, icon('M15 5l-7 7 7 7')),
        el('h2', {}, 'Match by a line'),
        closer(),
      ),
      el('p', { class: 'tell' }, 'Click the line at the moment you hear it. If they drift apart later in the film, do it once more there and the speed is fixed too.'),
      list,
    );
    let marked = null;

    const panel = el('div', { class: 'panel', role: 'dialog', 'aria-label': 'Subtitle settings', hidden: '' }, settings, lines);

    // Players listen to the keyboard only while the focus is inside them. So buttons here never take
    // the focus, and menus and sliders give it back after a click. They keep it for somebody who goes
    // through the panel with the Tab key.
    let tabbing = false;
    addEventListener('keydown', ({ key }) => (tabbing ||= key === 'Tab'), true);
    addEventListener('pointerdown', () => (tabbing = false), true);
    const release = () => {
      shadow.activeElement?.blur();
      const player = host.parentElement;
      if (player && !player.contains(document.activeElement)) player.focus({ preventScroll: true });
    };
    panel.addEventListener('change', () => tabbing || release());
    panel.addEventListener('click', ({ target: node }) => node.type === 'range' && !tabbing && release());

    // ---- the button in the player's bar, messages, the area for dropping a file
    const open = el(
      'button',
      { class: 'open', 'aria-label': NAME, 'aria-expanded': 'false', hidden: '', onclick: () => actions.panel() },
      icon('M5.5 5h13A2.5 2.5 0 0 1 21 7.5v9a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 16.5v-9A2.5 2.5 0 0 1 5.5 5z', 'M7 11h2M12.5 11H17M7 15h5M15.5 15H17'),
    );
    const toast = el('div', { class: 'toast', role: 'status' });
    let toastTimer = 0;
    const drop = el('div', { class: 'drop', hidden: '' }, 'Drop your subtitle file here');
    const stage = el('div', { class: 'stage' }, bottom.node, top.node, toast, drop, open, panel);
    stage.addEventListener('mousedown', (event) => event.target.closest('select, input') || event.preventDefault());
    shadow.append(stage);

    const ui = {
      host,

      cues(slot, active) {
        const old = drawn[slot];
        if (old.length === active.length && old.every((cue, n) => cue === active[n])) return;
        drawn[slot] = active;
        bottom.slots[slot].replaceChildren(...active.filter((cue) => !cue.top).map(block));
        top.slots[slot].replaceChildren(...active.filter((cue) => cue.top).map(block));
      },

      toast(text, time = 1700) {
        toast.textContent = text;
        toast.classList.add('on');
        clearTimeout(toastTimer);
        toastTimer = setTimeout(() => toast.classList.remove('on'), time);
      },

      drop: (on) => (drop.hidden = !on),

      get panelOpen() {
        return !panel.hidden;
      },
      get linesOpen() {
        return !lines.hidden;
      },
      panel(on) {
        if (!on && shadow.activeElement) release();
        if (on) toast.classList.remove('on');
        panel.hidden = !on;
        open.setAttribute('aria-expanded', String(on));
        if (!on) ui.lines(null);
      },

      // Has a menu or a slider in the panel the focus?
      get focused() {
        return !!shadow.activeElement?.matches('select, input');
      },
      // And is this key for it? After a click the focus is only still there when nothing was changed, for
      // example in a menu that was closed again. Then it goes back now, and the key is for the player.
      takes(key) {
        if (tabbing) return shadow.activeElement.type === 'range' ? /^(?:Arrow|Page|Home|End|Tab)/.test(key) : key !== 'Escape';
        release();
        return false;
      },

      // controls: where the site's buttons are right now, or null while they are hidden. Ours sits
      // left of them and comes and goes with them. alone: show it although there are none.
      place(controls, area, alone) {
        open.hidden = !(controls || alone || ui.panelOpen || open.matches(':hover'));
        open.style.setProperty('--fade', controls?.fade ?? 1);
        const { style } = stage;
        if (controls) {
          const { left, top: y, width, height } = controls.button;
          Object.assign(open.style, { left: `${left - area.left - width}px`, top: `${y - area.top}px`, width: `${width}px`, height: `${height}px` });
          style.setProperty('--under', `${y - area.top + height + 8}px`);
        }
        // The text keeps clear of the site's bars at the top and at the bottom.
        style.setProperty('--clear', controls ? 'var(--under)' : '0px');
        style.setProperty('--lift', controls?.clear ? `${area.bottom - controls.clear + 14}px` : '0px');
      },

      look(value) {
        const [, stroke, shade] = SIY.EDGES[value.edge] ?? SIY.EDGES.outline;
        const looks = {
          '--size': value.size,
          '--height': value.height,
          '--color': value.color,
          '--color2': value.color2,
          '--box': value.box / 100,
          '--stroke': stroke,
          '--shadow': shade,
          '--font': (SIY.FONTS[value.font] ?? SIY.FONTS.sans)[1],
          '--weight': value.bold ? 700 : 500,
        };
        for (const [name, v] of Object.entries(looks)) stage.style.setProperty(name, v);
      },

      // item: the subtitle that the timing, the encoding and removing are about
      update({ on, shortcuts: keysOn, look: now, target: aim, film, item }) {
        const subs = film?.subs ?? [];
        const [one, two] = [film?.first, film?.second];
        power.show(on);
        open.classList.toggle('off', !on || !one);
        open.title = keysOn ? `${NAME} (O)` : NAME;
        filmName.textContent = filmName.title = film?.name ?? '';

        const options = subs.map((sub) => [sub.id, label(sub, subs)]);
        first.fill([['', subs.length ? 'None' : 'No file yet'], ...options], one ?? '');
        second.fill([['', 'None'], ...options], two ?? '');
        secondRow.hidden = subs.length < 2;
        add.textContent = subs.length ? 'Add another file…' : 'Choose a subtitle file…';
        add.classList.toggle('main', !subs.length);
        empty.hidden = subs.length > 0;

        timing.hidden = fileBox.hidden = !item;
        if (item) {
          const { delay: by, speed: rate } = item.timing;
          targetRow.hidden = !(one && two);
          target.show(aim);
          delay.textContent = signed(by);
          timingHint.textContent = none(by) ? '' : `Subtitles come ${Math.abs(by).toFixed(1)} s ${early(by)} than in the file.`;
          const speeds = SIY.SPEEDS.map(([name, k]) => [String(k), name]);
          if (!SIY.SPEEDS.some(([, k]) => k === rate)) speeds.push([String(rate), `Matched (${(rate * 100).toFixed(2)} %)`]);
          speed.fill(speeds, String(rate));
          encoding.fill(SIY.ENCODINGS, item.encoding);
          remove.textContent = `Remove “${label(item, subs)}”`;
        }

        size.show(now.size);
        height.show(now.height);
        color.show(now.color);
        color2.show(now.color2);
        color2Row.hidden = !two;
        back.show(now.box);
        edge.fill(Object.entries(SIY.EDGES).map(([key, [name]]) => [key, name]), now.edge);
        font.fill(Object.entries(SIY.FONTS).map(([key, [name]]) => [key, name]), now.font);
        bold.show(now.bold);
        notes.show(now.hideNotes);
        ui.look(now);

        shortcuts.show(keysOn);
        keys.hidden = !keysOn;
      },

      // The list for matching: cues with their place in the film, or null to go back to the settings.
      lines(items) {
        lines.hidden = !items;
        settings.hidden = !!items;
        marked = null;
        list.replaceChildren(
          ...(items ?? []).map(({ cue, time }) =>
            el('button', { onclick: () => actions.match(cue) }, el('time', {}, stamp(time)), el('span', { dir: 'auto' }, cue.text)),
          ),
        );
      },
      markLine(at) {
        const node = list.children[at] ?? null;
        if (node === marked) return;
        marked?.classList.remove('now');
        node?.classList.add('now');
        // Follow the film, but not while the person is looking around in the list.
        if (node && (!marked || !list.matches(':hover'))) node.scrollIntoView({ block: 'center' });
        marked = node;
      },
    };
    return ui;
  };
})();
