import { readFileSync } from 'node:fs';

const file = process.argv[2] ?? 'perf/results/load-report/statistics.json';
const P95_LIMIT_MS = 500;
const ERROR_LIMIT_PCT = 1;

const total = JSON.parse(readFileSync(file, 'utf8')).Total;
if (!total || total.sampleCount === 0) {
  console.error(`FAIL: no samples in ${file}`);
  process.exit(1);
}

const p95 = total.pct2ResTime;
const errors = total.errorPct;
const failures = [];
if (!(p95 < P95_LIMIT_MS)) failures.push(`p95 ${p95} ms is not under ${P95_LIMIT_MS} ms`);
if (!(errors < ERROR_LIMIT_PCT)) failures.push(`errors ${errors}% are not under ${ERROR_LIMIT_PCT}%`);

console.log(`${file}: ${total.sampleCount} samples, p95 ${p95} ms, errors ${errors}%, ${total.throughput.toFixed(1)} req/s`);
if (failures.length) {
  console.error(`FAIL: ${failures.join('; ')}`);
  process.exit(1);
}
console.log(`PASS: p95 < ${P95_LIMIT_MS} ms and errors < ${ERROR_LIMIT_PCT}%`);
