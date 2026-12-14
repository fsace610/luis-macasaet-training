import { test as base, expect, registerUser, NewUser } from '../fixtures';
import { anyProductId } from '../../support/product';

const DEFECTS = 'https://github.com/fsace610/luis-macasaet-training/blob/main/defects';
const issue = (file: string) => ({ annotation: { type: 'issue', description: `${DEFECTS}/${file}` } });

// Setup for the test.fail() tests lives in fixtures, so a broken step fails the test instead of passing as "expected to fail".
const test = base.extend<{ otherFavoriteId: string; deletedFavoriteId: string; deletedUserId: string }>({
  otherFavoriteId: async ({ newUser, anonApi }, use) => {
    await use(await createFavorite(newUser, anonApi));
  },

  deletedFavoriteId: async ({ newUser, anonApi }, use) => {
    const id = await createFavorite(newUser, anonApi);
    expect((await newUser.api.delete(`/favorites/${id}`)).status()).toBe(204);
    expect((await newUser.api.get(`/favorites/${id}`)).status()).toBe(404);
    await use(id);
  },

  deletedUserId: async ({ anonApi, adminApi }, use) => {
    const user = await registerUser(anonApi);
    expect((await adminApi.delete(`/users/${user.id}`)).status()).toBe(204);
    await use(user.id);
  },
});

async function createFavorite(owner: NewUser, anonApi: import('@playwright/test').APIRequestContext): Promise<string> {
  const res = await owner.api.post('/favorites', { data: { product_id: await anyProductId(anonApi, process.env.API_URL!) } });
  expect(res.status()).toBe(201);
  return (await res.json()).id;
}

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

  test('admin can search users (positive control)', async ({ adminApi }) => {
    expect((await adminApi.get('/users/search?q=a')).status()).toBe(200);
  });

  test('customer cannot search users', issue('D-003-users-search-exposes-all-users.md'), async ({ api }) => {
    test.fail();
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

  test('a favorite returns 401 with no token and 200 for its owner (positive control)', async ({ newUser, anonApi, otherFavoriteId }) => {
    expect((await anonApi.get(`/favorites/${otherFavoriteId}`)).status()).toBe(401);
    expect((await newUser.api.get(`/favorites/${otherFavoriteId}`)).status()).toBe(200);
  });

  test('customer cannot read another user\'s favorite', issue('D-001-favorite-read-other-user.md'), async ({ api, otherFavoriteId }) => {
    test.fail();
    expect((await api.get(`/favorites/${otherFavoriteId}`)).status()).toBe(404);
  });

  test('customer deleting another user\'s favorite leaves it in place', async ({ api, newUser, otherFavoriteId }) => {
    await api.delete(`/favorites/${otherFavoriteId}`);
    expect((await newUser.api.get(`/favorites/${otherFavoriteId}`)).status()).toBe(200);
  });

  test('customer cannot delete another user\'s favorite', issue('D-002-favorite-delete-always-204.md'), async ({ api, otherFavoriteId }) => {
    test.fail();
    expect((await api.delete(`/favorites/${otherFavoriteId}`)).status()).toBe(404);
  });
});

test.describe('favorites lifecycle', () => {
  test('create, read back, delete', async ({ newUser, anonApi }) => {
    const productId = await anyProductId(anonApi, process.env.API_URL!);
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

  test('deleting the same favorite twice returns 404', issue('D-002-favorite-delete-always-204.md'), async ({ newUser, deletedFavoriteId }) => {
    test.fail();
    expect((await newUser.api.delete(`/favorites/${deletedFavoriteId}`)).status()).toBe(404);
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

  test('admin deleting a user twice returns 404', issue('D-004-delete-missing-user-500.md'), async ({ adminApi, deletedUserId }) => {
    test.fail();
    expect((await adminApi.delete(`/users/${deletedUserId}`)).status()).toBe(404);
  });
});
