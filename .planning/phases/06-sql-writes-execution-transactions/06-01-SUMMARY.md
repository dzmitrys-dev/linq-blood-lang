---
phase: 06-sql-writes-execution-transactions
plan: 01
subsystem: "linq Form S writes: typed InsertQ builder, golden SQLite/PostgreSQL INSERT rendering and SQLite Memory execution/returning"
tags: [blood-0.0.24, linq, sql-writes, linq-sql, InsertQ, insert, returning, set_many, bind-limit, sqlite-memory, tdd, tracer]

requires:
  - phase: 05-typed-sql-builder-core
    provides: "namespace linq.sql typed SQL builder core over pkg/sql 0.1.0 (sql.QueryBuilder/Query.build rendering, SelectQ/predicate/Expr layer, DialectCaps gates, golden SQL tests) and 159-test baseline"
provides:
  - "src/sql_insert.blood (namespace linq.sql): ConflictMode enum, InsertQ<T> 13-field deferred builder, insert<T>(), set, set_many, default_values, returning_star, with_prepare, to_query/to_query_for/build/to_sql, exec/returning_one/returning_opt/returning_all"
  - "Render pipeline via pkg/sql only: reuses column_query/error_query, sql.begin/lit/push_query/push_val/push_ident/record_error/finish and Query.build(dialect); insert_query_for applies has_on_conflict/has_returning/max_bind_params gates preserving PrepareMode"
  - "src/sql_insert_tests.blood (namespace linq): WUser/WDefault/WCount/WIdRow fixtures and six tests (sql write insert golden, sql write tracer sqlite insert returning, sql write insert prepare mode, sql write insert multi row, sql write insert errors, sql write insert bind limit)"
  - "Golden .Sqlite/.Postgres INSERT SQL with row-major bound sql.Val params (single/default/multi/returning/Option Null), deferred Usage error matrix and 32,766/32,767 SQLite/PostgreSQL bind-limit boundary"
  - "SQLite Memory integration: returning_one decodes WUser/WDefault, returning_star subset decodes WIdRow, exec returns 1 changed row and raw COUNT(*) matches"
affects: [06-02, 06-03, 06-04, 06-05, 06-06, phase-6]

actuals:
  tokens: 7335
  tasks: 2
  commits: 4
  plan_head_before: a9ee4f86a4c4baa2f1931061a1574b2e31107e12
  plan_head_after: b746ca75866936057e2389e5cdc76d4f43e59ce0

tech-stack:
  added: []
  patterns:
    - "Own sql.Query-based INSERT builder: InsertQ<T> holds typed columns (sql.Query column refs + Vec<sql.Val> values), col_names, row_count, default_values, conflict targets/mode/assigns, returning flag, prepare_mode and deferred err; renders only through pkg/sql QueryBuilder and Query.build(dialect) reusing column_query/error_query"
    - "Deferred first-error-wins builder: move-chain mutators consume move q, insert_note_err records the first sql.Error; to_query() is a dialect-neutral preview without gates/bind-limit while to_query_for(dialect)/build/to_sql apply DialectCaps.has_on_conflict/has_returning and max_bind_params"
    - "Typed value binding: set/set_many convert every U through sql.ToVal.to_val and push_val (row-major param order across columns); duplicate columns, row-count mismatch, empty set_many, default_values mixing and u64 > i64::MAX record deferred sql.Error.Usage"
    - "Execution over pkg/sql runners: exec/returning_one/returning_opt/returning_all fail deferred q.err before Db.dialect(), call insert_query_for with default R.columns() (push_ident validated) unless returning_star() and delegate to sql.Query runners; callers infer R via binding annotations"
    - "SQLite Memory integration test pattern: provide { std.sys.Clock.Fixed, sql.sqlite.Memory } + sql.exec_script(T.create_table_sql(.Sqlite)) + raw sql.scalar<i64> count assertions"

key-files:
  created:
    - src/sql_insert.blood
    - src/sql_insert_tests.blood
  modified: []

key-decisions:
  - "InsertQ<T> owns table/columns/row metadata/conflict/returning/prepare/err state and renders only via sql.begin/lit/push_query/push_val/push_ident/record_error plus reused column_query/error_query; deferred first-error-wins errors surface at build/to_query_for/exec (D-01, D-05, SQL-06)"
  - "set/set_many bind every value through sql.ToVal.to_val and push_val; duplicate columns, row-count mismatch, empty set_many, default_values mixing and ToVal failures record deferred sql.Error.Usage first-wins; to_query() is preview without gates/bind-limit (D-01, D-08, T-06-01, T-06-02)"
  - "insert_query_for applies DialectCaps.has_on_conflict/has_returning and max_bind_params (SQLite 32,766 / PostgreSQL 32,767) returning an errored Query preserving PrepareMode; render_insert emits RETURNING <R.columns()> via push_ident unless returning_star() (D-01, D-08, SQL-06, SQL-14, T-06-03, T-06-04)"
  - "exec/returning_one/returning_opt/returning_all fail deferred q.err before Db.dialect(), then execute to_query_for(Db.dialect()) through sql.Query runners; callers use binding annotations because Blood 0.0.24 requires all type args on generic-receiver methods (D-01, D-05, SQL-06, SQL-11)"
  - "TDD RED evidence recorded semantically for both 06-01 tasks: Blood 0.0.24 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02/03/04/05 precedent"
  - "Tracer feedback gate (auto mode active: workflow.auto_advance true) re-ran the Task 1 verify green (166 passed dev/release, lint 0) and logged tracer verified end-to-end before expanding to Task 2"
  - "Shared requirement IDs SQL-06, SQL-11, SQL-12, SQL-14 (also declared by sibling Phase 6 plans 06-02..06-06) stayed blocked by the ready-ids gate; none marked complete here"

patterns-established:
  - "linq.sql write module pattern: new file under namespace linq.sql reusing priv column_query/error_query from sql_expr/sql_select; fixtures in namespace linq tests use @derive(sql.Table, Eq, Show) with @sql.Table(name: ...) and @derive(Copy, sql.Row)"
  - "TDD evidence pattern: failing test file committed first (test(06-01)), observed load refusal recorded at .gsd/tdd-evidence/06-01/task{1,2}-red.json, then implementation committed (feat(06-01))"
  - "Bind-limit test pattern: Vec<i64> preallocated with 32767 elements + view_of() slices view[0..32766u64]/view passed to set_many to assert SQLite 32,766/32,767 boundary and PostgreSQL acceptance"

requirements-completed: [SQL-06, SQL-11, SQL-12, SQL-14]

coverage:
  - id: D1
    description: "linq.sql.insert<T>() / InsertQ<T> single-row set, default_values, returning_star, Option NULL binding and read-borrow to_query/to_query_for/build/to_sql rendering exact golden .Sqlite/.Postgres INSERT SQL with bound sql.Val params, MySQL returning gate and with_prepare preservation"
    requirement: "SQL-06"
    verification:
      - kind: unit
        ref: "src/sql_insert_tests.blood#sql write insert golden"
        status: pass
      - kind: unit
        ref: "src/sql_insert_tests.blood#sql write insert prepare mode"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 166 passed failed=0 both modes after Task 1; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "SQLite Memory real INSERT execution: returning_one decodes WUser/WDefault, returning_star().returning_one() decodes WIdRow subset, exec returns 1 changed row and raw COUNT(*) matches, deferred errors fail before Db"
    requirement: "SQL-11"
    verification:
      - kind: integration
        ref: "src/sql_insert_tests.blood#sql write tracer sqlite insert returning"
        status: pass
    human_judgment: false
  - id: D3
    description: "Multi-row InsertQ.set_many(col, [U]) renders VALUES tuples with row-major bound params, Option<str> Null positions and to_sql parity on .Sqlite/.Postgres"
    requirement: "SQL-06"
    verification:
      - kind: unit
        ref: "src/sql_insert_tests.blood#sql write insert multi row"
        status: pass
    human_judgment: false
  - id: D4
    description: "INSERT deferred error matrix (duplicate set/set_many columns, row-count mismatch, empty set_many, no columns, default_values mix, u64 > i64::MAX) with to_query().is_ok() == false; dialect bind-limit gate accepts 32,766 SQLite params, rejects 32,767 SQLite via to_query_for/build/to_sql with sql.Error.Usage and accepts 32,767 on PostgreSQL"
    requirement: "SQL-14"
    verification:
      - kind: unit
        ref: "src/sql_insert_tests.blood#sql write insert errors"
        status: pass
      - kind: unit
        ref: "src/sql_insert_tests.blood#sql write insert bind limit"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 169 passed failed=0 both modes after Task 2; ok: 0 lint findings)"
        status: pass
    human_judgment: false

duration: "4 min (279 s)"
completed: 2026-12-26
status: complete
---

# Phase 06 Plan 01: Typed InsertQ Builder, Golden SQL and SQLite Returning Summary

**Typed `linq.sql.insert<T>()` / `InsertQ<T>` builder over `pkg/sql` rendering golden `.Sqlite`/`.Postgres` single-row/default/multi-row/returning INSERT SQL with bound `sql.Val` params, deferred `Usage` edges, dialect bind-limit gate and SQLite Memory returning execution**

## Performance

- **Duration:** 4 min (279 s)
- **Started:** 2026-12-26T23:50:06Z
- **Completed:** 2026-12-26T23:54:45Z
- **Tasks:** 2/2 completed
- **Files modified:** 2 (2 created, 0 modified)

## Accomplishments

- Task 1 (tracer): created `src/sql_insert.blood` (`namespace linq.sql`) with `ConflictMode` (Copy/Eq/Show), the 13-field `InsertQ<T>` deferred builder (`table`, `cols`, `col_names`, `row_count`, `default_values`, `conflict_cols`, `conflict_names`, `conflict_mode`, `upsert_assigns`, `assign_names`, `returning`, `prepare_mode`, `err`), `insert<T>()`, move-chain `set`/`default_values`/`returning_star`/`with_prepare`, private `render_insert`/`insert_query_for` and read-borrow `to_query`/`to_query_for`/`build`/`to_sql`, plus `exec`/`returning_one`/`returning_opt`/`returning_all`; all SQL renders only through `sql.begin`/`lit`/`push_query`/`push_val`/`push_ident`/`record_error`/`finish` and `Query.build(dialect)`, reusing `column_query`/`error_query`. Created `src/sql_insert_tests.blood` with `WUser`/`WDefault`/`WCount`/`WIdRow` fixtures and `sql write insert golden`, `sql write tracer sqlite insert returning`, `sql write insert prepare mode` covering both-dialect golden SQL/params, `to_sql`/`to_query` parity, `Option<str>.None` → `Val.Null`, `default_values().returning_star()` MySQL `Usage` gate, `with_prepare` on ok/errored queries, SQLite Memory `returning_one` WUser/WDefault, `returning_star` subset WIdRow and `exec` (D-01, D-05, D-08, SQL-06, SQL-11, SQL-12, SQL-14).
- Task 2: added `InsertQ.set_many<T, U: sql.ToVal>(move q, col, values: [U])` collecting one `sql.Val` per row through `ToVal.to_val` with duplicate-column, empty-list, `default_values`-mix and row-count-mismatch deferred `Usage` guards; verified the multi-row `render_insert` loop emits `VALUES (?, ?), (?, ?)`/`($1, $2), ($3, $4)` with row-major params and Option Null positions; added `sql write insert multi row`, `sql write insert errors` and `sql write insert bind limit` covering the full deferred-`Usage` matrix plus the 32,766/32,767 SQLite vs PostgreSQL bind-limit boundary via `to_query_for`/`build`/`to_sql` (D-01, SQL-06, SQL-14, T-06-01..T-06-04).
- Tracer feedback gate: auto mode active (`workflow.auto_advance: true`) re-ran the Task 1 verify end-to-end after the GREEN commit (`blood check` ok, `blood test`/`--release` 166 passed failed=0, `blood lint` 0 findings) and logged `⚡ Tracer verified end-to-end — expanding` before Task 2.
- Full plan gate green: `blood check` → `ok: check`; `blood test` → `169 passed failed=0` (163 baseline + 6 insert tests); `blood test --release` → `169 passed failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; Task 1/Task 2/plan grep anchors exit 0; `package.blood`/`package.lock`/`blood-lint.json`/`AGENTS.md`/`docs/` unchanged; no `fn main`/`dbg`/`ffi`/`std.Unsafe`/`sql.unsafe_raw` in the new files.

## Task Commits

Each task was committed atomically (TDD RED → GREEN):

1. **Task 1 RED: Add failing sql insert golden and returning tests** - `0d281b6` (test)
2. **Task 1 GREEN: Implement typed InsertQ single-row insert, defaults and returning** - `672820f` (feat)
3. **Task 2 RED: Add failing insert multi-row, error edge and bind-limit tests** - `cc292b3` (test)
4. **Task 2 GREEN: Implement InsertQ.set_many multi-row insert and bind-limit coverage** - `b746ca7` (feat)

**Plan metadata:** commit created after this file (`docs(06-01): complete typed insert builder and sqlite returning plan`)

_Note: Both tasks are TDD (`tdd="true"`); each has a separate RED and GREEN commit and no REFACTOR commit was needed._

## TDD Gate Compliance

- Task 1 (`type="tracer" tdd="true"`, behavior-adding): RED commit `0d281b6` (`test(06-01): add failing sql insert golden and returning tests`) precedes GREEN commit `672820f` (`feat(06-01): implement typed InsertQ single-row insert, defaults and returning`).
  - **RED:** created `src/sql_insert_tests.blood` with fixtures and `sql write insert golden`/`sql write tracer sqlite insert returning`/`sql write insert prepare mode`; `blood test` exited 2 with `refused=1` — `[load] rejected unbound_name: linq.sql.insert is not bound ... at src/sql_insert_tests.blood:36:14`, `:123:30`, `:162:14` (`listed=0 picked=0 executed=0 passed=0 failed=0 skipped=0 refused=1`). Semantic assessment: intentional RED, the new test file is refused solely because `namespace linq.sql` has no `insert<T>()` entry yet; no unrelated failures.
  - **GREEN:** created `src/sql_insert.blood` with `ConflictMode`/`InsertQ<T>`/`insert`/`set`/`default_values`/`returning_star`/`with_prepare`/render/gates/`exec`/`returning_*`; `blood check` ok, `blood test` 166 passed failed=0, `blood test --release` 166 passed failed=0, `blood lint` 0 findings; Task 1 grep anchor exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/06-01/task1-red.json` (`gsd_run check tdd-red-evidence` → `INVALID_RED (invalid_record)` — Blood 0.0.24 output format unsupported, semanticAssessment recorded, matching Phase 1/02/03/04/05 precedent).
- Task 2 (`type="auto" tdd="true"`, behavior-adding): RED commit `cc292b3` (`test(06-01): add failing insert multi-row, error edge and bind-limit tests`) precedes GREEN commit `b746ca7` (`feat(06-01): implement InsertQ.set_many multi-row insert and bind-limit coverage`).
  - **RED:** appended `sql write insert multi row`, `sql write insert errors`, `sql write insert bind limit`; `blood test` exited 2 with `refused=3` — `[check] rejected dot_call: set_many` at `src/sql_insert_tests.blood:311:20`, `:246:22`, `:188:14` (`listed=0 picked=169 executed=47 passed=166 failed=0 skipped=0 refused=3`). Semantic assessment: intentional RED, all three new tests refused solely because `InsertQ` has no `set_many` method yet; 166 existing tests still pass.
  - **GREEN:** added `InsertQ.set_many` (duplicate/empty/default/mismatch/ToVal guards, row-major `Vec<sql.Val>`); `blood check` ok, `blood test` 169 passed failed=0, `blood test --release` 169 passed failed=0, `blood lint` 0 findings; Task 2 grep anchor exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/06-01/task2-red.json` (`INVALID_RED (invalid_record)`, semanticAssessment recorded).
- No REFACTOR commit needed for either task. Gate regex check: `test(06-01)` commits `0d281b6`, `cc292b3` precede `feat(06-01)` commits `672820f`, `b746ca7`.

## Files Created/Modified

- `src/sql_insert.blood` - new `namespace linq.sql` INSERT/upsert builder module: `ConflictMode`, `InsertQ<T>` (13-field deferred state), `insert<T>()`, `set`, `set_many`, `default_values`, `returning_star`, `with_prepare`, private `insert_note_err`/`render_insert`/`insert_query_for`, read-borrow `to_query`/`to_query_for`/`build`/`to_sql`, execution `exec`/`returning_one`/`returning_opt`/`returning_all` — all with `///` docs naming C# analogues and the parameter-binding/deferred-error contract
- `src/sql_insert_tests.blood` - new `namespace linq` test file: `WUser`/`WDefault`/`WCount` `@derive(sql.Table, Eq, Show)` fixtures, `WIdRow` `@derive(Copy, sql.Row)` fixture, and six tests covering golden both-dialect SQL/params, `to_query`/`to_sql` parity, Option NULL binds, MySQL returning gate, prepare mode, SQLite Memory returning/exec, multi-row row-major params, deferred Usage error matrix and 32,766/32,767 bind-limit boundaries

## Decisions Made

- `InsertQ<T>` owns table/columns/row metadata/conflict/returning/prepare/err state and renders only via `sql.begin`/`lit`/`push_query`/`push_val`/`push_ident`/`record_error` plus reused `column_query`/`error_query`; deferred first-error-wins errors surface at `build`/`to_query_for`/`exec` (D-01, D-05, SQL-06).
- `set`/`set_many` bind every value through `sql.ToVal.to_val` and `push_val`; duplicate columns, row-count mismatch, empty `set_many`, `default_values` mixing and `ToVal` failures (`u64 > i64::MAX`) record deferred `sql.Error.Usage` first-wins; `to_query()` is preview without gates/bind-limit (D-01, D-08, T-06-01, T-06-02).
- `insert_query_for` applies `DialectCaps.has_on_conflict`/`has_returning` and `max_bind_params` (SQLite 32,766 / PostgreSQL 32,767) returning an errored `sql.Query` preserving `PrepareMode`; `render_insert` emits `RETURNING <R.columns()>` via `push_ident` unless `returning_star()` (D-01, D-08, SQL-06, SQL-14, T-06-03, T-06-04).
- `exec`/`returning_one`/`returning_opt`/`returning_all` fail deferred `q.err` before `Db.dialect()`, then execute `to_query_for(Db.dialect())` through `sql.Query` runners; callers use binding annotations because Blood 0.0.24 requires all type args on generic-receiver methods (D-01, D-05, SQL-06, SQL-11).
- TDD RED evidence recorded semantically for both tasks: Blood 0.0.24 test output format is unsupported by `gsd_run check tdd-red-evidence` (`INVALID_RED invalid_record`), matching Phase 1/02/03/04/05 precedent.
- Tracer feedback gate (auto mode active: `workflow.auto_advance: true`) re-ran the Task 1 verify green (`166 passed` dev/release, lint 0) and logged tracer verified end-to-end before expanding to Task 2.
- Shared requirement IDs `SQL-06`, `SQL-11`, `SQL-12`, `SQL-14` (also declared by sibling Phase 6 plans 06-02..06-06) stayed blocked by the ready-ids gate; none marked complete here.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- **TDD RED classifier format gap (same as Phase 1/02/03/04/05):** `gsd_run check tdd-red-evidence` supports TAP/JUnit/swift-testing/unittest/go-test only; Blood 0.0.24 `blood test` output is detected as `format: unknown`, yielding `INVALID_RED (invalid_record)`. RED was validated semantically for both tasks: Task 1 exited 2 with `refused=1` naming unbound `linq.sql.insert`; Task 2 exited 2 with `refused=3` naming missing `set_many` in the three new tests. Evidence records with `semanticAssessment` are at `.gsd/tdd-evidence/06-01/task{1,2}-red.json` (ignored evidence directory).
- **Shared requirements SQL-06, SQL-11, SQL-12, SQL-14 stayed blocked by ready-ids gate:** all four are also declared by sibling plans (`06-02..06-06` without SUMMARY yet), so `requirements.ready-ids` returns `ready: []` with all four in `blocked`; `REQUIREMENTS.md` is not marked complete here, matching the Phase 2/3/4/5 shared-ID precedent.
- **Task 1 SQLite count arithmetic in plan prose:** the behavior bullet lists three WUser inserts (`created` id=1, `returning_star` row id=3, `exec` row) but says raw `SELECT COUNT(*) FROM "wusers"` returns 2. The test asserts raw count `2` after the first two rows and before the `exec` insert (which then returns 1 changed row), so both stated values are verified; no implementation change was needed.
- **Sequential execution on main:** the repo uses `branching_strategy: none`; per the orchestrator's sequential-mode dispatch on the main working tree, all four task commits were made directly on `main` (consistent with plans 01-01 through 05-06).

## Threat Flags

None — no new security-relevant surface beyond the plan's threat model. Plan mitigations implemented: T-06-01 every `set`/`set_many` value converts via `sql.ToVal.to_val` and emits through `QueryBuilder.push_val` with fixed tokens only in `lit` (golden tests assert exact `Vec<sql.Val>`); T-06-02 columns come from typed `sql.Col<U>` through `column_query` and `RETURNING <R.columns()>` passes through `push_ident` (empty `R.columns()` records `Usage`); T-06-03 `insert_query_for` rejects `param_count() > max_bind_params` preserving `PrepareMode` and `sql write insert bind limit` asserts the exact boundary; T-06-04 `err` is re-checked in `render_insert`/`exec`/`returning_*` and `has_on_conflict`/`has_returning` gates return errored `Query`; T-06-05/T-06-SC manifest, `package.lock`, `blood-lint.json` unchanged (`9 verified dependencies`), no new deps/free exec helpers.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Plan 06-01 is complete on Blood 0.0.24: `linq.sql.insert<T>()`/`InsertQ<T>` builds typed single/multi-row/default INSERTs with bound `sql.Val` params, golden `.Sqlite`/`.Postgres` SQL, deferred `Usage` edges, dialect bind-limit gates and SQLite Memory `returning_*`/`exec`, with 169 tests passing in dev and release, 0 lint findings and 9 verified dependencies.
- Ready for `06-02` (upsert `on_conflict`/`do_nothing`/`do_update` on `InsertQ`, which the inserted conflict state/render/gates already anticipate, and `DeleteQ<T>`) and sibling Phase 6 plans; shared requirements `SQL-06`, `SQL-11`, `SQL-12`, `SQL-14` remain blocked until all declaring siblings produce summaries. No blockers.

---

## Self-Check: PASSED

- Created files exist: `src/sql_insert.blood`, `src/sql_insert_tests.blood`.
- Commits exist and are ancestors of HEAD: `0d281b6`, `672820f`, `cc292b3`, `b746ca7`.
- Frontmatter reconciliation: `plan_head_before` `a9ee4f86a4c4baa2f1931061a1574b2e31107e12` → `plan_head_after` `b746ca75866936057e2389e5cdc76d4f43e59ce0` count 4 = `commits: 4` (`actuals.tasks: 2`, `actuals.tokens: 7335` = 29341 diff chars / 4).
- Plan verification commands pass: `blood check` → `ok: check`; `blood test` → `169 passed failed=0`; `blood test --release` → `169 passed failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; plan anchor greps exit 0; `package.blood`/`package.lock`/`blood-lint.json`/`AGENTS.md`/`docs/` unchanged; no `fn main`/`dbg`/`ffi`/`std.Unsafe`/`sql.unsafe_raw` in the new files.
- TDD gate: `test(06-01)` commits `0d281b6`, `cc292b3` precede `feat(06-01)` commits `672820f`, `b746ca7`; no `refactor(06-01)` needed.
- Coverage block classification complete (D1–D4 all `human_judgment: false` with passing automated verification).

---
*Phase: 06-sql-writes-execution-transactions*
*Completed: 2026-12-26*
