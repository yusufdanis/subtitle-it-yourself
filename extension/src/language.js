// The language of a subtitle file, going by its name: "Film.2019.tr.srt", "Film.pt-BR.forced.srt",
// "Film.English.srt". It only labels the files in the menus.
(() => {
  const SIY = (globalThis.SubtitleItYourself ??= {});

  const CODES = new Set(
    ('en tr de fr es it pt nl pl ru uk ar fa he el hu ro cs sk sl hr sr bs bg mk sq sv da no nb nn fi is et lv lt ' +
      'ka hy az kk uz ku ur hi bn ta te ml mr pa th vi id ms tl ja ko zh ca eu gl ga cy af sw mn km lo my ne si').split(' '),
  );
  // Codes that are not in the language standard, or are a country's.
  const ALSO = {
    gr: 'el', cz: 'cs', dk: 'da', se: 'sv', ua: 'uk', jp: 'ja', kr: 'ko', cn: 'zh', vn: 'vi',
    br: 'pt-BR', pob: 'pt-BR', chs: 'zh-Hans', cht: 'zh-Hant',
  };

  const english = new Intl.DisplayNames(['en'], { type: 'language' });
  const plain = (word) => word.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

  // "turkish" and "turkce", "german" and "deutsch" → code
  const names = new Map();
  for (const code of CODES) {
    for (const list of [english, new Intl.DisplayNames([code], { type: 'language' })]) names.set(plain(list.of(code)), code);
  }

  // Written small or in capitals, not like a word of the title ("Let.Me.In.srt" is not Indonesian).
  const codeOf = (word = '') => {
    if (!/^(?:[a-z]{2,3}|[A-Z]{2,3})$/.test(word)) return '';
    const code = ALSO[word.toLowerCase()] ?? Intl.getCanonicalLocales(word)[0];
    return CODES.has(code.split('-')[0]) ? code : '';
  };

  SIY.languageOf = (file) => {
    // Words, with whatever stands between them in every second place
    const parts = file.replace(/\.[a-z0-9]{2,4}$/i, '').split(/([^\p{L}\p{N}]+)/u);
    let last = parts.length - 1;
    while (last > 0 && /^(?:|hi|sdh|cc|forced|full|default|\d+)$/i.test(parts[last])) last -= 2;
    // A code counts only at the end and not after a space ("Dr. No").
    if (!/\s$/.test(parts[last - 1] ?? '')) {
      const word = parts[last];
      const before = /^[-_]$/.test(parts[last - 1]) ? codeOf(parts[last - 2]) : '';
      if (before && !before.includes('-') && /^(?:[A-Z]{2}|br|cn|tw|hk|mx|hans|hant)$/i.test(word) && !CODES.has(word)) {
        return english.of(`${before}-${word}`);
      }
      const code = codeOf(word);
      if (code) return english.of(code);
    }
    const word = parts.slice(-13).findLast((part) => names.has(plain(part)));
    if (word) return english.of(names.get(plain(word)));
    return /[._-]hi$/.test(file.replace(/\.[a-z0-9]{2,4}$/i, '')) ? 'Hindi' : '';
  };
})();
