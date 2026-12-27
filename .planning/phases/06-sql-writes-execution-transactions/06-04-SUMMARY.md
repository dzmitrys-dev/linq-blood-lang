---
phase: 06-sql-writes-execution-transactions
plan: 04
subsystem: "linq Form S execution: SelectQ query_as/query_one/query_opt/scalar/scalar_opt over to_query_for(Db.dialect()), Row decode matrix, deferred errors and transaction interop"
tags: [blood-0.0.24, linq, sql-exec, linq-sql, SelectQ, query_as, query_one, query_opt, scalar, scalar_opt, sql.Row, decode, InTx, tx_write, tx_with, sqlite-memory, tdd]

requires:
  - phase: 05-typed-sql-builder-core
    provides: "namespace linq.sql SelectQ<T> builder, to_query_for(dialect), predicates/expressions and 159-test baseline"
  - phase: 06-sql-writes-execution-transactions
    provides: "06-01 InsertQ<T> (used for seeding and transaction inserts), 06-02/06-03 write builders and golden/SQLite Memory test infrastructure"
provides:
  - "src/sql_exec.blood (namespace linq.sql): SelectQ.query_as<T, R: sql.Row>, query_one, query_opt, scalar<T, U: sql.FromVal>, scalar_opt execution methods, all needs { sql.Db } fails { sql.Error }, rendering via to_query_for(sql.Db.dialect()) and pkg/sql Query runners"
  - "src/sql_exec_tests.blood (namespace linq): XUser/XEmailRow/XAgeRow/XIdRow fixtures and four tests (sql exec select helpers sqlite, sql exec row decode matrix, sql exec deferred errors, sql exec transactions sqlite)"
  - "pkg/sql sql.Row decode matrix on SQLite Memory: strict FromVal types, duplicate/missing requested columns -> sql.Error.Decode, extra columns ignored, alias via @sql.Row(column: ...), Option NULL -> None"
  - "Deferred builder error propagation before any SQL execution (invalid alias from_as and empty from_query -> sql.Error.Usage)"
  - "Transaction interop proof: sql.tx_write commit/rollback via provide { sql.InTx(tx.id()) }, direct sql.tx tx.exec(insert.to_query_for(d)), sql.tx_with(.Deferred) tx.query_opt<XUser>(select.to_query_for(d)), and uncommitted row visibility through query_opt/query_one/scalar_opt"
affects: [06-05, 06-06, phase-6]

actuals:
  tokens: 3780
  tasks: 2
  commits: 3
  plan_head_before: 50e110256be9e2a2b44f49b4c1dbff8d5c557b94
  plan_head_after: bed5544f3652f91b284e42f2119db0c737b3e9e2

tech-stack:
  added: []
  patterns:
    - "Execution extension-method module: SelectQ execution helpers live in namespace linq.sql as extension methods (no free exec/query_as/query_one/query_opt/scalar/scalar_opt in linq.sql to avoid shadowing pkg/sql in namespace linq); each renders through q.to_query_for(sql.Db.dialect()) then delegates to the matching sql.Query runner with ?"
    - "Blood 0.0.24 generic-receiver type-arg rule: callers use binding annotations (let rows: Vec<XUser> = q.query_as()?, let one: XUser = q.query_one()?, let cnt: i64 = ...scalar()?, let bio: Option<str> = ...scalar_opt()?) instead of partial type args"
    - "Row decode delegated to pkg/sql sql.Row/FromVal: @derive(sql.Row)/@sql.Row(column: ...) naming, extra columns ignored, duplicate/missing requested columns -> sql.Error.Decode, strict FromVal types, Option NULL -> None"
    - "Transaction interop without implicit transactions: plain needs { sql.Db } helpers run in a transaction under provide { sql.InTx(tx.id()) } inside sql.tx/tx_write/tx_with, or directly via tx.exec/query_opt(builder.to_query_for(d)) on the sql.Tx handle"

key-files:
  created:
    - src/sql_exec.blood
    - src/sql_exec_tests.blood
  modified: []

key-decisions:
  - "SelectQ execution surface is exactly five extension methods (query_as, query_one, query_opt, scalar, scalar_opt) in src/sql_exec.blood; no free functions in linq.sql, no SelectQ.exec and no implicit-transaction wrappers (D-05, SQL-11, T-06-16)"
  - "Every helper renders through q.to_query_for(sql.Db.dialect()) before delegating to pkg/sql Query runners so dialect gates, dialect-native offset and bind-limit checks apply before execution; deferred builder errors fail before any SQL runs (D-05, SQL-11, T-06-16, T-06-19)"
  - "Row decoding delegates entirely to pkg/sql sql.Row/FromVal semantics — alias via @sql.Row(column: ...), duplicate/missing requested columns -> sql.Error.Decode, extra ignored, Option NULL -> None, strict FromVal types — asserted by the SQLite Memory decode matrix (D-07, SQL-15, T-06-18)"
  - "Transaction interop is proven without implicit transaction magic: sql.tx_write + provide { sql.InTx(tx.id()) } commits and rolls back, direct sql.tx tx.exec(to_query_for(d)) and sql.tx_with(.Deferred) tx.query_opt<XUser>(to_query_for(d)) work on SQLite Memory, and query_opt/query_one/scalar_opt see uncommitted rows inside tx (D-05, D-06, SQL-11, SQL-12, SQL-14, T-06-17)"
  - "TDD RED evidence recorded semantically for Task 1: Blood 0.0.24 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1..5 and 06-01..06-03 precedent"
  - "Shared requirement IDs SQL-11, SQL-12, SQL-14, SQL-15 (also declared by sibling Phase 6 plans 06-05/06-06) stayed blocked by the ready-ids gate; none marked complete here"

patterns-established:
  - "linq.sql execution extension-method pattern: SelectQ.* helpers reuse to_query_for(Db.dialect()) + sql.Query runner delegation with ? on needs { sql.Db } fails { sql.Error } and binding-annotation call sites"
  - "SQLite Memory transaction test pattern: seed via write builder; commit/rollback via sql.tx_write + provide { sql.InTx(tx.id()) }; direct sql.tx/sql.tx_with with to_query_for(d) for Tx methods; uncommitted visibility assertions through query_opt/query_one/scalar_opt"

requirements-completed: [SQL-11, SQL-12, SQL-14, SQL-15]

coverage:
  - id: D1
    description: "SelectQ execution helpers query_as/query_one/query_opt/scalar/scalar_opt against SQLite Memory (rows/one/opt/None/Err, count scalars, nullable scalar_opt, alias rows, extra ignored, duplicate/missing column Decode)"
    requirement: "SQL-11"
    verification:
      - kind: unit
        ref: "src/sql_exec_tests.blood#sql exec select helpers sqlite"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 184 passed failed=0 both modes after Task 1; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "pkg/sql sql.Row/FromVal decode matrix on SQLite Memory (SELECT 1->f64 Decode, 1.5->i64 Decode, -1->u64 Decode, 1->bool Ok, 1->str Decode, duplicate result columns Decode, extra ignored, missing Decode)"
    requirement: "SQL-15"
    verification:
      - kind: unit
        ref: "src/sql_exec_tests.blood#sql exec row decode matrix"
        status: pass
    human_judgment: false
  - id: D3
    description: "Deferred builder errors fail before any SQL executes (from_as invalid alias -> sql.Error.Usage for query_as/scalar, from_query empty source -> Err)"
    requirement: "SQL-11"
    verification:
      - kind: unit
        ref: "src/sql_exec_tests.blood#sql exec deferred errors"
        status: pass
    human_judgment: false
  - id: D4
    description: "Transaction interop on SQLite Memory: sql.tx_write commit/rollback via provide { sql.InTx(tx.id()) }, direct sql.tx tx.exec(to_query_for(d)), sql.tx_with(.Deferred) tx.query_opt<XUser>, uncommitted row visibility via query_opt/query_one/scalar_opt"
    requirement: "SQL-12"
    verification:
      - kind: integration
        ref: "src/sql_exec_tests.blood#sql exec transactions sqlite"
        status: pass
    human_judgment: false
  - id: D5
    description: "Full package gate stays green: blood check ok, 185 tests passed in dev and release, blood lint 0 findings, 9 verified dependencies, protected files unchanged, no free exec/query/scalar helpers or SelectQ.exec/dbg/ffi/std.Unsafe"
    requirement: "SQL-14"
    verification:
      - kind: other
        ref: "blood check; blood test (185 passed failed=0); blood test --release (185 passed failed=0); blood lint (ok: 0 lint findings); blood pkg lock --offline (pkg: 9 verified dependencies)"
        status: pass
    human_judgment: false

duration: "3 min (201 s)"
completed: 2026-12-27
status: complete
---

# Phase 06 Plan 04: SelectQ Execution Helpers and Transaction Interop Summary

**Typed `SelectQ.query_as/query_one/query_opt/scalar/scalar_opt` execution helpers rendering through `to_query_for(sql.Db.dialect())` and pkg/sql Query runners, proven on SQLite Memory for Row decode, deferred errors, and `sql.tx`/`tx_write`/`tx_with` + `InTx`/`Tx.*` transaction interop**

## Performance

- **Duration:** 3 min (201 s)
- **Started:** 2026-12-27T00:13:42Z
- **Completed:** 2026-12-27T00:17:03Z
- **Tasks:** 2/2 completed
- **Files modified:** 2 (2 created, 0 modified)

## Accomplishments

- Task 1: created `src/sql_exec.blood` (`namespace linq.sql`) with exactly five extension methods on `SelectQ<T>` — `query_as<T, R: sql.Row> -> Vec<R>`, `query_one<T, R: sql.Row> -> R`, `query_opt<T, R: sql.Row> -> Option<R>`, `scalar<T, U: sql.FromVal> -> U`, `scalar_opt<T, U: sql.FromVal> -> Option<U>` — all `needs { sql.Db } fails { sql.Error }`, each calling `let query: sql.Query = q.to_query_for(sql.Db.dialect())` and then the matching `sql.Query` runner with `?` (D-05, SQL-11; T-06-16, T-06-19). No free `exec`/`query_*`/`scalar*` functions and no `SelectQ.exec` were added. Created `src/sql_exec_tests.blood` (`namespace linq`) with `XUser` (`@sql.Table(name: "xusers")`, unique `email`), `XEmailRow` (`@sql.Row(column: "email_addr")`), `XAgeRow`, `XIdRow` fixtures and `sql exec select helpers sqlite` (SQLite Memory raw seed, `query_as`/`query_one`/`query_opt`/`scalar`/`scalar_opt` with binding annotations, count/None/Err edges, alias rows, extra ignored, duplicate/missing column `Decode`), `sql exec row decode matrix` (pkg/sql strict decode matrix on SQLite Memory) and `sql exec deferred errors` (invalid `from_as` alias and empty `from_query` fail `sql.Error.Usage` before SQL execution) (D-05, D-07, SQL-11, SQL-14, SQL-15; T-06-16, T-06-18, T-06-19).
- Task 2: appended `sql exec transactions sqlite` to `src/sql_exec_tests.blood` (test-only; `src/sql_exec.blood` untouched), verifying on SQLite Memory: `sql.tx_write` with `provide { sql.InTx(tx.id()) }` returns count 2 inside and commits the insert (count stays 2); a second `sql.tx_write` inserting id 3 then `fail sql.Error.Constraint` rolls back (count returns to 2); direct `sql.tx` inserts id 4 via `tx.exec(insert.to_query_for(d))` (1 row); `sql.tx_with(sql.TxMode.Deferred, ...)` reads id 4 back via `tx.query_opt<XUser>(select.to_query_for(d))` -> `Some`; a final `sql.tx_write` inserts id 5 and confirms `query_opt`, `query_one` and `scalar_opt` see the uncommitted row inside the transaction before rolling back (count returns to 3) (D-05, D-06, SQL-11, SQL-12, SQL-14; T-06-17).
- Full plan gate green: `blood check` → `ok: check`; `blood test` → `185 passed failed=0` (181 prior + 3 exec + 1 transaction test); `blood test --release` → `185 passed failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; Task 1/Task 2/plan grep anchors exit 0; `package.blood`/`package.lock`/`blood-lint.json`/`AGENTS.md`/`docs/` unchanged; no free `exec`/`query_*`/`scalar*` helpers, no `SelectQ.exec`, and no `main`/`dbg`/`ffi`/`std.Unsafe` in the new files.

## Task Commits

Each task was committed atomically (Task 1 TDD RED → GREEN; Task 2 test-only):

1. **Task 1 RED: Add failing select execution helper tests** - `31cc425` (test)
2. **Task 1 GREEN: Implement SelectQ query execution helpers** - `1538c8f` (feat)
3. **Task 2: Add transaction interop sqlite tests** - `bed5544` (test)

**Plan metadata:** commit created after this file (`docs(06-04): complete select exec helpers and transaction interop plan`)

_Note: Task 1 is TDD (`tdd="true"`); Task 2 is `type="auto"` test-only (`src/sql_exec_tests.blood` only), so it has one test commit. No REFACTOR commit was needed._

## TDD Gate Compliance

- Task 1 (`type="auto" tdd="true"`, behavior-adding): RED commit `31cc425` (`test(06-04): add failing select execution helper tests`) precedes GREEN commit `1538c8f` (`feat(06-04): implement SelectQ query execution helpers`).
  - **RED:** created `src/sql_exec_tests.blood` with `XUser`/`XEmailRow`/`XAgeRow`/`XIdRow` and `sql exec select helpers sqlite`, `sql exec row decode matrix`, `sql exec deferred errors`; `blood test` exited 2 with `refused=2` — `[check] rejected dot_call: query_as` at `src/sql_exec_tests.blood:46:32` (`sql exec select helpers sqlite`) and `[check] rejected dot_call: no method .query_as on linq.sql.SelectQ<linq.XUser>` at `:138:52` (`sql exec deferred errors`), `listed=0 picked=184 executed=63 passed=182 failed=0 skipped=0 refused=2`. Semantic assessment: intentional RED, the two new SelectQ tests are refused solely because `SelectQ` has no execution methods yet (`src/sql_exec.blood` not created); the row decode matrix test passes because it exercises pre-existing pkg/sql free helpers only; no unrelated failures.
  - **GREEN:** created `src/sql_exec.blood` with the five `SelectQ` execution helpers; `blood check` ok, `blood test` 184 passed failed=0, `blood test --release` 184 passed failed=0, `blood lint` 0 findings; Task 1 grep anchor exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/06-04/task1-red.json` (`gsd_run check tdd-red-evidence` → `INVALID_RED (invalid_record)` — Blood 0.0.24 output format unsupported, `semanticAssessment` recorded, matching Phase 1..5 and 06-01..06-03 precedent).
- Task 2 (`type="auto"`, not `tdd="true"`, test-only): single commit `bed5544` (`test(06-04): add transaction interop sqlite tests`); no production code changed.
- No REFACTOR commit needed. Gate regex check: `test(06-04)` commits `31cc425`, `bed5544` and `feat(06-04)` commit `1538c8f`; RED precedes GREEN.

## Files Created/Modified

- `src/sql_exec.blood` - new `namespace linq.sql` execution module: `SelectQ.query_as`, `query_one`, `query_opt`, `scalar`, `scalar_opt` extension methods with `///` docs naming C# analogues, `needs { sql.Db } fails { sql.Error }`, binding-annotation call guidance, and `to_query_for(sql.Db.dialect())` + pkg/sql runner delegation
- `src/sql_exec_tests.blood` - new `namespace linq` test file: `XUser`/`XEmailRow`/`XAgeRow`/`XIdRow` fixtures and four tests covering SQLite Memory select helpers, the pkg/sql Row decode matrix, deferred builder error propagation and `sql.tx`/`tx_write`/`tx_with`/`InTx`/`Tx.*` transaction interop

## Decisions Made

- `SelectQ` execution surface is exactly five extension methods in `src/sql_exec.blood`; no free `exec`/`query_as`/`query_one`/`query_opt`/`scalar`/`scalar_opt` functions in `linq.sql` (avoids shadowing pkg/sql in `namespace linq`), no `SelectQ.exec`, no implicit-transaction wrappers (D-05, SQL-11, T-06-16).
- Every helper renders through `q.to_query_for(sql.Db.dialect())` before delegating to pkg/sql Query runners so dialect gates, dialect-native offset and bind-limit checks apply before execution; deferred builder errors fail before any SQL runs (D-05, SQL-11, T-06-16, T-06-19).
- Row decoding delegates entirely to pkg/sql `sql.Row`/`FromVal` semantics — alias via `@sql.Row(column: ...)`, duplicate/missing requested columns -> `sql.Error.Decode`, extra columns ignored, `Option` NULL -> `None`, strict `FromVal` types — asserted by the SQLite Memory decode matrix (D-07, SQL-15, T-06-18).
- Transaction interop is proven without implicit transaction magic: `sql.tx_write` + `provide { sql.InTx(tx.id()) }` commits and rolls back, direct `sql.tx` `tx.exec(to_query_for(d))` and `sql.tx_with(.Deferred)` `tx.query_opt<XUser>(to_query_for(d))` work on SQLite Memory, and `query_opt`/`query_one`/`scalar_opt` see uncommitted rows inside a transaction (D-05, D-06, SQL-11, SQL-12, SQL-14, T-06-17).
- TDD RED evidence recorded semantically for Task 1: Blood 0.0.24 test output format is unsupported by `gsd_run check tdd-red-evidence` (`INVALID_RED invalid_record`), matching Phase 1..5 and 06-01..06-03 precedent.
- Shared requirement IDs `SQL-11`, `SQL-12`, `SQL-14`, `SQL-15` (also declared by sibling Phase 6 plans 06-05/06-06) stayed blocked by the ready-ids gate; none marked complete here.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- **TDD RED classifier format gap (same as Phase 1..5 and 06-01..06-03):** `gsd_run check tdd-red-evidence` supports TAP/JUnit/swift-testing/unittest/go-test only; Blood 0.0.24 `blood test` output is detected as `format: unknown`, yielding `INVALID_RED (invalid_record)`. RED was validated semantically: Task 1 exited 2 with `refused=2` naming missing `query_as` on `linq.sql.SelectQ<linq.XUser>` in the two new SelectQ execution tests; the decode matrix test passed against pre-existing pkg/sql behavior. Evidence record with `semanticAssessment` is at `.gsd/tdd-evidence/06-04/task1-red.json` (ignored evidence directory).
- **Task 2 rollback count assertion:** the visibility transaction (step 5) runs after the direct `sql.tx` insert of id 4, so its rollback restores the table to 3 rows (ids 1, 2, 4), asserted as `3i64`; the earlier step-2 rollback assertion remains `2i64` exactly per plan.
- **Shared requirements SQL-11, SQL-12, SQL-14, SQL-15 stayed blocked by ready-ids gate:** all four are also declared by sibling Phase 6 plans (`06-05`, `06-06` without SUMMARY yet), so `requirements.ready-ids` is expected to keep them blocked; `REQUIREMENTS.md` is not marked complete here, matching the Phase 2..5 and 06-01..06-03 shared-ID precedent.
- **Sequential execution on main:** the repo uses `branching_strategy: none`; per the orchestrator's sequential-mode dispatch on the main working tree, all three task commits were made directly on `main` (consistent with plans 01-01 through 06-03).

## Threat Flags

None — no new security-relevant surface beyond the plan's threat model. Plan mitigations implemented: T-06-16 every helper renders through `q.to_query_for(sql.Db.dialect())` before the pkg/sql runner, `sql exec deferred errors` asserts invalid alias/empty source fail `sql.Error.Usage` before SQL runs, and the module adds no free exec/query helpers and no `SelectQ.exec`; T-06-17 transaction tests drive `sql.tx_write`/`sql.tx`/`sql.tx_with` with `provide { sql.InTx(tx.id()) }` and direct `sql.Tx.*(to_query_for(d))` proving commit persistence, `fail sql.Error.Constraint` rollback, and uncommitted visibility with no implicit-tx wrappers; T-06-18 decoding delegates to pkg/sql `sql.Row`/`FromVal` with the decode matrix asserting strict types, duplicate/missing columns -> `Decode`, extra columns ignored, alias rows and `Option` NULL -> `None`; T-06-19 `?` propagates execution and deferred errors, and missing-row `query_one`/`scalar` + rollback error propagation are asserted; T-06-SC `package.blood`, `package.lock` and `blood-lint.json` unchanged (`9 verified dependencies`), no new deps.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Plan 06-04 is complete on Blood 0.0.24: `linq.sql` now has `SelectQ.query_as/query_one/query_opt/scalar/scalar_opt` executing through `to_query_for(Db.dialect())` and pkg/sql Query runners, with SQLite Memory proof of Row decode, deferred errors and transaction interop (`sql.tx`/`tx_write`/`tx_with` + `InTx`/`Tx.*`).
- 185 tests pass in dev and release, `blood lint` reports 0 findings, `blood pkg lock --offline` reports 9 verified dependencies. Ready for `06-05` (SQLite roundtrip/migrations/Recorder/`sql.pg`/all-four-forms consumer) and `06-06` (docs/README/full gate); shared requirements `SQL-11`, `SQL-12`, `SQL-14`, `SQL-15` remain blocked until all declaring siblings produce summaries. No blockers.

---

## Self-Check: PASSED

- Created files exist: `src/sql_exec.blood`, `src/sql_exec_tests.blood`.
- Commits exist and are ancestors of HEAD: `31cc425`, `1538c8f`, `bed5544`.
- Frontmatter reconciliation: `plan_head_before` `50e110256be9e2a2b44f49b4c1dbff8d5c557b94` → `plan_head_after` `bed5544f3652f91b284e42f2119db0c737b3e9e2` count 3 = `commits: 3` (`actuals.tasks: 2`, `actuals.tokens: 3780` = 15120 diff chars / 4).
- Plan verification commands pass: `blood check` → `ok: check`; `blood test` → `185 passed failed=0`; `blood test --release` → `185 passed failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; plan anchor greps exit 0; `package.blood`/`package.lock`/`blood-lint.json`/`AGENTS.md`/`docs/` unchanged; no free `exec`/`query_*`/`scalar*` helpers or `SelectQ.exec` in `src/sql_exec.blood`; no `main`/`dbg`/`ffi`/`std.Unsafe` in the new files.
- TDD gate: `test(06-04)` commit `31cc425` precedes `feat(06-04)` commit `1538c8f`; no `refactor(06-04)` needed; Task 2 test-only commit `bed5544`.
- Coverage block classification complete (D1–D5 all `human_judgment: false` with passing automated verification).

---
*Phase: 06-sql-writes-execution-transactions*
*Completed: 2026-12-27*
