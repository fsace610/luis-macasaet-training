# D-006 Sorting a search changes which products are shown

**Type:** Defect (functional)
**Severity:** Low
**Tickets:** TS-201, TS-202
**Endpoints:** `GET /products/search?q=` (search) vs `QUERY /products` with `q` in the body (sort after a search)

## Steps
1. On the home page, search for `hammer`.
2. Choose Sort → Price (Low - High).

## Expected
The same products as step 1, now ordered by price.

## Actual
- Step 1 shows **6** products.
- Step 2 shows **7**: Sledgehammer appears.

## Cause
The search goes to `/products/search` (full-text, see D-005). Sorting sends `{"q":"hammer","sort":"price,asc",...}` to `/products`, which matches names differently. The two code paths disagree about what matches.

## Evidence
Network requests and product lists captured in the UI on local Toolshop on Dec 10. Sorting alone, with no search, is correct across all 6 pages in both directions.
