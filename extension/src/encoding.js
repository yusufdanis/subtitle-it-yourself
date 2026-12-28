// Turns the bytes of a subtitle file into text. Many older files are not in Unicode and don't say
// which encoding they use, so it has to be recognised by the letters that come out.
(() => {
  const SIY = (globalThis.SubtitleItYourself ??= {});

  SIY.ENCODINGS = [
    ['auto', 'Automatic'],
    ['utf-8', 'Unicode (UTF-8)'],
    ['windows-1252', 'Western European'],
    ['windows-1250', 'Central European'],
    ['windows-1257', 'Baltic'],
    ['windows-1254', 'Turkish'],
    ['windows-1251', 'Cyrillic'],
    ['windows-1253', 'Greek'],
    ['windows-1255', 'Hebrew'],
    ['windows-1256', 'Arabic, Persian'],
    ['windows-874', 'Thai'],
    ['windows-1258', 'Vietnamese'],
    ['shift_jis', 'Japanese'],
    ['euc-kr', 'Korean'],
    ['gb18030', 'Chinese (simplified)'],
    ['big5', 'Chinese (traditional)'],
  ];

  // Latin alphabets: each language's letters outside ASCII, the commonest first. When a text fits
  // several languages about as well, the first of them counts.
  const ACCENTS = [
    ['windows-1252', 'éàèêçùôûîâœëïüæ'], // French
    ['windows-1252', 'éáí¿óñ¡úü'], // Spanish
    ['windows-1252', 'üäöß'], // German
    ['windows-1252', 'ãéáêçóíõúâàôü'], // Portuguese
    ['windows-1252', 'èàòéùìíóú'], // Italian
    ['windows-1252', 'äöåéüà'], // Swedish, Finnish
    ['windows-1252', 'åøæéòôêó'], // Danish, Norwegian
    ['windows-1252', 'éëïèöüêáóíúàç'], // Dutch
    ['windows-1252', 'àéèóíòúçïü'], // Catalan
    ['windows-1252', 'ëç'], // Albanian
    ['windows-1252', 'áðíþéóæöúý'], // Icelandic
    ['windows-1254', 'ıişüğçöâîû'], // Turkish. In lower case, İ begins with an i.
    ['windows-1250', 'łęążóśćńź'], // Polish
    ['windows-1250', 'ăţşîâ'], // Romanian
    ['windows-1250', 'íáéěřšžýčůúťóňď'], // Czech
    ['windows-1250', 'éáöóőüíúű'], // Hungarian
    ['windows-1250', 'čšžćđ'], // Croatian, Bosnian, Serbian, Slovenian
    ['windows-1250', 'áíčéžýšúľťôňďäóĺŕ'], // Slovak
    ['windows-1257', 'äõüöš'], // Estonian
    ['windows-1257', 'āīēšūņļžķģč'], // Latvian
    ['windows-1257', 'ėįšųžūąčę'], // Lithuanian
    ['windows-1258', '\u0323\u0301\u0300đôàáưêơâ\u0309óă\u0303úíéùè'], // Vietnamese, with some of its accents as letters of their own
  ];

  // Other alphabets: their commonest letters, and how much of a text these make up. In Chinese,
  // Japanese and Korean it's the characters in everyday use. They have two bytes each: one between
  // the first two numbers here, and one from the third number on.
  const OTHERS = [
    ['windows-1251', 0.65, 'оеаинтсрвл'], // Cyrillic
    ['windows-1253', 0.65, 'αοιετσνηυρς'], // Greek
    ['windows-1255', 0.65, 'יוהלאתרבשמ'], // Hebrew
    ['windows-1256', 0.65, 'اليمنورتبهد'], // Arabic, Persian
    ['windows-874', 0.75, 'านรอกเงมยวล่้ัสทดคติีป'], // Thai
    ['euc-kr', 0.95, [0xb0, 0xc8, 0xa1]],
    ['gb18030', 0.95, [0xb0, 0xd7, 0xa1]],
    ['big5', 0.95, [0xa4, 0xc6, 0x40]],
    ['shift_jis', 0.6, [0x82, 0x83, 0x40]], // only the kana, which every sentence has
  ];

  // The bytes of … ‘ ’ “ ” – — « » and the fixed space, which say nothing about the language
  const MARKS = new Set([0x85, 0x91, 0x92, 0x93, 0x94, 0x96, 0x97, 0xa0, 0xab, 0xbb]);

  const read = (bytes, encoding) => new TextDecoder(encoding).decode(bytes);
  const isMark = (letter) => letter !== '\ufffd' && /[\p{P}\p{S}\p{Z}]/u.test(letter);

  const everyday = (encoding, [first, last, second]) => {
    const bytes = [];
    for (let a = first; a <= last; a++) for (let b = second; b < 0xff; b++) bytes.push(a, b, 0x20);
    return read(Uint8Array.from(bytes), encoding).replace(/[\0-\x7f\ufffd]/g, '');
  };

  // 1 when these letters are as common in a text as they usually are, 0 when it has none of them
  const fit = (text, usual, letters) => {
    const known = new Set(letters);
    let all = 0;
    let found = 0;
    for (const letter of text.toLowerCase()) {
      if (letter < '\x80' || isMark(letter)) continue;
      all++;
      if (known.has(letter)) found++;
    }
    return all ? Math.min(1, found / all / usual) : 0;
  };

  // How likely is this letter in a language? Each one in the list somewhat less than the one before.
  const chance = (letter, letters) => {
    const place = letters.indexOf(letter);
    if (place >= 0) return 0.25 * 0.75 ** place;
    return isMark(letter) ? 0.01 : 0.0005;
  };

  // The row with the highest value: [value, encoding]
  const best = (rows, value) => rows.map((row, n) => [value(row, n), row[0]]).reduce((a, b) => (b[0] > a[0] ? b : a));

  const recognise = (bytes) => {
    if (bytes[0] === 0xff && bytes[1] === 0xfe) return 'utf-16le';
    if (bytes[0] === 0xfe && bytes[1] === 0xff) return 'utf-16be';
    // UTF-16 without its mark: the times alone put a zero in every other byte.
    const zeros = [0, 0];
    bytes.forEach((byte, n) => byte || zeros[n % 2]++);
    if (Math.max(...zeros) > bytes.length / 10) return zeros[1] > zeros[0] ? 'utf-16le' : 'utf-16be';

    // A stray broken byte doesn't make a Unicode file something else.
    const unicode = read(bytes, 'utf-8');
    const broken = unicode.split('\ufffd').length - 1;
    if (!broken || broken < unicode.replace(/[\0-\x7f]/g, '').length / 20) return 'utf-8';

    // From the first byte outside ASCII on, a hundred thousand say enough.
    const from = bytes.findIndex((byte) => byte > 127);
    const part = bytes.subarray(from, from + 1e5);

    // Accents stand among ASCII letters, the letters of other alphabets beside each other.
    const letter = (byte) => byte > 127 && !MARKS.has(byte);
    const counts = new Array(256).fill(0);
    let all = 0;
    let beside = 0;
    part.forEach((byte, n) => {
      counts[byte]++;
      if (!letter(byte)) return;
      all++;
      if (letter(part[n - 1]) || letter(part[n + 1])) beside++;
    });
    if (all > 3 && beside > all * 0.7) {
      const [value, encoding] = best(OTHERS, ([name, usual, letters]) =>
        fit(read(part, name), usual, Array.isArray(letters) ? everyday(name, letters) : letters));
      if (value > 0.7) return encoding;
    }

    const high = Uint8Array.from({ length: 128 }, (_, n) => n + 128);
    const likely = ([encoding, letters], n) =>
      [...read(high, encoding)].reduce((sum, accent, k) => sum + counts[k + 128] * Math.log(chance(accent.toLowerCase()[0], letters)), -0.15 * n);
    return best(ACCENTS, likely)[1];
  };

  SIY.decode = (bytes, encoding = 'auto') => {
    const name = encoding === 'auto' ? recognise(bytes) : encoding;
    const text = read(bytes, name);
    return name === 'windows-1258' ? text.normalize() : text; // ê and its tone become one letter
  };
})();
