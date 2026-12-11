# Day plan — Thu Dec 10 (client day, started 18:04)

## Commitment
TS-201 (search) and TS-204 (no admin access for customers) are automated and running in CI by end of day. TS-202 and TS-203 are tested manually today.

## Time split (about 8 hours)
| Time | Work |
|---|---|
| 18:04–18:20 | This plan; check Toolshop is up and reseeded |
| 18:20–19:20 | Explore and test all four tickets manually (UI and API), recording results and evidence as I go |
| 19:20–21:20 | Automate TS-201 and TS-204 on the existing fixtures |
| ~20:04 | PO message about TS-203 expected; reply and replan |
| 21:20–22:00 | Run the review checklist on the new tests; push; get CI green |
| 22:00–22:30 | Retest anything that failed; log defects |
| 22:30–23:00 | Status to the client lead; messages log |
| Buffer | R5 review drill (recorded, 20 min) fits after the status |

## What I'll automate today
- **TS-201 search:**
  - full name, partial name and different case return the right products
  - no match shows the empty message
  - UI results match the API's answer
- **TS-204 admin access:**
  - a customer is sent away from every admin page
  - a customer gets 403 on admin-only APIs
  - positive controls: the admin can open the same pages and call the same APIs

## What stays manual today, and why
- **TS-202 sort:** tested manually in both directions; it's not in today's commitment. It's a good candidate for next sprint's automation.
- **TS-203 phone:** manual only. The validation rules may still change, so automating them now risks rework.
- **Exploratory checks** around each ticket: edge inputs, empty states, error messages.

## Risks today
- **The local environment:** Docker and Toolshop needed restarting this morning. The 4-worker suite is slow on Windows, so CI is the source of truth for green.
- **Shared test accounts:** tests that change the shared customer's data can collide in parallel. New tests must use their own data or fixtures.
- **Unknown admin surface:** the list of "admin pages and admin-only APIs" isn't written down. I'll build it from the UI menu and the API docs, and confirm it with the client lead.
- **The PO's change to TS-203** may move work around mid-day.
