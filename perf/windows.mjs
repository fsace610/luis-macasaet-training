import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';

// Usage: node perf/windows.mjs [results.jtl] [window in seconds]
const [file = 'perf/results/stress.jtl', size = '15'] = process.argv.slice(2);
const WINDOW_MS = Number(size) * 1000;

// Delivered/s leaves out BindException, which fails on the load generator before anything is sent.
// Only the leading columns are read (timeStamp, elapsed, label, responseCode), so commas in later messages don't matter.
const samples = [];
for await (const line of createInterface({ input: createReadStream(file) })) {
  const [timeStamp, elapsed, , code] = line.split(',');
  if (/^\d{13}$/.test(timeStamp)) samples.push({ at: Number(timeStamp), elapsed: Number(elapsed), code });
}

const start = samples.reduce((min, s) => Math.min(min, s.at), Infinity);
const windows = new Map();
for (const s of samples) {
  const key = Math.floor((s.at - start) / WINDOW_MS);
  if (!windows.has(key)) windows.set(key, []);
  windows.get(key).push(s);
}

console.log('| Window (s) | Scheduled/s | Delivered/s | OK/s | p95 (ms) | Errors | 500 | 401 | BindException | Other |');
console.log('|---|---|---|---|---|---|---|---|---|---|');
for (const [key, list] of [...windows].sort((a, b) => a[0] - b[0])) {
  const count = (test) => list.filter((s) => test(s.code)).length;
  const perSecond = (n) => (n / (WINDOW_MS / 1000)).toFixed(1);
  const ok = count((c) => c === '200');
  const bind = count((c) => c.includes('BindException'));
  const e500 = count((c) => c === '500');
  const e401 = count((c) => c === '401');
  const times = list.map((s) => s.elapsed).sort((a, b) => a - b);
  const p95 = times[Math.ceil(times.length * 0.95) - 1];
  console.log(
    `| ${key * size}–${(key + 1) * size} | ${perSecond(list.length)} | ${perSecond(list.length - bind)} | ${perSecond(ok)} | ${p95} ` +
      `| ${((100 * (list.length - ok)) / list.length).toFixed(2)}% | ${e500} | ${e401} | ${bind} | ${list.length - ok - e500 - e401 - bind} |`,
  );
}
