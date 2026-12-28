import test from 'node:test';
import assert from 'node:assert/strict';
import '../../extension/src/sites/prime-video.js';

const page = (title) => {
  globalThis.document = { title };
  return globalThis.SubtitleItYourself.site.page();
};

test('the film\'s name in the title of the page', () => {
  for (const title of [
    'Prime Video: Quiet Harbour',
    'Watch Quiet Harbour | Prime Video',
    'Amazon.co.uk: Watch Quiet Harbour | Prime Video',
    'Amazon.de: Quiet Harbour ansehen | Prime Video',
    'Amazon.co.jp: Quiet Harbourを観る | Prime Video',
    'Quiet Harbour',
  ]) assert.equal(page(title), 'Quiet Harbour', title);
});

test('names that look like the words around them', () => {
  assert.equal(page('Prime Video: Watch the Harbour'), 'Watch the Harbour');
  assert.equal(page('Prime Video: Harbour: The Return - Season 2'), 'Harbour: The Return - Season 2');
  assert.equal(page('Watch Watch the Harbour | Prime Video'), 'Watch the Harbour');
});
