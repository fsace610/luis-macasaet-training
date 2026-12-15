# Status — Thu Dec 10 (to the client lead)

**Summary:** As agreed, TS-201 and TS-204 are automated and green in CI. Testing found a **critical security defect** (D-007): anyone can change products, brands and categories without logging in. I sent it to you at 18:15, and it still needs a dev owner. TS-202 was tested manually, and TS-203 is on hold at the PO's request.

## Done (what runs, where)
| What | Where it runs | Result |
|---|---|---|
| TS-201 search: 9 automated tests. Case, word-start partials, multi-word, no match, and the UI compared with the API | GitHub Actions on every PR, plus locally | Green ([run](https://github.com/fsace610/luis-macasaet-training/actions/runs/48524291694): 43 + 43 passed). 1 known defect check (D-005) |
| TS-204 admin access: 70 automated tests. All 22 admin pages as the customer and as a guest, 16 admin page controls that wait for each page's own title, admin-only API role checks | GitHub Actions on every PR, plus locally | Green. 3 known defect checks (D-007) |
| TS-202 sort by price: tested manually across all 6 pages, both directions, in the API and the UI | Manual, local | Pass, apart from D-006 |
| TS-203 phone: tested manually before the hold | Manual, local | On hold; questions sent to the PO |

The suite stayed green after adding these tests, including the 4-worker legacy job.

**Updated after review (Dec 15):** TS-204 went from 49 to 70 tests (the guest check now covers all 22 admin pages), and the checks were tightened. The run linked above is from Dec 10, before that change; the PR's checks show the current run.

## Not done
- **TS-203:** retest and automation wait for the PO's new validation rules (expected tomorrow).
- **TS-202 automation:** manual only today, as agreed. It's a quick candidate to automate next.

## Blocked or at risk
- **D-007 has no dev owner yet.** Until it's fixed, anyone who finds the API can change prices or add products. Please check whether production has the same gap.
- **TS-203 may slip** out of this sprint, depending on when the new rules land.

## Defects found
| ID | Severity | Summary | Ticket | Automated check |
|---|---|---|---|---|
| D-007 | **Critical** | Create and update on products, brands and categories need no login (a price was changed to $0.01 with no token) | TS-204 | Yes (`test.fail`) |
| D-005 | Medium | Search misses partial names inside a word for 4+ character queries ("hammer" misses Sledgehammer) | TS-201 | Yes (`test.fail`) |
| D-006 | Low | Sorting a search changes which products show (6 → 7 for "hammer") | TS-201, TS-202 | No (UI only, found manually) |

D-003 from last week (a customer can search all users) is still open and still covered by its check.

## Next
- **Tomorrow:** retest and automate TS-203 once the PO confirms the rules.
- Automate TS-202 sorting.
- Retest D-007 as soon as a fix is in. Its checks will flag automatically when it's fixed.
