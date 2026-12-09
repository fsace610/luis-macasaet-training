# QuickPizza performance results (Days 7–8)

**System under test:** QuickPizza (`ghcr.io/grafana/quickpizza-local`) in Docker on my laptop (8 cores), freshly started. Request: `POST /api/pizza`, the recommendation call the UI makes. JMeter 5.6.3 in CLI mode on the same laptop.

## Does it meet the target?
**Yes, at the target rate. It has very little headroom.**

| Run | Rate | p95 (target < 500 ms) | Errors (target < 1%) | Result |
|---|---|---|---|---|
| Load (`load.jmx`, Day 7) | 40 req/s for 5 min | 127 ms | 0% | Pass |
| Stress (`stress.jmx`) | ramp 40 → 400 req/s, hold 2 min | 5,115 ms overall | 91.9% overall | Fail from about 75 req/s |

## The highest rate that still meets it: about 65 req/s
From the stress run in 15-second windows (the same data as the 10-second graphs):

| Time into the run | Achieved req/s | p95 | Errors |
|---|---|---|---|
| 30–45 s | 57 | 179 ms | 0% |
| 45–60 s | 68 | 482 ms | 0.29% (just inside) |
| **60–75 s** | **75** | **1,207 ms** | **15.6%** ← both limits crossed here |
| 90–105 s | 87 | 1,818 ms | 67.8% |
| hold at 400 req/s | about 400 sent | about 4,000 ms | about 97% |

- **The knee is between 68 and 75 req/s.** p95 and errors cross their limits in the same window. The target (40 req/s) is only about 1.6 times below the breaking point.
- **Achieved vs target throughput:** JMeter did send the requested rate, about 400 req/s during the hold. But QuickPizza never completed more than **68 successful requests per second** in any 15-second window. Above the knee, extra load only adds failures.
- **Graphs:**
  - `results/stress-p95-over-time.png`: percentiles of successful requests only, so it flatters the system.
  - `results/stress-response-times-over-time.png`
  - `results/stress-tps-over-time.png`: green is success, red is failure.
  - `results/stress-codes-over-time.png`
- **Statistics:** `results/stress-statistics.json`.

## What limited it
1. **QuickPizza's own internal calls (500s).** Each `/api/pizza` request calls other QuickPizza endpoints over HTTP: ingredients, tools and doughs, and `POST /api/internal/recommendations` to store the result in its database. Under load these calls hit their client timeouts ("Client.Timeout exceeded", "context deadline exceeded"), so the outer request returns 500. Underneath, the database queries are what time out: "Failed to save recommendation", "Failed to get ingredients from database" and "Failed to get tools from database", all with "context canceled". The first error in the run was "Failed to save recommendation", so the database is the bottleneck.
2. **401 "authentication failed" with a valid token**, from about 110 req/s. The logs show "Failed to check token: context canceled" (2,014 times). The token check is a database query that timed out, so a busy database shows up as an auth failure. A dashboard of 401s alone would point at the wrong problem.
3. **The load generator, above about 185 req/s.** JMeter started failing with `java.net.BindException`: Windows ran out of local ports for new connections. Above that point, part of the "errors" are my machine's limit, not QuickPizza's.
4. **Shared CPU.** Host CPU was 78–100% during the ramp, against about 27% at rest. QuickPizza used up to about 4.5 of the 8 cores, and JMeter about 1 core. The Toolshop containers were also running. JMeter and the app compete for the same CPU, so the knee may be lower than on separate machines.

**State matters.** My first stress run used a QuickPizza container that had been up for 28 hours, through Day 7's runs. Right after that run, on the same container, even 40 req/s failed: p95 1,300 ms and 10% errors. A fresh container was back to a p95 of 124 ms. The stress results above are from a fresh container.

## What I'd check next
- **The database:** QuickPizza's DB timing and how it grows with stored recommendations. Run the 40 req/s load for longer (30–60 min) to see whether latency climbs as data accumulates. This is a soak test.
- **Internal calls:** QuickPizza's client timeouts, and its database connection limits for those calls.
- **A fairer setup:** run JMeter from a separate machine, or raise the Windows port range and shorten the TIME_WAIT delay, so the load generator isn't the bottleneck. Stop Toolshop during the run.
- **A finer ramp:** rerun between 50 and 90 req/s with longer holds, to pin the knee down.

## Why these numbers can't be quoted to a client as production capacity
- **The environment:** a laptop with Docker Desktop, one container, an embedded database and default settings. Production would have different hardware, more instances, a real database, caches, a load balancer and network latency.
- **The load generator:** it shares the CPU with the app, and it hit its own port limit. Part of what I measured is my laptop.
- **The traffic:** one endpoint with one fixed body. Real traffic mixes endpoints, users, think time and data.
- **The duration:** 5–8 minute runs. My own first run showed the results change as data accumulates.
- **The setup:** a demo app run locally. These numbers compare runs on this setup (before vs after a change) and show *how* it fails. A capacity figure needs a production-like environment and an agreed workload model.
