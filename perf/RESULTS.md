# QuickPizza performance results (Days 7–8)

**System under test:** QuickPizza (`ghcr.io/grafana/quickpizza-local`) in Docker on my laptop (8 cores), freshly started. Request: `POST /api/pizza`, the recommendation call the UI makes. JMeter 5.6.3 in CLI mode on the same laptop.

## Does it meet the target?
**Yes, at the target rate, with about 1.6 times headroom on this laptop.**

| Run | Rate | p95 (target < 500 ms) | Errors (target < 1%) | Result |
|---|---|---|---|---|
| Load (`load.jmx`, Day 7) | 40 req/s for 5 min | 127 ms | 0% | Pass |
| Hold | 65 req/s for 5 min | 124 ms | 0% | Pass, and steady |
| Hold | 75 req/s for 5 min | 298 ms | 0.40% | Passes overall, but fails in the last minute |
| Hold | 85 req/s for 5 min | 3,736 ms | 27.4% | Fail |
| Stress (`stress.jmx`) | ramp 40 → 400 req/s, hold 2 min | 5,115 ms overall | 91.9% overall | Fail |

## The highest rate that still meets it: 65 req/s
The ramp gave an estimate of 65–75 req/s. I confirmed it with flat holds (`load.jmx -Jrate=65 -Jduration=5`), each on a fresh container. p95 per minute, with errors where there were any:

| Hold | Minute 1 | Minute 2 | Minute 3 | Minute 4 | Minute 5 |
|---|---|---|---|---|---|
| 65 req/s | 110 ms | 125 ms | 126 ms | 129 ms | 126 ms |
| 75 req/s | 133 ms | 164 ms | 165 ms | 293 ms | **788 ms, 2.1% errors** |
| 85 req/s | 118 ms | 201 ms | 171 ms | **50.8% errors** | **81.3% errors** |

- **65 is the highest rate that held.** 75 was still getting slower when the run ended, so its overall pass is misleading.
- At 75 and 85 the rate was constant but the latency grew, so the limit depends on how long the load lasts, not only on the rate. A 5-minute pass at 65 doesn't prove it holds for an hour.
- **Not the same conditions as the ramp:** the Toolshop containers were stopped for the holds but running during the ramp, so the two aren't directly comparable.

## What the ramp showed
15-second windows from `node perf/windows.mjs perf/results/stress.jtl`. p95 and errors cover all scheduled requests. Delivered leaves out the requests that failed with `BindException` on my machine and never reached QuickPizza.

| Time into the run | Scheduled/s | Delivered/s | Successful/s | p95 | Errors | 500 | 401 | BindException |
|---|---|---|---|---|---|---|---|---|
| 30–45 s | 57 | 57 | 57 | 179 ms | 0% | 0 | 0 | 0 |
| 45–60 s | 68 | 68 | 68 | 482 ms | 0.29% | 3 | 0 | 0 |
| **60–75 s** | **75** | **75** | **64** | **1,207 ms** | **15.6%** | 176 | 0 | 0 |
| 90–105 s | 87 | 87 | 28 | 1,818 ms | 67.8% | 886 | 0 | 0 |
| 195–210 s | 166 | 166 | 2 | 4,934 ms | 98.8% | 2,283 | 181 | 0 |
| 210–225 s | 187 | 92 | 5 | 3,759 ms | 97.6% | 1,151 | 167 | 1,412 |
| 360–375 s (400 req/s hold) | 394 | 102 | 13 | 3,969 ms | 96.7% | 1,226 | 110 | 4,387 |
| 465–480 s (400 req/s hold) | 387 | 83 | 21 | 2,297 ms | 94.6% | 923 | 0 | 4,566 |

- **Scheduled vs delivered:** JMeter scheduled all 110,400 requests, but 56,782 of them failed with `BindException`. Only 53,618 reached QuickPizza, and 8,926 succeeded. During the 400 req/s hold, only about 80–160 req/s were delivered, so this run says nothing about how QuickPizza behaves at 400 req/s.
- **Below about 185 req/s every request was delivered**, so the failures there are QuickPizza's own.
- QuickPizza never completed more than 68 successful requests per second in any window of the ramp.
- **Graphs:**
  - `results/stress-p95-over-time.png`: percentiles of successful requests only, so it flatters the system.
  - `results/stress-response-times-over-time.png`
  - `results/stress-tps-over-time.png`: green is success, red is failure.
  - `results/stress-codes-over-time.png`
- **Data:** `results/stress-statistics.json`, `results/hold65-statistics.json`, `results/hold75-statistics.json`, `results/hold85-statistics.json`, and CPU samples about every 6 s in the matching `-cpu.csv` files (`java_cpu_s` is cumulative). The `.jtl` files are too big to commit.

## What limited it
**What failed:** each `/api/pizza` request calls other QuickPizza endpoints over HTTP, including `POST /api/internal/recommendations`, which stores the result in the database. Under load these calls hit their client timeout ("Client.Timeout exceeded"), and the outer request returns 500.

**Why they were slow isn't proven.** The errors show where the timeout fired, not what used up the time. "context canceled" on a database query means the caller gave up and the query was aborted, which would happen whatever made the request slow.

| Suspect | For | Against |
|---|---|---|
| **Storing recommendations (database)** | The save call is the first to time out in the ramp and in the 75 and 85 holds. At 75, it was the only database error logged (89 times). At a steady 75 req/s latency grew over time, and the 28-hour-old container below was slow even at 40 req/s, which fits data building up. | No database timings were measured. The save is also the last step, so it may just be where the time runs out. At 65 req/s, p95 stayed flat for 5 minutes even though recommendations were being stored. |
| **CPU** | During the ramp, the host was already at 87–90% at the knee and 90–100% after it. QuickPizza used about 2.4 cores at the knee and up to 5.6 at the peak. JMeter used about 1.5 cores in the 400 req/s hold, and the Toolshop containers were running. | In the 75 and 85 holds the host was at about 45–70% when the first errors appeared, with QuickPizza on about 2 cores. The samples are 6 s apart, so short peaks could be missed. |

**My hypothesis:** the save path gets slower as stored data grows, and a busy CPU brings the failure forward. The runs that would separate the two are under "What I'd check next".

**Two effects that are easy to misread:**
- **401 "authentication failed" with a valid token**, mostly from about 120 req/s. The logs show "Failed to check token: context canceled" (2,014 times), so the token check was cut off by the same kind of timeout. It isn't an auth bug, and a dashboard of 401s alone would point at the wrong problem.
- **`java.net.BindException`**, from about 185 req/s. Windows ran out of local ports for new connections. This is my machine's limit, not QuickPizza's.

**State matters.** My first stress run used a QuickPizza container that had been up for 28 hours, through Day 7's runs. Right after that run, on the same container, even 40 req/s failed: p95 1,300 ms and 10% errors. A fresh container was back to a p95 of 124 ms. The stress and hold results above are from fresh containers.

## What I'd check next
- **Database or CPU:** rerun the same hold with QuickPizza pinned (`docker run --cpus=4 ...`, then `--cpus=2`), Toolshop stopped and JMeter on another machine. If the limit drops with the cores, it's CPU. If it stays at about the same rate, it isn't.
- **With and without the save:** run the same rate against a read-only endpoint that doesn't store a recommendation. If that holds where `/api/pizza` fails, the save path is the limit.
- **A soak test:** 40 req/s for 30–60 minutes, to see whether latency climbs as recommendations accumulate.
- **A generator that can deliver 400 req/s:** a separate machine, or a wider Windows port range and a shorter TIME_WAIT delay.
- **A finer ramp**, with no file change: `jmeter -n -t perf/stress.jmx -Jtoken=... -Jr1=50 -Jr2=60 -Jr3=70 -Jr4=80 -Jstep=5`.

## Why these numbers can't be quoted to a client as production capacity
- **The environment:** a laptop with Docker Desktop, one container, an embedded database and default settings. Production would have different hardware, more instances, a real database, caches, a load balancer and network latency.
- **The load generator:** it shares the CPU with the app, and it hit its own port limit. Part of what I measured is my laptop.
- **The traffic:** one endpoint with one fixed body. Real traffic mixes endpoints, users, think time and data.
- **The duration:** 5–8 minute runs. My own 75 req/s run got slower over time at a steady rate, so a longer run could give a lower limit.
- **The setup:** a demo app run locally. These numbers compare runs on this setup (before vs after a change) and show *how* it fails. A capacity figure needs a production-like environment and an agreed workload model.
