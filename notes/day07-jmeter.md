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
- The **p95** is the time that 95% of requests are faster than. It shows what the slowest 1 in 20 users experience, so it's the better target for "is this fast enough".
- In my run, the average was 77.7 ms and the p95 was 127 ms. The slowest request took 457 ms, and the average doesn't show it at all.

## Why JMeter's exit code is not a pass/fail
- JMeter exits with 0 when the *run* completes, even if every request failed. It reports how the tool ran, not how the system did.
- So the pass/fail comes from `perf/check-thresholds.mjs`. It reads `statistics.json` and exits 1 when the p95 is 500 ms or more or the errors are 1% or more. That exit code can fail a CI build.
- Proof: pointed at a closed port (`-Jport=3399`), JMeter still exited 0 with 100% errors (2,400 of 2,400), and the check exited 1. On the real run, the check exited 0.
- The red run also shows why the check needs the error rate and not just latency: the failed requests had a p95 of 31 ms, faster than the real run, because a refused connection fails instantly.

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
