import { test, expect } from '../../tests/fixtures';

test('no token gets 401 on the users list', async ({ anonApi }) => {
  const res = await anonApi.get('/users');
  expect(res.status()).toBe(401);
});

test('customer gets 403 on the users list', async ({ api }) => {
  const res = await api.get('/users');
  expect(res.status()).toBe(403);
});

test('admin can list users', async ({ adminApi }) => {
  const res = await adminApi.get('/users');
  expect(res.status()).toBe(200);
  const emails = (await res.json()).data.map((u: { email: string }) => u.email);
  expect(emails).toContain(process.env.CUSTOMER_EMAIL);
});
