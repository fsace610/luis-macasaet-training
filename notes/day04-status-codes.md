# Day 4 — Status codes

Each example below is one I saw on my local Toolshop.

| Code | Meaning | Toolshop example |
|---|---|---|
| 200 OK | The request worked and the response has a body. | `POST /users/login` with the right email and password returns `access_token`, `token_type: "bearer"` and `expires_in`. |
| 201 Created | A new resource was created. | `POST /favorites` with a `product_id` returns the new favorite's `id`, `user_id` and `product_id`. |
| 204 No Content | It worked, and there's no body. | `DELETE /favorites/{id}` for my own favorite. |
| 400 Bad Request | The request was understood but refused, here because a value was wrong. | `POST /users/change-password` with the wrong `current_password` returns "Your current password does not matches with the password." |
| 401 Unauthorized | You aren't authenticated: no token, a bad token, or wrong credentials. | `GET /users/me` with no token returns `{"message":"Unauthorized"}`. A wrong password on `POST /users/login` returns `{"error":"Unauthorized"}`. |
| 403 Forbidden | You're authenticated, but this role isn't allowed. | `GET /users` with a customer token returns `{"message":"Forbidden"}`. |
| 404 Not Found | The resource doesn't exist, or the API hides it from you. | `GET /favorites/{id}` after the favorite was deleted. |
| 409 Conflict | It clashes with something that already exists. | `POST /users/register` with an email that's already registered. `POST /favorites` for a product already in my favorites. |
| 422 Unprocessable Content | The body failed validation. | `POST /favorites` with no `product_id` returns `{"product_id":["The product id field is required."]}`. |
| 423 Locked | The resource is locked. | The 4th wrong-password login in a row returns "Account locked, too many failed attempts." After that, even the right password gets 423. |
| 500 Internal Server Error | The server broke. It's never an expected answer, so it's always a defect. | An admin deleting a user that's already deleted returns 500 instead of 404 (D-004). |

## 401 vs 403

- **401: "Who are you?"** The API doesn't know who is calling, because the token is missing, invalid or expired, or the login failed. Logging in or sending a valid token can fix it.
- **403: "I know who you are, and the answer is no."** The token is valid, but this user or role isn't allowed to do this. Logging in again won't help; only a different role or permission will.
- Toolshop example of both: `GET /users` returns 401 with no token, 403 with a customer token, and 200 with an admin token.

## 403 vs 404 for someone else's record

- Instead of 403, an API can return 404 so it doesn't confirm the record exists. Toolshop does this for `GET /users/{otherId}` as a customer, but its message says "You are not authorized to view this user", which gives that away (Q-001).
- In a test, I expect the exact code the contract gives, not just "not 200".
