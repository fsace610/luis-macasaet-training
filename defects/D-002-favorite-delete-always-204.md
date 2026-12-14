# D-002 DELETE /favorites/{id} returns 204 when nothing was deleted

**Type:** Defect
**Severity:** Medium
**Endpoint:** `DELETE /favorites/{favoriteId}`
**Tests:** "deleting the same favorite twice returns 404", "customer cannot delete another user's favorite" (`test.fail`)

## Steps and actual
| Case | Actual | Expected (Swagger lists 204, 401, 404, ...) |
|---|---|---|
| Owner deletes, then deletes again | 204, 204 | 204, then 404 |
| Unknown ID | 204 | 404 |
| Customer B deletes customer A's favorite | 204, favorite still exists for A | 404 (or 403), favorite untouched |

## Why it matters
A client can't tell a real delete from a no-op. B's call says "deleted" when it was refused, which hides the authorization check from tests and logs.
