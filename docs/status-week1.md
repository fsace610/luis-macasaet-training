# Status — Week 1 (Thu Nov 26 – Thu Dec 3)

**Summary:** The Playwright framework is in place: logins per role, isolated fixtures and parallel-safe tests, plus an API suite that covers authorization. It runs green locally and in sharded CI on GitHub (24 tests passed, plus the per-role login setup in each shard), and I found 4 defects in Toolshop, 2 of them high severity. The first two CI runs failed; the cause is fixed and the run is now [green](https://github.com/fsace610/luis-macasaet-training/actions/runs/47139160658).

## Done
| What | Where it runs | Link |
|---|---|---|
| Local Toolshop and QuickPizza environments; repo protected; baselines and exercises recorded | Local | `main`, branch `day-01-exercise-e` |
| Setup project that saves a login for customer and admin; `test.extend` fixtures that clean up after themselves; role tests (customer blocked from admin, admin allowed) | Local, 4 workers | [PR #1](https://github.com/fsace610/luis-macasaet-training/pull/1) |
| Order-dependent drill fixed; whole suite passes alone, repeated 3× and in parallel; notes on retries and quarantining flaky tests | Local, `--repeat-each=3 --workers=4` | [PR #2](https://github.com/fsace610/luis-macasaet-training/pull/2) |
| API suite: 18 tests with exact status codes, authorization negatives with positive controls, no data left behind. **4 defects** logged (2 high: one customer can read another's favorites; any customer can list every user's personal data) plus 1 open question | Local, 74/74 over 3 repeats | [PR #3](https://github.com/fsace610/luis-macasaet-training/pull/3), `defects/` |
| Sharded CI workflow (Toolshop started inside the job, 2 shards, one merged report); 6-week automation plan | GitHub Actions on every PR: 2 shards, 24 tests passed | [PR #4](https://github.com/fsace610/luis-macasaet-training/pull/4), [green run](https://github.com/fsace610/luis-macasaet-training/actions/runs/47139160658) |
| CI gate proof: a deliberately broken assertion turned the run red, the revert turned it green, and `main` now requires both test shards and the merged report to pass | GitHub Actions | [red run](https://github.com/fsace610/luis-macasaet-training/actions/runs/47137613662), [green run](https://github.com/fsace610/luis-macasaet-training/actions/runs/47139160658) |
| Review drills R1–R3 (20 minutes each, no AI) | — | `review-drills/answers/` |

## Not done
- **Checkpoint video:** due with today's report.
- **PRs #1–#4:** open, waiting for review.

## Blocked or at risk
- **CI on GitHub (resolved setback):** the first two runs failed. Toolshop started in both shards, but its API returned 500 because the API's storage folder belonged to the wrong user inside the CI container. The first fix ran without permission to change that; the second ran it as root, and the third run was [green](https://github.com/fsace610/luis-macasaet-training/actions/runs/47134119721) (24 tests passed).
- **Stacked PRs (risk):** each PR builds on the one before (#1 → #2 → #3 → #4), so a delay reviewing #1 holds up all of them. Reviewing #1 first unblocks the rest.

## Next (Week 2)
- **Mon Dec 7:** triage an inherited test suite; write an AI test review checklist.
- **Tue Dec 8 – Wed Dec 9:** JMeter load test at a target rate; then a stress ramp and a results write-up.
- **Thu Dec 10:** client-week simulation (sprint tickets, automation in CI, status).
- **Fri Dec 11:** post-assessment and walkthrough video.
