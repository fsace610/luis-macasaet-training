import { Page } from '@playwright/test';
import { test, expect } from './fixtures';

const D005 = { annotation: { type: 'issue', description: 'https://github.com/fsace610/luis-macasaet-training/blob/day-09-client-sim/defects/D-005-search-misses-partial-words.md' } };
const PLIERS = ['Combination Pliers', 'Long Nose Pliers', 'Pliers', 'Slip Joint Pliers'];

async function search(page: Page, term: string) {
  await page.goto('/');
  const response = page.waitForResponse((res) => new URL(res.url()).pathname === '/products/search');
  await page.getByTestId('search-query').fill(term);
  await page.getByTestId('search-submit').click();
  expect((await response).status()).toBe(200);
  await expect(page.getByTestId('search-term')).toHaveText(term);
}

const shownNames = async (page: Page) => (await page.getByTestId('product-name').allTextContents()).map((n) => n.trim()).sort();

for (const term of ['Pliers', 'pliers', 'PLIERS', 'pLiErS', 'plier']) {
  test(`TS-201 "${term}" finds every pliers product`, async ({ page }) => {
    await search(page, term);
    await expect(page.getByTestId('product-name')).toHaveCount(PLIERS.length);
    expect(await shownNames(page)).toEqual(PLIERS);
  });
}

test('TS-201 a multi-word partial name finds the one product', async ({ page }) => {
  await search(page, 'long nose');
  await expect(page.getByTestId('product-name')).toHaveText(['Long Nose Pliers']);
});

test('TS-201 the UI shows exactly what the search API returns', async ({ page, anonApi }) => {
  const api = await anonApi.get('/products/search?q=hammer');
  expect(api.status()).toBe(200);
  const expected = (await api.json()).data.map((p: { name: string }) => p.name).sort();
  expect(expected.length).toBeGreaterThan(1);

  await search(page, 'hammer');
  await expect(page.getByTestId('product-name')).toHaveCount(expected.length);
  expect(await shownNames(page)).toEqual(expected);
  for (const name of expected) expect(name.toLowerCase()).toContain('hammer');
});

test('TS-201 no match shows the empty message and no products', async ({ page }) => {
  await search(page, 'zzz-no-such-tool');
  await expect(page.getByTestId('no-results')).toBeVisible();
  await expect(page.getByTestId('product-name')).toHaveCount(0);
});

test('TS-201 partial text inside a word matches', D005, async ({ anonApi }) => {
  test.fail();
  const names = async (q: string) => {
    const res = await anonApi.get(`/products/search?q=${q}`);
    expect(res.status()).toBe(200);
    return (await res.json()).data.map((p: { name: string }) => p.name).sort();
  };
  expect(await names('lier')).toEqual(PLIERS);
  expect(await names('hammer')).toContain('Sledgehammer');
});
