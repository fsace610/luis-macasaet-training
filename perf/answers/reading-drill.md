# Reading Drill: Answers (Day 8)

**Verdict:** Not fine for launch. The system saturates at ~73 req/s on staging, and the errors are likely a test artifact.

## 1. Does it support "fine for launch"?

No.

| Stage | req/s | p95 | errors | Target (50/s, p95 < 1 s, err < 1%) |
|---|---|---|---|---|
| Hold 30 | 71 | 690 ms | 0.0% | Pass (one account, staging only) |
| Hold 60 | 74 | 1.6 s | 0.2% | Fail (p95) |
| Hold 90 | 73 | 2.8 s | 9.6% | Fail (p95, errors) |

- Headroom is at most 73 / 50 ≈ **1.46×**, which is thin for launch spikes.
- At 90 threads, successful logins drop to about **66/s** (73 × 0.904).
- The "Overall" row mixes three load levels, so judge each stage separately.

## 2. Between Hold 60 and Hold 90

- **Throughput stays flat** (71 → 74 → 73) while threads triple, so the system is saturated from 30 threads on.
- **Latency grows with thread count** (Little's Law: 90 / 73 ≈ 1.23 s, matching the 1.2 s avg). Extra threads only queue.
- **Errors jump to 9.6%, all 423 Locked** (first seen at Hold 60). With one shared account, the likely cause is account lockout, row-lock contention or a concurrent-session limit, not real capacity.
- Fast 423 failures pull the average latency down, so successful logins were likely slower than reported.

## 3. Why this may not show the real capacity

- **One test account:** causes lockouts and contention, and keeps caches unrealistically warm.
- **Closed model, no timers:** the test never actually ran 50 logins/s, and coordinated omission hides queueing.
- **Staging ≠ production:** sizing, data volume, WAF and rate limits may differ.
- **Single generator / IP:** per-IP limits may apply, and generator health wasn't checked.
- **Short, back-to-back holds:** 3 minutes each with no ramp, so queues and lockouts carry over between stages.
- **Only one endpoint:** real login may involve more calls (MFA, token), with other traffic competing for the same resources.
- **Weak assertion:** a 200 doesn't prove a token or session was returned.
- **No server-side metrics:** the bottleneck is unknown.

## 4. Next run and what to watch

**First:** confirm with the developers what returns 423. Rerun Hold 90 with about 1,000 unique accounts.

**Then:**
- CSV with thousands of unique accounts and the full login flow
- Open model: the built-in Open Model Thread Group (JMeter 5.6.3, no plugins)
- 25, 50, 65 and 75 logins/s, each as its own hold, for example `rate(50/sec) random_arrivals(15 min) pause(5 sec)` for the 50/s target
- Soak at 50/s for 30–60 minutes, then a separate breakpoint run
- Production-like environment (or a documented sizing ratio), distributed generators
- Stop if errors > 1% or p95 > 1 s for 2 minutes

**Watch:**
- **Generator:** achieved vs. target rate, CPU, heap
- **Client:** p95/p99 per stage, errors by code and response body, goodput
- **App:** CPU (password hashing), thread pool queue, GC
- **Database:** connection pool waits, lock waits, slow queries
- **Cache / session store, edge:** latency, 423/429 counts, autoscaling events

## Suggested channel reply

> Login on staging saturates at ~73 req/s (target 50/s, ~1.46× headroom). p95 meets <1 s only at 30 threads (1.6 s at 60, 2.8 s at 90). The 9.6% errors at 90 are all 423s, likely from one shared test account. **Not launch-ready yet.** Rerunning with unique accounts, an arrival-rate model and server metrics.
