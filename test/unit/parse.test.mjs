import test from 'node:test';
import assert from 'node:assert/strict';
import '../../extension/src/parse.js';

const { parse } = globalThis.SubtitleItYourself;
const texts = (source, options) => parse(source, options).map((cue) => cue.text);
const srt = (...lines) => lines.map((line, n) => `${n + 1}\n00:00:${10 + n},000 --> 00:00:${10 + n},900\n${line}\n`).join('\n');
// Not among the first or the last three, where the subtitle sites put their adverts
const inFilm = (lines, options) => texts(srt('One', 'Two', 'Three', ...lines, 'Four', 'Five', 'Six'), options).slice(3, -3);

test('SubRip, however untidy', () => {
  const untidy = [
    '\ufeff1', '0:0:1,5 --> 0:0:2,25', '<i>So</i> what', '',
    '2', '00:00:03,000 --> 00:00:04,000 X1:100', '{\\an8}Up <b>here</b>', '', 'after a gap', '',
    '00:00:05.000 --> 00:00:06.000', '<font color="#ff0">1 < 2 & 3 &gt; 2</font>', '',
    '4', '00:00:09,000 --> 00:00:08,000', 'ends before it starts', '',
    '5', '00:00:10,000 --> 00:00:11,000', '<img src=x onerror=alert(1)>text<script>x</script>', '',
    '6', '00:00:12,000 --> 00:00:13,000', '1984', '',
  ].join('\r');
  const cues = parse(untidy);
  assert.deepEqual(cues.map((cue) => cue.text), ['So what', 'Up here\nafter a gap', '1 < 2 & 3 > 2', '<img src=x onerror=alert(1)>text<script>x</script>', '1984']);
  assert.deepEqual([cues[0].start, cues[0].end], [1.5, 2.25]);
  assert.deepEqual(cues[0].lines[0], [{ t: 'So', i: true, b: false, u: false }, { t: ' what', i: false, b: false, u: false }]);
  assert.deepEqual(cues.map((cue) => cue.top), [false, true, false, false, false]);
});

test('line ends of every kind', () => {
  for (const end of ['\n', '\r\n', '\r', '\r\r\n']) {
    assert.deepEqual(texts(srt('One', 'Two\nlines', 'Three').replaceAll('\n', end)), ['One', 'Two\nlines', 'Three'], JSON.stringify(end));
    assert.deepEqual(texts('WEBVTT\n\n00:10.000 --> 00:11.500\nOne\nmore\n\n00:12.000 --> 00:13.500\nTwo\n'.replaceAll('\n', end)), ['One\nmore', 'Two'], JSON.stringify(end));
  }
});

test('an empty row after every row', () => {
  assert.deepEqual(texts(srt('One', 'Two\nlines', '1984', 'Four').replaceAll('\n', '\n\n')), ['One', 'Two\nlines', '1984', 'Four']);
  assert.deepEqual(texts('WEBVTT\n\n00:10.000 --> 00:11.500\nOne\n\n00:12.000 --> 00:13.500\nTwo\n'.replaceAll('\n', '\n\n')), ['One', 'Two']);
  assert.deepEqual(texts('00:00:01,000 --> 00:00:02,000\n1984\n\n00:00:03,000 --> 00:00:04,000\nwithout numbers'), ['1984', 'without numbers']);
});

test('text in angle brackets stays, tags go', () => {
  const lines = [
    '<Where are you?>', '<<Viens ici>>', '< Hola, amigo >', 'I <3 you, <Mara>', '<beep>', '<i am here>', '<1984>',
    '<i>So</i> <B class="x">what</B>', '< i >Hello</ i>', '<font color="#fff" size=20>Font</font>', '<c.yellow.bg_blue>Class</c>', '<v.loud Mary Ann>Voice</v>', '<00:00:12.500>Time',
    'Good<br>evening', 'Good<br />night',
  ];
  assert.deepEqual(inFilm(lines), [...lines.slice(0, 7), 'So what', 'Hello', 'Font', 'Class', 'Voice', 'Time', 'Good\nevening', 'Good\nnight']);
});

test('WebVTT', () => {
  const vtt =
    'WEBVTT\nKind: captions\n\nNOTE a --> note\n\nSTYLE\n::cue { color: red }\n\nintro\n00:01.000 --> 00:02.000 line:10% align:start\n<v Mara>Hallo <c.yellow>du</c>&nbsp;da</v>\n\n00:00:03.000 --> 00:00:04.000 line:85%\nzwei\n';
  assert.deepEqual(parse(vtt).map((cue) => [cue.start, cue.top, cue.text]), [[1, true, 'Hallo du\u00a0da'], [3, false, 'zwei']]);
});

const ass = (...lines) =>
  `[Script Info]\nTitle: x\n[V4+ Styles]\nFormat: Name\n[Events]\nFormat: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text\n${lines
    .map(([start, end, text]) => `Dialogue: 0,0:00:${start},0:00:${end},D,,0,0,0,,${text}`)
    .join('\n')}\n`;

test('SubStation', () => {
  const cues = parse(ass(['05.50', '07.00', '{\\i1}Later{\\i0}, with, commas\\Nand two lines'], ['01.00', '02.00', '{\\an8\\bord2}First'], ['01.00', '02.00', '{\\p1}m 0 0 l 10 10{\\p0}']));
  assert.deepEqual(cues.map((cue) => cue.text), ['First', 'Later, with, commas\nand two lines']);
  assert.equal(cues[0].top, true);
  assert.equal(cues[1].lines[0][0].i, true);
});

test('what the makers of a SubStation file noted for themselves is not shown', () => {
  const cues = parse(ass(['01.00', '02.00', '{Sore wa nani?}What is {TL: or "who"}that?'], ['03.00', '04.00', '{on the\\Nsign}'], ['05.00', '06.00', '{the title\\an8\\i1}Later']));
  assert.deepEqual(cues.map((cue) => [cue.text, cue.top, cue.lines[0][0].i]), [['What is that?', false, false], ['Later', true, true]]);
});

test('the same words over each other show once, repeated words do not disappear', () => {
  const glow = parse(ass(['01.00', '03.00', 'La la'], ['01.00', '03.50', '{\\blur4}La la'], ['04.00', '05.00', 'La la']));
  assert.deepEqual(glow.map((cue) => [cue.start, cue.end]), [[1, 3.5], [4, 5]]);
});

test('MicroDVD counts frames', () => {
  const cues = parse('{1}{1}25.000\n{25}{50}One|two\n{100}{150}{y:i}Three\n');
  assert.deepEqual(cues.map((cue) => [cue.start, cue.end, cue.text]), [[1, 2, 'One\ntwo'], [4, 6, 'Three']]);
  assert.equal(cues[1].lines[0][0].i, true);
});

test('MicroDVD with its frame rate among other words', () => {
  for (const head of ['25', '25,000', '25.000fps', 'movie info: XVID 640x272 25.0fps 699.2 MB|/SubEdit b.4056/', 'Film 25 FPS']) {
    assert.deepEqual(parse(`{1}{1}${head}\n{250}{300}One\n`).map((cue) => [cue.start, cue.text]), [[10, 'One']], head);
  }
  assert.deepEqual(texts('{10}{50}Chapter 25\n{60}{90}One\n'), ['Chapter 25', 'One']);
});

test('sound notes can be left out, words stay', () => {
  const lines = {
    'Mother?\n(speaks quietly)': 'Mother?',
    '- (laughs)\n- Hm?': '- Hm?',
    '[door\nslams]': null,
    '(MAN): Hello': 'Hello',
    '<i>[Mara]:</i> Hello': 'Hello',
    '- (Mara): Hello': '- Hello',
    'JOHN (quietly): Come here': 'JOHN: Come here',
    'I (sighs) know (laughs).': 'I know.',
    '（音楽）': null,
    '（田中）こんばんは': 'こんばんは',
    '(music (soft))': null,
    '♪ (singing) ♪': '♪ ♪',
    '(sighs).': null,
    '...': '...',
    '* * *': '* * *',
  };
  assert.deepEqual(inFilm(Object.keys(lines), { hideNotes: true }), Object.values(lines).filter(Boolean));
  assert.deepEqual(inFilm(Object.keys(lines)).length, Object.keys(lines).length);
});

test('adverts of subtitle sites are left out, a link in the middle of a film is not', () => {
  const lines = ['Get more at www.example.com', 'One', 'Two', 'Three', 'She wrote www.example.com', 'Four', 'Five', 'Subtitles by OpenSubtitles', '<b>www.example.com</b>'];
  assert.deepEqual(texts(srt(...lines)), ['One', 'Two', 'Three', 'She wrote www.example.com', 'Four', 'Five']);
});

test('real lines are no adverts', () => {
  const lines = ['Zakaj so podnapisi v nemščini?', 'Ovi titlovi su loši.', 'If you need help,\nvisit www.example.org'];
  assert.deepEqual(texts(srt('One', 'Two', 'Three', ...lines)), ['One', 'Two', 'Three', ...lines]);
  assert.deepEqual(texts(srt('Prevod: titlovi.com', 'One', 'Two', 'www.podnapisi.net')), ['One', 'Two']);
});

test('odd files are read quickly', () => {
  const start = performance.now();
  parse('\n'.repeat(2e6));
  parse('(<{\\'.repeat(5e5));
  const long = 'a'.repeat(1e5);
  const gap = ' '.repeat(1e5);
  for (const line of ['(<{\\'.repeat(5e5), `<${long}`, `<i ${long}`, `<i${gap}${long}`, `<font${gap}`, `<i a${gap}`, `<br${gap}`, `{\\${long}`, `{${long}`, `(${long}`, `x${gap}(`, `:${gap}`, '9'.repeat(1e5)]) {
    parse(`1\n00:00:01,000 --> 00:00:02,000\n${line}`, { hideNotes: true });
    parse(ass(['01.00', '02.00', line]), { hideNotes: true });
    parse(`{1}{1}${line}\n{1}{2}${line}`);
  }
  assert.ok(performance.now() - start < 3000, `${performance.now() - start} ms`);
});

test('things that are not subtitles give nothing', () => {
  for (const junk of ['', 'hello', 'PK\u0003\u0004 zip', '{"a": 1}', '00:00 --> ']) assert.deepEqual(parse(junk), []);
});
