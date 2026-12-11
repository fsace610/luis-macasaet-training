# Ticket results — Thu Dec 10

**Environment:** local Toolshop (UI :4200, API :8091), reseeded with `migrate:fresh --seed` at 18:06, cache cleared. Users: the seeded customer and admin, plus throwaway users that were deleted afterwards.

| Ticket | Result | Automated | Defects |
|---|---|---|---|
| TS-201 search | **Partly fails:** case and word-start partials work; partials inside a word don't | Yes, 9 tests | D-005 (Medium), D-006 (Low) |
| TS-202 sort by price | **Passes** for the product list; sorting a search changes the results | No (manual today) | D-006 (Low) |
| TS-203 phone on profile | **On hold** (product owner, 20:04). Tested before the hold; questions sent | No (on hold) | None logged; 3 questions for the PO |
| TS-204 no admin access | **Fails:** UI and admin reads are protected, but catalog create/update APIs have no auth at all | Yes, 49 tests | **D-007 (Critical)** |

## TS-201 — search products by name
**Tested** (UI search box and `GET /products/search?q=`):
- Full name, every case variant, partials at the start of a word, multi-word partials and no match.
- Every one of the 50 products compared with the search results for 12 partial terms.

**Result:**
- **Case:** `Pliers`, `pliers`, `PLIERS` and `pLiErS` all return the same 4 products.
- **Word-start partials:** `plier` and `long nose` work.
- **No match:** shows "There are no products found." with no products.
- **Partials inside a word fail.** `lier`, `crew` and `rill` return 0, and `hammer` misses Sledgehammer → **D-005**.
- **Why:** search uses a substring match under 4 characters and a word-start full-text match from 4 characters (`ProductService::searchProducts`).

**Evidence:**
- `tests/ts201-search.spec.ts`, green in CI. The UI results are compared with the API's answer.
- The D-005 check is a `test.fail()` that links to the defect.
- The comparison table is in D-005.

## TS-202 — sort by price
**Tested:**
- `GET /products?sort=price,asc` and `price,desc` across all 6 pages (50 products).
- The Sort dropdown in the UI (Price Low–High and High–Low).
- Sorting after a search.

**Result:**
- **Sorting the product list is correct** in both directions on every page. Lowest $3.55 (Washers), highest $178.20. The UI's first page matches.
- **Sorting a search changes which products show:** 6 hammers before the sort, 7 after (Sledgehammer appears). The sort goes to `/products` with `q` in the body, not to `/products/search` → **D-006**.

**Evidence:** price order checked with a script across every page; the UI network request and the product lists before and after the sort (in D-006).

## TS-203 — update the phone number on my profile
**Tested before the hold** (`PUT /users/{id}` on a throwaway user, then deleted):

| Phone sent | Result | Stored |
|---|---|---|
| `0698765432`, `+31 6 1234 5678`, `(020) 123-4567` | 200 | as sent |
| `abc`, `06-1234-abcd`, `<script>1</script>` | 422 "may only contain digits, spaces and the characters ( ) + - ." | unchanged |
| `12` | 422 with the **same** "only digits…" message, though it is only digits | unchanged |
| 25 digits | 422 "must not be greater than 24 characters" + the "only digits…" message | unchanged |
| `""` (empty) | 200 | **cleared (null)** |
| `" "` (one space) | 200 | **a space** |

**Status:** on hold. The product owner is changing the validation rules (20:04 message). I'm not logging defects against rules that are about to change. The three open points went to the PO as questions (see `messages.md`):
1. Is the phone number required, or can it be cleared?
2. What are the minimum and maximum lengths?
3. Should the error message say which rule failed?

## TS-204 — customers cannot open admin pages or call admin-only APIs
**Tested:**
- **UI:** all 22 admin routes from the Angular admin module, as the customer, as a guest, and as the admin for the 16 pages without an ID.
- **API:** 20 admin-type endpoints with no token, the customer token and the admin token. Writes were tested with empty bodies first, then valid bodies, and everything created or changed was restored.

**Result:**
- **UI:** passes. A customer or guest is sent to `/auth/login` from every admin route, and the admin can open every admin page.
- **Admin reads:** pass. `GET /users` and `/reports/*` give 401 for a guest, 403 for a customer and 200 for the admin.
- **Deletes:** pass. `DELETE /brands`, `/categories` and `/products` give 401, 403, then 404 for the admin on a missing ID.
- **Creates and updates fail — no auth at all.** With no token, `POST /products`, `POST /brands` and `POST /categories` return 201. `PATCH /products/{id}` changed a real product's price to 0.01, and `PUT /brands/{id}` returns 200. The same works with a customer token → **D-007 (Critical)**, sent to the client lead at 18:15.
- **Already known:** a customer can search all users (`GET /users/search`) — D-003 from Day 4.

**Evidence:**
- `tests/ts204-admin-access.spec.ts`, green in CI: 22 customer page tests, 16 admin page controls, 1 guest test, 6 API role checks, 3 `test.fail()` checks for D-007, and 1 admin write control.
- Mutation check: running the customer page tests with the admin's session makes all 22 fail, as they should.

## Automation notes (review checklist run)
- **Roles and controls:** each test runs as the role its name says, and every "blocked" check has an admin or allowed control.
- **Assertions:** exact status codes and exact product lists (no `> 0`), with no hard waits. The tests wait for the search response before reading results.
- **Data:** writes clean up after themselves (brands and categories created by the D-007 checks are deleted by the admin). The product "update" check sends the product's current price, so the catalog never changes even while the defect exists.
- **Repeatability:** run 3 times with 2 workers locally: 176/176 passed.
- **One flake to watch:** in the very first local run, the admin's `DELETE /brands/{id}` returned 401 once, right after the same token created the brand. It didn't repeat in 4 later runs (236 tests). Not hidden with a retry; I'll watch it in CI.
