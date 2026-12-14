import { readFileSync } from 'node:fs';

// Usage: node perf/check-thresholds.mjs [statistics.json] [rate per second] [duration in seconds]
// Exit codes: 0 = pass, 1 = a threshold was missed, 2 = the results could not be evaluated
const [file = 'perf/results/load-report/statistics.json', rateArg = '40', durationArg = '300'] = process.argv.slice(2);
const TARGET_RATE = Number(rateArg);
const DURATION_S = Number(durationArg);
const P95_LIMIT_MS = 500;
const ERROR_LIMIT_PCT = 1;
const MIN_ACHIEVED = 0.95;

function cannotEvaluate(reason) {
  console.error(`FAIL: ${reason}`);
  process.exit(2);
}

if (!(TARGET_RATE > 0 && DURATION_S > 0)) {
  cannotEvaluate(`rate and duration must be positive numbers, got "${rateArg}" and "${durationArg}"`);
}

let total;
try {
  total = JSON.parse(readFileSync(file, 'utf8')).Total;
} catch (error) {
  cannotEvaluate(`cannot read ${file}: ${error.message}`);
}

const { sampleCount, pct2ResTime: p95, errorPct: errors, throughput } = total ?? {};
if (![sampleCount, p95, errors, throughput].every(Number.isFinite)) {
  cannotEvaluate(`cannot read ${file}: Total is missing sampleCount, pct2ResTime, errorPct or throughput`);
}

const targetSamples = TARGET_RATE * DURATION_S;
const failures = [];
if (throughput < TARGET_RATE * MIN_ACHIEVED) failures.push(`achieved ${throughput.toFixed(1)} req/s, target ${TARGET_RATE} req/s`);
if (sampleCount < targetSamples * MIN_ACHIEVED) failures.push(`only ${sampleCount} samples, target ${targetSamples} (${TARGET_RATE} req/s for ${DURATION_S} s)`);
if (p95 >= P95_LIMIT_MS) failures.push(`p95 ${p95} ms is not under ${P95_LIMIT_MS} ms`);
if (errors >= ERROR_LIMIT_PCT) failures.push(`errors ${errors}% are not under ${ERROR_LIMIT_PCT}%`);

console.log(`${file}: ${sampleCount} samples, p95 ${p95} ms, errors ${errors}%, ${throughput.toFixed(1)} req/s`);
if (failures.length) {
  console.error(`FAIL: ${failures.join('; ')}`);
  process.exit(1);
}
console.log(`PASS: p95 < ${P95_LIMIT_MS} ms, errors < ${ERROR_LIMIT_PCT}%, ${TARGET_RATE} req/s held for ${DURATION_S} s`);
