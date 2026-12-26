---
phase: 03-lazy-std-iter-core
plan: 04
subsystem: "linq lazy std.Iter core: lazy terminals and Result-item core"
tags: [blood-0.0.23, linq, lazy, std-iter, terminals, inline-closures, fallible-callbacks, result-items, tdd]

requires:
  - phase: 03-lazy-std-iter-core
    plan: 01
    provides: "Lazy<I, T> newtype, linq.iter.from, Lazy.to_vec, streaming adapters and the blood-lint.json affine list covering OkValuesIt/ErrValuesIt"
  - phase: 03-lazy-std-iter-core
    plan: 03
    provides: "VecIter<T>/OptionIter<T> and owning converters (from_vec etc.) used by terminal tests"
  - phase: 01-foundation-semantics-contract-eager-core
    provides: "linq.Error.DuplicateKey, linq.Num, std.NotFound/std.Overflow semantics and shared sorted_u64/Entry fixtures"
provides:
  - "src/lazy_terms.blood (namespace linq.iter): D-05 terminals to_vec, aggregate, count, count_where, each, to_map, to_set, any, any_where, all_where, find, find_map, position, min, max, min_by, max_by, sum, average, first/first_opt/first_or_default, last/last_opt, element_at/element_at_opt"
  - "src/lazy_terminal_tests.blood: LazyBang fixture and tests lazy aggregate count each, lazy to_vec to_map to_set, lazy any any_where all_where short circuit, lazy aggregate each fallible, lazy find find_map position, lazy min max min_by max_by, lazy sum average first last element_at"
  - "src/lazy_result.blood (namespace linq.iter): Lazy.collect_result, OkValuesIt/ok_values, ErrValuesIt/err_values (D-09)"
  - "src/lazy_result_tests.blood: test lazy result items ok err collect_result"
affects: [03-05, 03-06, phase-4, phase-7]

actuals:
  tokens: 7262
  tasks: 3
  commits: 6
  plan_head_before: ed9967002e76e100f1bb85ad5b78c6e56704bc77
  plan_head_after: 34ce90651735c6f60721b852ca09e03926633f54

tech-stack:
  added: []
  patterns:
    - "Terminals consume Lazy by move via manual `while std.Iter.next(mut it) is .Some(x)` loops (generic for is unsupported in 0.0.23); inline closures including capturing ones are accepted at terminals while stored lazy adapter callbacks remain capture-free fn pointers (D-02, D-05)"
    - "to_map computes the borrowing key first and fails linq.Error.DuplicateKey before the value selector; to_set requires T: std.Eq + std.Hash; no T: std.Clone bound (D-05, D-14 parity)"
    - "sum folds with linq.Num.checked_add and fails std.Overflow; average accumulates linq.Num.to_f64 in f64 with a u64 count and fails std.NotFound on empty (LAZY-07, T-03-14)"
    - "element_at/element_at_opt scan with a u64 equality counter without Vec indexing or subtraction, so std.u64.MAX and empty inputs never trap (T-03-14)"
    - "min/max reuse std.num.min/max; min_by/max_by duplicate private lazy_key_better_min/max helpers (std.Ord.unordered + std.Ord.cmp) for first-wins ties and NaN-loses parity with eager because linq root priv helpers are invisible from namespace linq.iter (A13, T-03-17)"
    - "Result-item core: collect_result returns Result<Vec<T>, E>, short-circuits at the first .Err via ? and needs no T: std.Clone bound; OkValuesIt/ok_values and ErrValuesIt/err_values are streaming zero-allocation adapters with no callbacks (D-09, LAZY-10)"

key-files:
  created:
    - src/lazy_terminal_tests.blood
    - src/lazy_result.blood
    - src/lazy_result_tests.blood
  modified:
    - src/lazy_terms.blood

key-decisions:
  - "Lazy terminals consume move s via manual while std.Iter.next loops and accept inline closures including capturing ones; stored adapter callbacks remain capture-free fn pointers (D-02, D-05)"
  - "aggregate and each take the implicit fails E row and propagate the first failure via ? stopping the traversal; infallible closures need no failure row and no try-suffixed aliases exist (LAZY-06, D-10)"
  - "to_map computes the borrowing key first and fails linq.Error.DuplicateKey before the value selector (D-14 parity); to_set dedups via Set.new()+insert; neither adds a T: std.Clone bound (D-05)"
  - "any pulls at most one element; any_where/all_where short-circuit at the deciding element (3 predicate calls in tests); all_where is vacuously true on empty (D-05)"
  - "element_at/element_at_opt scan with a u64 equality counter without Vec indexing or subtraction, so std.u64.MAX and empty inputs fail std.NotFound / return None without trapping (LAZY-07, T-03-14)"
  - "sum folds with linq.Num.checked_add and fails std.Overflow; average accumulates linq.Num.to_f64 in f64 with a u64 count and fails std.NotFound on empty (LAZY-07, T-03-14)"
  - "min/max reuse std.num.min/max; min_by/max_by duplicate private lazy_key_better_min/max helpers (std.Ord.unordered + cmp) because linq root priv helpers are not visible from namespace linq.iter; ties keep first and NaN loses (A13, T-03-17)"
  - "collect_result returns Result<Vec<T>, E> (not fails E), short-circuits at the first .Err via ?, returns .Ok(empty) on empty and needs no T: std.Clone bound; ok_values/err_values stream payloads zero-allocation with no callbacks (D-09, LAZY-10)"
  - "TDD RED evidence recorded semantically for all three tasks: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02 and 03-01..03-03 precedent"

patterns-established:
  - "Terminal module layout: generic free functions on Lazy<I, T> in namespace linq.iter with /// docs naming C# analogues, failure rows, empty/short-circuit rules and the inline-closure vs stored-fn-pointer callback policy"
  - "Lazy terminal tests in namespace linq reuse shared fixtures from src/source_tests.blood (sorted_u64, Entry) and add only Lazy-prefixed fixtures (LazyBang)"
  - "Result-item core isolated in src/lazy_result.blood with a terminal plus streaming OkValuesIt/ErrValuesIt state machines; blood-lint.json affine list from 03-01 already covers both structs"

requirements-completed: [LAZY-06, LAZY-07, LAZY-10]

coverage:
  - id: D1
    description: "Aggregating and materializing lazy terminals aggregate, count, count_where, each, to_vec, to_map, to_set, any, any_where, all_where with inline capturing closures, fallible aggregate/each, duplicate-key-before-value to_map, short-circuiting any_where/all_where and empty rules"
    requirement: "LAZY-06"
    verification:
      - kind: unit
        ref: "src/lazy_terminal_tests.blood#lazy aggregate count each"
        status: pass
      - kind: unit
        ref: "src/lazy_terminal_tests.blood#lazy to_vec to_map to_set"
        status: pass
      - kind: unit
        ref: "src/lazy_terminal_tests.blood#lazy any any_where all_where short circuit"
        status: pass
      - kind: unit
        ref: "src/lazy_terminal_tests.blood#lazy aggregate each fallible"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 91 passed both modes after Task 1; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Search, extremes, numeric and access lazy terminals find/find_map/position, min/max/min_by/max_by (+ private lazy_key_better_min/max), sum, average, first/first_opt/first_or_default, last/last_opt, element_at/element_at_opt with empty, ties-first, NaN-loses, std.Overflow, std.NotFound and safe u64 equality scans"
    requirement: "LAZY-07"
    verification:
      - kind: unit
        ref: "src/lazy_terminal_tests.blood#lazy find find_map position"
        status: pass
      - kind: unit
        ref: "src/lazy_terminal_tests.blood#lazy min max min_by max_by"
        status: pass
      - kind: unit
        ref: "src/lazy_terminal_tests.blood#lazy sum average first last element_at"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 94 passed both modes after Task 2; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Result-item core in src/lazy_result.blood: collect_result short-circuiting at the first Err into Result<Vec<T>, E> with no Clone bound, streaming OkValuesIt/ok_values and ErrValuesIt/err_values and filter_map r.ok() composition"
    requirement: "LAZY-10"
    verification:
      - kind: unit
        ref: "src/lazy_result_tests.blood#lazy result items ok err collect_result"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 95 passed both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false

duration: 4 min (252 s)
completed: 2026-12-26
status: complete
---

# Phase 03 Plan 04: Lazy Terminals and Result-Item Core Summary

**Full D-05 lazy terminal surface (aggregate/count/count_where/each/to_vec/to_map/to_set/any/any_where/all_where/find/find_map/position/min/max/min_by/max_by/sum/average/first*/last*/element_at*) with inline capturing closures, fallible aggregate/each and eager-contract parity, plus the D-09 Result-item core (collect_result, ok_values, err_values)**

## Performance

- **Duration:** 4 min (252 s)
- **Started:** 2026-12-26T18:24:29Z
- **Completed:** 2026-12-26T18:28:41Z
- **Tasks:** 3/3 completed
- **Files modified:** 4 (3 created, 1 modified)

## Accomplishments

- Task 1: extended `src/lazy_terms.blood` (`namespace linq.iter`) with `Lazy.aggregate`, `count`, `count_where`, `each`, `to_map`, `to_set`, `any`, `any_where`, `all_where` (keeping `to_vec` unchanged), each with `///` docs naming the C# analogue, the failure row, empty/short-circuit rules and the inline-closure policy; created `src/lazy_terminal_tests.blood` with the `LazyBang` fixture and tests `lazy aggregate count each`, `lazy to_vec to_map to_set`, `lazy any any_where all_where short circuit`, `lazy aggregate each fallible` covering capturing closures (`bias`, `threshold`, `seen`), fallible `?` propagation stopping at the failing element, `to_map` duplicate-key failure before the value selector (call count 2), `any_where`/`all_where` short-circuit call counts (3), `to_set` length/contains and empty rules (LAZY-06, D-05, D-10).
- Task 2: added `Lazy.find`, `find_map`, `position`, `min`, `max`, private `lazy_key_better_min`/`lazy_key_better_max` helpers, `min_by`, `max_by`, `sum`, `average`, `first`, `first_opt`, `first_or_default`, `last`, `last_opt`, `element_at`, `element_at_opt` with `///` docs; appended tests `lazy find find_map position`, `lazy min max min_by max_by` and `lazy sum average first last element_at` covering empty (`None`/`std.NotFound`), ties keep first (`min_by` id 2, `max_by` id 1 via `Entry`), NaN loses (`std.f64.NAN` → `Some(1.0)`), `sum` `std.Overflow` on `u64.MAX + 1`, `first_or_default` `0u64`, and `element_at`/`element_at_opt` with `9`, `std.u64.MAX` and empty input (LAZY-07, D-05, T-03-14/T-03-17).
- Task 3: created `src/lazy_result.blood` (`namespace linq.iter`) with `Lazy.collect_result` (`Result<Vec<T>, E>`, first-`.Err` short-circuit via `?`, `.Ok` of empty `Vec` on empty, no clone bound), `OkValuesIt`/`ok_values` and `ErrValuesIt`/`err_values` streaming zero-allocation adapters; created `src/lazy_result_tests.blood` with test `lazy result items ok err collect_result` covering Ok collection, `.Err(7)`, first error wins (`[.Ok(1), .Err(8), .Err(9)]` → `.Err(8)`), empty → `.Ok` empty Vec, `ok_values` `[1, 2, 3]`, `err_values` `[8, 9]` and `filter_map({ move r => r.ok() })` `[1, 3]` (LAZY-10, D-09).
- Kept the D-05 terminal set exact: no `fold`/`reduce`/`single`/`single_opt`/`contains`/`sequence_equal`/`to_lookup`/predicate-less `all` methods on `Lazy`; all public items carry `///` docs.
- Full plan gate green: `blood check` → `ok: check`; `blood test` → `failed=0` (95 passed = 87 baseline+03-03 → 91 after Task 1 → 94 after Task 2 → 95 after Task 3); `blood test --release` → 95 passed; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; `package.blood`/`package.lock`/`blood-lint.json`/docs unchanged; no `fn main` in `src/`.

## Task Commits

Each task was committed atomically (TDD RED → GREEN):

1. **Task 1 RED: Add failing lazy terminal tests and fixture** - `9afe457` (test)
2. **Task 1 GREEN: Add aggregating and materializing lazy terminals** - `3ab4956` (feat)
3. **Task 2 RED: Add failing lazy search extremes numeric and access terminal tests** - `bb2f286` (test)
4. **Task 2 GREEN: Add lazy search, extremes, numeric and access terminals** - `ec973bb` (feat)
5. **Task 3 RED: Add failing lazy result item tests** - `be9ebfa` (test)
6. **Task 3 GREEN: Add lazy collect_result ok_values and err_values** - `34ce906` (feat)

**Plan metadata:** commit created after this file (`docs(03-04): complete lazy terminals and result-item core plan`)

_Note: TDD tasks have separate RED and GREEN commits; no REFACTOR commit was needed._

## TDD Gate Compliance

- Task 1 (`type="auto" tdd="true"`, behavior-adding): RED commit `9afe457` (`test(03-04): add failing lazy terminal tests and fixture`) precedes GREEN commit `3ab4956` (`feat(03-04): add aggregating and materializing lazy terminals`).
  - **RED:** created `src/lazy_terminal_tests.blood` with `LazyBang` and the four tests; `blood test` exited 2 with `refused=4` — `dot_call: no method .aggregate` at `src/lazy_terminal_tests.blood:10:17`, `dot_call: no method .each` at `80:41`, `dot_call: no method .any` at `57:13` and `dot_call: to_map` at `37:13` (listed=0 picked=91 executed=0 passed=87 failed=0 refused=4). Semantic assessment: intentional RED, the new test file is refused solely because the aggregating/materializing terminals were not yet implemented in `src/lazy_terms.blood`; no unrelated failures (87 prior tests pass).
  - **GREEN:** implemented the nine terminals in `src/lazy_terms.blood`; `blood check` ok, `blood test` 91 passed failed=0, `blood test --release` 91 passed, `blood lint` 0 findings; signature/exclusion greps exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/03-04/task1-red.json` (`gsd_run check tdd-red-evidence` → `INVALID_RED (invalid_record)` — Blood 0.0.23 output format unsupported, semanticAssessment recorded, matching Phase 1/02 and 03-01..03-03 precedent).
- Task 2 (`type="auto" tdd="true"`, behavior-adding): RED commit `bb2f286` (`test(03-04): add failing lazy search extremes numeric and access terminal tests`) precedes GREEN commit `ec973bb` (`feat(03-04): add lazy search, extremes, numeric and access terminals`).
  - **RED:** appended `lazy find find_map position`, `lazy min max min_by max_by` and `lazy sum average first last element_at`; `blood test` exited 2 with `refused=3` — `dot_call: no method .find` at `src/lazy_terminal_tests.blood:105:32`, `.min` at `116:31` and `.sum` at `163:31` (listed=0 picked=94 executed=0 passed=91 failed=0 refused=3). Semantic assessment: intentional RED, the three new tests are refused solely because the search/extremes/numeric/access terminals were not yet implemented; the 91 prior tests pass.
  - **GREEN:** implemented the sixteen terminals plus the two private key helpers in `src/lazy_terms.blood`; `blood check` ok, `blood test` 94 passed failed=0, `blood test --release` 94 passed, `blood lint` 0 findings; signature greps exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/03-04/task2-red.json` (`INVALID_RED (invalid_record)`, semanticAssessment recorded).
- Task 3 (`type="auto" tdd="true"`, behavior-adding): RED commit `be9ebfa` (`test(03-04): add failing lazy result item tests`) precedes GREEN commit `34ce906` (`feat(03-04): add lazy collect_result ok_values and err_values`).
  - **RED:** created `src/lazy_result_tests.blood` with `lazy result items ok err collect_result`; `blood test` exited 2 with `refused=1` — `dot_call: collect_result` at `src/lazy_result_tests.blood:5:21` (listed=0 picked=95 executed=0 passed=94 failed=0 refused=1). Semantic assessment: intentional RED, the new test file is refused solely because `src/lazy_result.blood` (collect_result, ok_values, err_values) did not exist yet; the 94 prior tests pass.
  - **GREEN:** created `src/lazy_result.blood` with `collect_result`, `OkValuesIt`/`ok_values` and `ErrValuesIt`/`err_values`; `blood check` ok, `blood test` 95 passed failed=0, `blood test --release` 95 passed, `blood lint` 0 findings; signature/no-Clone greps exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/03-04/task3-red.json` (`INVALID_RED (invalid_record)`, semanticAssessment recorded).
- No REFACTOR commit needed for any task.

## Files Created/Modified

- `src/lazy_terms.blood` - extended `namespace linq.iter` terminal module: `to_vec` (unchanged) plus `aggregate`, `count`, `count_where`, `each`, `to_map`, `to_set`, `any`, `any_where`, `all_where`, `find`, `find_map`, `position`, `min`, `max`, private `lazy_key_better_min`/`lazy_key_better_max`, `min_by`, `max_by`, `sum`, `average`, `first`, `first_opt`, `first_or_default`, `last`, `last_opt`, `element_at`, `element_at_opt`, all with `///` docs naming C# analogues
- `src/lazy_terminal_tests.blood` - new `namespace linq` test file with `priv struct LazyBang` and tests `lazy aggregate count each`, `lazy to_vec to_map to_set`, `lazy any any_where all_where short circuit`, `lazy aggregate each fallible`, `lazy find find_map position`, `lazy min max min_by max_by`, `lazy sum average first last element_at`
- `src/lazy_result.blood` - new `namespace linq.iter` Result-item core module: `Lazy.collect_result`, `OkValuesIt`/`Lazy.ok_values`, `ErrValuesIt`/`Lazy.err_values` with `///` docs
- `src/lazy_result_tests.blood` - new `namespace linq` test file with test `lazy result items ok err collect_result`, reusing `sorted_u64` from `src/source_tests.blood`

## Decisions Made

- Lazy terminals consume `move s` through manual `while std.Iter.next(mut it) is .Some(x)` loops (generic `for` raises `unsupported trait_call` in 0.0.23) and accept inline closures including capturing ones; stored lazy adapter callbacks remain capture-free `fn` pointers (D-02, D-05).
- `aggregate`/`each` carry the implicit `fails E` row and propagate the first failure via `?` stopping the traversal; infallible closures need no failure row and no try-suffixed aliases exist (LAZY-06, D-10).
- `to_map` computes the key selector first and fails `linq.Error.DuplicateKey` before the value selector (D-14 parity); `to_set` dedups via `Set.new()+insert`; no `T: std.Clone` bound added (D-05).
- `any` pulls at most one element; `any_where`/`all_where` short-circuit at the deciding element (3 predicate calls in tests); `all_where` is vacuously `true` on empty (D-05).
- `element_at`/`element_at_opt` scan with a `u64` equality counter without `Vec` indexing or subtraction, so empty inputs and `std.u64.MAX` fail `std.NotFound` / return `.None` without trapping (LAZY-07, T-03-14).
- `sum` folds with `linq.Num.checked_add` and fails `std.Overflow`; `average` accumulates `linq.Num.to_f64` in `f64` with a `u64` count and fails `std.NotFound` on empty (LAZY-07, T-03-14).
- `min`/`max` reuse `std.num.min`/`std.num.max`; `min_by`/`max_by` duplicate private `lazy_key_better_min`/`lazy_key_better_max` helpers (`std.Ord.unordered` + `std.Ord.cmp`) because `linq` root priv helpers are not visible from `namespace linq.iter`; ties keep first and NaN loses (A13, T-03-17).
- `collect_result` returns `Result<Vec<T>, E>` (not `fails E`), short-circuits at the first `.Err` via `?`, returns `.Ok` of an empty `Vec` on empty and needs no clone bound; `ok_values`/`err_values` stream payloads zero-allocation with no callbacks (D-09, LAZY-10).

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- **TDD RED classifier format gap (same as Phase 1/02 and 03-01..03-03):** `gsd_run check tdd-red-evidence` supports TAP/JUnit/swift-testing/unittest/go-test only; Blood 0.0.23 `blood test` output is detected as `format: unknown`, yielding `INVALID_RED (invalid_record)`. RED was validated semantically for all three tasks: Task 1 exited 2 with `refused=4` naming missing `.aggregate`/`.each`/`.any`/`to_map`; Task 2 exited 2 with `refused=3` naming missing `.find`/`.min`/`.sum`; Task 3 exited 2 with `refused=1` naming missing `collect_result`. Evidence records with `semanticAssessment` are at `.gsd/tdd-evidence/03-04/task{1,2,3}-red.json` (ignored evidence directory).
- **Shared requirements LAZY-06, LAZY-07, LAZY-10 stayed blocked by ready-ids gate:** all three are also declared by sibling plan `03-06` (no SUMMARY yet), so `requirements.ready-ids` returned `ready: []`, `blocked: ["LAZY-06", "LAZY-07", "LAZY-10"]` and `REQUIREMENTS.md` was not marked complete; they settle on `03-06`, matching the Phase 2 / 03-01..03-03 shared-ID precedent.
- **Sequential execution on main:** the repo uses `branching_strategy: none`; per the orchestrator's sequential-mode dispatch on the main working tree, the task commits were made directly on `main` (consistent with plans 01-01 through 03-03).

## Threat Flags

None — no new security-relevant surface. Plan mitigations implemented: T-03-14 `sum` uses `linq.Num.checked_add` (`std.Overflow` test on `u64.MAX + 1`), `average` accumulates `f64` with `u64` count and fails `std.NotFound` on empty, `element_at*` scan with a `u64` equality counter and tests for `std.u64.MAX`, out-of-range and empty; T-03-15 `to_map` fails `linq.Error.DuplicateKey` before the value selector (call count assertion), `first`/`last`/`element_at`/`average` fail `std.NotFound`, `sum` fails `std.Overflow`, `aggregate`/`each` propagate `?` and stop, `collect_result` returns the first `.Err`; tests assert exact typed errors with exhaustive `match` arms (no catch-all); T-03-16 hash collections and NaN keys inherit `std.Map`/`std.Set` unseeded hashing/NaN limits with no runtime guard (documented for 03-06); T-03-17 eager parity via `std.num.min`/`max`, `lazy_key_better_min`/`max`, `linq.Num` and D-14 ordering with empty/ties/NaN/overflow/duplicate tests; T-03-SC `package.blood`/`package.lock`/`blood-lint.json` untouched, `blood pkg lock --offline` → 9 verified dependencies, no `ffi`/`std.Unsafe`/`fn main`/`dbg`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- The full D-05 lazy terminal surface and the D-09 Result-item core are proven on Blood 0.0.23: 95 tests pass in dev and release with 0 lint findings; every terminal signature, empty/ties/NaN/overflow rule and the D-05 exclusion list matches the plan contract.
- Ready for `03-05` (buffering adapters `chunk`, `distinct`, `reverse`, `order_by`, `group_by`, `distinct_by` + `_with` and `heap_allocs` measurement, reusing the affine list and `lazy_policy_tests.blood` fixtures) and `03-06` (Form L docs sync + full Phase 3 gate, where LAZY-01..LAZY-10 shared IDs settle). No blockers.

---

## Self-Check: PASSED

- Created files exist: `src/lazy_terminal_tests.blood`, `src/lazy_result.blood`, `src/lazy_result_tests.blood`; modified file exists: `src/lazy_terms.blood`.
- Commits exist and are ancestors of HEAD: `9afe457`, `3ab4956`, `bb2f286`, `ec973bb`, `be9ebfa`, `34ce906`.
- Frontmatter reconciliation: `plan_head_before` ed99670..`plan_head_after` 34ce906 count 6 = `commits: 6`.
- Plan verification commands pass: `blood check` ok; `blood test` failed=0 (95 passed); `blood test --release` failed=0 (95 passed); `blood lint` ok: 0 lint findings; `blood pkg lock --offline` 9 verified dependencies; plan signature/source greps and task grep anchors exit 0; no forbidden `fold`/`reduce`/`single`/`contains`/`sequence_equal`/`to_lookup`/all() `Lazy` methods; `package.blood`/`package.lock`/`blood-lint.json`/docs unchanged; no `fn main` in `src/`.

---
*Phase: 03-lazy-std-iter-core*
*Completed: 2026-12-26*
