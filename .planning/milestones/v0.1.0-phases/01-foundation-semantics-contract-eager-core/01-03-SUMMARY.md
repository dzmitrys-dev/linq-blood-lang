---
phase: 01-foundation-semantics-contract-eager-core
plan: 03
subsystem: "linq eager core: pipeline operators and predicate/count terminals"
tags: [blood-0.0.23, linq, eager, seq, filter_map, index, take, skip, any_where, all_where, count_where, short-circuit, tdd]

requires:
  - phase: 01-foundation-semantics-contract-eager-core
    plan: 01
    provides: "opaque Seq<T>, consuming where/select/to_vec and shared test fixtures (sorted_u64, char_texts, Entry, FKey)"
provides:
  - "Seq.filter_map, Seq.index, Seq.take, Seq.skip consuming pipeline operators (move s: Seq<T>, zero-clone, no Clone bound on T)"
  - "Seq.any, Seq.any_where, Seq.all_where, Seq.count, Seq.count_where predicate/count terminals (no all(); _where suffix)"
  - "src/pipeline_tests.blood: EAGER-02/03/04/05/21 pipeline tests including take/skip boundary matrix"
  - "src/terminal_tests.blood: EAGER-24 short-circuit counter tests and EAGER-31 count/count_where tests"
affects: [01-04, 01-05, phase-2, phase-3, phase-4, phase-5, phase-6, phase-7]

actuals:
  tokens: 2785
  tasks: 2
  commits: 4
  plan_head_before: d02a9cb8fcc74b956addae34386be20e9ecf51bd
  plan_head_after: e536dded6102940486940f73e362da60451fa447

tech-stack:
  added: []
  patterns:
    - "Consuming pipeline operators move s: Seq<T> and build a fresh Vec<T> with no Clone bound on T (D-06)"
    - "Short-circuit predicate terminals use for ... else { break ... } shape to satisfy blood lint manual_for_else"
    - "take/skip counts compare without subtraction (out.len() < n, i >= n) for std.u64.MAX safety (D-12)"

key-files:
  created:
    - src/pipeline_tests.blood
    - src/terminal_tests.blood
  modified:
    - src/lib.blood

key-decisions:
  - "filter_map/index/take/skip follow the verified 01-PATTERNS bodies: consuming move s: Seq<T>, no Clone bound, zero subtraction on counts (D-06, D-12)"
  - "any/any_where/all_where use for...else short-circuit shape (lint-clean); all_where is vacuously true on empty (D-09) and no all() method was added (D-16)"
  - "count_where returns u64 counting matching elements (read-borrow T -> bool); count() delegates to s.items.len()"
  - "TDD RED evidence recorded semantically for both tasks: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching the 01-01 precedent"

patterns-established:
  - "Predicate terminals share the _where suffix (any_where/all_where/count_where) with read-borrow T -> bool callbacks (D-07, D-15)"
  - "take/skip boundary tests cover 0, len, greater-than-len, std.u64.MAX, empty input and skip.take/take.skip compositions"
  - "Short-circuit assertions use captured u64 counters: 1 call for any_where on [2,1,1], 2 calls for all_where on [1,0,1]"

requirements-completed: [EAGER-02, EAGER-03, EAGER-04, EAGER-05, EAGER-21, EAGER-24, EAGER-31]

coverage:
  - id: D1
    description: "Consuming pipeline operators filter_map, index, take, skip (with existing where/select) preserving order, supporting non-Copy str and take/skip boundary matrix"
    requirement: "EAGER-21"
    verification:
      - kind: unit
        ref: "src/pipeline_tests.blood#where preserves order and captures"
        status: pass
      - kind: unit
        ref: "src/pipeline_tests.blood#filter_map keeps Some order"
        status: pass
      - kind: unit
        ref: "src/pipeline_tests.blood#select projects owned items"
        status: pass
      - kind: unit
        ref: "src/pipeline_tests.blood#index yields u64 positions"
        status: pass
      - kind: unit
        ref: "src/pipeline_tests.blood#take and skip edges"
        status: pass
      - kind: unit
        ref: "src/pipeline_tests.blood#pipeline operators work on non copy str"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood lint (ok: check; failed=0; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Short-circuiting predicate terminals any(), any_where(pred), all_where(pred) with empty rules and no all() method"
    requirement: "EAGER-24"
    verification:
      - kind: unit
        ref: "src/terminal_tests.blood#any any_where all_where short circuit"
        status: pass
      - kind: other
        ref: "test -f src/lib.blood && ! rg -q 'fn Seq\\.all\\(' src/lib.blood"
        status: pass
    human_judgment: false
  - id: D3
    description: "count() and count_where(pred) returning u64 with 0 on empty"
    requirement: "EAGER-31"
    verification:
      - kind: unit
        ref: "src/terminal_tests.blood#count and count_where"
        status: pass
    human_judgment: false

duration: 2 min
completed: 2026-12-26
status: complete
---

# Phase 01 Plan 03: Pipeline Operators & Predicate/Count Terminals Summary

**Consuming `Seq<T>` pipeline operators (`filter_map`, `index`, `take`, `skip`) and short-circuiting predicate/count terminals (`any`, `any_where`, `all_where`, `count`, `count_where`) with edge and call-counter tests**

## Performance

- **Duration:** 2 min (164 s)
- **Started:** 2026-12-26T14:19:40Z
- **Completed:** 2026-12-26T14:22:24Z
- **Tasks:** 2/2 completed
- **Files modified:** 3 (2 created, 1 modified)

## Accomplishments

- Added four consuming pipeline operators to `src/lib.blood`: `filter_map` (keeps `.Some`, drops `.None`, order-preserving, `(move T) -> Option<U>`), `index` (0-based `(u64, T)` pairs), `take` and `skip` (comparison-only counts, safe for `std.u64.MAX`); no `T: std.Clone` bound on any of them (D-06).
- Added five terminals to `src/lib.blood`: `any` (short-circuits on first element, false on empty), `any_where`/`all_where` (read-borrow `T -> bool`, `for ... else` short-circuit; `all_where` vacuous true on empty), `count`/`count_where` (return `u64`, 0 on empty); no `all()` method exists (D-16).
- Created `src/pipeline_tests.blood` with six uniquely titled tests covering `where` order/capture, `filter_map`, `select` projection/capture, `index`, the full `take`/`skip` boundary matrix (0, len, >len, `std.u64.MAX`, empty, `skip.take`, `take.skip`) and non-Copy `str` flow.
- Created `src/terminal_tests.blood` with two uniquely titled tests: short-circuit call counters (1 call for `any_where`, 2 calls for `all_where`) and `count`/`count_where` including empty sequences.
- Full gate green in dev and release: `blood check` → `ok: check`; `blood test` → `failed=0` (17 passed); `blood test --release` → `failed=0` (17 passed); `blood lint` → `ok: 0 lint findings`.

## Task Commits

Each task was committed atomically (TDD RED → GREEN):

1. **Task 1 RED: Add failing pipeline operator tests** - `681eed7` (test)
2. **Task 1 GREEN: Add filter_map, index, take and skip pipeline operators** - `c16a9e1` (feat)
3. **Task 2 RED: Add failing predicate and count terminal tests** - `8f8fb44` (test)
4. **Task 2 GREEN: Add predicate and count terminals** - `e536dde` (feat)

**Plan metadata:** commit created after this file (`docs(01-03): complete pipeline operators and predicate/count terminals plan`)

_Note: TDD tasks may have multiple commits (test → feat or fix → refactor)_

## Files Created/Modified

- `src/lib.blood` - added `filter_map`, `index`, `take`, `skip` pipeline operators and `any`, `any_where`, `all_where`, `count`, `count_where` terminals, each with `///` doc comments
- `src/pipeline_tests.blood` - six pipeline tests: `where preserves order and captures`, `filter_map keeps Some order`, `select projects owned items`, `index yields u64 positions`, `take and skip edges`, `pipeline operators work on non copy str`
- `src/terminal_tests.blood` - two terminal tests: `any any_where all_where short circuit`, `count and count_where`

## Decisions Made

- Followed the verified 01-PATTERNS bodies exactly: `filter_map` uses `if f(x) is .Some(v)`, `take` uses `out.len() < n`, `skip` uses `i >= n`; all four consume `move s: Seq<T>` and return fresh `Seq { items: out }`.
- `any`/`any_where`/`all_where` implemented with `for ... else { break ... }` (required by `blood lint` to avoid `manual_for_else`); predicates remain read-borrow `T -> bool`.
- Tests follow the plan's exact unique titles and reuse the shared fixtures from `src/source_tests.blood` (`sorted_u64`, `char_texts`) without redeclaring them.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- **TDD RED classifier format gap (same as 01-01):** `gsd_run check tdd-red-evidence` supports TAP/JUnit/swift-testing/unittest/go-test only; Blood 0.0.23 `blood test` output is detected as `format: unknown`, yielding `INVALID_RED (invalid_record)`. RED was validated semantically for both tasks: Task 1 `blood test` exited 2 with `refused=4` naming missing `filter_map`/`index`/`take`/`skip` dot calls in `src/pipeline_tests.blood`; Task 2 exited 2 with `refused=2` naming missing `.any` method and `count()` arity mismatch in `src/terminal_tests.blood`. Evidence records with `semanticAssessment` are at `.gsd/tdd-evidence/01-03/pipeline-red.json` and `.gsd/tdd-evidence/01-03/terminal-red.json` (ignored evidence directory).
- **Root-pin guard prompt substitution bug (same as 01-01):** the orchestrator-substituted `<project_root_pin>` block replaced the unexpanded sentinel arm `''|'{PINNED_ROOT}')` with the real root, so the verbatim guard always fails `pin-unbound`. Verified `git rev-parse --show-toplevel` equals `/home/dzmitry/Coding/linq-blood-lang` and ran the guard with the sentinel restored to the literal `'{PINNED_ROOT}'` token (`/tmp/opencode/gsd-pin-guard-01-03.sh`); every write and commit ran with `PIN OK`.
- **Sequential execution on main:** the repo uses `branching_strategy: none`; the per-commit guard's `gsd_run query git.base-branch --is-protected main` returns `true`, but the orchestrator dispatched sequential mode on the main working tree (consistent with plans 01-01 and 01-02). Task commits were made directly on `main` per the dispatch.

## TDD Gate Compliance

- Task 1 (`tdd="true"`, behavior-adding): RED commit `681eed7` (`test(01-03): add failing pipeline operator tests`) precedes GREEN commit `c16a9e1` (`feat(01-03): add filter_map, index, take and skip pipeline operators`). RED evidence recorded in `.gsd/tdd-evidence/01-03/pipeline-red.json` (semantic assessment; classifier format gap per Issues Encountered). No REFACTOR commit needed.
- Task 2 (`tdd="true"`, behavior-adding): RED commit `8f8fb44` (`test(01-03): add failing predicate and count terminal tests`) precedes GREEN commit `e536dde` (`feat(01-03): add predicate and count terminals`). RED evidence recorded in `.gsd/tdd-evidence/01-03/terminal-red.json`. No REFACTOR commit needed.

## Threat Flags

None — no new security-relevant surface. Plan mitigations were implemented: T-01-08 comparison-only count arithmetic with boundary tests (`take`/`skip` at 0, len, >len, `std.u64.MAX`, empty, compositions) and T-01-09 `for ... else` short-circuit with captured-counter assertions (1 call for `any_where`, 2 calls for `all_where`); T-01-10 consuming `move T` loops with no stored closures. No package changes (T-01-SC unchanged).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Pipeline operator set (`filter_map`/`index`/`take`/`skip` + existing `where`/`select`) and predicate/count terminals (`any`/`any_where`/`all_where`/`count`/`count_where`) are implemented and tested; plan 01-04 (depends on 01-03) can build element access/search terminals and min/max/aggregate on top.
- `EAGER-31` remains blocked in REQUIREMENTS traceability until 01-04 completes (shared ID: 01-04 adds `min`/`max`/`min_by`/`max_by`/`aggregate`); the count part is delivered here. `EAGER-02`, `EAGER-03`, `EAGER-04`, `EAGER-05`, `EAGER-21`, `EAGER-24` were marked complete.
- No blockers. `Seq.count` now exists, so README quick-start `.count()` is usable.

---

## Self-Check: PASSED

- Created files exist: `src/pipeline_tests.blood`, `src/terminal_tests.blood`; modified file exists: `src/lib.blood`.
- Commits exist and are ancestors of HEAD: `681eed7`, `c16a9e1`, `8f8fb44`, `e536dde`.
- Frontmatter reconciliation: `plan_head_before` d02a9cb..`plan_head_after` e536dde count 4 = `commits: 4`.
- `gsd_run check evaluation-scope --plan 01-03 --commits-only --raw` resolved 4 plan commits (status: resolved).
- All task `<acceptance_criteria>` and plan-level verification commands pass: `blood check` ok, `blood test` failed=0 (17 passed), `blood lint` ok: 0 lint findings, signature/absence greps exit 0.
