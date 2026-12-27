---
phase: 02-eager-operator-breadth-native-sources
plan: 01
subsystem: "linq eager core: access terminals and typed error surface"
tags: [blood-0.0.23, linq, eager, seq, element-at, single, contains, sequence-equal, error-variants, docs, tdd, tracer]

requires:
  - phase: 01-foundation-semantics-contract-eager-core
    provides: "opaque Seq<T>, linq.Error.DuplicateKey, consuming move-self terminals, shared fixtures (Entry, FKey, sorted_u64, char_texts), docs/contract.md + docs/operators.md contract frame"
provides:
  - "src/access.blood (namespace linq): Seq.element_at, Seq.element_at_opt, Seq.single, Seq.single_opt, Seq.contains, Seq.sequence_equal"
  - "linq.Error.MultipleMatches unit variant in src/lib.blood (Error remains Copy, Eq, Show)"
  - "src/access_tests.blood: element_at and element_at_opt edges; single and single_opt errors; contains and sequence_equal"
  - "docs/operators.md mapping rows ElementAt/ElementAtOrDefault, Single/SingleOrDefault, Contains, SequenceEqual"
  - "docs/contract.md element_at*/single* empty rows, MultipleMatches error rule and out-of-range element_at std.NotFound rule"
affects: [02-02, 02-03, 02-04, 02-05, 02-06, phase-3, phase-4, phase-5, phase-6, phase-7]

actuals:
  tokens: 9565
  tasks: 2
  commits: 4
  plan_head_before: 1ebc6a7bb91991899aaff04c77f08b05b0b199f0
  plan_head_after: 628f241587ad45e22f5c0df192b027eb4aae3ea7

tech-stack:
  added: []
  patterns:
    - "Access terminals scan the owned Vec by u64 equality without indexing, so out-of-range and std.u64.MAX never trap (T-02-01)"
    - "Typed domain failures use unit variants of the non-generic linq.Error enum; single/single_opt fail Error.MultipleMatches on the second element (T-02-02)"
    - "contains and sequence_equal compare with std.Eq by borrow; no hashing, no Clone bounds, needles stay usable (T-02-03)"
    - "Phase 2 extension mechanics: sibling src/access.blood + src/access_tests.blood in namespace linq with docs synced in the same task commits"

key-files:
  created:
    - src/access.blood
    - src/access_tests.blood
  modified:
    - src/lib.blood
    - docs/operators.md
    - docs/contract.md

key-decisions:
  - "element_at scans with a u64 equality counter (no Vec indexing, no index subtraction), fails std.NotFound out of range incl. std.u64.MAX and empty; element_at_opt returns Option<T> and never traps (D-06, D-12)"
  - "linq.Error gains the unit variant MultipleMatches; single fails std.NotFound on empty and Error.MultipleMatches on >1 (reads at most two elements); single_opt returns Option and fails Error.MultipleMatches on >1 (D-07, D-12)"
  - "contains(value) takes T: std.Eq with a read-borrow needle and short-circuits via for...else; sequence_equal compares length then element order with std.Eq (D-06)"
  - "docs/operators.md and docs/contract.md stay in sync in the same task commits (ElementAt/ElementAtOrDefault, Single/SingleOrDefault, Contains, SequenceEqual; MultipleMatches and empty/out-of-range rules) (D-14)"
  - "TDD RED evidence recorded semantically for both tasks: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching the Phase 1 precedent"

patterns-established:
  - "Access terminals live in a sibling same-namespace module with consuming move-receiver loops and no T: Clone bounds"
  - "Enumerated failure surfaces use exhaustive catch arms in tests; try only wraps single-failure calls (single_opt)"

requirements-completed: [EAGER-25, EAGER-27, EAGER-28]

coverage:
  - id: D1
    description: "element_at and element_at_opt consuming terminals with 0-based u64 index scan, std.NotFound out of range (incl. std.u64.MAX/empty) and non-trapping Option form"
    requirement: "EAGER-28"
    verification:
      - kind: unit
        ref: "src/access_tests.blood#element_at and element_at_opt edges"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 37 passed both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "linq.Error.MultipleMatches unit variant plus single/single_opt consuming terminals with typed failures (std.NotFound on empty single, MultipleMatches on >1) reading at most two elements"
    requirement: "EAGER-27"
    verification:
      - kind: unit
        ref: "src/access_tests.blood#single and single_opt errors"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 37 passed both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D3
    description: "contains and sequence_equal consuming terminals using std.Eq with read-borrow needle, short-circuit and length+order comparison"
    requirement: "EAGER-25"
    verification:
      - kind: unit
        ref: "src/access_tests.blood#contains and sequence_equal"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 37 passed both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D4
    description: "docs/operators.md C# mapping rows and docs/contract.md error/empty rules synced for ElementAt/ElementAtOrDefault, Single/SingleOrDefault, Contains, SequenceEqual and MultipleMatches"
    verification:
      - kind: other
        ref: "rg -q 'MultipleMatches' src/lib.blood && rg -q 'ElementAtOrDefault' docs/operators.md && rg -q 'SingleOrDefault' docs/operators.md && rg -q 'MultipleMatches' docs/contract.md (exit 0)"
        status: pass
    human_judgment: false

duration: 4 min
completed: 2026-12-26
status: complete
---

# Phase 02 Plan 01: Access Terminals and Typed Error Summary

**Eager access terminals `element_at`/`element_at_opt`, `single`/`single_opt`, `contains` and `sequence_equal` with `linq.Error.MultipleMatches`, docs sync and clean check/test/lint gates**

## Performance

- **Duration:** 4 min (232 s)
- **Started:** 2026-12-26T16:00:05Z
- **Completed:** 2026-12-26T16:03:57Z
- **Tasks:** 2/2 completed
- **Files modified:** 5 (2 created, 3 modified)

## Accomplishments

- Opened Phase 2 with the tracer slice: new sibling `src/access.blood` module in `namespace linq` with `Seq.element_at<T>(move s, index) -> T fails { std.NotFound }` and `Seq.element_at_opt<T>(move s, index) -> Option<T>` scanning elements with a `u64` equality counter (no Vec indexing, no index subtraction, safe at `std.u64.MAX`), covered by `src/access_tests.blood` test `element_at and element_at_opt edges` and synced in `docs/operators.md` + `docs/contract.md` (EAGER-28, D-06, D-12, D-14).
- Extended `linq.Error` in `src/lib.blood` with the unit variant `MultipleMatches` (still `@derive(Copy, Eq, Show)` with `DuplicateKey`) and added `Seq.single` (`fails { std.NotFound, Error }`, reading at most two elements) and `Seq.single_opt` (`-> Option<T> fails { Error }`) to `src/access.blood` with tests using exhaustive `catch` arms and `try` for the single-failure `single_opt` call (EAGER-27, D-07, D-12).
- Added `Seq.contains<T: std.Eq>` (read-borrow needle, short-circuits via `for ... else`, `false` on empty) and `Seq.sequence_equal<T: std.Eq>` (length then element order, `empty == empty` true, no clones) with the `contains and sequence_equal` test (EAGER-25, D-06).
- Synced docs in the same task commits: `docs/operators.md` rows `ElementAt / ElementAtOrDefault`, `Single / SingleOrDefault`, `Contains`, `SequenceEqual`; `docs/contract.md` empty-sequence rows for `element_at`/`element_at_opt`/`single`/`single_opt` and Errors bullets for out-of-range `element_at` `std.NotFound` and `linq.Error.MultipleMatches` (T-02-04, D-14).
- Full gate green: `blood check` → `ok: check`; `blood test` → `failed=0` (37 passed); `blood test --release` → 37 passed; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies` (manifest/lock unchanged).

## Task Commits

Each task was committed atomically (TDD RED → GREEN):

1. **Task 1 RED: Add failing element_at access tests** - `99ff7b1` (test)
2. **Task 1 GREEN: Implement element_at and element_at_opt terminals** - `3592096` (feat)
3. **Task 2 RED: Add failing single, contains and sequence_equal tests** - `7332445` (test)
4. **Task 2 GREEN: Add single, single_opt, contains and sequence_equal terminals** - `628f241` (feat)

**Plan metadata:** commit created after this file (`docs(02-01): complete access terminals and typed error plan`)

_Note: TDD tasks have separate RED and GREEN commits; no REFACTOR commit was needed._

## TDD Gate Compliance

- Task 1 (`type="tracer" tdd="true"`, behavior-adding): RED commit `99ff7b1` (`test(02-01): add failing element_at access tests`) precedes GREEN commit `3592096` (`feat(02-01): implement element_at and element_at_opt terminals`).
  - **RED:** `src/access_tests.blood` added with `element_at and element_at_opt edges`; `blood test` exited 2 with `refused=1` — `dot_call: no method .element_at on linq.Seq<u64>` at `src/access_tests.blood:4:44` (existing 34 tests passed). Semantic assessment: intentional RED, target test refused solely because `Seq.element_at`/`Seq.element_at_opt` did not yet exist.
  - **GREEN:** `src/access.blood` implemented plus `docs/operators.md` + `docs/contract.md` rows; `blood test` 35 passed, `blood check` ok, `blood lint` 0 findings.
  - **RED evidence:** `.gsd/tdd-evidence/02-01/task1-red.json` (`gsd_run check tdd-red-evidence` → `INVALID_RED (invalid_record)` — Blood 0.0.23 output format unsupported, semanticAssessment recorded, matching Phase 1 precedent).
  - **Tracer feedback gate:** no `gate="blocking-human"`; verify re-run passed end-to-end (`blood check && blood test && blood lint` + signature/docs greps) → expanded to Task 2 without a checkpoint.
- Task 2 (`tdd="true"`, behavior-adding): RED commit `7332445` (`test(02-01): add failing single, contains and sequence_equal tests`) precedes GREEN commit `628f241` (`feat(02-01): add single, single_opt, contains and sequence_equal terminals`).
  - **RED:** appended `single and single_opt errors` and `contains and sequence_equal`; `blood test` exited 2 with `refused=2` — `unknown_field: no variant MultipleMatches on linq.Error` at `src/access_tests.blood:21:12` and `dot_call: no method .contains on linq.Seq<u64>` at `src/access_tests.blood:60:12` (existing 35 tests passed). Semantic assessment: intentional RED, both new tests refused only because `Error.MultipleMatches` and the four terminals were absent.
  - **GREEN:** `Error.MultipleMatches` in `src/lib.blood`, `single`/`single_opt`/`contains`/`sequence_equal` in `src/access.blood`, docs rows in `docs/operators.md` + `docs/contract.md`; `blood test` 37 passed, `blood check` ok, `blood lint` 0 findings.
  - **RED evidence:** `.gsd/tdd-evidence/02-01/task2-red.json` (`INVALID_RED (invalid_record)`, semanticAssessment recorded).
- No REFACTOR commit needed for either task.

## Files Created/Modified

- `src/access.blood` - new same-namespace module with consuming `element_at`, `element_at_opt`, `single`, `single_opt`, `contains`, `sequence_equal` terminals and `///` doc comments naming the C# analogues and failure rules
- `src/access_tests.blood` - new test file with `element_at and element_at_opt edges`, `single and single_opt errors` (exhaustive `catch` arms) and `contains and sequence_equal`; reuses `sorted_u64`/`char_texts` from `src/source_tests.blood`
- `src/lib.blood` - `Error.MultipleMatches` unit variant added with its own `///` doc comment under the unchanged `@derive(Copy, Eq, Show)`
- `docs/operators.md` - ElementAt row replaced with `ElementAt / ElementAtOrDefault` -> `element_at / element_at_opt`, plus `Single / SingleOrDefault`, `Contains`, `SequenceEqual` mapping rows
- `docs/contract.md` - empty-sequence rows for `element_at`, `element_at_opt`, `single`, `single_opt`; Errors section records `MultipleMatches`, `single`/`single_opt` failure rules and out-of-range `element_at` `std.NotFound`

## Decisions Made

- `element_at`/`element_at_opt` use a `u64` equality counter over `for x in move s.items` with no Vec indexing and no index subtraction, making `std.u64.MAX` and empty/out-of-range safe; `element_at` fails `std.NotFound` and `element_at_opt` returns `.None` (D-06, D-12, T-02-01).
- `Error.MultipleMatches` is a unit variant (no payload); `single` reads at most two elements and fails on the second, mapping empty -> `std.NotFound` and >1 -> `Error.MultipleMatches`; `single_opt` maps empty -> `.None`, one -> `.Some`, >1 -> `Error.MultipleMatches` (D-07, D-12, T-02-02).
- `contains` and `sequence_equal` take `T: std.Eq` with borrowed comparisons and no `Clone`/`Hash` bounds; `contains`'s needle stays usable and empty returns `false`; `sequence_equal` compares length then element order with `empty == empty` true (D-06, T-02-03).
- Documentation is updated inside the same task commits so the C# mapping rows and contract rules never drift from the code (D-14, T-02-04).
- No aliases, no `T: Clone` bounds, no new dependencies, and no changes to `package.blood`, `package.lock`, `blood-lint.json` or existing test files beyond `src/lib.blood`.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- **TDD RED classifier format gap (same as Phase 1):** `gsd_run check tdd-red-evidence` supports TAP/JUnit/swift-testing/unittest/go-test only; Blood 0.0.23 `blood test` output is detected as `format: unknown`, yielding `INVALID_RED (invalid_record)`. RED was validated semantically for both tasks: Task 1 `blood test` exited 2 with `refused=1` naming missing `.element_at`; Task 2 exited 2 with `refused=2` naming missing `Error.MultipleMatches` and `.contains`. Evidence records with `semanticAssessment` are at `.gsd/tdd-evidence/02-01/task1-red.json` and `.gsd/tdd-evidence/02-01/task2-red.json` (ignored evidence directory).
- **`single` has two failure types:** an initial Task 2 test draft wrapped `single()` in `try`, which Blood rejects (`try` wraps exactly one failure); replaced with the planned exhaustive `catch` arms (empty -> 111, multi -> 222) before the GREEN commit, and used `try` only for `single_opt`'s single-failure `Error` call.
- **Sequential execution on main:** the repo uses `branching_strategy: none`; per the orchestrator's sequential-mode dispatch on the main working tree, the task commits were made directly on `main` (consistent with plans 01-01 through 01-05).
- **STATE.md plan position placeholder:** Phase 2 entered execution with `Plan: Not started` (non-numeric), so `state.advance-plan` declined with `plan_position_unreadable`; repaired Current Position to `Plan: 1 of 6` and re-ran `state.advance-plan` → `Plan: 2 of 6` (`advanced: true`, `current_plan: 2`, `total_plans: 6`).

## Threat Flags

None — no new security-relevant surface. Plan mitigations were implemented: T-02-01 `element_at`/`element_at_opt` equality scan with no Vec indexing and tests for `std.u64.MAX`/empty; T-02-02 `Error.MultipleMatches` with at-most-two-element `single`/`single_opt` and exhaustive `catch` tests; T-02-03 `std.Eq` borrow comparisons with empty/order/needle tests; T-02-04 docs anchors (`ElementAtOrDefault`, `SingleOrDefault`, `MultipleMatches`) asserted by grep; T-02-SC manifest/lock untouched (`blood pkg lock --offline` → 9 verified dependencies).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Phase 2 extension mechanics are proven: a new sibling `src/access.blood` module in `namespace linq`, a new `src/access_tests.blood` file and in-commit docs sync all pass check/test/lint with the 34 Phase 1 tests plus 3 new access tests (37 total).
- The typed error surface (`linq.Error.MultipleMatches`) and access terminals are ready for the remaining Phase 2 plans (02-02 grouping/joins/set ops, 02-03 numeric/generation/combining, 02-04 fallible/slice, 02-05 ordered builder, 02-06 docs/phase gate); `Ordered` delegation and later docs can reuse `single*`/`element_at*` and `Error.MultipleMatches`.
- No blockers.

---

## Self-Check: PASSED

- Created files exist: `src/access.blood`, `src/access_tests.blood`; modified files exist: `src/lib.blood`, `docs/operators.md`, `docs/contract.md`.
- Commits exist and are ancestors of HEAD: `99ff7b1`, `3592096`, `7332445`, `628f241`.
- Frontmatter reconciliation: `plan_head_before` 1ebc6a7..`plan_head_after` 628f241 count 4 = `commits: 4`.
- `gsd_run check evaluation-scope --plan 02-01 --commits-only --raw` resolved 4 plan commits (status: resolved).
- Plan verification commands pass: `blood check` ok, `blood test` failed=0 (37 passed), `blood test --release` failed=0 (37 passed), `blood lint` ok: 0 lint findings, `blood pkg lock --offline` 9 verified dependencies, signature/docs greps exit 0.

---
*Phase: 02-eager-operator-breadth-native-sources*
*Completed: 2026-12-26*
