# Toolshop automation plan — first 6 weeks

In 6 weeks, about half of the 300 regression cases (the highest-risk ones) will run as automated tests in github actions and on demand. A full manual regression should drop from 3 days to about 1. Every Friday you get one number to check: **regression cases covered by tests passing in CI on `main`**, against that week's target.

## How progress is measured
- **What counts:** a case is "automated" only when its test is merged and passing on github actions when ran. Tests that are written but not merged, or still failing, don't count.
- **Tracking:** each test is tagged with its spreadsheet ID, so the coverage count comes straight from the CI report.
- **Friday status:**
  - Cases covered against the target
  - Pass rate
  - Flaky tests
  - Run time
  - A link to the run
  - If I'm behind, I say so plainly with a new date.

## Week-by-week milestones (targets are cumulative, in CI on `main`)
| Week | Focus | Target |
|---|---|---|
| 1 | Sort the 300 cases by risk and decide which to automate (and which are duplicates or obsolete). Set up the CI job in GitHub Actions with a seeded test environment and a saved login for each role. First smoke tests. | CI green on `main`, 10 cases |
| 2 (release) | Smoke suite: login and roles, search, cart, checkout happy path. It runs before the release. | 30 cases |
| 3 | API layer: auth, users, products, favorites, cart, and permission checks (401/403 and other users' records). | 60 cases |
| 4 (release) | Critical UI paths: checkout and payment, orders, invoices. Sharded runs so CI stays under 15 minutes. | 90 cases; manual regression about 2 days |
| 5 | Admin flows: products, orders, users. Clean-up so no test depends on another. | 120 cases |
| 6 (release) | Fill gaps found in releases, stabilise flaky tests, write a short handover guide. | 150 cases; manual regression about 1 day |

The targets will be confirmed after the week-1 sorting: if many cases turn out to be duplicates or obsolete, the denominator shrinks and I'll restate the targets.

## How I split my time
- **Proposed split:**
  - About **50% sprint tickets** (6–10 per sprint, tested inside the sprint). Tickets come first because they block the release.
  - About **40% automation**, in protected blocks every day.
  - About **10% release regression and reporting.**
  - In release weeks, more time goes to regression. In the other weeks, more goes to automation.
- **Agreeing it with the client:**
  - I'll propose this split to you in week 1 and confirm it in writing.
  - We'll review it at each sprint review.
  - If ticket load spikes, I'll tell you the same day which milestone moves and by how much, rather than slipping quietly.

## What stays manual, and why
- **Exploratory testing of new features:** it finds what scripted tests can't, and new features change too fast to automate in the same sprint.
- **Visual, layout, usability and accessibility judgement:** a person judges these better. I may add simple automated checks later.
- **Real third-party integrations** (actual payment providers, real email delivery): these can't run safely or repeatably in CI. CI covers our side with test modes.
- **Cases whose rules are still changing:** automating them now means rewriting them next sprint.
- **Rare, low-risk admin configuration:** it costs more to automate than to check by hand before a release.

## Risks I see now
1. **Test environment:** CI needs a seeded environment it can reset. If the app can't run inside CI, I'll need a dedicated staging environment in week 1, or the milestones slip.
2. **Ticket load:** a heavy sprint can use up the automation time. The weekly number makes this visible early.
3. **Flaky tests:** they make people stop trusting CI. My rule is that a flaky test is fixed or quarantined (with a ticket, an owner and a deadline) within 2 days.
4. **Unstable selectors:** I'll ask the developers to add `data-test` attributes, because without them tests break on harmless UI changes.
5. **Outdated or ambiguous spreadsheet cases:** I'll flag these during the week-1 sorting and need a product owner to confirm them.
6. **One QA:** if I'm away, nobody covers. The handover guide and readable tests reduce this.
