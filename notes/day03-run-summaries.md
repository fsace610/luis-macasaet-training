# Day 3 — Run summaries

## Drill before the fix (`drills/day03-order-dependent.spec.ts`)

| Run | Result | Why |
|---|---|---|
| default (`fullyParallel: true`) | 1 passed, 2 failed: add 401, remove 405 | Each test runs in its own worker, where `token` and `favoriteId` are still `''`. No token = 401. Empty ID = `DELETE /favorites/` = 405. |
| `-g "removes"` | 1 failed: 405 | `favoriteId` was never set. |
| `--fully-parallel --workers=4` | 1 passed, 2 failed: 401, 405 | Same as default. |
| `--repeat-each=3` | 3 passed, 6 failed: 401, 409, 405 | Same, plus 409: the product was already a favorite. |
| `--workers=1` (file order) | 1 passed, 2 failed: add 409, remove 405 | The seed already favorites the first product. The test also expected 200, but a create returns 201. |

## Fix

- Every test gets its own token (`api` fixture) and its own favorite (`favorite` fixture, deleted after the test). No module-level state.
- Create expects 201, not 200.
- `favorite` fixture: starts at a different product per worker and skips a product that returns 409, because parallel tests share one customer. Teardown accepts 404 when the test already removed the favorite.

## Drill after the fix (counts include the 2 setup logins)

| Run | Result |
|---|---|
| default | 5 passed |
| `-g "removes"` | 3 passed |
| `--fully-parallel --workers=4` | 5 passed |
| `--repeat-each=3` | 11 passed |
| `--workers=1` | 5 passed |

## Days 2–3 suite (`fullyParallel: true`)

| Run | Result |
|---|---|
| `npx playwright test` | 8 passed |
| each test alone (`-g`) | (a), (b), (c), logs in, adds, removes: 3 passed each |
| `--repeat-each=3` | 20 passed |
| `--workers=4` | 8 passed |
| `--repeat-each=3 --workers=4` | 20 passed, 4 runs in a row |

After every run the customer still has only the 3 seeded favorites.
