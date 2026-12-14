import { test, expect } from '../tests/fixtures';

test('customer logs in', async ({ anonApi }) => {
  const res = await anonApi.post('/users/login', {
    data: { email: process.env.CUSTOMER_EMAIL, password: process.env.CUSTOMER_PASSWORD },
  });
  expect(res.status()).toBe(200);
  expect((await res.json()).access_token).toEqual(expect.any(String));
});

test('favorite created by the fixture can be read back', async ({ api, favorite }) => {
  const res = await api.get(`/favorites/${favorite.id}`);
  expect(res.status()).toBe(200);
  expect((await res.json()).product_id).toBe(favorite.productId);
});

test('customer removes the favorite', async ({ api, favorite }) => {
  const res = await api.delete(`/favorites/${favorite.id}`);
  expect(res.status()).toBe(204);

  const list = await api.get('/favorites');
  expect(list.status()).toBe(200);
  const ids = (await list.json()).map((f: { id: string }) => f.id);
  expect(ids).not.toContain(favorite.id);
});
