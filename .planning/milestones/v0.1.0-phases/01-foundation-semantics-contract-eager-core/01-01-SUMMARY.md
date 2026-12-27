---
phase: 01-foundation-semantics-contract-eager-core
plan: 01
subsystem: "linq eager core: package scaffold + source constructors"
tags: [blood-0.0.23, linq, eager, seq, source-constructors, package-manifest, blood-lock, tdd]

requires: []
provides:
  - "package.blood: linq 0.1.0 Blood 0.0.23 manifest (src: src, toolchain: 0.0.23, caps ceiling [.Clock, .Fs, .Stdio, .Net, .Random], runtime dep only sql, test-only deps verify/sql.sqlite/sql.pg, four Grant rows, no entry point)"
  - "package.lock: generated lockfile with 9 verified dependencies (prepared by blood pkg lock --offline)"
  - "blood-lint.json: {\"lexicon\": true, \"allow\": []}"
  - "namespace linq: Error.DuplicateKey, opaque Seq<T> with priv items: Vec<T>"
  - "8 native source constructors as free functions and Seq.from_* companions: from_vec, from_slice, from_map, from_set, from_option, from_str, from_range, from_range_inclusive"
  - "Seq.where, Seq.select, Seq.to_vec consuming pipeline methods"
  - "shared test fixtures Entry, FKey, sorted_u64, char_texts declared once in src/source_tests.blood"
affects: [01-02, 01-03, 01-04, 01-05, phase-2, phase-3, phase-4, phase-5, phase-6, phase-7]

actuals:
  tokens: 3146
  tasks: 2
  commits: 3
  plan_head_before: 71a3a8e3ae03da3ab2348920723bd3a7c67188ef
  plan_head_after: 739a99620b8e9c7d842ab4b14d225b0d98432ecd

tech-stack:
  added:
    - "Blood 0.0.23 toolchain pin (toolchain: \"0.0.23\")"
    - "pkg/sql 0.1.0 runtime dependency (Dep { name: \"sql\", source: .Blood, caps: [.Clock] })"
    - "pkg/verify, pkg/sql.sqlite, pkg/sql.pg test-only dependencies with four grants"
  patterns:
    - "Opaque owning Seq<T> wrapper with consuming move-receiver pipeline methods"
    - "Free linq.from_* constructor holds the implementation; Seq.from_* associated function delegates"
    - "Sibling *_tests.blood files in namespace linq share fixtures declared once"

key-files:
  created:
    - package.blood
    - package.lock
    - blood-lint.json
    - src/lib.blood
    - src/skeleton_tests.blood
    - src/source_tests.blood
  modified:
    - src/lib.blood

key-decisions:
  - "Constructor ownership follows D-05: from_vec/from_map/from_option/from_range* move; from_slice/from_set clone elements (T: std.Clone); from_str yields Unicode scalar std.text.Char via s.chars()"
  - "Each Seq.from_* associated constructor delegates to the matching free linq.from_* function (D-01 single implementation)"
  - "Task 2 used test-first TDD (RED test(01-01) commit then GREEN feat(01-01) commit); task 1 tracer wrote its test first and observed RED before implementing in one task commit"
  - "from_str scalar count is asserted via to_vec().len() in 01-01 because Seq.count is delivered by plan 01-03"

patterns-established:
  - "Constructors normalize native Blood sources into an owned Vec<T> at the boundary without hidden clones in operators"
  - "Seq.where preserves encounter order and read-borrows T; Seq.select consumes (move T) -> U; Seq.to_vec moves s.items"
  - "Every pub item carries a /// doc comment; test value structs derive Copy to satisfy unmarked_copy lint policy"

requirements-completed: [PKG-01, PKG-02, EAGER-01, EAGER-02, EAGER-04, EAGER-33]

coverage:
  - id: D1
    description: "package.blood manifest for linq 0.0.23 with name/version/src/toolchain, non-empty caps ceiling, runtime dep sql only, test-only verify/sql.sqlite/sql.pg with four grants, and no entry point"
    requirement: "PKG-01"
    verification:
      - kind: other
        ref: "blood pkg lock --offline && blood check && blood test && blood test --release && blood lint && manifest greps in 01-01 Task 1 verify (rc=0; pkg: 9 verified dependencies; ok: check; failed=0; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "generated package.lock with 9 verified dependencies and blood-lint.json {\"lexicon\": true, \"allow\": []}"
    requirement: "PKG-02"
    verification:
      - kind: other
        ref: "blood pkg lock --offline (pkg: 9 verified dependencies) && blood lint (ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D3
    description: "opaque Seq<T> with Error.DuplicateKey and consuming from_vec -> where -> select -> to_vec pipeline (EAGER-02, EAGER-04, EAGER-33)"
    requirement: "EAGER-02"
    verification:
      - kind: unit
        ref: "src/skeleton_tests.blood#walking skeleton eager pipeline"
        status: pass
    human_judgment: false
  - id: D4
    description: "all eight native source constructors as free linq.from_* functions and Seq.from_* companions with EAGER-01 tests and shared fixtures"
    requirement: "EAGER-01"
    verification:
      - kind: unit
        ref: "src/source_tests.blood#from_vec and from_slice"
        status: pass
      - kind: unit
        ref: "src/source_tests.blood#associated constructors exist"
        status: pass
      - kind: unit
        ref: "src/source_tests.blood#from_map preserves entry order"
        status: pass
      - kind: unit
        ref: "src/source_tests.blood#from_set yields unique items"
        status: pass
      - kind: unit
        ref: "src/source_tests.blood#from_option both cases"
        status: pass
      - kind: unit
        ref: "src/source_tests.blood#from_str yields unicode scalars"
        status: pass
      - kind: unit
        ref: "src/source_tests.blood#range and inclusive range"
        status: pass
      - kind: unit
        ref: "src/source_tests.blood#empty sources construct empty seqs"
        status: pass
    human_judgment: false

duration: 2 min
completed: 2026-12-26
status: complete
---

# Phase 01 Plan 01: Walking Skeleton & Native Source Constructors Summary

**linq 0.0.23 package manifest/lock/lint plus opaque `Seq<T>` eager core and all eight native source constructors**

## Performance

- **Duration:** 2 min (118 s)
- **Started:** 2026-12-26T14:10:14Z
- **Completed:** 2026-12-26T14:12:12Z
- **Tasks:** 2/2 completed
- **Files modified:** 6 (5 created, 1 modified)

## Accomplishments

- Stood up the single root `linq` Blood 0.0.23 package: `package.blood` (name/version/src/toolchain pin, non-empty caps ceiling, runtime dep only `pkg/sql`, test-only `verify`/`sql.sqlite`/`sql.pg` with all four grants, no `main`), generated `package.lock` (`pkg: 9 verified dependencies`), and `blood-lint.json` `{"lexicon": true, "allow": []}`.
- Implemented `namespace linq` core: `Error.DuplicateKey`, opaque `Seq<T> { priv items: Vec<T> }`, consuming `where`/`select`/`to_vec`, and all eight source constructors as free `from_*` functions plus delegating `Seq.from_*` companions.
- Added the walking-skeleton end-to-end test (`from_vec -> where -> select -> to_vec` yields `[30, 40]` from `[1, 2, 3, 4]`) and the EAGER-01 suite (8 uniquely titled tests) with shared fixtures `Entry`, `FKey`, `sorted_u64`, `char_texts`.
- All gates green: `blood pkg lock --offline` → `pkg: 9 verified dependencies`; `blood check` → `ok: check`; `blood test` dev and `--release` → `failed=0` (9 tests); `blood lint` → `ok: 0 lint findings`.

## Task Commits

Each task was committed atomically:

1. **Task 1: Walking skeleton — scaffold the linq package and prove a minimal end-to-end eager pipeline** - `c5e80ea` (feat)
2. **Task 2 RED: Add failing source constructor tests** - `db26693` (test)
3. **Task 2 GREEN: Add native source constructors** - `739a996` (feat)

**Plan metadata:** commit created after this file (`docs(01-01): complete walking skeleton and source constructors plan`)

_Note: TDD tasks may have multiple commits (test → feat or fix → refactor)_

## Files Created/Modified

- `package.blood` - linq 0.0.23 manifest: name/version/src/toolchain, caps ceiling `[.Clock, .Fs, .Stdio, .Net, .Random]`, runtime dep `sql`, test-only deps `verify`/`sql.sqlite`/`sql.pg`, four grants, no entry point
- `package.lock` - generated lockfile with 9 verified dependencies (sql runtime; verify,sql.sqlite,bsqlite,sql.pg,pg,pool,tls,tls.io test-only)
- `blood-lint.json` - lint policy `{"lexicon": true, "allow": []}`
- `src/lib.blood` - `namespace linq`: `Error.DuplicateKey`, opaque `Seq<T>`, eight free constructors + `Seq.from_*` delegates, `where`/`select`/`to_vec`
- `src/skeleton_tests.blood` - walking skeleton end-to-end pipeline test (plus `Error.DuplicateKey == Error.DuplicateKey`)
- `src/source_tests.blood` - shared fixtures `Entry`, `FKey`, `sorted_u64`, `char_texts` and 8 EAGER-01 constructor tests

## Decisions Made

- Followed the plan's D-01/D-02/D-03/D-04/D-05/D-06/D-07/D-08 decisions exactly: consuming move-receiver pipeline, free + associated constructor pairs, move vs clone ownership per source, `from_str` Unicode scalars as `std.text.Char`.
- In `from_str yields unicode scalars`, scalar count is checked with `from_str(s).to_vec().len() == 3` instead of `.count()`, because `Seq.count` is scheduled for plan 01-03; no API was added outside plan scope.
- Kept `Entry`/`FKey` fixtures declared once in `src/source_tests.blood` as planned; they are consumed by later terminal/edge test files.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- **Root-pin guard prompt substitution bug:** the orchestrator-substituted `<project_root_pin>` block left the real root in the "unexpanded pin" sentinel arm (`''|'/home/dzmitry/Coding/linq-blood-lang')`), so running it verbatim always failed with `pin-unbound`. Verified `git rev-parse --show-toplevel` equals `/home/dzmitry/Coding/linq-blood-lang` (same as the pinned root) and ran the guard with the sentinel restored to the literal `'{PINNED_ROOT}'` template token; every write and commit ran with `PIN OK`.
- **TDD RED classifier format gap:** `gsd_run check tdd-red-evidence` supports TAP/JUnit/swift-testing/unittest/go-test only; Blood 0.0.23 `blood test` output is detected as `format: unknown`, so the record yields `INVALID_RED (invalid_record)`. RED was validated semantically: `blood test` exited 2 with `[load] rejected unbound_name: from_slice` (and `from_map`, `from_set`, `from_option`, `from_str`, `from_range`, `Seq.from_*`) in `src/source_tests.blood`, i.e. the new tests fail before implementation. Evidence record with `semanticAssessment` is at `.gsd/tdd-evidence/01-01/source-red.json` (ignored evidence directory).
- **Sequential execution on main:** the repo uses `branching_strategy: none`; per the orchestrator's sequential-mode dispatch the task commits were made directly on the `main` working tree.

## TDD Gate Compliance

- Task 2 (`tdd="true"`, behavior-adding): RED commit `db26693` (`test(01-01): add failing source constructor tests`) precedes GREEN commit `739a996` (`feat(01-01): add native source constructors`). RED evidence: `blood test` exit 2, load refusal naming the missing constructors in `src/source_tests.blood`; semantic assessment recorded in `.gsd/tdd-evidence/01-01/source-red.json`. Machine classifier could not parse Blood's report format (`invalid_record`, unsupported format — see Issues Encountered). No REFACTOR commit was needed.
- Task 1 (`type="tracer"`, not `tdd="true"`): test file written and `blood test` observed failing (`unbound_name: from_vec`, exit 2) before `src/lib.blood` was created, then implemented and committed in `c5e80ea`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Package scaffold, lockfile, lint config, and the `Seq<T>` constructor/`where`/`select`/`to_vec` surface are in place and green; ready for plan 01-02 (docs/README/LICENSE) and plans 01-03..01-05.
- Shared fixtures `Entry`, `FKey`, `sorted_u64`, `char_texts` are available to sibling `*_tests.blood` files; do not redeclare them.
- No blockers for the next plan. Note for all later TDD tasks: Blood test output is not parseable by `gsd_run check tdd-red-evidence`; document semantic RED evidence instead.

## Self-Check: PASSED

- Created files exist: `package.blood`, `package.lock`, `blood-lint.json`, `src/lib.blood`, `src/skeleton_tests.blood`, `src/source_tests.blood`.
- Commits exist and are ancestors of HEAD: `c5e80ea`, `db26693`, `739a996`.
- Frontmatter reconciliation: `plan_head_before` 71a3a8e..739a996 count 3 = `commits: 3`; `plan_head_after` is an ancestor of HEAD.
- `evaluation-scope --plan 01-01 --commits-only` resolved 3 plan commits.
