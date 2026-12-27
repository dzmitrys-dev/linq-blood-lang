---
phase: 03-lazy-std-iter-core
plan: 05
subsystem: "linq lazy std.Iter core: explicit buffering adapters"
tags: [blood-0.0.23, linq, lazy, std-iter, buffering, chunk, distinct, reverse, order_by, group_by, distinct_by, tdd]

requires:
  - phase: 03-lazy-std-iter-core
    plan: 01
    provides: "Lazy<I, T>, linq.iter.from, streaming adapters and the blood-lint.json affine list already covering ChunkIt/DistinctIt/ReverseIt/VecIter"
  - phase: 03-lazy-std-iter-core
    plan: 02
    provides: "linq.MapFn<T, U> policy trait and LazyModKey fixture used by _with key adapters"
  - phase: 03-lazy-std-iter-core
    plan: 03
    provides: "VecIter<T> owning iterator and from_vec/from_slice/from_str converters used as eager-buffered cursors and test sources"
  - phase: 01-foundation-semantics-contract-eager-core
    provides: "shared sorted_u64/char_texts fixtures and std.Ord/NaN ordering contract"
provides:
  - "src/lazy_buffer.blood (namespace linq.iter): deferred ChunkIt/Lazy.chunk, DistinctIt/Lazy.distinct, ReverseIt/Lazy.reverse plus private collect_distinct/collect_reversed helpers"
  - "src/lazy_buffer.blood: eager-buffered sort_keyed_pairs/Lazy.order_by, order_by_with, group_by, group_by_with, distinct_by, distinct_by_with returning Lazy<VecIter<...>, ...> cursors"
  - "src/lazy_buffer_tests.blood: LazyScore fixture, tests lazy chunk, lazy distinct and reverse, lazy order_by stable and policy, lazy group_by and distinct_by, lazy buffering allocates"
affects: [03-06, phase-4, phase-7]

actuals:
  tokens: 5062
  tasks: 2
  commits: 4
  plan_head_before: f30fb0a8579bee58213930acd081aa78f69ce47a
  plan_head_after: 6d754b1d57e851b7225a7450a05d4376cd074f34

tech-stack:
  added: []
  patterns:
    - "Buffering layer isolated in src/lazy_buffer.blood (namespace linq.iter): deferred chunk/distinct/reverse drain the source on first next, while key adapters order_by/group_by/distinct_by (+ _with) drain and buffer eagerly at call time and return Lazy<VecIter<...>, ...> cursors (D-04, A3)"
    - "Private free helpers collect_distinct/collect_reversed/sort_keyed_pairs keep inline closures and drain loops out of impl std.Iter::next (Pitfall 6); sort_keyed_pairs uses stable Vec.sort_by + std.Ord.cmp so equal keys keep encounter order and NaN sorts last ascending"
    - "ChunkIt holds one Vec<T> chunk buffer, uses std.mem.take(mut s.cur) to restore the field, returns None without pulling on chunk(0), keeps a trailing partial chunk and supports chunk(std.u64.MAX) on finite sources (T: std.Storable)"
    - "DistinctIt tracks first occurrences in a zero-clone Map<T, ()> (no T: Clone) recovered via into_entries and reversed so Vec.try_pop yields first-occurrence order; inherited std.Map NaN limitation documented and asserted (len 3 for [NaN, NaN, 1.0])"
    - "ReverseIt stores encounter order in collect_reversed and try_pop yields reversed order once (no double reverse); non-Copy str elements tested"
    - "group_by/group_by_with accumulate Map<K, Vec<T>> via push_entry for first-appearance keys and encounter-order buckets (K: Eq + Hash + Storable); distinct_by/distinct_by_with record Map<K, T> with computed key + contains/insert (no T: Clone); keys computed before values"
    - "Buffering is measured, not claimed zero-allocation: no @budget on adapters or src/lazy_buffer_tests.blood; std.perf.heap_allocs() delta > 0 asserted for reverse over 0..100; adapters stay affine (no @derive(Copy)) and the existing 03-01 affine list covers them without blood-lint.json edits"

key-files:
  created:
    - src/lazy_buffer.blood
    - src/lazy_buffer_tests.blood
  modified: []

key-decisions:
  - "Deferred buffering timing (chunk/distinct/reverse drain on first next) vs eager-buffered call-time timing (order_by/group_by/distinct_by + _with drain immediately and return Lazy<VecIter<...>, ...>) frozen per D-04/Pattern 5 because a generic fn(T) -> K field called inside impl std.Iter::next would view_escapes"
  - "chunk(0) returns None before pulling the source (tested over non-fused LazyRevive), trailing partial chunks are kept, chunk(1) yields singletons and chunk(std.u64.MAX) yields one chunk on finite input; ChunkIt uses std.mem.take(mut s.cur) and T: std.Storable"
  - "distinct uses zero-clone Map<T, ()> first-occurrence tracking with no T: Clone, recovers keys via into_entries and reverses for try_pop; T: std.Eq + std.Hash + std.Storable; repeated NaN keys stay separate (length 3) per inherited std.Map limitation without runtime guard"
  - "reverse stores encounter order in collect_reversed and try_pop yields reversed order once (double-reverse bug avoided); T: std.Storable and non-Copy str reversal tested"
  - "order_by/order_by_with sort stably via free helper sort_keyed_pairs with std.Ord.cmp (ties keep encounter order, NaN last ascending per std.Ord); multi-key ordering uses tuple/struct key selectors and then_by/order_by_descending are not part of the lazy surface"
  - "group_by/group_by_with yield (K, Vec<T>) in first-appearance key order with encounter-order buckets via Map.push_entry; distinct_by/distinct_by_with keep first occurrence per key via Map<K, T> contains/insert with the key computed first and no T: Clone"
  - "Buffering allocation is measured with std.perf.heap_allocs() (reverse 0..100 delta > 0) and no @budget(max_heap_allocs: 0) is placed on buffering adapters or src/lazy_buffer_tests.blood; adapters remain affine"
  - "TDD RED evidence recorded semantically for both tasks: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02 and 03-01..03-04 precedent"

patterns-established:
  - "Buffering module layout: src/lazy_buffer.blood in namespace linq.iter holds deferred adapter state machines plus eager-buffered key adapters returning VecIter cursors, with private helpers keeping closures out of impl std.Iter::next"
  - "Buffering tests in src/lazy_buffer_tests.blood (namespace linq) reuse shared fixtures (sorted_u64, char_texts, LazyModKey, LazyRevive) and add only LazyScore; unique titles; measurement via std.perf.heap_allocs() instead of @budget"

requirements-completed: [LAZY-05]

coverage:
  - id: D1
    description: "Deferred buffering adapters ChunkIt/Lazy.chunk, DistinctIt/Lazy.distinct, ReverseIt/Lazy.reverse with documented future-next buffering/allocation, Storable/Eq+Hash bounds, chunk(0)/trailing/MAX semantics, first-occurrence order, NaN limitation and drain-then-reverse behavior"
    requirement: "LAZY-05"
    verification:
      - kind: unit
        ref: "src/lazy_buffer_tests.blood#lazy chunk"
        status: pass
      - kind: unit
        ref: "src/lazy_buffer_tests.blood#lazy distinct and reverse"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 97 passed both modes after Task 1; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Eager-buffered key adapters order_by/order_by_with, group_by/group_by_with, distinct_by/distinct_by_with returning Lazy<VecIter<...>, ...> cursors with call-time drain, stable ties and NaN last, tuple multi-key, first-appearance groups, first-occurrence keys, policy _with forms and measured heap_allocs buffering cost"
    requirement: "LAZY-05"
    verification:
      - kind: unit
        ref: "src/lazy_buffer_tests.blood#lazy order_by stable and policy"
        status: pass
      - kind: unit
        ref: "src/lazy_buffer_tests.blood#lazy group_by and distinct_by"
        status: pass
      - kind: unit
        ref: "src/lazy_buffer_tests.blood#lazy buffering allocates"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 100 passed both modes after Task 2; ok: 0 lint findings)"
        status: pass
    human_judgment: false

duration: 3 min (192 s)
completed: 2026-12-26
status: complete
---

# Phase 03 Plan 05: Explicit Buffering Adapters Summary

**Deferred chunk/distinct/reverse adapters plus call-time buffered order_by/group_by/distinct_by (+ `_with` policy forms) returning VecIter cursors, with explicit timing/allocation docs and measured heap_allocs buffering cost**

## Performance

- **Duration:** 3 min (192 s)
- **Started:** 2026-12-26T18:31:59Z
- **Completed:** 2026-12-26T18:35:11Z
- **Tasks:** 2/2 completed
- **Files modified:** 2 (2 created, 0 modified)

## Accomplishments

- Task 1: created `src/lazy_buffer.blood` (`namespace linq.iter`) with the deferred buffering layer: `ChunkIt`/`Lazy.chunk` (one `Vec<T>` chunk buffer, `std.mem.take` field restore, `chunk(0)` early `.None` without pulling, trailing partial chunk, `chunk(1)` singletons, `chunk(std.u64.MAX)` single chunk, `T: std.Storable`), `collect_distinct`/`DistinctIt`/`Lazy.distinct` (zero-clone `Map<T, ()>` first-occurrence order recovered via `into_entries` + reverse + `try_pop`, no `T: Clone`, `T: std.Eq + std.Hash + std.Storable`, inherited `std.Map` NaN limitation), and `collect_reversed`/`ReverseIt`/`Lazy.reverse` (drain encounter order, `try_pop` yields reversed once, `T: std.Storable`); created `src/lazy_buffer_tests.blood` with tests `lazy chunk` and `lazy distinct and reverse` covering every behavior bullet including `chunk(0)` over non-fused `LazyRevive`, NaN length 3 and non-Copy `str` reversal; all public items carry `///` docs naming the C# analogue (`Chunk`, `Distinct`, `Reverse`), first-`next` buffering/allocation timing, finite-source responsibility and exact bounds (LAZY-05, D-04, D-08).
- Task 2: extended `src/lazy_buffer.blood` with the eager-buffered key adapters: `sort_keyed_pairs` (stable `Vec.sort_by` + `std.Ord.cmp` in a free helper), `Lazy.order_by`, `Lazy.order_by_with`, `Lazy.group_by`, `Lazy.group_by_with`, `Lazy.distinct_by`, `Lazy.distinct_by_with`, all draining the source and buffering immediately at call time and returning `Lazy<VecIter<...>, ...>` cursors; extended `src/lazy_buffer_tests.blood` with `LazyScore` and tests `lazy order_by stable and policy` (stable ties `[2, 3, 1]`, `order_by_with` `[4, 2, 5, 1, 3]`, NaN last ascending, tuple multi-key `(1, 1), (1, 2), (2, 1)`, typed `Lazy<VecIter<u64>, u64>` annotation), `lazy group_by and distinct_by` (first-appearance keys `2` then `1` with encounter-order bucket, `group_by_with` keys `[1, 0]`, `distinct_by`/`distinct_by_with` `[1, 2]`) and `lazy buffering allocates` (`std.perf.heap_allocs()` delta > 0 for `reverse` over `0..100`); no `@budget`, no `@derive(Copy)`, no closures in `impl std.Iter::next` (LAZY-05, D-02, D-04, D-08, D-10).
- Full plan gate green: `blood check` → `ok: check`; `blood test` → `failed=0` (100 passed; 97 after Task 1); `blood test --release` → 100 passed; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; `package.blood`/`package.lock`/`blood-lint.json`/`docs/` unchanged; no `fn main`, no `@budget`, no `then_by`/`order_by_descending` APIs, no `to_lookup`.

## Task Commits

Each task was committed atomically (TDD RED → GREEN):

1. **Task 1 RED: Add failing lazy chunk distinct reverse tests** - `5e10a3e` (test)
2. **Task 1 GREEN: Implement deferred buffering chunk distinct reverse** - `c4bfe25` (feat)
3. **Task 2 RED: Add failing lazy key buffering adapter tests** - `b1031eb` (test)
4. **Task 2 GREEN: Implement eager-buffered order_by group_by distinct_by adapters** - `6d754b1` (feat)

**Plan metadata:** commit created after this file (`docs(03-05): complete explicit buffering adapters plan`)

_Note: TDD tasks have separate RED and GREEN commits; no REFACTOR commit was needed._

## TDD Gate Compliance

- Task 1 (`type="auto" tdd="true"`, behavior-adding): RED commit `5e10a3e` (`test(03-05): add failing lazy chunk distinct reverse tests`) precedes GREEN commit `c4bfe25` (`feat(03-05): implement deferred buffering chunk distinct reverse`).
  - **RED:** created `src/lazy_buffer_tests.blood` with `lazy chunk` and `lazy distinct and reverse`; `blood test` exited 2 with `refused=2` — `dot_call: chunk` at `src/lazy_buffer_tests.blood:4:13` and `dot_call: distinct` at `26:13` (listed=0 picked=97 executed=0 passed=95 failed=0 skipped=0 refused=2). Semantic assessment: intentional RED, the new test file is refused solely because the deferred buffering adapters (`chunk`, `distinct`, `reverse`) were not yet implemented in `src/lazy_buffer.blood`; no unrelated failures (95 prior tests passed).
  - **GREEN:** created `src/lazy_buffer.blood` with `ChunkIt`/`DistinctIt`/`ReverseIt`, `collect_distinct`/`collect_reversed` and `chunk`/`distinct`/`reverse`; `blood check` ok, `blood test` 97 passed failed=0, `blood test --release` 97 passed, `blood lint` 0 findings; signature/helper grep anchor exits 0.
  - **RED evidence:** `.gsd/tdd-evidence/03-05/task1-red.json` (`gsd_run check tdd-red-evidence` → `INVALID_RED (invalid_record)` — Blood 0.0.23 output format unsupported, semanticAssessment recorded, matching Phase 1/02 and 03-01..03-04 precedent).
- Task 2 (`type="auto" tdd="true"`, behavior-adding): RED commit `b1031eb` (`test(03-05): add failing lazy key buffering adapter tests`) precedes GREEN commit `6d754b1` (`feat(03-05): implement eager-buffered order_by group_by distinct_by adapters`).
  - **RED:** appended `LazyScore`, `lazy order_by stable and policy`, `lazy group_by and distinct_by` and `lazy buffering allocates`; `blood test` exited 2 with `refused=2` — `dot_call: group_by` at `src/lazy_buffer_tests.blood:89:18` and `no method .order_by` on `linq.iter.Lazy<linq.iter.VecIter<linq.LazyScore>, linq.LazyScore>` at `53:18` (listed=0 picked=100 executed=1 passed=98 failed=0 skipped=0 refused=2; `lazy buffering allocates` executed and passed because `reverse` from Task 1 already allocates). Semantic assessment: intentional RED, the two new key-adapter tests are refused solely because `order_by`/`group_by`/`distinct_by` and their `_with` forms were not yet implemented; no unrelated failures.
  - **GREEN:** extended `src/lazy_buffer.blood` with `sort_keyed_pairs`, `order_by`/`order_by_with`, `group_by`/`group_by_with`, `distinct_by`/`distinct_by_with`; `blood check` ok, `blood test` 100 passed failed=0, `blood test --release` 100 passed, `blood lint` 0 findings; signature/no-`then_by`/no-`to_lookup`/no-`@budget` grep anchors exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/03-05/task2-red.json` (`INVALID_RED (invalid_record)`, semanticAssessment recorded).
- No REFACTOR commit needed for either task.

## Files Created/Modified

- `src/lazy_buffer.blood` - new `namespace linq.iter` buffering module: deferred `ChunkIt`/`DistinctIt`/`ReverseIt` + `Lazy.chunk`/`distinct`/`reverse`, private helpers `collect_distinct`/`collect_reversed`/`sort_keyed_pairs`, eager-buffered `Lazy.order_by`/`order_by_with`/`group_by`/`group_by_with`/`distinct_by`/`distinct_by_with` returning `Lazy<VecIter<...>, ...>` cursors, all with `///` docs naming C# analogues and timing/allocation/bounds rules
- `src/lazy_buffer_tests.blood` - new `namespace linq` test file with `LazyScore` fixture and tests `lazy chunk`, `lazy distinct and reverse`, `lazy order_by stable and policy`, `lazy group_by and distinct_by`, `lazy buffering allocates`, reusing `sorted_u64`/`char_texts`/`LazyModKey`/`LazyRevive` without redeclaring

## Decisions Made

- Deferred buffering timing (`chunk`/`distinct`/`reverse` drain on first `next`) vs eager-buffered call-time timing (`order_by`/`group_by`/`distinct_by` + `_with` drain immediately and return `Lazy<VecIter<...>, ...>`) frozen per D-04/Pattern 5 because a generic `fn(T) -> K` field called inside `impl std.Iter::next` would `view_escapes`.
- `chunk(0)` returns `.None` before pulling the source (tested over non-fused `LazyRevive`), trailing partial chunks are kept, `chunk(1)` yields singletons and `chunk(std.u64.MAX)` yields one chunk on finite input; `ChunkIt` uses `std.mem.take(mut s.cur)` and `T: std.Storable`.
- `distinct` uses zero-clone `Map<T, ()>` first-occurrence tracking with no `T: Clone`, recovers keys via `into_entries` and reverses for `try_pop`; `T: std.Eq + std.Hash + std.Storable`; repeated NaN keys stay separate (length 3) per inherited `std.Map` limitation without runtime guard.
- `reverse` stores encounter order in `collect_reversed` and `try_pop` yields reversed order once (double-reverse bug avoided); `T: std.Storable` and non-Copy `str` reversal tested.
- `order_by`/`order_by_with` sort stably via free helper `sort_keyed_pairs` with `std.Ord.cmp` (ties keep encounter order, NaN last ascending per `std.Ord`); multi-key ordering uses tuple/struct key selectors and `then_by`/`order_by_descending` are not part of the lazy surface.
- `group_by`/`group_by_with` yield `(K, Vec<T>)` in first-appearance key order with encounter-order buckets via `Map.push_entry`; `distinct_by`/`distinct_by_with` keep first occurrence per key via `Map<K, T>` `contains`/`insert` with the key computed first and no `T: Clone`.
- Buffering allocation is measured with `std.perf.heap_allocs()` (`reverse` 0..100 delta > 0) and no `@budget(max_heap_allocs: 0)` is placed on buffering adapters or `src/lazy_buffer_tests.blood`; adapters remain affine.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- **TDD RED classifier format gap (same as Phase 1/02 and 03-01..03-04):** `gsd_run check tdd-red-evidence` supports TAP/JUnit/swift-testing/unittest/go-test only; Blood 0.0.23 `blood test` output is detected as `format: unknown`, yielding `INVALID_RED (invalid_record)`. RED was validated semantically for both tasks: Task 1 exited 2 with `refused=2` naming missing `.chunk`/`.distinct`; Task 2 exited 2 with `refused=2` naming missing `.order_by`/`.group_by` (and the heap_allocs measurement test passed on the already-implemented Task 1 `reverse`). Evidence records with `semanticAssessment` are at `.gsd/tdd-evidence/03-05/task{1,2}-red.json` (ignored evidence directory).
- **Shared requirement LAZY-05 stayed blocked by ready-ids gate:** LAZY-05 is also declared by sibling plan `03-06` (no SUMMARY yet), so `requirements.ready-ids` returns `ready: []` and `REQUIREMENTS.md` is not marked complete here; it settles on `03-06`, matching the Phase 2 / 03-01..03-04 shared-ID precedent.
- **Sequential execution on main:** the repo uses `branching_strategy: none`; per the orchestrator's sequential-mode dispatch on the main working tree, the task commits were made directly on `main` (consistent with plans 01-01 through 03-04).

## Threat Flags

None — no new security-relevant surface. Plan mitigations implemented: T-03-18 `chunk` holds at most one chunk buffer and returns `.None` without pulling for `chunk(0)`, while full-buffer adapters (`distinct`, `reverse`, `order_by`, `group_by`, `distinct_by`) are documented as buffering with explicit timing (eager at call for key adapters, first `next` for `distinct`/`reverse`) and finite-source caller responsibility in `///` docs; streaming adapters stay O(1) memory. T-03-19 inherited `std.Map` `NaN != NaN` limitation is documented in `///` docs and asserted by the `distinct` length-3 test with no runtime guard. T-03-20 `ChunkIt` uses `std.mem.take(mut s.cur)` to restore the field, `collect_reversed` stores encounter order and `try_pop` yields reversed once, `sort_keyed_pairs` uses stable `Vec.sort_by` + `std.Ord.cmp` in a free helper (no closures in `impl std.Iter::next`), key adapters drain eagerly in free method bodies (no `fn(T) -> K` field in `impl next`), and tests cover `chunk(0)`/trailing/MAX, reverse over Range/str, stable ties and tuple keys. T-03-21 no `@budget(max_heap_allocs: 0)` appears on the buffering layer or its tests; `lazy buffering allocates` asserts a `std.perf.heap_allocs()` delta > 0 for `reverse` over `0..100`; adapters stay affine. T-03-SC `package.blood`/`package.lock`/`blood-lint.json` untouched, `blood pkg lock --offline` → 9 verified dependencies, no `ffi`/`std.Unsafe`/`fn main`/`dbg`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- The explicit buffering layer is proven on Blood 0.0.23: 100 tests pass in dev and release with 0 lint findings; deferred `chunk`/`distinct`/`reverse`, eager-buffered `order_by`/`group_by`/`distinct_by` (+ `_with`), stable/NaN/tuple/first-occurrence rules, `VecIter` cursor types and `heap_allocs` measurement all match the plan contract.
- Ready for `03-06` (Form L docs sync for `docs/contract.md`, `docs/operators.md`, `README.md` and full Phase 3 gate, where LAZY-01..LAZY-10 shared IDs settle). No blockers.

---

## Self-Check: PASSED

- Created files exist: `src/lazy_buffer.blood`, `src/lazy_buffer_tests.blood`.
- Commits exist and are ancestors of HEAD: `5e10a3e`, `c4bfe25`, `b1031eb`, `6d754b1`.
- Frontmatter reconciliation: `plan_head_before` f30fb0a..`plan_head_after` 6d754b1 count 4 = `commits: 4`.
- Plan verification commands pass: `blood check` ok; `blood test` failed=0 (100 passed); `blood test --release` failed=0 (100 passed); `blood lint` ok: 0 lint findings; `blood pkg lock --offline` 9 verified dependencies; plan signature/source greps and task grep anchors exit 0; no `@budget` in the buffering layer; no `pub fn Lazy.then_by`/`order_by_descending`/`to_lookup`; no `@derive(Copy)` on buffering adapters; `package.blood`/`package.lock`/`blood-lint.json`/docs unchanged; no `fn main` in `src/`.

---
*Phase: 03-lazy-std-iter-core*
*Completed: 2026-12-26*
