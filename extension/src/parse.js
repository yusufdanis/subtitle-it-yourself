// Reads the text of a subtitle file: SubRip (.srt), WebVTT (.vtt), SubStation (.ass, .ssa) and
// MicroDVD (.sub). It goes by the content, not by the file's ending.
//
// The result is a list of cues { start, end, top, lines, text }. `lines` is a list of lines, each a
// list of { t, i, b, u } pieces that are only ever shown as plain text, so nothing inside a
// downloaded file can run or load anything.
(() => {
  const SIY = (globalThis.SubtitleItYourself ??= {});

  // "1:02:03,4", "02:03.450" → seconds
  const seconds = (stamp) => {
    const [clock, fraction = '0'] = stamp.trim().split(/[.,]/);
    const whole = clock.split(':').reduce((sum, part) => sum * 60 + Number(part), 0);
    return whole + Number(`0.${fraction}`);
  };

  const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: '\u00a0', lrm: '\u200e', rlm: '\u200f' };
  const unescape = (text) =>
    text.replace(/&(?:#(\d{1,7})|#x([0-9a-f]{1,6})|([a-z]{2,4}));/gi, (all, dec, hex, name) => {
      if (name) return ENTITIES[name.toLowerCase()] ?? all;
      const code = dec ? Number(dec) : parseInt(hex, 16);
      return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : all;
    });

  // <i>, <b>, <u> and {\i1}, {\b1}, {\u1} are kept as styles, other tags are dropped. Only these names
  // make a tag; <Where are you?> is text. The patterns must not take long for odd files either, so no
  // two parts of one may match the same letters again and again.
  const TAG = new RegExp(
    [
      String.raw`< ?(\/?) ?(?:(?:font|v|lang)\b[^<>]*|(i|b|u|s|em|strong|c|span|ruby|rt|a|p|div)(?:\.[^\s<>]*)?(?:\s+[\w-]+\s*=[^<>]*|[\s/]*))>`,
      String.raw`<(?:\d+:)?\d\d:\d\d\.\d{3}>`, // WebVTT: when the next word is spoken
      String.raw`\{\\[^{}]*\}`, // SubStation
      String.raw`\{[ycfsph]:[^{}]*\}`, // MicroDVD
    ].join('|'),
    'gi',
  );
  const BREAK = /<br[\s/]*>/gi;

  const styled = (source) => {
    const raw = source.replace(BREAK, '\n');
    const on = { i: false, b: false, u: false };
    const lines = [[]];
    let top = false;
    const add = (text) => {
      unescape(text).split('\n').forEach((part, n) => {
        if (n) lines.push([]);
        if (part) lines.at(-1).push({ t: part, ...on });
      });
    };
    let from = 0;
    for (const m of raw.matchAll(TAG)) {
      add(raw.slice(from, m.index));
      from = m.index + m[0].length;
      if (m[2]) {
        const name = { em: 'i', strong: 'b' }[m[2].toLowerCase()] ?? m[2].toLowerCase();
        if (name in on) on[name] = !m[1];
      } else if (m[0].startsWith('{\\')) {
        for (const [, name, value] of m[0].matchAll(/\\([ibu])(\d+)/g)) on[name] = value !== '0';
        if (/\\an[789]/.test(m[0])) top = true;
        if (/\\r(?![a-z])/i.test(m[0])) on.i = on.b = on.u = false;
      } else if (/^\{y:/i.test(m[0])) {
        for (const name of m[0].slice(3).toLowerCase()) if (name in on) on[name] = true;
      }
    }
    add(raw.slice(from));
    return { lines, top };
  };

  const plain = (line) => line.map((piece) => piece.t).join('');

  // Trims a line as a whole, not each piece, so "<i>so</i> what" keeps its space.
  const trimmed = (line) => {
    const kept = line.map((piece) => ({ ...piece }));
    while (kept.length && !(kept[0].t = kept[0].t.trimStart())) kept.shift();
    while (kept.length && !(kept.at(-1).t = kept.at(-1).t.trimEnd())) kept.pop();
    return kept;
  };

  // Lines that subtitle sites add for themselves: their name anywhere, or a link in the first three
  // cues. At the end a film may show a link of its own, so there only a cue that is just a link goes.
  const SITE =
    /\b(?:yts(?:\.\w{2,3})?|yify|opensubtitles|osdb|addic7ed|subscene|podnapisi\.(?:net|eu)|subdl|titlovi\.com|turkcealtyazi|planetdp|altyazi\.org)\b/i;
  const LINK = /\bwww\.\S+|https?:\/\/\S+/i;
  const isAdvert = (text, n, count) => SITE.test(text) || (n < 3 ? LINK.test(text) : n >= count - 3 && !text.trim().replace(LINK, ''));

  // Sound notes, "(music)" or "[door slams]", give way to a \0. So it can be seen afterwards whether
  // their line has anything else in it, and the colon of "(Man): Hello" goes with them.
  const NOTE = /\([^()]*\)|（[^（）]*）|\[[^[\]]*\]/g;
  const markNotes = (raw) => raw.replace(NOTE, '\0').replace(NOTE, '\0'); // twice, for one inside another
  const withoutNotes = (line) => {
    const text = plain(line);
    if (!text.includes('\0')) return line;
    if (!/[\p{L}\p{N}?!…♪]|\.\./u.test(text)) return [];
    return line.map((piece, n) => ({ ...piece, t: (n ? piece.t : piece.t.replace(/^([-–—\s]*)\0:\s*/, '$1')).replace(/ ?\0/g, '') }));
  };

  const finish = (found, hideNotes) => {
    const cues = [];
    found.forEach(({ start, end, raw, top: placed }, n) => {
      if (!(end > start) || !Number.isFinite(end)) return;
      const { lines: all, top } = styled(hideNotes ? markNotes(raw) : raw);
      const lines = all.map((line) => trimmed(hideNotes ? withoutNotes(line) : line)).filter((line) => line.length);
      const text = lines.map(plain).join('\n');
      if (text && !isAdvert(text, n, found.length)) cues.push({ start, end, top: top || !!placed, lines, text });
    });
    cues.sort((a, b) => a.start - b.start);
    // Some files, .ass above all, hold the same words several times over each other for an effect.
    const open = new Map();
    return cues.filter((cue) => {
      const same = open.get(cue.text);
      if (same && cue.start < same.end) {
        same.end = Math.max(same.end, cue.end);
        return false;
      }
      open.set(cue.text, cue);
      return true;
    });
  };

  const STAMP = String.raw`(?:\d{1,3}:)?\d{1,2}:\d{1,2}(?:[.,]\d{1,3})?`;
  const TIMES = new RegExp(String.raw`^\s*(${STAMP})\s*-->\s*(${STAMP})`);

  // SubRip, and WebVTT, which is stricter: there an empty line ends a cue.
  const subrip = (text, strict) => {
    const rows = text.split('\n');
    const heads = [];
    rows.forEach((row, n) => {
      const m = row.includes('-->') && row.match(TIMES);
      if (!m) return;
      const line = row.slice(m[0].length).match(/\bline:(\d+)(?:\.\d+)?(%?)/); // WebVTT's place on screen
      const top = !!line && Number(line[1]) < (line[2] ? 40 : 5);
      heads.push({ n, start: seconds(m[1]), end: seconds(m[2]), top });
    });
    // A cue's number stands right before its times. Some files have an empty row after every row.
    const isNumber = (row = '') => /^\s*\d+\s*$/.test(row);
    const spaced = isNumber(rows[heads[0]?.n - 2]) && !rows[heads[0].n - 1].trim();
    return heads.map(({ n, start, end, top }, k) => {
      let body = rows.slice(n + 1, heads[k + 1]?.n ?? rows.length);
      if (strict) {
        const gap = body.findIndex((row) => !row.trim());
        if (gap >= 0) body = body.slice(0, gap);
      } else if (heads[k + 1]) {
        if (spaced) body.pop();
        if (isNumber(body.at(-1))) body.pop();
      }
      return { start, end, top, raw: body.join('\n').trim() };
    });
  };

  const substation = (text) => {
    const found = [];
    let columns = ['layer', 'start', 'end', 'style', 'name', 'marginl', 'marginr', 'marginv', 'effect', 'text'];
    let events = false;
    for (const row of text.split('\n')) {
      if (/^\s*\[/.test(row)) events = /^\s*\[events\]/i.test(row);
      if (!events) continue;
      const format = row.match(/^\s*format\s*:(.*)$/i);
      if (format) columns = format[1].split(',').map((name) => name.trim().toLowerCase());
      const line = row.match(/^\s*dialogue\s*:(.*)$/i);
      if (!line) continue;
      const parts = line[1].split(',');
      const fields = parts.slice(0, columns.length - 1);
      fields.push(parts.slice(columns.length - 1).join(',')); // the text itself may hold commas
      const get = (name) => (fields[columns.indexOf(name)] ?? '').trim();
      const text = get('text');
      if (/\\p[1-9]/.test(text)) continue; // a drawing, not words
      // In braces, everything before the first backslash is a note of the file's makers.
      const raw = text.replace(/\{[^{}]*\}|\\[nNh]/g, (part) => {
        if (part[0] === '\\') return part === '\\h' ? ' ' : '\n';
        const from = part.indexOf('\\');
        return from < 0 ? '' : `{${part.slice(from)}`;
      });
      found.push({ start: seconds(get('start')), end: seconds(get('end')), raw });
    }
    return found;
  };

  // MicroDVD counts frames. The first line may say how many there are in a second: "25.000", "25 fps",
  // "movie info: XVID 640x272 25.0fps 699.2 MB".
  const microdvd = (text) => {
    let fps = 23.976;
    const found = [];
    for (const m of text.matchAll(/^[ \t]*\{(\d+)\}\{(\d*)\}(.*)$/gm)) {
      const rate = !found.length && m[1] === m[2] && Number(m[3].trim().match(/\b(\d{1,3}(?:[.,]\d{1,5})?) ?(?:fps|$)/i)?.[1].replace(',', '.'));
      if (rate > 10 && rate < 121) {
        fps = rate;
        continue;
      }
      const start = Number(m[1]) / fps;
      found.push({ start, end: m[2] ? Number(m[2]) / fps : start + 4, raw: m[3].replaceAll('|', '\n') });
    }
    return found;
  };

  const cuesOf = (text) => {
    if (/^\s*WEBVTT/.test(text)) {
      const found = subrip(text, true);
      return found.some(({ raw }) => raw) ? found : subrip(text, false);
    }
    if (/^[ \t]*\[events\]/im.test(text) && /^[ \t]*dialogue[ \t]*:/im.test(text)) return substation(text);
    if (/^[ \t]*\{\d+\}\{\d*\}/m.test(text) && !text.includes('-->')) return microdvd(text);
    return subrip(text, false);
  };

  // hideNotes leaves out sound notes like "(music)" or "[door slams]".
  SIY.parse = (source, { hideNotes = false } = {}) =>
    finish(cuesOf(source.replace(/^\ufeff/, '').replace(/\r\r\n|\r\n?/g, '\n')), hideNotes);
})();
