---
phase: 01-foundation-semantics-contract-eager-core
plan: 05
subsystem: "linq eager core: materializers, edge coverage and full phase gate"
tags: [blood-0.0.23, linq, eager, seq, to_map, to_set, to_lookup, each, duplicate-key, NaN, empty-matrix, phase-gate, tdd]

requires:
  - phase: 01-foundation-semantics-contract-eager-core
    plan: 01
    provides: "opaque Seq<T>, Error.DuplicateKey, to_vec, from_* constructors, shared fixtures (Entry, FKey, sorted_u64, char_texts)"
  - phase: 01-foundation-semantics-contract-eager-core
    plan: 03
    provides: "consuming pipeline operators (where/filter_map/select/index/take/skip), predicate/count terminals, existing src/terminal_tests.blood to append to"
  - phase: 01-foundation-semantics-contract-eager-core
    plan: 04
    provides: "element access/search and ordering/reduction terminals, existing src/edge_tests.blood NaN edge test to append to"
provides:
  - "Seq.to_map (fails Error.DuplicateKey before the value selector), Seq.to_set, Seq.to_lookup (Map.push_entry append) and Seq.each materializers"
  - "src/terminal_tests.blood: EAGER-33 materializer tests including DuplicateKey-before-value call-counter assertion"
  - "src/edge_tests.blood: edge coverage suite — callback captures/non-Copy str flow, from_str Char filter+convert, to_lookup key order + NaN-key limitation, empty sequence matrix, constructor ownership/order table"
  - "full Phase 1 gate verified: check ok, test and release failed=0 (33 passed), lint 0 findings, lock 9 verified dependencies"
affects: [phase-2, phase-3, phase-4, phase-5, phase-6, phase-7]

actuals:
  tokens: 7544
  tasks: 2
  commits: 3
  plan_head_before: a7a2ea01d2fb8fd3ab94b611ba9221bdfdcd0cfc
  plan_head_after: 4acc965208b0ab5b3fad109b3c980c44dec139f4

tech-stack:
  added: []
  patterns:
    - "to_map computes the borrowing key T -> K first, checks out.contains(k) and fails Error.DuplicateKey before calling the consuming value selector (move T) -> V; no T: Clone bound (D-11, D-14)"
    - "to_lookup appends duplicate-key values in encounter order through Map.push_entry(k, v) while keys keep insertion order (D-14)"
    - "to_set deduplicates via Set.new() + insert; each visits every element in order with (move T) -> () and calls zero times on empty (EAGER-33)"
    - "Hash materializers inherit the std.Map/Set NaN-key limitation (NaN inserts separately, lookup misses) with no runtime guard, documented and asserted (D-12)"
    - "Phase 1 closes with cross-cutting edge coverage and a green dev+release check/test/lint/lock gate (PKG-02)"

key-files:
  created: []
  modified:
    - src/lib.blood
    - src/terminal_tests.blood
    - src/edge_tests.blood

key-decisions:
  - "to_map raises Error.DuplicateKey before the value selector runs; verified with a captured counter staying at 1 on [1, 2] with a constant key (D-11, D-14, T-01-15)"
  - "to_set uses Set.new() + insert; to_lookup appends duplicate-key values via Map.push_entry in encounter order; each takes (move T) -> () and performs zero calls on empty (EAGER-33)"
  - "NaN keys in to_map insert separately (len 3 for [NaN, NaN, 1.0]) and lookup(NaN) misses; no runtime guard per D-12, documented std limitation asserted in edge tests (T-01-17)"
  - "Phase gate verified in dev and release: blood check ok, blood test failed=0 (33 passed), blood test --release failed=0 (33 passed), blood lint ok: 0 lint findings, blood pkg lock --offline pkg: 9 verified dependencies (PKG-02)"
  - "TDD RED evidence recorded semantically for Task 1: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching the 01-01/01-03/01-04 precedent"

patterns-established:
  - "Materializers consume move s: Seq<T> and return owned Map/Set or run the consuming callback with no Clone bound on T; to_vec still moves internal storage"
  - "Duplicate-key detection precedes value evaluation, so a failing to_map produces no observable value-callback side effects"
  - "Edge suite covers callback captures, non-Copy str flow, std.text.Char handling, NaN-key limitation, full empty matrix and constructor ownership/order table"

requirements-completed: [PKG-02, EAGER-33, EAGER-01]

coverage:
  - id: D1
    description: "Materializers to_map/to_set/to_lookup/each (to_vec existing) with duplicate-key error before value evaluation, set dedup, lookup append/order and ordered each"
    requirement: "EAGER-33"
    verification:
      - kind: unit
        ref: "src/terminal_tests.blood#to_map and duplicate key error"
        status: pass
      - kind: unit
        ref: "src/terminal_tests.blood#to_set and to_lookup"
        status: pass
      - kind: unit
        ref: "src/terminal_tests.blood#each visits in order"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood lint (ok: check; failed=0; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Edge coverage: callback captures and non-Copy str flow, from_str Char filter/convert, to_lookup key order and NaN-key limitation, empty sequence matrix"
    requirement: "EAGER-33"
    verification:
      - kind: unit
        ref: "src/edge_tests.blood#callbacks capture locals and non copy elements flow"
        status: pass
      - kind: unit
        ref: "src/edge_tests.blood#from_str chars filter and convert"
        status: pass
      - kind: unit
        ref: "src/edge_tests.blood#to_lookup key order and NaN key limitation"
        status: pass
      - kind: unit
        ref: "src/edge_tests.blood#empty sequence matrix"
        status: pass
    human_judgment: false
  - id: D3
    description: "Constructor ownership and order table asserted (from_slice source stays readable, from_map insertion order, from_set dedup, from_option single element, to_vec move)"
    requirement: "EAGER-01"
    verification:
      - kind: unit
        ref: "src/edge_tests.blood#constructor ownership and order table"
        status: pass
      - kind: other
        ref: "blood test --release (33 passed, failed=0)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Full Phase 1 gate green in dev and release with lock, manifest, docs and layout assertions"
    requirement: "PKG-02"
    verification:
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 33 passed failed=0 dev+release; ok: 0 lint findings)"
        status: pass
      - kind: other
        ref: "blood pkg lock --offline (pkg: 9 verified dependencies)"
        status: pass
      - kind: other
        ref: "rg anchors in package.blood, docs/operators.md, docs/contract.md; test -f package.blood && test -d src && ! rg -q 'fn main' src"
        status: pass
    human_judgment: false

duration: 2 min
completed: 2026-12-26
status: complete
---

# Phase 01 Plan 05: Materializers, Edge Coverage & Full Phase Gate Summary

**`Seq` materializers (`to_map` failing `DuplicateKey` before the value selector, `to_set`, `to_lookup` append, `each`) plus phase-closing edge coverage and a green dev/release check-test-lint-lock gate**

## Performance

- **Duration:** 2 min (161 s)
- **Started:** 2026-12-26T14:31:54Z
- **Completed:** 2026-12-26T14:34:35Z
- **Tasks:** 2/2 completed
- **Files modified:** 3 (0 created, 3 modified)

## Accomplishments

- Added four materializers to `src/lib.blood` with `///` doc comments: `to_map` (borrowing key selector `T -> K` computed first; duplicate key fails `Error.DuplicateKey` before `val(x)` runs; entries keep insertion order), `to_set` (`Set.new()` + `insert`), `to_lookup` (`Map.push_entry(k, v)` appends duplicate-key values in encounter order) and `each` (`(move T) -> ()` callback in order); no `T: Clone` bounds on any, `to_vec` unchanged.
- Appended three EAGER-33 tests to `src/terminal_tests.blood`: `to_map and duplicate key error` (success via `?`, `m.get(2) ?? 0 == 20`, `try`/`match` `Error.DuplicateKey`, captured value counter staying at 1 on duplicate), `to_set and to_lookup` (set len 3 + contains 3, empty set len 0, lookup len 2, evens `[20,40]`, odds `[10,30]`), `each visits in order` (`[3,1,2]` captured, empty zero calls).
- Extended `src/edge_tests.blood` with five uniquely titled tests: `callbacks capture locals and non copy elements flow` (select/filter_map/aggregate captures and non-Copy `str` through `first`/`min`/`find`/`min_by` tie-first), `from_str chars filter and convert` (`std.text.Char(97)` filter, UTF-8 scalar `to_u64()` codes `[97, 128512, 1073]`), `to_lookup key order and NaN key limitation` (keys `[1, 0]`, NaN map len 3, `lookup(NaN)` miss), `empty sequence matrix` (all empty rules across empty sources/terminals/operators e.g. `first_opt`/`last_opt`/`find`/`find_map`/`position`/`min`/`max`/`min_by`/`max_by`/`aggregate`/`count`/`count_where`/`any`/`any_where`/`all_where`/`to_*`/`each`/pipeline ops, `try` + `is_err()` for `first`/`last`) and `constructor ownership and order table` (`from_slice` leaves `src[0] == 4`, `from_map` keys 2 then 1, `from_set` dedup len 2, `from_option(Some(42))` -> `[42]`, `to_vec` moves).
- Full Phase 1 gate green: `blood check` -> `ok: check`; `blood test` -> `failed=0` (33 passed); `blood test --release` -> `failed=0` (33 passed); `blood lint` -> `ok: 0 lint findings`; `blood pkg lock --offline` -> `pkg: 9 verified dependencies`; manifest/doc/layout greps all exit 0.

## Task Commits

Each task was committed atomically (TDD RED -> GREEN for Task 1):

1. **Task 1 RED: Add failing materializer tests** - `574dd50` (test)
2. **Task 1 GREEN: Add to_map, to_set, to_lookup and each materializers** - `585f0d4` (feat)
3. **Task 2: Add edge coverage tests and verify phase gate** - `4acc965` (test)

**Plan metadata:** commit created after this file (`docs(01-05): complete materializers edge coverage and phase gate plan`)

_Note: TDD tasks may have multiple commits (test -> feat or fix -> refactor)_

## Files Created/Modified

- `src/lib.blood` - added `to_map` (fails `Error.DuplicateKey` before the value selector), `to_set`, `to_lookup` (via `Map.push_entry`) and `each` materializers with `///` doc comments
- `src/terminal_tests.blood` - appended three materializer tests: `to_map and duplicate key error`, `to_set and to_lookup`, `each visits in order`
- `src/edge_tests.blood` - appended five edge-coverage tests: `callbacks capture locals and non copy elements flow`, `from_str chars filter and convert`, `to_lookup key order and NaN key limitation`, `empty sequence matrix`, `constructor ownership and order table`

## Decisions Made

- `to_map` computes the key first via the borrowing `T -> K` selector, checks `out.contains(k)` and fails `Error.DuplicateKey` before invoking `val(x)`, so there is no silent overwrite and no value-callback side effect on failure (D-11, D-14, T-01-15).
- `to_lookup` uses `Map.push_entry(k, v)` so duplicate keys append values in encounter order while keys keep insertion order; `to_set` uses `Set.new()`/`insert`; `each` takes `(move T) -> ()` and visits all elements in order (EAGER-33, D-14).
- Hash materializers accept NaN keys with the std limitation (NaN inserts separately, lookup misses) and add no runtime guard per D-12; the edge suite locks this behavior (T-01-17).
- Full phase gate verified in dev and release with lock, manifest, docs and layout assertions (PKG-02).

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- **TDD RED classifier format gap (same as 01-01/01-03/01-04):** `gsd_run check tdd-red-evidence` supports TAP/JUnit/swift-testing/unittest/go-test only; Blood 0.0.23 `blood test` output is detected as `format: unknown`, yielding `INVALID_RED (invalid_record)`. RED for Task 1 was validated semantically: `blood test` exited 2 with `refused=3` naming missing `.to_map`, `.to_set` and `.each` dot calls in `src/terminal_tests.blood`, with the existing 25 tests passing. Evidence record with `semanticAssessment` is at `.gsd/tdd-evidence/01-05/task1-red.json` (ignored evidence directory).
- **Sequential execution on main:** the repo uses `branching_strategy: none`; the orchestrator dispatched sequential mode on the main working tree (consistent with plans 01-01 through 01-04). Task commits were made directly on `main` per the dispatch.

## TDD Gate Compliance

- Task 1 (`tdd="true"`, behavior-adding): RED commit `574dd50` (`test(01-05): add failing materializer tests`) precedes GREEN commit `585f0d4` (`feat(01-05): add to_map, to_set, to_lookup and each materializers`). RED evidence recorded in `.gsd/tdd-evidence/01-05/task1-red.json` (semantic assessment; classifier format gap per Issues Encountered). No REFACTOR commit needed.
- Task 2 (`type="auto"`, test-only additions and gate run): single commit `4acc965` (`test(01-05): add edge coverage tests and verify phase gate`); no RED/GREEN sequence applicable.

## Threat Flags

None - no new security-relevant surface. Plan mitigations were implemented: T-01-15 `to_map` raises `Error.DuplicateKey` before the value selector (counter assertion); T-01-17 NaN-key limitation documented and asserted without a runtime guard; T-01-14 unseeded `std.Map`/`Set` limitation remains documented in `docs/contract.md` with no new untrusted-key path; T-01-16 `linq.Error` carries no payloads and library code has no `dbg`/logging; T-01-SC manifest/lock unchanged (`pkg: 9 verified dependencies`).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Phase 1 eager `Seq<T>` surface is complete per the frozen contract: all 8 constructors, pipeline operators, element-access/search terminals, ordering/reduction terminals, materializers, and the semantics/naming docs (`docs/contract.md`, `docs/operators.md`, README, LICENSE).
- Full phase gate is green in dev and release; all Phase 1 requirements (PKG-01..04, EAGER-01..05, EAGER-21, EAGER-24, EAGER-26, EAGER-29, EAGER-31, EAGER-33) are implemented and tested.
- Phase 2 (eager operator breadth) can build on `Seq<T>`, `linq.Error` and the shared test fixtures (`Entry`, `FKey`, `sorted_u64`, `char_texts`); no blockers.

---

## Self-Check: PASSED

- Modified files exist on disk: `src/lib.blood`, `src/terminal_tests.blood`, `src/edge_tests.blood`.
- Commits exist and are ancestors of HEAD: `574dd50`, `585f0d4`, `4acc965`.
- Frontmatter reconciliation: `plan_head_before` a7a2ea0..`plan_head_after` 4acc965 count 3 = `commits: 3`.
- `gsd_run check evaluation-scope --plan 01-05 --commits-only --raw` resolved 3 plan commits (status: resolved).
- All task `<acceptance_criteria>` and plan-level verification commands pass: `blood check` ok, `blood test` failed=0 (33 passed), `blood test --release` failed=0 (33 passed), `blood lint` ok: 0 lint findings, `blood pkg lock --offline` pkg: 9 verified dependencies, signature/edge-title/manifest/doc/layout greps exit 0.
