# Day 3 — Retries and flaky tests

Playwright's default is 0 retries, so a failing test fails straight away. My config sets `retries: process.env.CI ? 2 : 0`: in CI a failed test is retried up to 2 times, and with `trace: 'on-first-retry'` the trace is recorded on the first retry, while locally a failure shows immediately.

A test is "flaky" when it fails at least once and then passes on a retry. By default a flaky test doesn't fail the run, so CI stays green unless the fail-on-flaky setting is turned on. "Flaky" describes the result, not the cause: the problem could be in the test, the app, or the environment.

A retry hides a real defect whenever the app itself behaves inconsistently, because real users hit those failures too. Common cases are race conditions (double submits, clicking before the page is ready), intermittent backend errors or timeouts, failures on a cold cache or first load that pass once things are warm, a failed attempt leaving data behind that lets the retry pass, bugs that only appear with certain data or timing, and session, token, or 2FA timing problems. The rule of thumb: if a user would also hit the failure, it's a defect, not flakiness, so check the trace from the failed attempt before calling a test flaky.

My quarantine rule: triage first and work out whether the cause is the test, the app, or the environment. Only tests that fail because of the test or the environment are quarantined; app bugs get a bug report, and the test is marked as expected to fail instead. `test.fixme` is used only when a test meets a set flakiness threshold, not after a single failure. Every quarantine needs a ticket, a named owner, an expiry date, and a note on what coverage is lost meanwhile. Quarantined tests are tagged so they're easy to find, and the list is reviewed regularly. By the expiry date the test is fixed, rewritten, or deleted; leaving it in quarantine isn't an option.

In short, a retry helps you find the problem but doesn't fix it, and a quarantine without a ticket, an owner, and a deadline becomes a graveyard of tests.
