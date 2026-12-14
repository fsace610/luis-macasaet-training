# Day 7 — JMeter load test at a target rate

## Thread Group vs Open Model Thread Group
- **Thread Group (closed model):** a fixed number of users. Each user sends a request, waits for the answer, then sends the next. When the server slows down, the users wait longer, so fewer requests arrive. The load drops exactly when the system struggles, which hides the problem.
- **Open Model Thread Group (open model):** a fixed arrival rate, for example `rate(40/sec) random_arrivals(5 min)`. New requests keep arriving at 40 per second whether or not earlier ones have finished, like real visitors on a website. When the server slows down, requests pile up, and the latency and errors show it.
- I used the open model because the target is a rate (40 requests per second), not a number of users.

## Why build in the GUI but never run load from it
- The GUI is for building and debugging the plan: adding elements, checking one request in View Results Tree.
- Running load from the GUI uses a lot of CPU and memory on drawing and listeners. The load generator itself becomes the bottleneck, so the results measure JMeter, not the system.
- Load runs use CLI mode (`jmeter -n`), and the plan is saved without View Results Tree or other GUI listeners. Results go to a `.jtl` file and the HTML dashboard.

## p95 vs average
- The **average** hides the slow requests: many fast responses pull it down, even if some users wait a long time.
- The **p95** is the boundary that 95% of requests stay within, so it's the better target for "is this fast enough". It doesn't say how much longer the slowest 5% took.
- In my run, 95% of requests finished in 127 ms or less. The slowest 5% took longer, up to 457 ms (p99 158 ms). The average (77.7 ms) hides that tail entirely; the p95 shows where it starts.

## Why JMeter's exit code is not a pass/fail
- JMeter exits with 0 when the *run* completes, even if every request failed. It reports how the tool ran, not how the system did.
- So the pass/fail comes from `perf/check-thresholds.mjs`. It reads `statistics.json` and fails when the p95 is 500 ms or more, the errors are 1% or more, or the run reached less than 95% of the target rate or of the expected samples (rate × duration). That exit code can fail a CI build.
- Exit codes: 0 = pass, 1 = a threshold was missed, 2 = the results could not be evaluated (missing file, invalid JSON, missing fields).
- Proof: pointed at a closed port (`-Jport=3399`), JMeter still exited 0 with 100% errors (2,400 of 2,400), and the check exited 1. On the real run, the check exited 0.
- The red run also shows why the check needs the error rate and not just latency: the failed requests had a p95 of 31 ms, faster than the real run, because a refused connection fails instantly.

## How to run it
The token has no default, so no credential lives in the repo. Any 16 characters work on local QuickPizza. Without `-Jtoken`, every request gets a 401 and the check fails.
```
jmeter -n -t perf/load.jmx -Jtoken=$QUICKPIZZA_TOKEN -l perf/results/load.jtl -e -o perf/results/load-report
npm run perf:check
```
Re-check the committed results, or a run with another rate and duration (file, requests per second, seconds):
```
node perf/check-thresholds.mjs perf/results/load-statistics.json
node perf/check-thresholds.mjs perf/results/smoke-report/statistics.json 40 60
```

## Why never load-test a public site
- A load test is real traffic. On a site I don't own, it can slow it down or take it down for real users, and it looks like a denial-of-service attack.
- It can break the site's terms of use or the law, and get my IP or the company's blocked.
- I don't control the environment, so I can't tell whether a slow result is my test, other users or the site's own limits.
- So I only run load against QuickPizza on my own machine (`localhost:3333`).

## Results (local QuickPizza, 40 req/s for 5 minutes)
| Metric | Target | Result |
|---|---|---|
| Throughput | 40 req/s | 40.04 req/s |
| Samples | — | 12,000 |
| p95 (`Total.pct2ResTime`) | under 500 ms | 127 ms |
| Errors (`Total.errorPct`) | under 1% | 0% |

**Note on the end of the run:** in the first smoke run, 3 requests failed with "Socket closed" in the last millisecond. They were still in flight when the schedule ended and JMeter closed their connections. I added `pause(5 sec)` at the end of the schedule so in-flight requests finish. Because of that pause, JMeter's console summary shows 39.4/s over 5 min 5 s. The dashboard measures from the first to the last request, so it shows 40.04/s.

**No warm-up ramp:** the run starts at the full 40 req/s, as the target asks, so cold-start effects would count in the results. They didn't cause the 457 ms maximum: that came from a short burst of slow requests about 22 seconds in, while the first 5 seconds peaked at 203 ms. A ramp, for example `rate(0/sec) random_arrivals(30 sec) rate(40/sec)`, is a possible next step, but its samples would be included in the totals.
