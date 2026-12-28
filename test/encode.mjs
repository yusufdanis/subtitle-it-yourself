// Writes text in an old encoding, by turning the browser's decoder around.
const tables = new Map();

const table = (encoding) => {
  const letters = new Map();
  const learn = (...bytes) => {
    const text = new TextDecoder(encoding).decode(Uint8Array.from(bytes));
    if ([...text].length === 1 && text !== '\ufffd' && !letters.has(text)) letters.set(text, bytes);
  };
  for (let a = 0; a < 256; a++) learn(a);
  if (/^(?:shift_jis|euc-kr|gb18030|big5)$/.test(encoding)) {
    for (let a = 0x81; a < 0xff; a++) for (let b = 0x40; b < 0xff; b++) learn(a, b);
  }
  return letters;
};

export const encode = (text, encoding) => {
  if (!tables.has(encoding)) tables.set(encoding, table(encoding));
  // The Vietnamese one has ê, but not ế: a tone is written behind its letter.
  const letters = encoding !== 'windows-1258' ? text : text.normalize('NFD')
    .replace(/(\u0323)([\u0302\u0306])/g, '$2$1')
    .replace(/[aeou][\u0302\u0306\u031b]/gi, (letter) => letter.normalize());
  return Uint8Array.from([...letters].flatMap((letter) => {
    const bytes = tables.get(encoding).get(letter);
    if (!bytes) throw new Error(`${letter} does not exist in ${encoding}`);
    return bytes;
  }));
};
