# Q-001 Swagger doesn't match observed status codes

**Type:** Open question (contract gaps; behaviour looks correct, docs are missing it)

| Endpoint | Observed | Swagger lists | Question |
|---|---|---|---|
| `GET /users` as customer | 403 | 200, 400, 401 | Add 403 to the contract? |
| `POST /users/login` wrong password | 401 | 200 | Add 401? |
| `POST /users/login` 4th wrong password | 423 "Account locked" | 200 | Add 423 and document the 3-attempt limit? |
| `POST /users/login` empty body | 401 "Invalid login request" | 200 | Should this be 422 like other validation errors? |
| `GET /users/{otherId}` as customer | 404 with "You are not authorized to view this user." | 200, 401, 404, 405 | 404 hides the record, but the message says it exists. 403, or a generic 404 message? |
| `POST /users/register` duplicate email | 409 | 201, 400, 401, 403, 409 | Matches. Listed for completeness. |
