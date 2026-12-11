# D-004 Admin DELETE of a missing user returns 500

**Type:** Defect
**Severity:** Low
**Endpoint:** `DELETE /users/{userId}`
**Test:** "admin deleting a user twice returns 404" (`test.fail`)

## Steps
1. Register a throwaway user, admin deletes it → 204.
2. Admin deletes the same ID again.

## Expected
404 (Swagger lists 204, 401, 403, 404, 405, 409).

## Actual
500 with `{"error":"No query results for model [App\Models\User] <id>"}`, which also leaks the framework model name.
