# Benchmarks

This document records reproducible latency and allocation benchmarks for the `linq`
package on Blood 0.0.24. The suite compares three ways to express the same operation
over the same input: **direct** manual loops (no `linq`), **eager** `Seq<T>` pipelines
(`linq.from_vec`), and **lazy** `linq.iter.from` pipelines over a native `std.Range`.
It also measures the explicit **buffering** adapters (`order_by`, `group_by`,
`distinct`, `chunk`) separately from the **streaming** adapters, because streaming
zero-allocation guarantees (`@budget`) do not apply to buffering operations.

The benchmarks are 31 private `bench_*` functions in the workspace member
[`examples/src/bench.blood`](../examples/src/bench.blood):

- 21 core benchmarks: `where`, `select`, `filter_map`, `take`, `skip`, `to_vec` and
  `fold` × direct/eager/lazy.
- 8 buffering benchmarks: `order_by`, `group_by`, `distinct` and `chunk` ×
  eager/lazy.
- 2 SQL builder build benchmarks: `linq.sql` typed `SELECT` build + render versus a
  hand-written `pkg/sql` `sql"..."` query with the same clauses and three bound values.

All benchmark functions are private (`fn bench_*(mut b: std.perf.Bencher) -> u64`), so
they are discovered by `blood bench` without adding anything to the public API. They
live in the `examples` workspace member rather than the library package because
`std.perf.Bencher.step` uses the machine itself (`std.sys.Host`, granted only to a
program root); keeping them out of the library sources lets `blood check` succeed in
a fresh downstream consumer.

## Environment

- **Toolchain:** Blood 0.0.24 (store vintage `#e480e909`)
- **C compiler:** Clang 21.1.8 (`Ubuntu clang version 21.1.8 (6ubuntu1)`)
- **Host:** x86_64 Linux, Ubuntu 26.04.1 LTS (kernel `7.0.0-38-generic`), Intel Core
  i9-10900 CPU @ 2.80GHz; local development machine (not CI)
- **CPU target:** default `x86-64-v3`
- **Benchmark mode:** release `-O3` (performed by the `blood bench` harness)
- **Run date:** 2026-12-27

## Methodology

- **Input:** N = 1024 values `0..1024`, built once before `while b.step()` by the private
  helper `perf_input_u64` (deliberately not named `bench_*` so the harness ignores it).
  Inputs are deterministic.
- **Direct baseline:** manual `for` loop over the shared input `Vec<u64>`; no `linq`
  calls and no input allocation inside `b.step()`.
- **Eager form:** `linq.from_vec(xs.clone())`; the per-iteration `xs.clone()` is the
  eager ownership cost and is included in eager `allocs_per_iter`,
  `heap_bytes_per_iter`, `buffer_copies_per_iter` and latency. This cost is disclosed,
  not hidden — `bench_fold_eager` isolates it (1 alloc / 8200 bytes / 1 buffer copy per
  iter versus 0 for direct and lazy).
- **Lazy form:** `linq.iter.from(0u64..1024u64)` over a native `std.Range` source (the
  same values, without an input `Vec`). Lazy variants therefore allocate no input
  buffer; streaming adapters stay zero-allocation and buffering adapters allocate by
  design.
- **Checksum:** every `bench_*` returns the `black_box()`ed result of the **last**
  iteration (never an accumulator across iterations), so `blood bench --compare`
  checksums are deterministic and independent of how many iterations a sample runs.
- **Samples:** `--samples 5` for the collection results below and `--samples 7` for the SQL
  builder pair; `blood bench` runs release `-O3` and reports `median_ns_per_iter` (plus p95,
  checksum and allocation fields) in `--json` and in the `--save` baseline.
- **Metrics:** latency (`median_ns_per_iter` and p95 in `--json`), plus per-iteration
  allocation fields `allocs_per_iter`, `heap_bytes_per_iter` and
  `buffer_copies_per_iter`.

## Reproducing

Run from the repository root (workspace root):

```bash
# Latency + allocation JSON for all 31 benchmarks (does not write a file)
blood bench -k bench_ --json

# Recorded run: 5 samples per benchmark
blood bench -k bench_ --samples 5 --json

# Save a same-host baseline v1 and verify the checksums against it
blood bench -k bench_ --samples 5 --save benchmarks/baseline.json
blood bench -k bench_ --samples 5 --compare benchmarks/baseline.json

# Streaming zero-allocation proofs (@budget wrappers)
blood test -k "lazy zero allocation"

# Buffering allocation measurement test
blood test -k "lazy buffering allocates"

# Allocation profile of the runnable eager example
blood profile examples.eager.main --alloc
```

`blood bench --json` prints the machine-readable report; only `--save` writes the
baseline file. `blood test -k "lazy zero allocation"` runs 4 tests covering 9
`@budget(max_heap_allocs: 0)` wrappers, and `blood test -k "lazy buffering allocates"`
runs the buffering allocation measurement test.

## Results

Observed medians (`median_ns_per_iter`, ns/iter) from the recorded
`blood bench -k bench_ --samples 5 --json` run when the suite had 29 collection benchmarks
(`ok: true`) on the host above. The current suite has 31 benchmarks; the two SQL build-cost
benchmarks are reported separately below.

| Operation | Direct median ns/iter | Eager median ns/iter | Lazy median ns/iter |
|---|---:|---:|---:|
| `where` (even filter + sum) | 219.25 | 717.44 | 890.13 |
| `select` (`x * 3 + 1` + sum) | 531.34 | 1402.20 | 256.49 |
| `filter_map` (`x % 4 == 0` -> `x / 4` + sum) | 217.96 | 681.13 | 549.76 |
| `take(64)` + sum | 374.49 | 405.48 | 1.06 |
| `skip(960)` + sum | 340.31 | 426.67 | 179.54 |
| `where` even -> `to_vec` | 1025.83 | 1079.07 | 508.96 |
| `fold`/`aggregate` sum | 208.59 | 321.44 | 219.89 |

Observed allocation fields (`allocs_per_iter` / `heap_bytes_per_iter` /
`buffer_copies_per_iter`) from the same run:

| Operation | Direct allocs | Eager allocs | Lazy allocs | Direct heap B | Eager heap B | Lazy heap B | Direct copies | Eager copies | Lazy copies |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| `where` | 0 | 9 | 0 | 0 | 16448 | 0 | 0 | 1 | 0 |
| `select` | 0 | 10 | 0 | 0 | 24648 | 0 | 0 | 1 | 0 |
| `filter_map` | 0 | 8 | 0 | 0 | 12344 | 0 | 0 | 1 | 0 |
| `take` | 0 | 6 | 0 | 0 | 9256 | 0 | 0 | 1 | 0 |
| `skip` | 0 | 6 | 0 | 0 | 9256 | 0 | 0 | 1 | 0 |
| `to_vec` | 8 | 9 | 8 | 8248 | 16448 | 8248 | 0 | 1 | 0 |
| `fold` | 0 | 1 | 0 | 0 | 8200 | 0 | 0 | 1 | 0 |

Key observations from the observed run:

- Direct loops and streaming lazy pipelines perform **0 allocations per iteration**
  (`allocs_per_iter: 0`, `heap_bytes_per_iter: 0`, `buffer_copies_per_iter: 0`) for
  `where`, `select`, `filter_map`, `take`, `skip` and `fold`.
- Eager pipelines allocate on every iteration: the input `xs.clone()` contributes 1
  allocation, 8192 bytes and 1 buffer copy, and the eager output `Vec`s account for the
  rest (for example `select` materializes 1024 projected values, `where` 512 kept
  values). Eager `fold` shows the clone cost in isolation: 1 alloc / 8200 bytes / 1
  buffer copy per iteration.
- `to_vec` allocates in all three forms (8 allocs/iter, 8248 heap bytes/iter) because
  building the output `Vec` is the measured operation; eager adds its input clone (9
  allocs, 16448 bytes, 1 copy).
- Timing numbers vary per host, CPU frequency and load; compare only same-host runs
  made with the same environment and command.

## SQL builder build cost

Building and rendering one SQL query (not executing it) is compared against hand-written
`pkg/sql`. Both forms use the same `SELECT "id", "email" FROM "bench_users" WHERE ... ORDER BY
"id" DESC LIMIT ...` shape with three bound values and call the same `.build(.Sqlite)`.
Seven samples, same host and release build:

| Form | median ns/query | p95 ns/query | allocs/query | heap bytes/query |
|---|---:|---:|---:|---:|
| `linq.sql` typed builder + render | 1468.02 | 1496.37 | 21 | 6696 |
| hand-written `pkg/sql` `sql"..."` + render | 84.63 | 88.28 | 4 | 608 |

The typed builder costs about 1.5 µs and 21 small allocations per query against about 85 ns and
4 allocations for raw `pkg/sql` (≈17× build time, still far below one database round trip). The
gap is the typed wrapper, projection/column handles and deferred error checks; `sql.Template`
remains available if build cost ever matters on a hot path. The `allocations` CI job gates these
allocation counts too. On Blood 0.0.29 the typed builder makes 22 allocations and uses 7016 bytes.

## Buffering operations

Buffering adapters drain or buffer source data and allocate by design. They are
measured here separately and are **not** covered by zero-allocation claims:

| Operation | Eager median ns/iter | Lazy median ns/iter | Eager allocs | Lazy allocs | Eager heap B | Lazy heap B | Eager copies | Lazy copies |
|---|---:|---:|---:|---:|---:|---:|---:|---:|
| `order_by(x % 13)` -> `to_vec` | 38377.34 | 37679.67 | 29 | 28 | 82072 | 73872 | 1 | 0 |
| `group_by(x % 16)` (checksum = group count) | 6156.28 | 6014.25 | 91 | 94 | 27136 | 20376 | 1 | 0 |
| `distinct` over N = 1024 (checksum = length) | 9706.76 | 10514.52 | 36 | 35 | 73420 | 65220 | 1 | 0 |
| `chunk(16)` -> `to_vec` (checksum = outer length) | 3111.60 | 3286.37 | 198 | 197 | 28624 | 20424 | 1 | 0 |

- `order_by`, `group_by` and `distinct` are full-buffer operations: the lazy variants
  buffer eagerly at call time (returning a `Lazy<VecIter<...>, ...>` cursor) and
  allocate comparable amounts to the eager forms.
- `chunk(16)` over 1024 values emits 64 chunks, one `Vec<u64>` buffer per chunk (plus
  the outer `to_vec` buffer); `chunk` itself holds only one chunk buffer at a time.
- Eager buffering rows still include the per-iteration input `xs.clone()` (1 alloc,
  8192 bytes, 1 buffer copy); lazy variants use the `Range` source and show the
  adapter allocation cost without that clone.

## Streaming zero-allocation proofs

Streaming adapters are deferred state machines with O(1) stack state and **zero heap
allocation**, proven by 9 private `@budget(max_heap_allocs: 0)` wrappers in
[`src/lazy_budget_tests.blood`](../src/lazy_budget_tests.blood):

- `lazy_budget_where_select`, `lazy_budget_filter_map`, `lazy_budget_select_many`,
  `lazy_budget_index_fuse`, `lazy_budget_chain_zip`, `lazy_budget_policies`,
  `lazy_budget_while_policies`, `lazy_budget_ok_values` and
  `lazy_budget_err_values`.
- They are exercised by 4 tests matching `blood test -k "lazy zero allocation"`:
  `lazy zero allocation streaming wrappers`, `lazy zero allocation combining adapters`,
  `lazy zero allocation policy wrappers`, and
  `lazy zero allocation while policies and result adapters`.

Buffering allocation is **measured, not claimed zero-allocation**, in
[`src/lazy_buffer_tests.blood`](../src/lazy_buffer_tests.blood): the test matching
`blood test -k "lazy buffering allocates"` checks that deferred `reverse`, `chunk` and
`distinct` allocate nothing at call time and allocate on the first `next`, while
eager-at-call `order_by`, `group_by` and `distinct_by` allocate at call time. The
`@budget(max_heap_allocs: 0)` proof applies only to streaming adapters; buffering
adapters and eager forms allocate and are reported in the tables above.

## Baseline JSON

[`benchmarks/baseline.json`](../benchmarks/baseline.json) is generated with:

```bash
blood bench -k bench_ --samples 5 --save benchmarks/baseline.json
```

It is a `blood bench` baseline v1 (`"v": 1`) with target
`x86_64-unknown-linux-gnu` and `rows` for all 31 `linq.bench_*` benchmarks. Each row
records the checksum (`ck`), `median_ns`, `p95_ns`, `allocs`, `heap_bytes`,
`buffer_copies`, `peak_rss_bytes` and `batch_ns`.

Verify it with:

```bash
blood bench -k bench_ --samples 5 --compare benchmarks/baseline.json
```

The committed baseline is **machine-dependent for timing**: latency and RSS fields reflect the
host above, while `--compare` gates checksums (and reports timing deltas). Comparing latency
across machines is invalid. CI's `allocations` job does gate the deterministic allocation fields
(`allocs_per_iter`, `heap_bytes_per_iter`, `buffer_copies_per_iter`) against this baseline with
`scripts/check-bench-allocs.mjs`; it runs `blood bench -k bench_ --samples 1 --json` and fails when
any allocation metric grows. The committed baseline was produced on the environment listed in
[Environment](#environment).

## Profile

`blood profile examples.eager.main --alloc` on the workspace example
([`examples/src/eager.blood`](../examples/src/eager.blood)) reported:

- Run: median of 6 + 1 warmup, wall 0.46 ms, instrumentation RSS 1.6 MiB
- Allocations: 2 allocations, 128 B total (64.0 B/alloc), 0 buffer copies
- Runtime allocation sites (2):
  - `std.Vec.push` (`std/vec.blood:240`) — 64 B, 1×, `elem=8B` <-
    `examples_examples.eager.main`
  - `std.slice.to_vec` (`std/slice.blood:2448`) — 64 B, 1×, `elem=8B` <-
    `examples_examples.eager.main`
- Static allocation relocs: 15; CPU sampling is off by default (no hardware counters).

The two runtime allocations correspond to the example's four-element input
`std.slice.to_vec([1u64, 2, 3, 4])` and the `where` output `Vec`; no other heap
allocation occurs in that eager example run.

## Limitations

- **No hardware counters:** `insts` and `cycles` are `null` in this run; PMU counters
  were not collected (`blood profile` also ran without CPU sampling). Only wall-clock
  latency and allocation counters are recorded.
- **No CI benchmark gate:** the benchmark suite is a reproducible local measurement and
  a same-host baseline (`--save`/`--compare`), not a CI performance gate.
- **Host/load variance:** latency numbers vary by host, CPU frequency, load and
  allocator behavior. Use same-host relative comparisons; do not compare absolute
  numbers across machines.
- **Eager clone cost:** eager timings and allocation counts include the per-iteration
  `Vec.clone()` ownership cost; this is deliberate and documented above so eager
  numbers are not mistaken for pure operator cost.
- **Streaming vs buffering:** zero-allocation claims apply only to streaming adapters
  proven by `@budget(max_heap_allocs: 0)`; eager forms and buffering adapters allocate
  and are measured, never described as zero-allocation.
- **Aggressive fixed-input optimization:** some fixed-input lazy chains can be
  optimized heavily by the release `-O3` backend (`bench_take_lazy` observed at
  1.06 ns/iter with checksum 2016 — the fixed `Range` + `take(64)` + `sum` can fold to a
  closed form). Treat such outliers as an optimization observation, not a general
  operator cost; the direct and eager columns are the loop-cost reference.
- **Separate runs:** the results table and the baseline JSON come from separate
  `--json` and `--save` invocations of the same commands on the same host; timing
  fields differ between runs while checksums are identical (verified by `--compare`
  exiting 0).
