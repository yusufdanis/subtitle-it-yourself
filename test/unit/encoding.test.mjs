import test from 'node:test';
import assert from 'node:assert/strict';
import { encode } from '../encode.mjs';
import { samples } from '../samples.mjs';
import '../../extension/src/encoding.js';

const { decode, ENCODINGS } = globalThis.SubtitleItYourself;
const file = (text) => `1\r\n00:00:01,000 --> 00:00:04,000\r\n${text}\r\n`;

for (const [language, [encoding, text]] of Object.entries(samples)) {
  test(`${language} is recognised in ${encoding} and in Unicode`, () => {
    assert.equal(decode(encode(file(text), encoding)), file(text));
    assert.equal(decode(new TextEncoder().encode(file(text))), file(text));
  });
}

test('UTF-16, with and without its mark', () => {
  const text = file('Приве́т, señor. 你好');
  const little = new Uint8Array(new Uint16Array([...text].map((c) => c.charCodeAt(0))).buffer);
  const big = little.map((_, n) => little[n ^ 1]);
  assert.equal(decode(Uint8Array.of(0xff, 0xfe, ...little)), text);
  assert.equal(decode(Uint8Array.of(0xfe, 0xff, ...big)), text);
  assert.equal(decode(little), text);
  assert.equal(decode(big), text);
});

test('one broken byte does not make a Unicode file something else', () => {
  const bytes = new TextEncoder().encode(file(samples.Turkish[1]));
  assert.ok(decode(Uint8Array.of(...bytes, 0xff)).includes('Işığı söndür'));
});

test('a long English file with one accent near the end', () => {
  const text = file('Nothing but plain letters here. '.repeat(8000) + 'And then a café.');
  assert.equal(decode(encode(text, 'windows-1252')), text);
  assert.equal(decode(new TextEncoder().encode(text)), text);
});

test('plain English with curly quotes', () => {
  assert.equal(decode(Uint8Array.of(0x49, 0x74, 0x92, 0x73, 0x20, 0x6f, 0x6b, 0x85)), 'It’s ok…');
});

// A foreign name or two in a film must not turn the whole file into another alphabet.
const FOREIGN = {
  German: 'áàâçèéêëíñóôøåšž', French: 'äöüßñóíáåøšž', Spanish: 'äöüßçèàâêôåøšž', Italian: 'äöüßçñáêâôåøšž', Portuguese: 'äößñèîåøšž',
  Swedish: 'áàâçèêëíñóôüßøæšž', Danish: 'áàâçèêëíñóôüäößšž', Finnish: 'áàâçèêëíñóôüßøæ',
};
for (const [language, accents] of Object.entries(FOREIGN)) {
  test(`${language} with one foreign accent`, () => {
    const [encoding, text] = samples[language];
    const wrong = [...accents].filter((accent) => {
      const whole = file(`${`${text}\r\n`.repeat(12)}Ca${accent}un?`);
      return decode(encode(whole, encoding)) !== whole;
    });
    assert.equal(wrong.join(''), '');
  });
}

test('names and foreign words in a language that has no accents of its own', () => {
  for (const text of ['Señor Muñoz is here.', 'Où est Zoë?', 'Jürgen Müller, please.', 'Bjørn, wait!', 'My fiancée and I, at the café.', 'Vijf één-tweetjes met Daniël en Zoë']) {
    const whole = file(`${'Nothing but plain letters here.\r\n'.repeat(50)}${text}`);
    assert.equal(decode(encode(whole, 'windows-1252')), whole);
  }
});

test('texts in capitals', () => {
  for (const language of ['Russian', 'Greek', 'Polish', 'Turkish', 'French', 'Czech']) {
    const [encoding, text] = samples[language];
    const whole = file(text.toLocaleUpperCase(language === 'Turkish' ? 'tr' : 'en'));
    assert.equal(decode(encode(whole, encoding)), whole, language);
  }
});

test('other alphabets with styles, names and whole sentences in English', () => {
  for (const [language, [encoding, text]] of Object.entries(samples)) {
    const styled = text.split(/(?<=[.?!。？！؟]) */).map((part) => `Dialogue: 0,0:00:01.00,0:00:04.00,Default,,0,0,0,,{\\an8\\i1}${part}{\\i0} <i>Mr. Smith</i> from New York said so.`).join('\r\n');
    assert.equal(decode(encode(styled, encoding)), styled, language);
  }
});

test('an encoding can be forced, and every one in the menu exists', () => {
  assert.equal(decode(Uint8Array.of(0xcf, 0xf0, 0xe8), 'windows-1251'), 'При');
  for (const [name] of ENCODINGS.slice(1)) new TextDecoder(name);
});
