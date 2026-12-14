# Day 6 — Legacy suite triage

The original suite was run twice against a freshly reseeded local Toolshop: **7 passed, 3 failed and 1 was skipped** both times. After the fixes, it was run twice normally and three times with `--fully-parallel --workers=4`, then twice in CI with 4 workers. **Result:** 8 of the 9 original tests had test problems; `profile` was fine. No real Toolshop defect turned up, so none of the tests is marked `test.fail()`. The defects in `defects/` (D-001 to D-004) come from Day 4.

## Triage, most serious first

Ranked by what each test can hide from the client, not by whether it was red. A red test announces itself; a test that can pass while the feature is broken does not.

| # | Test | Symptom | Cause | Evidence | Fix | Severity |
|---|---|---|---|---|---|---|
| 1 | `admin-access` — customer is kept out of the admin users page | Green on both runs | **False pass, wrong role.** It logs in as the *admin*, then asserts the URL is *not* the login page. It never checks the customer at all, and it would still pass if the customer could open the page. | The original code logs in with `ADMIN_EMAIL`. Mutation check: the fixed test run with the admin session fails, as it should: `expect(page).toHaveURL(expected) failed. Expected pattern: /\/auth\/login$/. Received string: "http://localhost:4200/admin/users"`. | Uses the customer's saved session (`storageState`). Asserts that `/admin/users` redirects to `/auth/login`, that the login form shows, and that the "Users" heading never renders. Removed `waitForTimeout(3000)`. | Critical: the test reports a security control as working without ever testing it |
| 2 | `users-api` — only admins can list users / admin can list users | Green (got 401); the admin test is skipped | **Weak assertion and a dead positive control.** `not.toBe(200)` with no token passes on any of 401, 403, 404 or 500, and it never tests a customer. The admin test is `test.skip`, so nothing shows the endpoint works at all. | The original code. A 500 from the API would have passed. | Three exact checks: no token returns 401, customer returns 403, admin returns 200 and the list includes the customer's email. They use the shared `anonApi`, `api` and `adminApi` fixtures. | High |
| 3 | `search` — finds pliers / no match | "finds pliers" red on both runs and on 3 of 3 repeats; "no match" green | **Race, weak assertion and a hard wait.** `count()` reads the page once, right after the click, while the list is being replaced, so it gets 0. If it had read the page earlier, it would have counted the *unfiltered* home page, and `> 0` passes on any products. The no-match test sleeps 3 s instead of waiting for the response. | Both runs: `Expected: > 0, Received: 0`. `--repeat-each=3`: 3 failed. | Waits for `GET /products/search` (200). Compares the shown names with the API result for `q=Pliers`, and checks every name contains "pliers". The no-match test waits for the response, then checks the message and that no products show. | High: it can go green while search is broken, because `> 0` also passes on the unfiltered home page |
| 4 | `cart` — customer adds a product to the cart | Green on both runs | **Misleading name and missing checks.** It is called "customer" but runs as a guest. It clicks Add to cart without checking the product page loaded or that the add request succeeded. | The original code: no login and no response checks. | Split into a guest test and a customer test (saved customer session), so the original requirement, a customer can add to the cart, is still covered. Each waits for the product page response (200), checks the name matches, and waits for the add request (exactly 200) before checking the badge. | Medium: green, but it never tested the customer, so it could hide a broken customer cart |
| 5 | `favorites-api` — customer saves a favorite | Red on both runs | **Wrong expected code and a data dependency.** Create returns 201, not 200. It always picks the first product, which the seeded customer already has as a favorite, so it gets 409. It never deletes what it creates, so a second run collides even on a clean product. | Both runs: `Expected: 200, Received: 409`. The API docs and the Day 4 suite show 201 on create. | Uses the `favorite` fixture, which picks a product nobody has favorited yet and deletes it in teardown. The test reads it back with `GET /favorites/{id}` (200, same `product_id`) and finds it in `GET /favorites`. | Medium: red for the wrong reason, but a red test hides nothing |
| 6 | `cart` — cart page lists the product | Red on both runs | **Order dependency.** It expects the previous test to have filled the cart, but each test gets a new browser context, so the cart is always empty. Even run in order, it can never pass. | Both runs: `toHaveCount` expected 1, received 0. It also checked `cart-quantity` (the header badge) instead of the line's quantity. | Each test adds its own product through a helper that waits for the `POST /carts/{id}` response. The test then checks for exactly 1 line, the product's name and quantity `1`. | Medium: it can never pass on its own, but a red test hides nothing |
| 7 | `profile` — customer reads their own profile | Green on both runs | **Fine.** It checks the login is 200, `/users/me` is 200, and the email matches. | Green on every run, including in parallel. | No change. | — |

## Environment findings (not test problems)

| Finding | Evidence | What to do |
|---|---|---|
| **Stale product cache after a reseed.** After `migrate:fresh --seed`, the API keeps serving the old product IDs from its file cache. Product pages return 404, and favorites return 422 "product id is invalid". | Locally after the reseed: `GET /products` listed IDs that `GET /products/{id}` said did not exist. Fixed by `php artisan cache:clear` (as root). | Clear the cache after every reseed. CI starts from an empty cache, so it doesn't hit this. |
| **Local 4-worker runs time out on Windows.** Locally, 1 to 3 tests time out after 30 s waiting for an API response (favorites, cart or search, never the same one). | All 5 PHP-FPM workers were stuck in disk wait (state D) for 20–60 s, with no database queries pending. Toolshop's code and file cache are on a Windows folder mounted into Docker, and that mount is slow under parallel load. Turning off logging didn't help. | Not a test problem: every failure was a timeout, never a wrong value. Proven on Linux in CI: [legacy suite, 4 workers](https://github.com/fsace610/luis-macasaet-training/actions/runs/47801426342), run twice. |

## Runs

Pass counts include the 2 setup logins (customer and admin), so the original suite's 11 results are 9 tests plus 2 logins.

| Run | Result |
|---|---|
| Local, original suite ×2 | 7 passed, 3 failed, 1 skipped (both runs) |
| Local, normal ×2 (after the fixes) | 12 passed, 12 passed |
| Local, `--fully-parallel --workers=4` ×3 | 9, 11 and 10 passed. The rest timed out on Windows disk I/O (see above). |
| CI (Linux), `--fully-parallel --workers=4` ×2 | [12 passed, 12 passed](https://github.com/fsace610/luis-macasaet-training/actions/runs/47801426342) (8.2 s and 6.8 s) |
| CI (Linux), after the review fixes (cbfda91), `--fully-parallel --workers=4 --repeat-each=2` | [24 passed](https://github.com/fsace610/luis-macasaet-training/actions/runs/49223056511) (11 tests twice, plus 2 setup logins) |
| Local, after the review fixes (customer cart test added), 1 worker | 13 passed |
| Local, after the review fixes, `--repeat-each=2 --workers=2` | 24 passed (11 tests twice, plus 2 setup logins) |
