import { test, expect } from '../../tests/fixtures';

test('customer saves a favorite', async ({ api, favorite }) => {
  const res = await api.get(`/favorites/${favorite.id}`);
  expect(res.status()).toBe(200);
  expect((await res.json()).product_id).toBe(favorite.productId);

  const list = await api.get('/favorites');
  expect(list.status()).toBe(200);
  expect((await list.json()).map((f: { id: string }) => f.id)).toContain(favorite.id);
});
