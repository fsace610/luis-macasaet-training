import { test, expect } from '@playwright/test';

test('search finds pliers', async ({ page, request }) => {
  const api = await request.get(`${process.env.API_URL}/products/search?q=Pliers`);
  expect(api.status()).toBe(200);
  const expected: string[] = (await api.json()).data.map((p: { name: string }) => p.name);
  expect(expected.length).toBeGreaterThan(0);

  await page.goto('/');
  await page.getByTestId('search-query').fill('Pliers');
  const searched = page.waitForResponse((res) => new URL(res.url()).pathname === '/products/search');
  await page.getByTestId('search-submit').click();
  expect((await searched).status()).toBe(200);
  await expect(page.getByTestId('search-term')).toHaveText('Pliers');

  const names = page.getByTestId('product-name');
  await expect(names).toHaveText(expected);
  for (const name of expected) expect(name.toLowerCase()).toContain('pliers');
});

test('search with no match shows the empty message', async ({ page }) => {
  await page.goto('/');
  await page.getByTestId('search-query').fill('zzzz-no-such-tool');
  const searched = page.waitForResponse((res) => new URL(res.url()).pathname === '/products/search');
  await page.getByTestId('search-submit').click();
  expect((await searched).status()).toBe(200);
  await expect(page.getByTestId('search-term')).toHaveText('zzzz-no-such-tool');
  await expect(page.getByTestId('no-results')).toBeVisible();
  await expect(page.getByTestId('product-name')).toHaveCount(0);
});
