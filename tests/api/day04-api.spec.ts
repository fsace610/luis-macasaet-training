import { test, expect, registerUser } from '../fixtures';

const DEFECTS = 'https://github.com/fsace610/luis-macasaet-training/blob/day-04-api-authz/defects';
const issue = (file: string) => ({ annotation: { type: 'issue', description: `${DEFECTS}/${file}` } });

test.describe('login', () => {
  test('valid login returns 200 with a bearer token', async ({ anonApi }) => {
    const res = await anonApi.post('/users/login', {
      data: { email: process.env.CUSTOMER_EMAIL, password: process.env.CUSTOMER_PASSWORD },
    });
    expect(res.status()).toBe(200);
    expect(await res.json()).toEqual({
      access_token: expect.any(String),
      token_type: 'bearer',
      expires_in: expect.any(Number),
    });
  });

  test('wrong password returns 401, then 423 once the account locks', async ({ anonApi, newUser }) => {
    const wrong = { data: { email: newUser.email, password: 'not-the-password' } };
    for (let attempt = 1; attempt <= 3; attempt++) {
      const res = await anonApi.post('/users/login', wrong);
      expect(res.status()).toBe(401);
      expect(await res.json()).toEqual({ error: 'Unauthorized' });
    }
    const locked = await anonApi.post('/users/login', wrong);
    expect(locked.status()).toBe(423);

    const rightPassword = await anonApi.post('/users/login', { data: { email: newUser.email, password: newUser.password } });
    expect(rightPassword.status()).toBe(423);
  });
});

test.describe('/users/me', () => {
  test('no token returns 401', async ({ anonApi }) => {
    const res = await anonApi.get('/users/me');
    expect(res.status()).toBe(401);
    expect(await res.json()).toEqual({ message: 'Unauthorized' });
  });

  test('customer token returns 200 with their own profile', async ({ api }) => {
    const res = await api.get('/users/me');
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body).toMatchObject({
      id: expect.any(String),
      first_name: 'Jane',
      last_name: 'Doe',
      email: process.env.CUSTOMER_EMAIL,
    });
    expect(body).not.toHaveProperty('password');
  });
});

test.describe('users list', () => {
  test('no token returns 401', async ({ anonApi }) => {
    expect((await anonApi.get('/users')).status()).toBe(401);
  });

  test('customer returns 403', async ({ api }) => {
    const res = await api.get('/users');
    expect(res.status()).toBe(403);
    expect(await res.json()).toEqual({ message: 'Forbidden' });
  });

  test('admin returns 200 (positive control)', async ({ adminApi }) => {
    const res = await adminApi.get('/users');
    expect(res.status()).toBe(200);
    const body = await res.json();
    expect(body.data.length).toBeGreaterThan(0);
    expect(body.data.map((u: { email: string }) => u.email)).toContain(process.env.CUSTOMER_EMAIL);
  });

  test('customer cannot search users', issue('D-003-users-search-exposes-all-users.md'), async ({ api, adminApi }) => {
    test.fail();
    expect((await adminApi.get('/users/search?q=a')).status()).toBe(200);
    expect((await api.get('/users/search?q=a')).status()).toBe(403);
  });
});

test.describe('another user\'s record', () => {
  test('customer gets 404 reading another user; admin gets 200', async ({ api, adminApi, newUser }) => {
    expect((await adminApi.get(`/users/${newUser.id}`)).status()).toBe(200);
    expect((await api.get(`/users/${newUser.id}`)).status()).toBe(404);
  });

  test('customer gets 403 updating another user; the owner gets 200', async ({ api, newUser }) => {
    const other = await api.patch(`/users/${newUser.id}`, { data: { first_name: 'Changed' } });
    expect(other.status()).toBe(403);

    const own = await newUser.api.patch(`/users/${newUser.id}`, { data: { first_name: 'Renamed' } });
    expect(own.status()).toBe(200);
    expect((await (await newUser.api.get('/users/me')).json()).first_name).toBe('Renamed');
  });

  test('customer gets 403 deleting a user', async ({ api, adminApi, newUser }) => {
    expect((await api.delete(`/users/${newUser.id}`)).status()).toBe(403);
    expect((await adminApi.get(`/users/${newUser.id}`)).status()).toBe(200);
  });

  test('customer cannot read another user\'s favorite', issue('D-001-favorite-read-other-user.md'), async ({ api, newUser, anonApi }) => {
    test.fail();
    const fav = await newUser.api.post('/favorites', { data: { product_id: await firstProduct(anonApi) } });
    expect(fav.status()).toBe(201);
    const { id } = await fav.json();

    expect((await anonApi.get(`/favorites/${id}`)).status()).toBe(401);
    expect((await newUser.api.get(`/favorites/${id}`)).status()).toBe(200);
    expect((await api.get(`/favorites/${id}`)).status()).toBe(404);
  });

  test('customer cannot delete another user\'s favorite', issue('D-002-favorite-delete-always-204.md'), async ({ api, newUser, anonApi }) => {
    test.fail();
    const fav = await newUser.api.post('/favorites', { data: { product_id: await firstProduct(anonApi) } });
    expect(fav.status()).toBe(201);
    const { id } = await fav.json();

    expect((await api.delete(`/favorites/${id}`)).status()).toBe(404);
    expect((await newUser.api.get(`/favorites/${id}`)).status()).toBe(200);
  });
});

test.describe('favorites lifecycle', () => {
  test('create, read back, delete', async ({ newUser, anonApi }) => {
    const productId = await firstProduct(anonApi);
    const created = await newUser.api.post('/favorites', { data: { product_id: productId } });
    expect(created.status()).toBe(201);
    const fav = await created.json();
    expect(fav).toEqual({ id: expect.any(String), user_id: newUser.id, product_id: productId });

    const read = await newUser.api.get(`/favorites/${fav.id}`);
    expect(read.status()).toBe(200);
    expect(await read.json()).toMatchObject({ id: fav.id, user_id: newUser.id, product_id: productId });

    const duplicate = await newUser.api.post('/favorites', { data: { product_id: productId } });
    expect(duplicate.status()).toBe(409);

    expect((await newUser.api.delete(`/favorites/${fav.id}`)).status()).toBe(204);
    expect((await newUser.api.get(`/favorites/${fav.id}`)).status()).toBe(404);
  });

  test('deleting the same favorite twice returns 404', issue('D-002-favorite-delete-always-204.md'), async ({ newUser, anonApi }) => {
    test.fail();
    const created = await newUser.api.post('/favorites', { data: { product_id: await firstProduct(anonApi) } });
    expect(created.status()).toBe(201);
    const { id } = await created.json();

    expect((await newUser.api.delete(`/favorites/${id}`)).status()).toBe(204);
    expect((await newUser.api.delete(`/favorites/${id}`)).status()).toBe(404);
  });

  test('missing product_id returns 422', async ({ newUser }) => {
    const res = await newUser.api.post('/favorites', { data: {} });
    expect(res.status()).toBe(422);
    expect(await res.json()).toEqual({ product_id: ['The product id field is required.'] });
  });
});

test.describe('register', () => {
  test('duplicate email returns 409', async ({ newUser, anonApi }) => {
    const res = await anonApi.post('/users/register', {
      data: {
        first_name: 'Day4', last_name: 'Duplicate', dob: '1990-01-01', phone: '0123456789',
        email: newUser.email, password: newUser.password,
        address: { street: 'Main 1', city: 'Utrecht', state: 'UT', country: 'NL', postal_code: '1234 AB' },
      },
    });
    expect(res.status()).toBe(409);
  });

  test('admin deleting a user twice returns 404', issue('D-004-delete-missing-user-500.md'), async ({ anonApi, adminApi }) => {
    test.fail();
    const user = await registerUser(anonApi);
    expect((await adminApi.delete(`/users/${user.id}`)).status()).toBe(204);
    expect((await adminApi.delete(`/users/${user.id}`)).status()).toBe(404);
  });
});

async function firstProduct(anonApi: import('@playwright/test').APIRequestContext): Promise<string> {
  const res = await anonApi.get('/products');
  expect(res.status()).toBe(200);
  return (await res.json()).data[0].id;
}
