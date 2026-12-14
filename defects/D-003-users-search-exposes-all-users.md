# D-003 Customer can search all users and see their personal data

**Type:** Defect (authorization, data exposure)
**Severity:** High
**Endpoint:** `GET /users/search?q=`
**Test:** "customer cannot search users" (`test.fail`)

## Steps
1. Log in as the seeded customer.
2. `GET /users/search?q=a`.

## Expected
403, the same as `GET /users` for a customer. Listing users is an admin action.

## Actual
200 with every matching user, including `email`, `phone`, `dob` and `address`.

## Positive control
Admin gets 200 for the same request. No token gets 401. Customer gets 403 on `GET /users`.
