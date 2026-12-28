// What is remembered, all of it on this computer in the extension's own storage:
//   on, shortcuts, look, greeted   the settings, the same for every film
//   film:<name>                    which files belong to a film, which are shown, and their timing
//   file:<id>                      the files themselves, as base64
// The files are kept as they came, so their encoding can still be changed later.
(() => {
  const SIY = (globalThis.SubtitleItYourself ??= {});

  SIY.LOOK = {
    size: 100, // %
    height: 0, // % of the picture, above the usual place
    color: '#ffffff',
    color2: '#ffe08a',
    box: 0, // % black behind the text
    edge: 'outline',
    font: 'sans',
    bold: false,
    hideNotes: false,
  };

  // After the extension is updated, a page that was already open keeps running the old copy, which
  // can't reach the storage any more. It still shows subtitles, but saving fails.
  const gone = () => !globalThis.chrome?.runtime?.id;
  const area = () => {
    if (gone()) throw new Error('The extension was updated');
    return chrome.storage.local;
  };
  const get = async (keys) => (gone() ? {} : area().get(keys));

  // One after the other, so that an older state never overwrites a newer one
  let turn = Promise.resolve();
  const inTurn = (run) => (turn = turn.catch(() => {}).then(run));

  const toBase64 = (bytes) => {
    let text = '';
    for (let n = 0; n < bytes.length; n += 0x8000) text += String.fromCharCode(...bytes.subarray(n, n + 0x8000));
    return btoa(text);
  };
  const fromBase64 = (text) => Uint8Array.from(atob(text), (letter) => letter.charCodeAt(0));

  const files = new Map(); // id → bytes, for the films seen on this page

  const SETTINGS = ['on', 'shortcuts', 'look', 'greeted'];

  const tidy = (text) => text.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();

  SIY.library = {
    gone,

    settings: () => get(SETTINGS),
    keep: async (settings) => area().set(settings),

    key: ({ title, episode }) => `film:${tidy(title)}${episode ? ` | ${tidy(episode)}` : ''}`,

    // What is known about a film, or null. Its files are ready to use afterwards.
    async film(key) {
      const film = (await get(key))[key];
      if (!film) return null;
      const wanted = film.subs.filter(({ id }) => !files.has(id)).map(({ id }) => `file:${id}`);
      for (const [name, { data }] of Object.entries(wanted.length ? await get(wanted) : {})) {
        files.set(name.slice('file:'.length), fromBase64(data));
      }
      return { ...film, key, subs: film.subs.filter(({ id }) => files.has(id)) };
    },

    // guess: the name is only the page's, which the episodes of a series share.
    save: (film) =>
      inTurn(async () => {
        if (!film.key) return; // no name yet
        // Asked every time, because everything may have been deleted in the meantime.
        const there = new Set(await area().getKeys());
        const { key, name, guess, length, subs, first, second } = film;
        if (!subs.length) return area().remove(key);
        const items = { [key]: { name, guess, length, subs, first, second } };
        for (const { id, name: file } of subs) {
          if (!there.has(`file:${id}`)) items[`file:${id}`] = { name: file, data: toBase64(files.get(id)) };
        }
        await area().set(items);
      }),

    // Forgets a film, but not its files: another one may be using them.
    drop: async (key) => area().remove(key),

    bytes: (id) => files.get(id),

    // A new file. The same one added twice counts once, whatever it is called.
    async add(name, bytes) {
      const hash = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
      const id = [...hash.subarray(0, 8)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
      files.set(id, bytes);
      return { id, name, language: SIY.languageOf(name), encoding: 'auto', timing: SIY.newTiming() };
    },

    // Deletes a file that no film uses any more.
    async clean(id) {
      const films = (await area().getKeys()).filter((key) => key.startsWith('film:'));
      if (Object.values(await get(films)).some(({ subs }) => subs.some((sub) => sub.id === id))) return;
      await area().remove(`file:${id}`);
    },

    // Tells about every change, also from other tabs and the popup: settings that have a new value, and
    // films that were deleted.
    watch(settings, deleted) {
      globalThis.chrome?.storage?.local.onChanged.addListener((changes) => {
        const now = {};
        for (const [key, { newValue }] of Object.entries(changes)) {
          if (SETTINGS.includes(key) && newValue !== undefined) now[key] = newValue;
          else if (key.startsWith('film:') && !newValue) deleted(key);
        }
        if (Object.keys(now).length) settings(now);
      });
    },
  };
})();
