# D-007 Anyone can create and change products, brands and categories without logging in

**Type:** Defect (authorization, security)
**Severity:** Critical
**Ticket:** TS-204
**Endpoints:** `POST /products`, `PATCH /products/{id}`, `POST /brands`, `PUT /brands/{id}`, `POST /categories`
**Tests:** "customer cannot create a brand", "a guest cannot create a category" and "customer cannot update a product" (`test.fail`)

## Steps
1. With **no token**, `PATCH /products/{id}` with `{"price": 0.01}` on a real product.
2. `GET /products/{id}`.
3. With no token, `POST /products`, `POST /brands` and `POST /categories` with valid bodies.

## Expected
401 with no token and 403 for a customer. Changing the catalog is an admin action; the admin pages are guarded in the UI.

## Contract
The OpenAPI file (`storage/api-docs/api-docs.json`, version 5.0.0) declares **no security** on `POST`, `PUT` and `PATCH` for `/products`, `/brands` and `/categories`. Only `DELETE` declares it ("Admin role is required"), and the API code matches: the controllers apply `role:admin` to `destroy` only.

So the contract allows anonymous catalog writes. I'm keeping the severity at Critical because of the anonymous price change, but it's a question for the product owner: **the contract allows this; please confirm that anonymous catalog writes are intended.** If they aren't, both the contract and the API need the admin check.

## Actual
- Step 1 returns 200 `{"success":true}`, and step 2 shows the price is now 0.01.
- Step 3 returns 201 and creates each record.
- The same happens with a customer token.
- An empty body gets 422 even without a token, so validation runs and there is no auth check at all.

## Impact
Anyone on the internet can change prices, rename brands, or add products and categories to the shop.

## Positive control
- The admin can do the same calls: 201, 200 and 204 on delete.
- `DELETE /products/{id}`, `DELETE /brands/{id}` and `DELETE /categories/{id}` correctly return 401 with no token and 403 for a customer, so delete is protected and create and update are not.

## Evidence
Run on local Toolshop on Dec 10, 18:12. Adjustable Wrench went from 20.33 to 0.01 with no token. The admin restored it to 20.33, and every record created was deleted.
