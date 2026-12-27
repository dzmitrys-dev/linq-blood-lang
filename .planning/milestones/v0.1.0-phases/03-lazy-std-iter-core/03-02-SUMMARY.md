---
phase: 03-lazy-std-iter-core
plan: 02
subsystem: "linq lazy std.Iter core: policy traits Pred/MapFn/FilterMapper and _with streaming adapters"
tags: [blood-0.0.23, linq, lazy, std-iter, policy-traits, _with, consumer-namespace, zero-allocation, tdd]

requires:
  - phase: 03-lazy-std-iter-core
    plan: 01
    provides: "Lazy<I, T> newtype, linq.iter.from, streaming fn-pointer adapters, to_vec, lazy_budget_tests scaffolding and the blood-lint.json affine list covering WhereP/MapP/FilterMapP/TakeWhileP/SkipWhileP"
provides:
  - "src/lazy_traits.blood (namespace linq): pub trait Pred<T> (check), MapFn<T, U> (apply), FilterMapper<T, U> (apply) with read-borrowed policy state and from {} owned results"
  - "src/lazy_policy.blood (namespace linq.iter): WhereP, MapP, FilterMapP, TakeWhileP, SkipWhileP adapters and Lazy.where_with/select_with/filter_map_with/take_while_with/skip_while_with"
  - "src/lazy_policy_tests.blood: shared Lazy* copy and non-Copy policy fixtures plus lazy policies copy and non copy / lazy take_while skip_while policies tests"
  - "src/lazy_consumer_tests.blood: namespace consumer qualified impls linq.Pred<u64> for CEven and linq.FilterMapper<u64, u64> for CAbsorb plus typed linq.iter.Lazy<std.Range, u64>"
  - "src/lazy_budget_tests.blood: lazy_budget_policies @budget(max_heap_allocs: 0) wrapper and lazy zero allocation policy wrappers test"
affects: [03-05, 03-06, phase-4, phase-7]

actuals:
  tokens: 2893
  tasks: 2
  commits: 3
  plan_head_before: 18c4a7e31decd65c6fb3cfa594b6a47f6bbfafb6
  plan_head_after: 56450d5be3f13f2a3492b2a96f3bd0428157f5d2

tech-stack:
  added: []
  patterns:
    - "Policy traits live in root namespace linq (Pred<T>/MapFn<T, U>/FilterMapper<T, U>) while adapters and _with chain methods live in namespace linq.iter, referenced qualified as linq.Pred/linq.MapFn/linq.FilterMapper (D-02, A2)"
    - "Policy methods read-borrow state (p: Self / m: Self) and promise owned results with from {}; state stays immutable and no stored closure or effect is involved (T-03-06, Pitfall 9)"
    - "Policy-form adapters use the _with suffix only (where_with, select_with, filter_map_with, take_while_with, skip_while_with) because Blood has no method overloading and fn pointers cannot implement traits; base names stay fn-pointer forms (D-02, D-03, A1)"
    - "P is moved into the adapter once and read-borrowed per item with no P: Copy bound; non-Copy Vec state works without per-item cloning (T-03-07)"
    - "Zero-allocation policy chain proven by a private @budget(max_heap_allocs: 0) wrapper using copy policy fixtures in dev and release (D-08, LAZY-09)"

key-files:
  created:
    - src/lazy_traits.blood
    - src/lazy_policy.blood
    - src/lazy_policy_tests.blood
    - src/lazy_consumer_tests.blood
  modified:
    - src/lazy_budget_tests.blood

key-decisions:
  - "Policy traits linq.Pred<T> (check), linq.MapFn<T, U> (apply) and linq.FilterMapper<T, U> (apply) declare read-borrowed state and owned results with from {}; policy state is immutable and aggregation stays in terminal inline closures (D-02, T-03-06)"
  - "_with is the single policy suffix (where_with, select_with, filter_map_with, take_while_with, skip_while_with) with no _p/_policy/overload variants; base names remain the fn-pointer forms (D-02, D-03)"
  - "P moves into WhereP/MapP/FilterMapP/TakeWhileP/SkipWhileP once and is read-borrowed on every next; no P: Copy bound, so Vec-carrying policies work without per-item cloning (D-02, T-03-07)"
  - "Policy struct names ship inside the existing blood-lint.json affine list from 03-01 (WhereP/MapP/FilterMapP/TakeWhileP/SkipWhileP already listed), so blood-lint.json was not modified (D-10)"
  - "External namespace consumer code implements linq.Pred<u64> and linq.FilterMapper<u64, u64> and annotates linq.iter.Lazy<std.Range, u64> using qualified names only (no imports exist in Blood) (D-02, T-03-08)"
  - "TDD RED evidence recorded semantically for Task 1: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching the Phase 1/02 and 03-01 precedent"

patterns-established:
  - "Root-namespace policy trait traits + sub-namespace adapter structs/methods; consumer code qualifies linq.Pred and linq.iter.Lazy"
  - "Shared pub Lazy* policy fixtures in src/lazy_policy_tests.blood reused by sibling namespace linq test files (03-05 and lazy_budget_tests.blood)"
  - "Policy zero-allocation budget wrapper extends src/lazy_budget_tests.blood alongside fn-pointer wrappers"

requirements-completed: [LAZY-04]

coverage:
  - id: D1
    description: "Policy traits linq.Pred<T>/MapFn<T, U>/FilterMapper<T, U> and _with streaming adapters where_with, select_with, filter_map_with, take_while_with, skip_while_with over WhereP/MapP/FilterMapP/TakeWhileP/SkipWhileP for copy and non-Copy policy state"
    requirement: "LAZY-04"
    verification:
      - kind: unit
        ref: "src/lazy_policy_tests.blood#lazy policies copy and non copy"
        status: pass
      - kind: unit
        ref: "src/lazy_policy_tests.blood#lazy take_while skip_while policies"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 85 passed both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "External namespace consumer qualifies linq.Pred/linq.FilterMapper impls and linq.iter.Lazy<std.Range, u64> without imports and chains where_with/filter_map_with"
    requirement: "LAZY-04"
    verification:
      - kind: unit
        ref: "src/lazy_consumer_tests.blood#consumer namespace lazy qualified"
        status: pass
      - kind: other
        ref: "rg -q 'impl linq\\.Pred<u64> for CEven' src/lazy_consumer_tests.blood && rg -q 'linq\\.iter\\.Lazy<std\\.Range, u64>' src/lazy_consumer_tests.blood (exit 0)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Zero-allocation policy chain proven by private @budget(max_heap_allocs: 0) lazy_budget_policies wrapper (where_with/select_with/filter_map_with/take) in dev and release"
    requirement: "LAZY-04"
    verification:
      - kind: unit
        ref: "src/lazy_budget_tests.blood#lazy zero allocation policy wrappers"
        status: pass
      - kind: other
        ref: "blood test && blood test --release (85 passed, failed=0 in both modes)"
        status: pass
    human_judgment: false

duration: 2 min
completed: 2026-12-26
status: complete
---

# Phase 03 Plan 02: Lazy Policy Traits and `_with` Streaming Adapters Summary

**Policy traits `linq.Pred<T>`/`MapFn<T, U>`/`FilterMapper<T, U>`, `_with` streaming adapters (`where_with`/`select_with`/`filter_map_with`/`take_while_with`/`skip_while_with`), copy/non-Copy policy tests, consumer-namespace qualified usage and zero-allocation policy budget wrapper**

## Performance

- **Duration:** 2 min (125 s)
- **Started:** 2026-12-26T18:13:56Z
- **Completed:** 2026-12-26T18:16:01Z
- **Tasks:** 2/2 completed
- **Files modified:** 5 (4 created, 1 modified)

## Accomplishments

- Created `src/lazy_traits.blood` (`namespace linq`) with `pub trait Pred<T>` (`fn check(p: Self, x: T) -> bool from {}`), `pub trait MapFn<T, U>` (`fn apply(m: Self, x: T) -> U from {}`) and `pub trait FilterMapper<T, U>` (`fn apply(m: Self, x: T) -> Option<U> from {}`); each trait and method carries `///` docs describing the stateful policy role, read-borrowed state (`p: Self`/`m: Self`), the owned-result `from {}` promise, immutable-state guidance and no stored closures/effects (LAZY-04, D-02, T-03-06).
- Created `src/lazy_policy.blood` (`namespace linq.iter`) with `WhereP`, `MapP`, `FilterMapP`, `TakeWhileP` and `SkipWhileP` streaming state machines implementing `std.Iter`, plus the five `Lazy` `_with` chain methods with the exact plan signatures; `P` is moved into the adapter once and read-borrowed on every `next`, no `P: Copy` bound, zero-allocation, and `_with` is the only policy suffix (LAZY-04, D-02, D-03, T-03-07, T-03-08).
- Added `src/lazy_policy_tests.blood` with shared `pub` fixtures (`LazyGt`, `LazyAddN`, `LazyHalfEven`, `LazyModKey`, `LazyBelow`, plus non-Copy `LazyKeepBelow`/`LazyAddAny` with `Vec<u64>` state) and tests `lazy policies copy and non copy` (copy chain `[54, 55]`, non-Copy Vec state `[10, 11, 12, 13]`, `LazyModKey` `[0, 1, 0, 1, 0]`) and `lazy take_while skip_while policies` (`[0, 1, 2]` and `[3, 4, 5]`) (LAZY-04, D-02).
- Extended `src/lazy_budget_tests.blood` with the private `@budget(max_heap_allocs: 0)` wrapper `lazy_budget_policies(n)` chaining `where_with(LazyGt)` / `select_with(LazyAddN)` / `filter_map_with(LazyHalfEven)` / `take(5)` and the test `lazy zero allocation policy wrappers`, passing with 0 heap allocations in dev and release (LAZY-04, D-08, T-03-07).
- Added `src/lazy_consumer_tests.blood` (`namespace consumer`) with `impl linq.Pred<u64> for CEven`, `impl linq.FilterMapper<u64, u64> for CAbsorb`, the `where_with` → `filter_map_with` chain returning `[1, 3, 5, 7]` and the `linq.iter.Lazy<std.Range, u64>` annotation returning `[0, 1, 2]`, all using qualified names with no imports (LAZY-04, D-02, T-03-08).
- Full plan gate green: `blood check` → `ok: check`; `blood test` → `failed=0` (85 passed = 81 prior + 4 new); `blood test --release` → 85 passed; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; `blood-lint.json`, `package.blood`, `package.lock` unchanged; no `fn main` in `src/`; no `_p`/`_policy` methods.

## Task Commits

Each task was committed atomically (Task 1 TDD RED → GREEN; Task 2 test-only):

1. **Task 1 RED: Add failing lazy policy tests and budget wrapper** - `f53f373` (test)
2. **Task 1 GREEN: Add Pred MapFn FilterMapper policy traits and _with adapters** - `3e9c4e7` (feat)
3. **Task 2: Add consumer namespace qualified policy tests** - `56450d5` (test)

**Plan metadata:** commit created after this file (`docs(03-02): complete lazy policy traits and _with adapters plan`)

_Note: TDD Task 1 has separate RED and GREEN commits; no REFACTOR commit was needed. Task 2 is a test-only task with a single commit._

## TDD Gate Compliance

- Task 1 (`type="auto" tdd="true"`, behavior-adding): RED commit `f53f373` (`test(03-02): add failing lazy policy tests and budget wrapper`) precedes GREEN commit `3e9c4e7` (`feat(03-02): add Pred MapFn FilterMapper policy traits and _with adapters`).
  - **RED:** added `src/lazy_policy_tests.blood` (fixtures + `lazy policies copy and non copy`, `lazy take_while skip_while policies`) and extended `src/lazy_budget_tests.blood` (`lazy_budget_policies` + `lazy zero allocation policy wrappers`); `blood test` exited 2 with `refused=1` — `unbound_name: Pred` at `src/lazy_policy_tests.blood:8:6`, `unbound_name: MapFn` at `19:6`, `unbound_name: FilterMapper` at `30:6`, etc. (the package load is refused by the new test file). Semantic assessment: intentional RED, the new test file is refused solely because the policy traits (`linq.Pred`/`linq.MapFn`/`linq.FilterMapper`) and `_with` adapters do not exist yet.
  - **GREEN:** added `src/lazy_traits.blood` and `src/lazy_policy.blood`; `blood check` ok, `blood test` 84 passed failed=0, `blood test --release` 84 passed, `blood lint` 0 findings.
  - **RED evidence:** `.gsd/tdd-evidence/03-02/task1-red.json` (`gsd_run check tdd-red-evidence` → `INVALID_RED (invalid_record)` — Blood 0.0.23 output format unsupported, semanticAssessment recorded, matching Phase 1/02 and 03-01 precedent).
- Task 2 (`type="auto"`, test-only file, no implementation): single commit `56450d5` (`test(03-02): add consumer namespace qualified policy tests`); no RED/GREEN split required.
- No REFACTOR commit needed for any task.

## Files Created/Modified

- `src/lazy_traits.blood` - new `namespace linq` policy traits `Pred<T>`, `MapFn<T, U>`, `FilterMapper<T, U>` with read-borrowed state, `from {}` owned results and `///` docs (C# policy-role mapping, immutable-state guidance)
- `src/lazy_policy.blood` - new `namespace linq.iter` policy adapter state machines `WhereP`, `MapP`, `FilterMapP`, `TakeWhileP`, `SkipWhileP` and `Lazy.where_with`, `Lazy.select_with`, `Lazy.filter_map_with`, `Lazy.take_while_with`, `Lazy.skip_while_with`
- `src/lazy_policy_tests.blood` - shared `pub` policy fixtures (`LazyGt`, `LazyAddN`, `LazyHalfEven`, `LazyModKey`, `LazyBelow`, non-Copy `LazyKeepBelow`, `LazyAddAny`) and tests `lazy policies copy and non copy`, `lazy take_while skip_while policies`
- `src/lazy_consumer_tests.blood` - new `namespace consumer` test file with qualified `impl linq.Pred<u64> for CEven`, `impl linq.FilterMapper<u64, u64> for CAbsorb`, policy chain and typed `linq.iter.Lazy<std.Range, u64>` annotation test `consumer namespace lazy qualified`
- `src/lazy_budget_tests.blood` - added `@budget(max_heap_allocs: 0)` `lazy_budget_policies` wrapper and `lazy zero allocation policy wrappers` test

## Decisions Made

- Policy traits live in root `namespace linq` with read-borrowed `p: Self`/`m: Self` methods and `from {}` owned-result promises; state stays immutable and aggregation belongs in terminal inline closures (D-02, T-03-06).
- `_with` is the only policy suffix (`where_with`, `select_with`, `filter_map_with`, `take_while_with`, `skip_while_with`); base names stay fn-pointer forms, with no `_p`/`_policy` or overload variants (D-02, D-03).
- `P` is moved into `WhereP`/`MapP`/`FilterMapP`/`TakeWhileP`/`SkipWhileP` once and read-borrowed per item; no `P: Copy` bound so `Vec`-carrying policies work without per-item cloning (D-02, T-03-07).
- `blood-lint.json` was not modified: the 03-01 affine list already names `linq.iter.WhereP`, `MapP`, `FilterMapP`, `TakeWhileP` and `SkipWhileP` (D-10).
- Consumer namespace code uses fully qualified `linq.Pred`, `linq.FilterMapper` and `linq.iter.Lazy` without imports (D-02, T-03-08).

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- **TDD RED classifier format gap (same as Phase 1/02 and 03-01):** `gsd_run check tdd-red-evidence` supports TAP/JUnit/swift-testing/unittest/go-test only; Blood 0.0.23 `blood test` output is detected as `format: unknown`, yielding `INVALID_RED (invalid_record)`. RED was validated semantically: Task 1 exited 2 with `refused=1` naming missing `Pred`/`MapFn`/`FilterMapper` in `src/lazy_policy_tests.blood`. Evidence record with `semanticAssessment` is at `.gsd/tdd-evidence/03-02/task1-red.json` (ignored evidence directory).
- **Shared requirement LAZY-04 stayed blocked by ready-ids gate:** `LAZY-04` is also declared by sibling plan `03-06` (no SUMMARY yet), so `requirements.ready-ids` returned `ready: []`, `blocked: ["LAZY-04"]` and `REQUIREMENTS.md` was not marked complete; it settles on `03-06`, matching the Phase 2 / 03-01 shared-ID precedent.
- **Sequential execution on main:** the repo uses `branching_strategy: none`; per the orchestrator's sequential-mode dispatch on the main working tree, the task commits were made directly on `main` (consistent with plans 01-01 through 03-01).

## Threat Flags

None — no new security-relevant surface. Plan mitigations implemented: T-03-06 read-borrowed `p: Self`/`m: Self` + `from {}` trait methods, immutable-state docs, Copy and non-Copy `Vec` policy tests; T-03-07 `P` moved once and read-borrowed per item, `lazy_budget_policies` passes `@budget(max_heap_allocs: 0)` in dev and release; T-03-08 `_with` single suffix, consumer-namespace qualified impls and `linq.iter.Lazy<std.Range, u64>` annotation, `blood lint` lexicon clean; T-03-09/T-03-SC `package.blood`/`package.lock`/`blood-lint.json` untouched, no `ffi`/`std.Unsafe`/`fn main`, `blood pkg lock --offline` → 9 verified dependencies.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Policy callback layer is proven on Blood 0.0.23: root `linq` traits + `linq.iter` `_with` adapters + copy/non-Copy tests + consumer-namespace qualified test + zero-allocation policy budget wrapper all green (85 tests dev and release, 0 lint findings).
- Shared `pub` fixtures `LazyGt`, `LazyAddN`, `LazyHalfEven`, `LazyModKey` in `src/lazy_policy_tests.blood` are ready for reuse by `03-05` buffering `_with` tests (`order_by_with`/`group_by_with`/`distinct_by_with`) and `src/lazy_budget_tests.blood`.
- Ready for `03-03` (lazy sources/converters), then `03-04` terminals, `03-05` buffering adapters, `03-06` docs/phase gate. No blockers.

---

## Self-Check: PASSED

- Created files exist: `src/lazy_traits.blood`, `src/lazy_policy.blood`, `src/lazy_policy_tests.blood`, `src/lazy_consumer_tests.blood`; modified file exists: `src/lazy_budget_tests.blood`.
- Commits exist and are ancestors of HEAD: `f53f373`, `3e9c4e7`, `56450d5`.
- Frontmatter reconciliation: `plan_head_before` 18c4a7e..`plan_head_after` 56450d5 count 3 = `commits: 3`.
- `gsd_run check evaluation-scope --plan 03-02 --commits-only --raw` resolved 3 plan commits (status: resolved).
- Plan verification commands pass: `blood check` ok; `blood test` failed=0 (85 passed); `blood test --release` failed=0 (85 passed); `blood lint` ok: 0 lint findings; `blood pkg lock --offline` 9 verified dependencies; signature/consumer/budget greps exit 0; `blood-lint.json`/`package.blood`/`package.lock` unchanged; no `_p`/`_policy` methods; no `fn main` in `src/`.

---
*Phase: 03-lazy-std-iter-core*
*Completed: 2026-12-26*
