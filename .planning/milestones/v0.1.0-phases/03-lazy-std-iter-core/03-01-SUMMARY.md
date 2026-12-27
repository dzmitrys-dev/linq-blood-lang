---
phase: 03-lazy-std-iter-core
plan: 01
subsystem: "linq lazy std.Iter core: Lazy newtype and streaming adapters"
tags: [blood-0.0.23, linq, lazy, std-iter, streaming-adapters, zero-allocation, affine-lint, tdd, tracer]

requires:
  - phase: 01-foundation-semantics-contract-eager-core
    provides: "frozen naming/semantics contract, linq.Error, shared test fixtures (sorted_u64), consuming move-self convention"
provides:
  - "src/lazy_core.blood (namespace linq.iter): Lazy<I, T> newtype with std.Iter<T> impl, linq.iter.from, streaming adapters where/select/filter_map/select_many/take/skip/take_while/skip_while/chain/zip/index/fuse"
  - "src/lazy_terms.blood (namespace linq.iter): Lazy.to_vec terminal"
  - "src/lazy_tests.blood: lazy from where select to_vec, lazy filter_map and select_many, lazy take skip take_while skip_while, lazy chain zip index fuse, lazy one shot cursor, lazy for over chained pipeline"
  - "src/lazy_budget_tests.blood: five private @budget(max_heap_allocs: 0) wrappers for streaming chains plus lazy zero allocation streaming wrappers / combining adapters tests"
  - "blood-lint.json affine list covering all 25 linq.iter.* adapter/source structs (allow stays empty)"
affects: [03-02, 03-03, 03-04, 03-05, 03-06, phase-4, phase-7]

actuals:
  tokens: 5263
  tasks: 3
  commits: 6
  plan_head_before: eef8bae2f13e96c3556ea73a4eede50bcfa6b5c1
  plan_head_after: f5fcf1f633dc911899496c5a403ac2275bd7a8ae

tech-stack:
  added: []
  patterns:
    - "Lazy<I, T> concrete newtype wrapping any I: std.Iter<T> with a delegating std.Iter impl and move-self chain methods; no blanket impls or extension traits (D-01)"
    - "Streaming adapters are stack-only generic state machines holding capture-free fn pointers, called via `let f = s.f; f(...)` local binding; no heap allocation and deferred until next (D-02, D-03, D-08)"
    - "select_many stores Option<J> and uses move-out/reassign around each inner pull to avoid mut_place_empty (D-03)"
    - "take/skip u64 count guards avoid underflow (left == 0 early return, left = 0 on source end); index counter is u64; fuse makes .None sticky (D-03, D-07, T-03-01, T-03-03)"
    - "Zero-allocation proof via private @budget(max_heap_allocs: 0) wrappers driving chains with while std.Iter.next, passing in dev and release (D-08, LAZY-09)"
    - "blood-lint.json affine list (25 linq.iter.* names) instead of @derive(Copy) so one-shot cursors stay affine and lint stays at 0 findings (D-07, T-03-04)"

key-files:
  created:
    - src/lazy_core.blood
    - src/lazy_terms.blood
    - src/lazy_tests.blood
    - src/lazy_budget_tests.blood
  modified:
    - blood-lint.json

key-decisions:
  - "linq.iter.from<I: std.Iter<T>, T>(move it: I) -> Lazy<I, T> and Lazy<I, T> itself implements std.Iter<T>, so for and Vec.extend work while every chain method consumes move self (D-01, LAZY-01)"
  - "Streaming adapters store only capture-free fn(T) -> bool / fn(move T) -> U / fn(move T) -> Option<U> / fn(move T) -> J pointers; no dyn, no stored capturing closures, no @derive(Copy) on cursors (D-02, T-03-02)"
  - "select_many takes an iterator callback fn(move T) -> J with J: std.Iter<U> and drains each inner iterator before the next outer item, staying zero-allocation (D-03)"
  - "take(0) returns None before pulling; skip(std.u64.MAX) clears left on source end without underflow; take(std.u64.MAX) keeps all elements; index increments u64 and fuse makes .None sticky (D-03, D-07, T-03-01, T-03-03)"
  - "chain is the canonical lazy concatenation name (no concat alias); zip stops at the shorter side; index yields (u64, T) from zero (D-03)"
  - "All 25 linq.iter.* adapter/source structs are listed in blood-lint.json affine while allow stays empty; unknown names are accepted so later plans do not re-edit the file (D-07, T-03-04)"
  - "TDD RED evidence recorded semantically for all three tasks: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching the Phase 1/02 precedent"

patterns-established:
  - "Streaming adapter module layout: generic state-machine struct + impl std.Iter + Lazy chain method, all in namespace linq.iter sibling files"
  - "Zero-allocation test file layout: private @budget(max_heap_allocs: 0) wrappers driving chains with manual while std.Iter.next; one test per adapter group"
  - "Affine cursor structs are linted clean via blood-lint.json affine list instead of @derive(Copy)"

requirements-completed: [LAZY-01, LAZY-02, LAZY-03, LAZY-09]

coverage:
  - id: D1
    description: "Lazy<I, T> newtype with std.Iter<T> impl, linq.iter.from, move-self chain methods and Lazy.to_vec terminal over Range and InclusiveRange"
    requirement: "LAZY-01"
    verification:
      - kind: unit
        ref: "src/lazy_tests.blood#lazy from where select to_vec"
        status: pass
      - kind: unit
        ref: "src/lazy_tests.blood#lazy one shot cursor"
        status: pass
      - kind: unit
        ref: "src/lazy_tests.blood#lazy for over chained pipeline"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 81 passed both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Streaming adapters where, select, filter_map, select_many, take, skip, take_while, skip_while preserve encounter order, skip .None and handle u64 count edges"
    requirement: "LAZY-02"
    verification:
      - kind: unit
        ref: "src/lazy_tests.blood#lazy from where select to_vec"
        status: pass
      - kind: unit
        ref: "src/lazy_tests.blood#lazy filter_map and select_many"
        status: pass
      - kind: unit
        ref: "src/lazy_tests.blood#lazy take skip take_while skip_while"
        status: pass
    human_judgment: false
  - id: D3
    description: "Streaming combining/control adapters chain, zip, index, fuse with one-shot cursor and non-fused LazyRevive revival/fuse semantics (no concat alias)"
    requirement: "LAZY-03"
    verification:
      - kind: unit
        ref: "src/lazy_tests.blood#lazy chain zip index fuse"
        status: pass
      - kind: unit
        ref: "src/lazy_tests.blood#lazy one shot cursor"
        status: pass
      - kind: other
        ref: "! rg -q 'pub fn Lazy\\.concat' src/lazy_core.blood && rg -q 'pub fn Lazy\\.chain<' src/lazy_core.blood (exit 0)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Zero-allocation proof via private @budget(max_heap_allocs: 0) wrappers in dev and release and the blood-lint.json affine list keeping lint at 0 findings"
    requirement: "LAZY-09"
    verification:
      - kind: unit
        ref: "src/lazy_budget_tests.blood#lazy zero allocation streaming wrappers"
        status: pass
      - kind: unit
        ref: "src/lazy_budget_tests.blood#lazy zero allocation combining adapters"
        status: pass
      - kind: other
        ref: "blood test --release && blood lint (81 passed failed=0; ok: 0 lint findings)"
        status: pass
    human_judgment: false

duration: 3 min
completed: 2026-12-26
status: complete
---

# Phase 03 Plan 01: Lazy std.Iter Core Streaming Slice Summary

**Lazy<I, T> newtype with linq.iter.from, streaming where/select/filter_map/select_many/take/skip/take_while/skip_while/chain/zip/index/fuse adapters, to_vec and @budget(max_heap_allocs: 0) zero-allocation proofs**

## Performance

- **Duration:** 3 min (173 s)
- **Started:** 2026-12-26T18:07:03Z
- **Completed:** 2026-12-26T18:09:56Z
- **Tasks:** 3/3 completed
- **Files modified:** 5 (4 created, 1 modified)

## Accomplishments

- Opened Phase 3 with the tracer slice: `src/lazy_core.blood` (`namespace linq.iter`) adds the `Lazy<I, T>` newtype with a delegating `impl std.Iter<T>`, `linq.iter.from<I: std.Iter<T>, T>(move it: I)`, and the first streaming adapters `WhereIt`/`where` and `SelectIt`/`select`; `src/lazy_terms.blood` adds `Lazy.to_vec` via `Vec.extend(move s)`; `src/lazy_tests.blood` test `lazy from where select to_vec` covers Range/InclusiveRange, typed `linq.iter.Lazy<std.Range, u64>`, `for` and `Vec.extend` (LAZY-01, D-01, D-02, D-03).
- Added the remaining streaming adapters to `src/lazy_core.blood`: `FilterMapIt`/`filter_map`, `SelectManyIt`/`select_many` (iterator callback `fn(move T) -> J`, `J: std.Iter<U>`, `cur: Option<J>` move-out/reassign), `TakeIt`/`take`, `SkipIt`/`skip`, `TakeWhileIt`/`take_while`, `SkipWhileIt`/`skip_while`, with tests `lazy filter_map and select_many` and `lazy take skip take_while skip_while` covering order, `.None` skipping, `take(0)`, `take(std.u64.MAX)` and `skip(std.u64.MAX)` (LAZY-02, D-02, D-03, T-03-01).
- Added the combining/control adapters `ChainIt`/`chain` (canonical lazy concatenation, no `concat` alias), `ZipIt`/`zip` (stops at the shorter side), `IndexIt`/`index` (`(u64, T)` from zero) and `FuseIt`/`fuse` (sticky `.None`), plus the `LazyRevive` non-fused fixture and tests `lazy chain zip index fuse`, `lazy one shot cursor` and `lazy for over chained pipeline` (LAZY-03, D-03, D-07, T-03-03).
- Added `src/lazy_budget_tests.blood` with five private `@budget(max_heap_allocs: 0)` wrappers (`lazy_budget_where_select`, `lazy_budget_filter_map`, `lazy_budget_select_many`, `lazy_budget_index_fuse`, `lazy_budget_chain_zip`) driven by manual `while std.Iter.next(mut it)` loops, verified in dev and release by `lazy zero allocation streaming wrappers` and `lazy zero allocation combining adapters` (LAZY-09, D-08, T-03-04).
- Updated `blood-lint.json` to `{"lexicon": true, "allow": [], "affine": [...]}` with all 25 `linq.iter.*` adapter/source struct names, so move-only one-shot cursors stay affine and `blood lint` prints `ok: 0 lint findings`; `package.blood`/`package.lock` untouched, `blood pkg lock --offline` → `pkg: 9 verified dependencies`, no `main()` in `src` (D-07, D-10, T-03-05, T-03-SC).
- Full plan gate green: `blood check` → `ok: check`; `blood test` → `failed=0` (81 passed = 73 baseline + 8 new); `blood test --release` → 81 passed; `blood lint` → `ok: 0 lint findings`.

## Task Commits

Each task was committed atomically (TDD RED → GREEN):

1. **Task 1 RED: Add failing lazy from where select to_vec test** - `879b72d` (test)
2. **Task 1 GREEN: Implement Lazy, linq.iter.from, where, select and to_vec** - `e51c2e4` (feat)
3. **Task 2 RED: Add failing streaming adapter and budget tests** - `63d5d8c` (test)
4. **Task 2 GREEN: Add streaming filter_map, select_many, take, skip, take_while and skip_while adapters** - `4821dad` (feat)
5. **Task 3 RED: Add failing combining adapter and one-shot cursor tests** - `1e95d70` (test)
6. **Task 3 GREEN: Add chain, zip, index and fuse streaming adapters** - `f5fcf1f` (feat)

**Plan metadata:** commit created after this file (`docs(03-01): complete lazy streaming core slice plan`)

_Note: TDD tasks have separate RED and GREEN commits; no REFACTOR commit was needed._

## TDD Gate Compliance

- Task 1 (`type="tracer" tdd="true"`, behavior-adding): RED commit `879b72d` (`test(03-01): add failing lazy from where select to_vec test`) precedes GREEN commit `e51c2e4` (`feat(03-01): implement Lazy, linq.iter.from, where, select and to_vec`).
  - **RED:** `src/lazy_tests.blood` added with `lazy from where select to_vec`; `blood test` exited 2 with `refused=1` — `unbound_name: linq.iter.from is not bound` at `src/lazy_tests.blood:4:15` (package load refused by the new file). Semantic assessment: intentional RED, the new test file is refused solely because the `linq.iter` namespace did not exist yet.
  - **GREEN:** `src/lazy_core.blood`, `src/lazy_terms.blood` and the `blood-lint.json` affine list implemented; `blood test` 74 passed, `blood check` ok, `blood lint` 0 findings.
  - **RED evidence:** `.gsd/tdd-evidence/03-01/task1-red.json` (`gsd_run check tdd-red-evidence` → `INVALID_RED (invalid_record)` — Blood 0.0.23 output format unsupported, semanticAssessment recorded, matching Phase 1/02 precedent).
  - **Tracer feedback gate:** no `gate="blocking-human"`; auto mode active (`workflow.auto_advance: true`) → verify re-run passed end-to-end (`blood check && blood test && blood test --release && blood lint` + signature greps) → expanded to Task 2 without a checkpoint.
- Task 2 (`tdd="true"`, behavior-adding): RED commit `63d5d8c` (`test(03-01): add failing streaming adapter and budget tests`) precedes GREEN commit `4821dad` (`feat(03-01): add streaming filter_map, select_many, take, skip, take_while and skip_while adapters`).
  - **RED:** appended `lazy filter_map and select_many` and `lazy take skip take_while skip_while`, created `src/lazy_budget_tests.blood`; `blood test` exited 2 with `refused=3` — `dot_call: filter_map` at `src/lazy_tests.blood:28:18`, `dot_call: skip` at `src/lazy_tests.blood:40:15` and missing `skip`/`filter_map`/`select_many` in `src/lazy_budget_tests.blood` (existing 74 tests passed). Semantic assessment: intentional RED, all three new tests refused only because the streaming adapter methods were absent.
  - **GREEN:** six streaming adapter state machines and chain methods added to `src/lazy_core.blood`; `blood test` 77 passed, `blood check` ok, `blood lint` 0 findings.
  - **RED evidence:** `.gsd/tdd-evidence/03-01/task2-red.json` (`INVALID_RED (invalid_record)`, semanticAssessment recorded).
- Task 3 (`tdd="true"`, behavior-adding): RED commit `1e95d70` (`test(03-01): add failing combining adapter and one-shot cursor tests`) precedes GREEN commit `f5fcf1f` (`feat(03-01): add chain, zip, index and fuse streaming adapters`).
  - **RED:** appended `LazyRevive`, `lazy chain zip index fuse`, `lazy one shot cursor` and `lazy for over chained pipeline`, plus `lazy_budget_index_fuse`/`lazy_budget_chain_zip` and `lazy zero allocation combining adapters`; `blood test` exited 2 with `refused=2` — `dot_call: chain` at `src/lazy_tests.blood:70:14`, missing `.index` at `src/lazy_budget_tests.blood:48:14` and `dot_call: chain` at `src/lazy_budget_tests.blood:65:14` (79 passed: 77 prior plus the two tests exercising existing from/where/select). Semantic assessment: intentional RED, the new combining-adapter tests refused only because `chain`/`zip`/`index`/`fuse` were absent.
  - **GREEN:** `ChainIt`/`ZipIt`/`IndexIt`/`FuseIt` and chain methods added to `src/lazy_core.blood`; `blood test` 81 passed, `blood check` ok, `blood lint` 0 findings.
  - **RED evidence:** `.gsd/tdd-evidence/03-01/task3-red.json` (`INVALID_RED (invalid_record)`, semanticAssessment recorded).
- No REFACTOR commit needed for any task.

## Files Created/Modified

- `src/lazy_core.blood` - new `namespace linq.iter` core: `Lazy<I, T>`, its `std.Iter<T>` impl, `linq.iter.from`, and the streaming adapter state machines + `move self` chain methods `where`, `select`, `filter_map`, `select_many`, `take`, `skip`, `take_while`, `skip_while`, `chain`, `zip`, `index`, `fuse`, all with `///` doc comments naming C# analogues
- `src/lazy_terms.blood` - new `namespace linq.iter` terminal module starting with `Lazy.to_vec` (`Vec.extend(move s)`), doc comment names C# `ToList` and drain semantics
- `src/lazy_tests.blood` - streaming adapter/one-shot tests `lazy from where select to_vec`, `lazy filter_map and select_many`, `lazy take skip take_while skip_while`, `lazy chain zip index fuse` (with `LazyRevive` non-fused fixture), `lazy one shot cursor`, `lazy for over chained pipeline`; reuses `sorted_u64` from `src/source_tests.blood`
- `src/lazy_budget_tests.blood` - five private `@budget(max_heap_allocs: 0)` wrappers over streaming chains plus tests `lazy zero allocation streaming wrappers` and `lazy zero allocation combining adapters`
- `blood-lint.json` - `lexicon: true`, empty `allow`, and `affine` list with all 25 `linq.iter.*` adapter/source struct names

## Decisions Made

- `Lazy<I, T>` is a concrete newtype implementing `std.Iter<T>` by delegating to `std.Iter.next(mut s.inner)`; `linq.iter.from` wraps any `I: std.Iter<T>` and every chain method consumes `move self`; no blanket impls or extension traits (D-01, LAZY-01).
- Streaming adapters store only capture-free `fn` pointers (`fn(T) -> bool`, `fn(move T) -> U`, `fn(move T) -> Option<U>`, `fn(move T) -> J`) and call them through local bindings; no `dyn`, no stored capturing closures, no `@derive(Copy)` on cursors (D-02, T-03-02).
- `select_many` takes an iterator callback `fn(move T) -> J` with `J: std.Iter<U>` and uses the `cur: Option<J>` move-out/reassign pattern so each inner iterator drains before the next outer item, staying zero-allocation (D-03, A5).
- Counts and exhaustion follow T-03-01/T-03-03: `take(0)` returns `.None` before pulling; `skip` clears `left = 0` on source end without underflow; `take(std.u64.MAX)` keeps all; `index` counts `u64` from 0; `fuse` makes `.None` sticky for non-fused sources (D-03, D-07).
- `chain` is the canonical lazy concatenation name (C# `Concat`) with no `concat` alias; `zip` stops at the shorter side (D-03).
- All 25 `linq.iter.*` struct names ship once in `blood-lint.json` `affine` (unknown names are accepted) so `allow` stays empty and later plans do not re-edit the file (D-07, D-10, T-03-04).
- `package.blood`/`package.lock` and docs remain untouched in this plan (docs sync lands in 03-06); no new dependencies (`blood pkg lock --offline` → 9 verified dependencies) (D-10, T-03-05, T-03-SC).

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- **TDD RED classifier format gap (same as Phase 1/02):** `gsd_run check tdd-red-evidence` supports TAP/JUnit/swift-testing/unittest/go-test only; Blood 0.0.23 `blood test` output is detected as `format: unknown`, yielding `INVALID_RED (invalid_record)`. RED was validated semantically for all three tasks: Task 1 exited 2 with `refused=1` naming missing `linq.iter.from`; Task 2 exited 2 with `refused=3` naming missing `filter_map`/`skip`/`select_many`; Task 3 exited 2 with `refused=2` naming missing `chain`/`index` (the one-shot and for tests that only use existing `from`/`where`/`select` passed as expected). Evidence records with `semanticAssessment` are at `.gsd/tdd-evidence/03-01/task{1,2,3}-red.json` (ignored evidence directory).
- **Shared requirements stayed blocked by ready-ids gate:** `LAZY-01`, `LAZY-02`, `LAZY-03` and `LAZY-09` are also declared by sibling plan `03-06` (no SUMMARY yet), so `requirements.ready-ids` returned no ready IDs and none were marked complete; they settle on `03-06`, matching the Phase 2 shared-ID precedent.
- **Sequential execution on main:** the repo uses `branching_strategy: none`; per the orchestrator's sequential-mode dispatch on the main working tree, the task commits were made directly on `main` (consistent with plans 01-01 through 02-06).
- **STATE.md plan position placeholder:** Phase 3 entered execution with `Plan: Not started` (non-numeric), so `state.advance-plan` would decline with `plan_position_unreadable`; Current Position was repaired to `Plan: 1 of 6` before advancing (same as 02-01).

## Threat Flags

None — no new security-relevant surface. Plan mitigations implemented: T-03-01 take/skip/index count guards with `take(0)`, `take(std.u64.MAX)`, `skip(std.u64.MAX)` tests; T-03-02 capture-free `fn` pointer fields only with affine move-only cursors; T-03-03 `fuse` sticky `.None` and `LazyRevive` raw-vs-fused plus one-shot cursor tests; T-03-04 five private `@budget(max_heap_allocs: 0)` wrappers passing dev and release with empty `allow` in `blood-lint.json`; T-03-05/T-03-SC manifest/lock untouched, no `main()`, no `ffi`/`Unsafe`, `blood pkg lock --offline` → 9 verified dependencies.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- The lazy architecture is proven end-to-end on Blood 0.0.23: `Lazy<I, T>` newtype + `std.Iter` impl + generic concrete state-machine adapters + capture-free `fn` pointers + `@budget(max_heap_allocs: 0)` wrappers all pass check/test (dev + release)/lint with 73 baseline tests plus 8 new lazy tests (81 total).
- Ready for `03-02` (policy traits `Pred`/`MapFn`/`FilterMapper` and `_with` streaming adapters, extending `src/lazy_core.blood` with the already-affine-listed `WhereP`/`MapP`/`FilterMapP`/`TakeWhileP`/`SkipWhileP` structs), then `03-03` sources/converters, `03-04` terminals, `03-05` buffering adapters, and `03-06` docs/phase gate.
- No blockers.

---

## Self-Check: PASSED

- Created files exist: `src/lazy_core.blood`, `src/lazy_terms.blood`, `src/lazy_tests.blood`, `src/lazy_budget_tests.blood`; modified file exists: `blood-lint.json`.
- Commits exist and are ancestors of HEAD: `879b72d`, `e51c2e4`, `63d5d8c`, `4821dad`, `1e95d70`, `f5fcf1f`.
- Frontmatter reconciliation: `plan_head_before` eef8bae..`plan_head_after` f5fcf1f count 6 = `commits: 6`.
- `gsd_run check evaluation-scope --plan 03-01 --commits-only --raw` resolved 6 plan commits (status: resolved).
- Plan verification commands pass: `blood check` ok; `blood test` failed=0 (81 passed); `blood test --release` failed=0 (81 passed); `blood lint` ok: 0 lint findings; `blood pkg lock --offline` 9 verified dependencies; signature/affine greps exit 0; `package.blood`/`package.lock` unchanged; no `main()` in `src/`.

---
*Phase: 03-lazy-std-iter-core*
*Completed: 2026-12-26*
