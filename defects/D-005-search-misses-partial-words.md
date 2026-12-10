# D-005 Search misses partial names in the middle of a word (4+ characters)

**Type:** Defect (functional)
**Severity:** Medium
**Ticket:** TS-201 ("Partial names and case should match")
**Endpoint:** `GET /products/search?q=`, and the search box in the UI
**Test:** "partial text inside a word matches" (`test.fail`)

## Steps
1. Search for `hammer`.
2. Search for `lier`, `crew` or `rill`.

## Expected
Every product whose name contains the text, in any case:
- `hammer` finds all 7 hammers, including Sledgehammer.
- `lier` finds the 4 pliers, `crew` the 5 screw products and `rill` the 4 drills.

## Actual
- `hammer` returns 6 and misses **Sledgehammer**.
- `lier`, `crew`, `rill`, `iers` and `ammer` return **0**.
- Queries under 4 characters do match inside words: `aw` finds Saw and Claw Hammer.

## Cause (from the API code)
`ProductService::searchProducts` uses a substring match (`LIKE %q%`) for queries under 4 characters. From 4 characters it uses a MariaDB full-text search, which only matches from the **start** of each word. So whether a partial name matches depends on its length.

## Evidence
Every product (50) compared with the search results, on local Toolshop on Dec 10. Case does match correctly: `pliers`, `PLIERS` and `pLiErS` give the same 4 results.
