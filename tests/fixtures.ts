import { test as base, expect, request as playwrightRequest, APIRequestContext } from '@playwright/test';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { anyProductId } from '../support/product';

export const authFile = (role: 'customer' | 'admin'): string =>
  path.join(__dirname, '..', '.auth', `${role}.json`);

type Favorite = { id: string; productId: string; productName: string };
export type NewUser = { id: string; email: string; password: string; api: APIRequestContext };

type Fixtures = {
  api: APIRequestContext;
  adminApi: APIRequestContext;
  anonApi: APIRequestContext;
  favorite: Favorite;
  newUser: NewUser;
};

function tokenFor(role: 'customer' | 'admin'): string {
  const state = JSON.parse(fs.readFileSync(authFile(role), 'utf-8'));
  const token = state.origins
    .flatMap((o: { localStorage: { name: string; value: string }[] }) => o.localStorage)
    .find((item: { name: string }) => item.name === 'auth-token')?.value;
  if (!token) throw new Error(`No auth-token in .auth/${role}.json. Did the setup project run?`);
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

export async function registerUser(anonApi: APIRequestContext): Promise<{ id: string; email: string; password: string }> {
  const email = `day04-${randomUUID()}@example.test`;
  const password = `Day4-${randomUUID().slice(0, 8)}!aA1`;
  const res = await anonApi.post('/users/register', {
    data: {
      first_name: 'Day4', last_name: 'Throwaway', dob: '1990-01-01', phone: '0123456789', email, password,
      address: { street: 'Main 1', city: 'Utrecht', state: 'UT', country: 'NL', postal_code: '1234 AB' },
    },
  });
  expect(res.status()).toBe(201);
  return { id: (await res.json()).id, email, password };
}

export const test = base.extend<Fixtures>({
  api: async ({}, use) => {
    const api = await apiContext(tokenFor('customer'));
    await use(api);
    await api.dispose();
  },

  adminApi: async ({}, use) => {
    const api = await apiContext(tokenFor('admin'));
    await use(api);
    await api.dispose();
  },

  anonApi: async ({}, use) => {
    const api = await apiContext();
    await use(api);
    await api.dispose();
  },

  newUser: async ({ anonApi, adminApi }, use) => {
    const user = await registerUser(anonApi);
    const login = await anonApi.post('/users/login', { data: { email: user.email, password: user.password } });
    expect(login.status()).toBe(200);
    const api = await apiContext((await login.json()).access_token);
    await use({ ...user, api });

    const favorites = await api.get('/favorites');
    expect(favorites.status()).toBe(200);
    for (const f of await favorites.json()) {
      expect((await api.delete(`/favorites/${f.id}`)).status()).toBe(204);
    }
    const remaining = await api.get('/favorites');
    expect(remaining.status()).toBe(200);
    expect(await remaining.json()).toEqual([]);
    await api.dispose();
    const deleted = await adminApi.delete(`/users/${user.id}`);
    expect(deleted.status()).toBe(204);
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
