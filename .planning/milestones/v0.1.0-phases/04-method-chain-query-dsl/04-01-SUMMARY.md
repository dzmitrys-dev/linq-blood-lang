---
phase: 04-method-chain-query-dsl
plan: 01
subsystem: "linq method-chain query DSL: Query<T> wrapper entries, clauses and terminal core"
tags: [blood-0.0.23, linq, query-dsl, method-chain, Query, tdd, tracer]

requires:
  - phase: 01-foundation-semantics-contract-eager-core
    provides: "Seq<T> opaque eager core, linq.from_* constructors, where/select/count/to_vec/any/all_where/first*/each/aggregate and std.NotFound semantics"
  - phase: 02-eager-operator-breadth-native-sources
    provides: "select_many and fallible callback fails E propagation used by the Query delegates"
provides:
  - "src/query.blood (namespace linq.query): opaque move-only Query<T> { priv seq: linq.Seq<T> }, from and eight from_* source builders delegating to linq.from_*"
  - "src/query.blood: immediate delegating clauses Query.where, Query.select, Query.select_many"
  - "src/query.blood: 11 Query terminals to_vec, count, count_where, any, any_where, all_where, first, first_opt, first_or_default, each, aggregate with eager failure rows and ? propagation"
  - "src/query_tests.blood: Query tracer/parity/empty/short-circuit/fallible tests with QBang fixture and q_fail_select/q_fail_where/q_fail_aggregate helpers"
  - "src/query_consumer_tests.blood: namespace consumer qualified Form Q test with qc_ local fixture and typed Query annotation"
affects: [04-02, 04-03, phase-4, phase-7]

actuals:
  tokens: 5103
  tasks: 2
  commits: 4
  plan_head_before: a7eb1904bb47a9beddf8d4d31ee46cc27d7f9174
  plan_head_after: 23b6cb00762ea84f0f610c011556d3607c999435

tech-stack:
  added: []
  patterns:
    - "Opaque move-only Form Q newtype: Query<T> holds only priv seq: linq.Seq<T>, has no accessors, no stored closures, no deferred plan and no @derive(Copy); every clause/terminal executes immediately by delegating to public Seq methods and wrapping the result (D-01, D-02, D-07, D-08)"
    - "Namespace qualification: every root name inside namespace linq.query is written linq.Seq/linq.from_*; prelude names stay bare; consumers use qualified linq.query.* and linq.from_vec only"
    - "Fallible delegation parity: Query.where/select/each/aggregate carry implicit fails E and delegate with ?; Query.first declares fails { std.NotFound } with ?; infallible callers need no failure row or ?"
    - "Immediate evaluation evidence: capturing inline closures run at call time before any terminal (the query tracer immediate evaluation test observes the where counter at 4 before to_vec)"

key-files:
  created:
    - src/query.blood
    - src/query_tests.blood
    - src/query_consumer_tests.blood
  modified: []

key-decisions:
  - "Query<T> is an opaque move-only newtype holding only priv seq: linq.Seq<T> with no accessors, no stored closures and no @derive(Copy); where/select/select_many and the 11 terminals delegate immediately to Seq methods with ? on fallible calls (D-01, D-02, D-07, D-08)"
  - "All root names inside namespace linq.query are qualified linq.Seq/linq.from_*; namespace consumer compiles qualified linq.query.* calls, a typed linq.query.Query<u64> binding, all eight from_* builders, an empty first() try and local qc_ fixtures only (D-01, D-09)"
  - "No predicate-less all terminal, no with alias and no extra Query members (filter_map/index/take/skip/zip/concat/reverse/to_map/sum/average) were added; only the D-01 entry, D-02 clause and D-07 terminal surface exists (D-06, D-07)"
  - "TDD RED evidence recorded semantically for both tasks: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02 and 03-01..03-05 precedent"
  - "Tracer feedback gate (auto mode active: workflow.auto_advance true) re-ran the Task 1 verify green and logged tracer verified end-to-end before expanding to Task 2"
  - "Shared requirement IDs DSL-01 and DSL-03 (also declared by sibling plans 04-02/04-03) stayed blocked by the ready-ids gate; none marked complete here, settling on 04-03"

patterns-established:
  - "Form Q module layout: src/query.blood in namespace linq.query; sibling tests in src/query_tests.blood (namespace linq, reusing char_texts) and src/query_consumer_tests.blood (namespace consumer with qc_ fixtures)"
  - "Query delegation pattern: body is a single q.seq.<op>(...) call wrapped in Query { seq: ... } for clauses or returned directly for terminals; fallible delegations use ?; every pub item carries a /// doc comment naming its C# analogue and immediate evaluation"

requirements-completed: [DSL-01, DSL-03]

coverage:
  - id: D1
    description: "Query<T> opaque move-only newtype over owned linq.Seq<T>, linq.query.from and eight from_* source builders, immediate where/select clauses, to_vec/count terminals, eager parity and pre-terminal capturing-closure side-effect proof"
    requirement: "DSL-01"
    verification:
      - kind: unit
        ref: "src/query_tests.blood#query tracer entry where select to_vec"
        status: pass
      - kind: unit
        ref: "src/query_tests.blood#query tracer immediate evaluation"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 104 passed both modes after Task 1; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Query.select_many and the 11 Query terminals with eager parity, empty semantics, short-circuit counters, fallible ? propagation with traversal stop, and qualified namespace consumer usage"
    requirement: "DSL-03"
    verification:
      - kind: unit
        ref: "src/query_tests.blood#query select_many parity"
        status: pass
      - kind: unit
        ref: "src/query_tests.blood#query terminals parity and empty"
        status: pass
      - kind: unit
        ref: "src/query_tests.blood#query fallible callbacks propagate"
        status: pass
      - kind: unit
        ref: "src/query_consumer_tests.blood#query consumer namespace qualified"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 108 passed both modes after Task 2; ok: 0 lint findings)"
        status: pass
    human_judgment: false

duration: "3 min (188 s)"
completed: 2026-12-26
status: complete
---

# Phase 04 Plan 01: Query<T> Entry, Clauses and Terminal Core Summary

**Opaque move-only `Query<T>` over owned `Seq<T>` with `linq.query.from`/`from_*` entries, immediate `where`/`select`/`select_many` clauses and 11 eager-parity terminals including fallible propagation and consumer-namespace coverage**

## Performance

- **Duration:** 3 min (188 s)
- **Started:** 2026-12-26T19:46:59Z
- **Completed:** 2026-12-26T19:50:07Z
- **Tasks:** 2/2 completed
- **Files modified:** 3 (3 created, 0 modified)

## Accomplishments

- Task 1 (tracer): created `src/query.blood` (`namespace linq.query`) with the opaque `Query<T> { priv seq: linq.Seq<T> }` newtype, `from<T>` and all eight `from_*` source builders (`from_vec`, `from_slice`, `from_map`, `from_set`, `from_option`, `from_str`, `from_range`, `from_range_inclusive`) delegating to `linq.from_*`; added immediate delegates `Query.where`, `Query.select` (both implicit `fails E` with `?`), `Query.to_vec` and `Query.count`; created `src/query_tests.blood` with tests `query tracer entry where select to_vec` (eager parity, typed `linq.query.Query<u64>`, count on populated/empty, slice untouched, map insertion order, set order, option Some/None, `from_str` scalar conversion via `char_texts`, ranges) and `query tracer immediate evaluation` (capturing `where` closure counter observed at 4 before the terminal) (DSL-01, D-01, D-02, D-08, D-09).
- Task 2: extended `src/query.blood` with `Query.select_many` and the 11 terminals `count_where`, `any`, `any_where`, `all_where`, `first` (`fails { std.NotFound }` with `?`), `first_opt`, `first_or_default` (`T: std.Default`), `each`, `aggregate` (both implicit `fails E` with `?`); appended `QBang` fixture, `q_fail_select`/`q_fail_where`/`q_fail_aggregate` helpers and tests `query select_many parity`, `query terminals parity and empty` (populated parity, empty matrix, `std.NotFound` via typed `try`, short-circuit counters 2 and 3) and `query fallible callbacks propagate` (first-failure propagation via `?`, traversal stop for `each`/`select`); created `src/query_consumer_tests.blood` (`namespace consumer`) with `QcRow`/`qc_rows` local fixtures and test `query consumer namespace qualified` (qualified chain, typed `linq.query.Query<u64>`, all eight `from_*` builders, `count_where`, typed empty `first()` try) (DSL-01, DSL-03, D-01, D-02, D-07, D-08, D-09).
- Tracer feedback gate: auto mode active (`workflow.auto_advance: true`); the Task 1 verify was re-run end-to-end and passed (104 tests dev/release, lint 0), logged `⚡ Tracer verified end-to-end — expanding` before Task 2.
- Full plan gate green: `blood check` → `ok: check`; `blood test` → `passed=108 failed=0`; `blood test --release` → `passed=108 failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; `package.blood`/`package.lock`/`blood-lint.json`/`AGENTS.md`/`docs/` unchanged; no `fn main` in `src/`; negative anchors confirm no `Query.with`, no predicate-less `all(`, and no extra Query members.

## Task Commits

Each task was committed atomically (TDD RED → GREEN):

1. **Task 1 RED: Add failing query tracer tests** - `9cefcf1` (test)
2. **Task 1 GREEN: Implement query tracer wrapper and entries** - `9eb5917` (feat)
3. **Task 2 RED: Add failing query clause and terminal tests** - `66461d4` (test)
4. **Task 2 GREEN: Implement query clauses and terminals** - `23b6cb0` (feat)

**Plan metadata:** commit created after this file (`docs(04-01): complete query tracer and terminal core plan`)

_Note: Both tasks are TDD (`tdd="true"`); each has a separate RED and GREEN commit and no REFACTOR commit was needed._

## TDD Gate Compliance

- Task 1 (`type="tracer" tdd="true"`, behavior-adding): RED commit `9cefcf1` (`test(04-01): add failing query tracer tests`) precedes GREEN commit `9eb5917` (`feat(04-01): implement query tracer wrapper and entries`).
  - **RED:** created `src/query_tests.blood` with `query tracer entry where select to_vec` and `query tracer immediate evaluation`; `blood test` exited 2 with `refused=1` — `[load] unbound_name: linq.query.from_vec is not bound` at `src/query_tests.blood:9:15` and `60:20` (listed=0 picked=0 executed=0 passed=0 failed=0 skipped=0 refused=1). Semantic assessment: intentional RED, the new test file is refused solely because `namespace linq.query` and its `from_vec` entry do not exist yet (`src/query.blood` not created); no unrelated failures.
  - **GREEN:** created `src/query.blood` with `Query<T>`, `from`, eight `from_*` builders and `where`/`select`/`to_vec`/`count`; `blood check` ok, `blood test` 104 passed failed=0, `blood test --release` 104 passed, `blood lint` 0 findings; Task 1 grep anchor exits 0.
  - **RED evidence:** `.gsd/tdd-evidence/04-01/task1-red.json` (`gsd_run check tdd-red-evidence` → `INVALID_RED (invalid_record)` — Blood 0.0.23 output format unsupported, semanticAssessment recorded, matching Phase 1/02 and 03-01..03-05 precedent).
- Task 2 (`type="auto" tdd="true"`, behavior-adding): RED commit `66461d4` (`test(04-01): add failing query clause and terminal tests`) precedes GREEN commit `23b6cb0` (`feat(04-01): implement query clauses and terminals`).
  - **RED:** appended `QBang`, `q_fail_select`/`q_fail_where`/`q_fail_aggregate`, `query select_many parity`, `query terminals parity and empty`, `query fallible callbacks propagate`, and created `src/query_consumer_tests.blood` with `query consumer namespace qualified`; `blood test` exited 2 with `refused=4` — `dot_call: select_many` at `src/query_tests.blood:107:15`, `dot_call: each` at `212:9`, untyped `count_where` at `116:106` (missing method leaves closure/literal types open) and consumer `count_where` `type_mismatch` at `src/query_consumer_tests.blood:31:98` (listed=0 picked=108 executed=1 passed=104 failed=0 skipped=0 refused=4). Semantic assessment: intentional RED, all four new tests are refused solely because `Query.select_many` and the Task 2 terminal methods are not yet implemented; the 104 prior tests (102 baseline + 2 tracer tests) passed.
  - **GREEN:** extended `src/query.blood` with `select_many` and the 11 terminal delegates; `blood check` ok, `blood test` 108 passed failed=0, `blood test --release` 108 passed, `blood lint` 0 findings; Task 2 grep anchor exits 0.
  - **RED evidence:** `.gsd/tdd-evidence/04-01/task2-red.json` (`INVALID_RED (invalid_record)`, semanticAssessment recorded).
- No REFACTOR commit needed for either task.

## Files Created/Modified

- `src/query.blood` - new `namespace linq.query` module: opaque `Query<T> { priv seq: linq.Seq<T> }`, `from` + eight `from_*` builders delegating to `linq.from_*`, immediate clauses `where`/`select`/`select_many`, and 11 terminals `to_vec`/`count`/`count_where`/`any`/`any_where`/`all_where`/`first`/`first_opt`/`first_or_default`/`each`/`aggregate`, all with `///` docs naming C# analogues and eager/immediate semantics
- `src/query_tests.blood` - new `namespace linq` test file with `QBang` fixture, `q_fail_select`/`q_fail_where`/`q_fail_aggregate` helpers and five tests: `query tracer entry where select to_vec`, `query tracer immediate evaluation`, `query select_many parity`, `query terminals parity and empty`, `query fallible callbacks propagate`; reuses `char_texts` from `src/source_tests.blood` without redeclaring
- `src/query_consumer_tests.blood` - new `namespace consumer` external consumer test with `QcRow`/`qc_rows` local fixtures and `query consumer namespace qualified` covering qualified `linq.query.*` calls, typed `linq.query.Query<u64>`, all eight builders and empty `first()` try

## Decisions Made

- `Query<T>` is an opaque move-only newtype holding only `priv seq: linq.Seq<T>` with no accessors, no stored closures and no `@derive(Copy)`; `where`/`select`/`select_many` and the 11 terminals delegate immediately to `Seq` methods with `?` on fallible calls (D-01, D-02, D-07, D-08).
- All root names inside `namespace linq.query` are qualified `linq.Seq`/`linq.from_*`; `namespace consumer` compiles qualified `linq.query.*` calls, a typed `linq.query.Query<u64>` binding, all eight `from_*` builders, an empty `first()` try and local `qc_` fixtures only (D-01, D-09).
- No predicate-less `all` terminal, no `with` alias and no extra `Query` members (`filter_map`/`index`/`take`/`skip`/`zip`/`concat`/`reverse`/`to_map`/`sum`/`average`) were added; only the D-01 entry, D-02 clause and D-07 terminal surface exists (D-06, D-07).
- TDD RED evidence recorded semantically for both tasks: Blood 0.0.23 test output format is unsupported by `gsd_run check tdd-red-evidence` (`INVALID_RED invalid_record`), matching Phase 1/02 and 03-01..03-05 precedent.
- Tracer feedback gate (auto mode active: `workflow.auto_advance: true`) re-ran the Task 1 verify green and logged tracer verified end-to-end before expanding to Task 2.
- Shared requirement IDs `DSL-01` and `DSL-03` (also declared by sibling plans 04-02/04-03) stayed blocked by the ready-ids gate; none marked complete here, settling on 04-03.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- **TDD RED classifier format gap (same as Phase 1/02 and 03-01..03-05):** `gsd_run check tdd-red-evidence` supports TAP/JUnit/swift-testing/unittest/go-test only; Blood 0.0.23 `blood test` output is detected as `format: unknown`, yielding `INVALID_RED (invalid_record)`. RED was validated semantically for both tasks: Task 1 exited 2 with `refused=1` naming unbound `linq.query.from_vec`; Task 2 exited 2 with `refused=4` naming missing `select_many`/`each`/`count_where` and the consumer `count_where` mismatch. Evidence records with `semanticAssessment` are at `.gsd/tdd-evidence/04-01/task{1,2}-red.json` (ignored evidence directory).
- **Shared requirements DSL-01 and DSL-03 stayed blocked by ready-ids gate:** both are also declared by sibling plans `04-02`/`04-03` (no SUMMARY yet), so `requirements.ready-ids` returns `ready: []` with both in `blocked`; `REQUIREMENTS.md` is not marked complete here, matching the Phase 2 / 03-01..03-05 shared-ID precedent (settles on 04-03).
- **Sequential execution on main:** the repo uses `branching_strategy: none`; per the orchestrator's sequential-mode dispatch on the main working tree, the task commits were made directly on `main` (consistent with plans 01-01 through 03-05).

## Threat Flags

None — no new security-relevant surface. Plan mitigations implemented: T-04-01 `Query<T>` holds only `priv seq: linq.Seq<T>` with no stored closures/operation list and every clause/terminal delegates immediately to public `Seq` methods, proven by `query tracer immediate evaluation` (capturing counter = 4 before terminal) and parity tests; T-04-02 fallible `where`/`select`/`each`/`aggregate` carry implicit `fails E` and delegate with `?`, `first` declares `fails { std.NotFound }` with `?`, and `query fallible callbacks propagate` / `query terminals parity and empty` test first-failure propagation, traversal stop (`each` seen `[1]`, `select` visited 3), `std.NotFound`/`.None` and infallible callers; T-04-03 all root names are qualified `linq.Seq`/`linq.from_*` inside `namespace linq.query`, `Query.seq` is private with no accessor, and `namespace consumer` compiles qualified usage with local fixtures; T-04-04 negative grep gates confirm no `with`, no predicate-less `all(` and no extra members; T-04-SC `package.blood`/`package.lock`/`blood-lint.json` untouched, `blood pkg lock --offline` → 9 verified dependencies, no `blood pkg add`, no `ffi`/`std.Unsafe`/`fn main`/`dbg`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Form Q Query core is proven on Blood 0.0.23: 108 tests pass in dev and release with 0 lint findings; `linq.query.from`/`from_*`, `Query<T>` move-only opacity, immediate `where`/`select`/`select_many`, the 11 eager-parity terminals, empty/short-circuit/NotFound/fallible semantics and qualified consumer usage all match the plan contract.
- Ready for `04-02` (join/group_join/distinct/let_, group_by/continuations, OrderedQuery ordering and ordered delegates), which extends the same `src/query.blood`/`src/query_tests.blood`/`src/query_consumer_tests.blood` files. No blockers.

---

## Self-Check: PASSED

- Created files exist: `src/query.blood`, `src/query_tests.blood`, `src/query_consumer_tests.blood`.
- Commits exist and are ancestors of HEAD: `9cefcf1`, `9eb5917`, `66461d4`, `23b6cb0`.
- Frontmatter reconciliation: `plan_head_before` a7eb190..`plan_head_after` 23b6cb0 count 4 = `commits: 4`.
- Plan verification commands pass: `blood check` ok; `blood test` failed=0 (108 passed); `blood test --release` failed=0 (108 passed); `blood lint` ok: 0 lint findings; `blood pkg lock --offline` 9 verified dependencies; plan anchor greps exit 0; forbidden `Query.with`/`Query.all(` absent; `package.blood`/`package.lock`/`blood-lint.json`/`AGENTS.md`/`docs/` unchanged; no `fn main` in `src/`.

---
*Phase: 04-method-chain-query-dsl*
*Completed: 2026-12-26*
