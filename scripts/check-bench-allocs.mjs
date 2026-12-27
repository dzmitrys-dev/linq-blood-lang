// Fails CI when deterministic allocation metrics grow beyond benchmarks/baseline.json.
// Usage: node scripts/check-bench-allocs.mjs <blood-bench-json-file> [baseline.json]
import { readFileSync } from 'node:fs';

const currentPath = process.argv[2];
const baselinePath = process.argv[3] ?? 'benchmarks/baseline.json';
if (!currentPath) {
  console.error('usage: node scripts/check-bench-allocs.mjs <blood-bench-json-file> [baseline.json]');
  process.exit(2);
}

const current = JSON.parse(readFileSync(currentPath, 'utf8'));
const baseline = JSON.parse(readFileSync(baselinePath, 'utf8'));
if (!current.ok || !Array.isArray(current.benchmarks)) {
  console.error('benchmark run failed: ok is not true or benchmarks is missing');
  process.exit(1);
}
const base = new Map(baseline.rows.map((row) => [row.name, row]));
const fields = [
  ['allocs_per_iter', (row) => row.stats.allocs_per_iter],
  ['heap_bytes_per_iter', (row) => row.stats.heap_bytes_per_iter],
  ['buffer_copies_per_iter', (row) => row.stats.buffer_copies_per_iter],
];

let checked = 0;
const failures = [];
for (const bench of current.benchmarks) {
  const prev = base.get(bench.name);
  if (!prev) {
    failures.push(`${bench.name}: new benchmark is not in ${baselinePath}`);
    continue;
  }
  checked += 1;
  for (const [label, get] of fields) {
    const got = get(bench);
    const want = prev[label === 'allocs_per_iter' ? 'allocs' : label === 'heap_bytes_per_iter' ? 'heap_bytes' : 'buffer_copies'];
    if (got > want) {
      failures.push(`${bench.name}: ${label} ${got} > baseline ${want}`);
    }
  }
}

const missing = [...base.keys()].filter((name) => !current.benchmarks.some((b) => b.name === name));
if (missing.length > 0) failures.push(`baseline benchmarks missing from run: ${missing.join(', ')}`);
if (failures.length > 0) {
  console.error(`benchmark allocation check failed (${failures.length}):`);
  for (const line of failures) console.error(`  ${line}`);
  process.exit(1);
}
console.log(`benchmark allocation check passed: ${checked} benchmarks match ${baselinePath}`);
