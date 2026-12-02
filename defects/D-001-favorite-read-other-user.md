# D-001 Customer can read another customer's favorite

**Type:** Defect (broken object-level authorization)
**Severity:** High
**Endpoint:** `GET /favorites/{favoriteId}`
**Test:** `tests/api/day04-api.spec.ts` › "customer cannot read another user's favorite" (`test.fail`)

## Steps
1. Customer A creates a favorite: `POST /favorites` → 201, note `id`.
2. Customer B (seeded customer) calls `GET /favorites/{id}` with their own token.

## Expected
404 (Swagger lists 200, 401, 404, 405; the record should not exist for B). OWASP: deny by default, check ownership on every object.

## Actual
200, body contains A's `user_id` and `product_id`.

## Positive control
Owner A gets 200 for the same request. No token gets 401.
