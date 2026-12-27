---
phase: 01-foundation-semantics-contract-eager-core
plan: 04
subsystem: "linq eager core: element access/search and ordering/reduction terminals"
tags: [blood-0.0.23, linq, eager, seq, first, last, find, find_map, position, min, max, min_by, max_by, aggregate, NaN, ties, tdd]

requires:
  - phase: 01-foundation-semantics-contract-eager-core
    plan: 01
    provides: "opaque Seq<T>, Error.DuplicateKey, where/select/to_vec, shared fixtures (Entry, FKey, sorted_u64, char_texts)"
  - phase: 01-foundation-semantics-contract-eager-core
    plan: 03
    provides: "consuming pipeline operators, predicate/count terminals, existing src/terminal_tests.blood to append to"
provides:
  - "Seq.first, Seq.first_opt, Seq.first_or_default (explicit T: std.Default), Seq.last, Seq.last_opt"
  - "Seq.find, Seq.find_map (skips None, consumes T), Seq.position (0-based u64 index) returning Option"
  - "Seq.min, Seq.max via std.num.min/max; Seq.min_by, Seq.max_by via std.Ord.unordered/cmp with first-wins ties and NaN-loses semantics"
  - "Seq.aggregate left fold (move A, move T) -> A returning init on empty"
  - "priv fn key_better_min/key_better_max in src/lib.blood"
  - "src/terminal_tests.blood: EAGER-26/29/31 terminal tests; src/edge_tests.blood: NaN skip and all-NaN edge tests"
affects: [01-05, phase-2, phase-3, phase-4, phase-5, phase-6, phase-7]

actuals:
  tokens: 5040
  tasks: 2
  commits: 4
  plan_head_before: 7116baa532bd3c52a8f274e71c9b09a31fe76ad8
  plan_head_after: be4a683389b42877beaab9c0fd71e5de5f1d084f

tech-stack:
  added: []
  patterns:
    - "Element-access terminals use Option for absence and fail std.NotFound only in first/last; explicit T: std.Default opt-in for first_or_default (D-09)"
    - "Ordering terminals delegate to std.num.min/max and std.Ord.unordered/cmp helpers instead of raw < or > operators, giving first-wins ties and NaN-loses semantics (D-10, D-12)"
    - "aggregate is a left fold over move A/T with init returned on empty (D-13)"

key-files:
  created:
    - src/edge_tests.blood
  modified:
    - src/lib.blood
    - src/terminal_tests.blood

key-decisions:
  - "first/last fail std.NotFound on empty; first_opt/last_opt return Option; first_or_default requires explicit T: std.Default; no first_or or last_or_default exists (D-09, D-11)"
  - "find/find_map/position return Option; find_map consumes T and skips None; position returns 0-based u64 index (EAGER-29)"
  - "min/max use std.num.min/max; min_by/max_by use std.Ord.unordered and std.Ord.cmp with first-wins ties and unordered NaN keys losing to ordered keys (D-10, D-12)"
  - "aggregate is a left fold (move A, move T) -> A returning init on empty; arithmetic overflow is the callback's responsibility (D-13)"
  - "TDD RED evidence recorded semantically for both tasks: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching the 01-01/01-03 precedent"

patterns-established:
  - "Absence is Option and failure is a typed fails row: first/last raise std.NotFound; first_opt/last_opt/find/find_map/position/min*/max* return Option with no fails"
  - "Ordering/NaN semantics are verified in src/edge_tests.blood against shared FKey/Entry fixtures (NaN skipped, all-NaN keeps first, ties keep first)"
  - "No T: Clone bounds or hidden clones in terminal loops; non-Copy str works through first()"

requirements-completed: [EAGER-26, EAGER-29, EAGER-31]

coverage:
  - id: D1
    description: "Element-access terminals first/first_opt/first_or_default/last/last_opt with std.NotFound on empty, Option absence and explicit T: std.Default opt-in"
    requirement: "EAGER-26"
    verification:
      - kind: unit
        ref: "src/terminal_tests.blood#first and first_opt"
        status: pass
      - kind: unit
        ref: "src/terminal_tests.blood#first_or_default"
        status: pass
      - kind: unit
        ref: "src/terminal_tests.blood#last and last_opt"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 25 passed; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Search terminals find/find_map/position returning Option with first match, None skipping and 0-based u64 index"
    requirement: "EAGER-29"
    verification:
      - kind: unit
        ref: "src/terminal_tests.blood#find find_map position"
        status: pass
    human_judgment: false
  - id: D3
    description: "Ordering/reduction terminals min/max/min_by/max_by/aggregate with std.Ord tie/NaN semantics and left-fold seed"
    requirement: "EAGER-31"
    verification:
      - kind: unit
        ref: "src/terminal_tests.blood#min max basic and empty"
        status: pass
      - kind: unit
        ref: "src/terminal_tests.blood#min_by max_by ties pick first"
        status: pass
      - kind: unit
        ref: "src/terminal_tests.blood#aggregate left fold and empty seed"
        status: pass
      - kind: unit
        ref: "src/edge_tests.blood#min max min_by max_by skip NaN"
        status: pass
    human_judgment: false

duration: 3 min
completed: 2026-12-26
status: complete
---

# Phase 01 Plan 04: Element Access/Search and Ordering/Reduction Terminals Summary

**`Seq<T>` element-access/search terminals (`first*`, `last*`, `find*`, `position`) with `std.NotFound`/`Option` rules plus `std.Ord`-based `min`/`max`/`min_by`/`max_by` and left-fold `aggregate`**

## Performance

- **Duration:** 3 min (236 s)
- **Started:** 2026-12-26T14:24:50Z
- **Completed:** 2026-12-26T14:28:46Z
- **Tasks:** 2/2 completed
- **Files modified:** 3 (1 created, 2 modified)

## Accomplishments

- Added eight element-access/search terminals to `src/lib.blood`: `first`/`first_opt`/`first_or_default`/`last`/`last_opt` (EAGER-26, D-09/D-11) and `find`/`find_map`/`position` (EAGER-29); `first`/`last` fail `std.NotFound` on empty, `first_or_default` is an explicit `T: std.Default` opt-in, `*_opt`/search return `Option`, `find_map` consumes `T` and skips `.None`, `position` returns a 0-based `u64` index.
- Added seven ordering/reduction terminals and two private helpers to `src/lib.blood`: `min`/`max` delegate to `std.num.min`/`std.num.max`; `min_by`/`max_by` use `std.Ord.unordered` + `std.Ord.cmp` through `key_better_min`/`key_better_max` (first-wins ties, unordered NaN keys lose, all-NaN keeps first); `aggregate` left-folds `(move A, move T) -> A` and returns `init` on empty (D-10, D-12, D-13).
- Appended four uniquely titled tests to `src/terminal_tests.blood` (`first and first_opt`, `first_or_default`, `last and last_opt`, `find find_map position`, `min max basic and empty`, `min_by max_by ties pick first`, `aggregate left fold and empty seed` — seven titles total across the two tasks) and created `src/edge_tests.blood` with `min max min_by max_by skip NaN` covering NaN values/keys, two-NaN retention and all-NaN first retention.
- Full gate green: `blood check` → `ok: check`; `blood test` → `failed=0` (25 passed); `blood test --release` → `failed=0` (25 passed); `blood lint` → `ok: 0 lint findings`.

## Task Commits

Each task was committed atomically (TDD RED → GREEN):

1. **Task 1 RED: Add failing element access and search terminal tests** - `ab0ae19` (test)
2. **Task 1 GREEN: Add element access and search terminals** - `beaad52` (feat)
3. **Task 2 RED: Add failing ordering and aggregate terminal tests** - `3c7c48e` (test)
4. **Task 2 GREEN: Add min, max, min_by, max_by and aggregate terminals** - `be4a683` (feat)

**Plan metadata:** commit created after this file (`docs(01-04): complete element access and ordering terminals plan`)

_Note: TDD tasks may have multiple commits (test → feat or fix → refactor)_

## Files Created/Modified

- `src/lib.blood` - added `first`, `first_opt`, `first_or_default`, `last`, `last_opt`, `find`, `find_map`, `position`, `min`, `max`, `min_by`, `max_by`, `aggregate` terminals plus `priv fn key_better_min`/`key_better_max`, each with `///` doc comments
- `src/terminal_tests.blood` - appended seven terminal tests: `first and first_opt`, `first_or_default`, `last and last_opt`, `find find_map position`, `min max basic and empty`, `min_by max_by ties pick first`, `aggregate left fold and empty seed`
- `src/edge_tests.blood` - new test file with `min max min_by max_by skip NaN` covering NaN values, NaN keys, two-NaN and all-NaN cases

## Decisions Made

- Followed the verified 01-PATTERNS.md bodies exactly: `first`/`last` raise `std.NotFound`; `first_or_default` calls `T.default()`; `find_map` uses `if f(x) is .Some(v)`; `position` increments a `u64` counter per element; `min`/`max` use `match move out` with `std.num.min`/`std.num.max`.
- Ordering semantics follow `std.Ord` without raw `<`/`>` operators: `min_by`/`max_by` replace only on a strictly better key so ties keep the first encountered element, and `std.Ord.unordered` makes NaN keys lose to ordered keys (all-NaN keeps the first).
- Tests reuse shared fixtures from `src/source_tests.blood` (`Entry`, `FKey`, `sorted_u64`, `char_texts`) without redeclaring them; edge tests are isolated in `src/edge_tests.blood`.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- **TDD RED classifier format gap (same as 01-01/01-03):** `gsd_run check tdd-red-evidence` supports TAP/JUnit/swift-testing/unittest/go-test only; Blood 0.0.23 `blood test` output is detected as `format: unknown`, yielding `INVALID_RED (invalid_record)`. RED was validated semantically for both tasks: Task 1 `blood test` exited 2 with `refused=4` naming missing `.first`, `.first_or_default`, `.last`, `.find` dot calls in `src/terminal_tests.blood`; Task 2 exited 2 with `refused=4` naming missing `.min`, `.min_by`, `.aggregate` dot calls in `src/terminal_tests.blood` and `src/edge_tests.blood`. Evidence records with `semanticAssessment` are at `.gsd/tdd-evidence/01-04/access-red.json` and `.gsd/tdd-evidence/01-04/ordering-red.json` (ignored evidence directory).
- **Sequential execution on main:** the repo uses `branching_strategy: none`; per the orchestrator's sequential-mode dispatch on the main working tree, the task commits were made directly on `main` (consistent with plans 01-01 through 01-03).

## TDD Gate Compliance

- Task 1 (`tdd="true"`, behavior-adding): RED commit `ab0ae19` (`test(01-04): add failing element access and search terminal tests`) precedes GREEN commit `beaad52` (`feat(01-04): add element access and search terminals`). RED evidence recorded in `.gsd/tdd-evidence/01-04/access-red.json` (semantic assessment; classifier format gap per Issues Encountered). No REFACTOR commit needed.
- Task 2 (`tdd="true"`, behavior-adding): RED commit `3c7c48e` (`test(01-04): add failing ordering and aggregate terminal tests`) precedes GREEN commit `be4a683` (`feat(01-04): add min, max, min_by, max_by and aggregate terminals`). RED evidence recorded in `.gsd/tdd-evidence/01-04/ordering-red.json`. No REFACTOR commit needed.

## Threat Flags

None — no new security-relevant surface. Plan mitigations were implemented: T-01-11 ordering via `std.num.min`/`std.num.max` and `std.Ord.unordered`/`std.Ord.cmp` with NaN/tie tests; T-01-12 typed `fails { std.NotFound }` on `first`/`last` with `try ... is_err()` tests and no hidden fallback; T-01-13 consuming O(n) loops with O(1) extra stack and callback overflow responsibility. No package changes (T-01-SC unchanged).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- All Phase 1 element-access/search and ordering/reduction terminals are implemented and tested; EAGER-26, EAGER-29 and EAGER-31 are fulfilled with documented empty/ties/NaN semantics.
- Plan 01-05 (depends on 01-04) can add materializers (`to_map`/`to_set`/`to_lookup`/`each`) and close the full phase gate; shared fixture `Entry`/`FKey` and terminal test file are ready to extend.
- No blockers.

---

## Self-Check: PASSED

- Created files exist: `src/edge_tests.blood`; modified files exist: `src/lib.blood`, `src/terminal_tests.blood`.
- Commits exist and are ancestors of HEAD: `ab0ae19`, `beaad52`, `3c7c48e`, `be4a683`.
- Frontmatter reconciliation: `plan_head_before` 7116baa..`plan_head_after` be4a683 count 4 = `commits: 4`.
- `gsd_run check evaluation-scope --plan 01-04 --commits-only --raw` resolved 4 plan commits (status: resolved).
- All task `<acceptance_criteria>` and plan-level verification commands pass: `blood check` ok, `blood test` failed=0 (25 passed), `blood test --release` failed=0 (25 passed), `blood lint` ok: 0 lint findings, signature/absence greps exit 0.
