import { test as base, expect, request as playwrightRequest, APIRequestContext } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
import { anyProductId } from '../support/product';

export const authFile = (role: 'customer' | 'admin'): string =>
  path.join(__dirname, '..', '.auth', `${role}.json`);

type Favorite = { id: string; productId: string; productName: string };

type Fixtures = {
  api: APIRequestContext;
  anonApi: APIRequestContext;
  favorite: Favorite;
};

function customerToken(): string {
  const state = JSON.parse(fs.readFileSync(authFile('customer'), 'utf-8'));
  const token = state.origins
    .flatMap((o: { localStorage: { name: string; value: string }[] }) => o.localStorage)
    .find((item: { name: string }) => item.name === 'auth-token')?.value;
  if (!token) throw new Error('No auth-token in .auth/customer.json. Did the setup project run?');
  return token;
}

export async function apiContext(token?: string): Promise<APIRequestContext> {
  const apiUrl = process.env.API_URL;
  if (!apiUrl) throw new Error('Missing API_URL in .env');
  return playwrightRequest.newContext({
    baseURL: apiUrl,
    extraHTTPHeaders: { Accept: 'application/json', ...(token ? { Authorization: `Bearer ${token}` } : {}) },
  });
}

export const test = base.extend<Fixtures>({
  api: async ({}, use) => {
    const api = await apiContext(customerToken());
    await use(api);
    await api.dispose();
  },

  anonApi: async ({}, use) => {
    const api = await apiContext();
    await use(api);
    await api.dispose();
  },

  favorite: async ({ api }, use, testInfo) => {
    const favorite = await createFavorite(api, testInfo.parallelIndex);
    await use(favorite);

    // DELETE returns 204 even when nothing was deleted (D-002), so read it back.
    const deleted = await api.delete(`/favorites/${favorite.id}`);
    expect(deleted.status()).toBe(204);
    expect((await api.get(`/favorites/${favorite.id}`)).status()).toBe(404);
  },
});

// Parallel tests share one customer, so a product can be favorited by another test
// between the lookup and the POST (409). Start at a different product per worker and move on.
async function createFavorite(api: APIRequestContext, offset: number): Promise<Favorite> {
  const existing = await api.get('/favorites');
  expect(existing.status()).toBe(200);
  const taken = new Set((await existing.json()).map((f: { product_id: string }) => f.product_id));

  const products = await api.get('/products');
  expect(products.status()).toBe(200);
  const first = await anyProductId(api, process.env.API_URL!);
  const ids: string[] = [first, ...(await products.json()).data.map((p: { id: string }) => p.id)];
  const free = [...new Set(ids)].filter((id) => !taken.has(id));
  const candidates = [...free.slice(offset % free.length), ...free.slice(0, offset % free.length)];

  for (const productId of candidates) {
    const created = await api.post('/favorites', { data: { product_id: productId } });
    if (created.status() === 409) continue;
    expect(created.status()).toBe(201);
    const { id } = await created.json();

    const product = await api.get(`/products/${productId}`);
    expect(product.status()).toBe(200);
    return { id, productId, productName: (await product.json()).name };
  }
  throw new Error('No free product to favorite on page 1. Re-seed Toolshop.');
}

export { expect };
