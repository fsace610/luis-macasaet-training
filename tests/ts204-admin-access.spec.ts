import { test, expect, authFile } from './fixtures';

const D007 = { annotation: { type: 'issue', description: 'https://github.com/fsace610/luis-macasaet-training/blob/day-09-client-sim/defects/D-007-catalog-writes-without-admin.md' } };
const FAKE_ID = '01ZZZZZZZZZZZZZZZZZZZZZZZZ';

const ADMIN_PAGES = [
  'dashboard', 'brands', 'brands/add', `brands/edit/${FAKE_ID}`,
  'categories', 'categories/add', `categories/edit/${FAKE_ID}`,
  'products', 'products/add', `products/edit/${FAKE_ID}`,
  'orders', 'orders/add', `orders/edit/${FAKE_ID}`,
  'messages', `messages/${FAKE_ID}`,
  'users', 'users/add', `users/edit/${FAKE_ID}`,
  'settings', 'reports/statistics', 'reports/average-sales-per-month', 'reports/average-sales-per-week',
];

const ADMIN_READS = ['/users', '/reports/total-sales-of-years', '/reports/customers-by-country'];
const ADMIN_DELETES = [`/brands/${FAKE_ID}`, `/categories/${FAKE_ID}`, `/products/${FAKE_ID}`];

test.describe('TS-204 customer on admin pages', () => {
  test.use({ storageState: authFile('customer') });

  for (const path of ADMIN_PAGES) {
    test(`customer is sent to login from /admin/${path.replace(FAKE_ID, ':id')}`, async ({ page }) => {
      await page.goto(`/admin/${path}`);
      await expect(page).toHaveURL(/\/auth\/login$/);
      await expect(page.getByTestId('login-form')).toBeVisible();
    });
  }
});

test.describe('TS-204 admin on admin pages (positive control)', () => {
  test.use({ storageState: authFile('admin') });

  for (const path of ADMIN_PAGES.filter((p) => !p.includes(FAKE_ID))) {
    test(`admin can open /admin/${path}`, async ({ page }) => {
      await page.goto(`/admin/${path}`);
      await expect(page).toHaveURL(new RegExp(`/admin/${path}$`));
      await expect(page.getByTestId('login-form')).toHaveCount(0);
    });
  }
});

test('TS-204 a guest is sent to login from /admin/dashboard', async ({ page }) => {
  await page.goto('/admin/dashboard');
  await expect(page).toHaveURL(/\/auth\/login$/);
  await expect(page.getByTestId('login-form')).toBeVisible();
});

test.describe('TS-204 admin-only APIs', () => {
  for (const url of ADMIN_READS) {
    test(`GET ${url}: guest 401, customer 403, admin 200`, async ({ anonApi, api, adminApi }) => {
      expect((await anonApi.get(url)).status()).toBe(401);
      expect((await api.get(url)).status()).toBe(403);
      expect((await adminApi.get(url)).status()).toBe(200);
    });
  }

  for (const url of ADMIN_DELETES) {
    test(`DELETE ${url.replace(FAKE_ID, ':id')}: guest 401, customer 403, admin reaches it (404)`, async ({ anonApi, api, adminApi }) => {
      expect((await anonApi.delete(url)).status()).toBe(401);
      expect((await api.delete(url)).status()).toBe(403);
      expect((await adminApi.delete(url)).status()).toBe(404);
    });
  }
});

test.describe('TS-204 catalog writes need an admin', () => {
  test('customer cannot create a brand', D007, async ({ api, adminApi }) => {
    test.fail();
    const slug = `ts204-${test.info().testId}-${Date.now()}`;
    const res = await api.post('/brands', { data: { name: slug, slug } });
    if (res.status() === 201) {
      const deleted = await adminApi.delete(`/brands/${(await res.json()).id}`);
      expect(deleted.status()).toBe(204);
    }
    expect(res.status()).toBe(403);
  });

  test('a guest cannot create a category', D007, async ({ anonApi, adminApi }) => {
    test.fail();
    const slug = `ts204-${test.info().testId}-${Date.now()}`;
    const res = await anonApi.post('/categories', { data: { name: slug, slug } });
    if (res.status() === 201) {
      const deleted = await adminApi.delete(`/categories/${(await res.json()).id}`);
      expect(deleted.status()).toBe(204);
    }
    expect(res.status()).toBe(401);
  });

  test('customer cannot update a product', D007, async ({ api, anonApi }) => {
    test.fail();
    const product = (await (await anonApi.get('/products')).json()).data[0];
    const res = await api.patch(`/products/${product.id}`, { data: { price: product.price } });
    expect(res.status()).toBe(403);
  });

  test('admin can create and delete a brand (positive control)', async ({ adminApi }) => {
    const slug = `ts204-admin-${Date.now()}`;
    const created = await adminApi.post('/brands', { data: { name: slug, slug } });
    expect(created.status()).toBe(201);
    const { id } = await created.json();
    expect((await adminApi.get(`/brands/${id}`)).status()).toBe(200);
    expect((await adminApi.delete(`/brands/${id}`)).status()).toBe(204);
  });
});
