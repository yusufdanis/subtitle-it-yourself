import test from 'node:test';
import assert from 'node:assert/strict';
import '../../extension/src/language.js';

const names = {
  'Quiet Harbour (2019)-tr.srt': 'Turkish',
  'Quiet.Harbour.2019.TR.srt': 'Turkish',
  'Quiet.Harbour.S01E02.1080p.WEB.x264-GRP.en.hi.srt': 'English',
  'Quiet.Harbour.ger.forced.srt': 'German',
  'Quiet_Harbour_es.srt': 'Spanish',
  'Quiet Harbour [FR].srt': 'French',
  'Quiet.Harbour.pt-BR.srt': 'Brazilian Portuguese',
  'Quiet.Harbour.pt_br.srt': 'Brazilian Portuguese',
  'Quiet.Harbour.zh-TW.srt': 'Chinese (Taiwan)',
  'Quiet.Harbour.chs.srt': 'Simplified Chinese',
  'Quiet.Harbour-en-tr.srt': 'Turkish',
  'Quiet.Harbour.hi.srt': 'Hindi',
  'Quiet Harbour - 05x10 - Storm.Blu-ray.English.C.orig.Site.com.srt': 'English',
  'Quiet Harbour - 5x06 - Tide.HDTV.FQM.gr.srt': 'Greek',
  'Quiet Harbour.Türkçe.srt': 'Turkish',
  'Quiet Harbour Deutsch.srt': 'German',
  'The.English.Patient.1996-tr.srt': 'Turkish',
  'en.srt': 'English',
  // Titles that end like a language code
  'Let.Me.In.srt': '',
  'Dr. No.srt': '',
  'Rain.man.srt': '',
  'Das Leben.srt': '',
  'subtitle.srt': '',
};

test('the language from the name of a file', () => {
  for (const [name, language] of Object.entries(names)) assert.equal(globalThis.SubtitleItYourself.languageOf(name), language, name);
});
