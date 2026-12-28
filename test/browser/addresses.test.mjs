// Where the extension runs: on the pages with the site's player, and on no others.
import test from 'node:test';
import assert from 'node:assert/strict';
import { start } from './start.mjs';

const { context } = await start();
const runs = async (address, timeout) => {
  const page = await context.newPage();
  await page.goto(`https://www.${address}`);
  await page.evaluate(() => mock.open());
  const found = await page.locator('subtitle-it-yourself').waitFor({ state: 'attached', timeout }).then(() => true, () => false);
  await page.close();
  return [address, found];
};

test('on every address of Prime Video', async () => {
  const addresses = [
    'primevideo.com/region/eu/detail/0QUIETHARBOUR',
    'amazon.com/gp/video/detail/B0QUIETHBR',
    'amazon.co.uk/gp/video/storefront',
    'amazon.de/gp/video/detail/B0QUIETHBR?ref_=home',
    'amazon.de/-/en/gp/video/detail/B0QUIETHBR',
    'amazon.co.jp/-/en/gp/video/detail/B0QUIETHBR',
  ];
  for (const [address, found] of await Promise.all(addresses.map((address) => runs(address, 10000)))) assert.ok(found, address);
});

test('not in the rest of the shops', async () => {
  const addresses = ['amazon.com/', 'amazon.com/dp/B0QUIETHBR', 'amazon.de/gp/css/order-history', 'amazon.co.uk/gp/cart/view.html', 'amazon.co.jp/-/en/ap/signin'];
  for (const [address, found] of await Promise.all(addresses.map((address) => runs(address, 1500)))) assert.ok(!found, address);
});
