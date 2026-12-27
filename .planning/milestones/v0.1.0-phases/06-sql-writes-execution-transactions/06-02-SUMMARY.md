---
phase: 06-sql-writes-execution-transactions
plan: 02
subsystem: "linq Form S writes: InsertQ upsert on_conflict/do_nothing/do_update and typed DeleteQ builder with mandatory WHERE guard, returning and dialect gates"
tags: [blood-0.0.24, linq, sql-writes, linq-sql, upsert, on_conflict, do_nothing, do_update, DeleteQ, delete, where-guard, returning, bind-limit, sqlite-memory, tdd]

requires:
  - phase: 06-sql-writes-execution-transactions
    provides: "06-01 InsertQ<T> deferred builder, ConflictMode, conflict fields in render_insert/insert_query_for, column_query/error_query reuse and golden/SQLite test infrastructure"
  - phase: 05-typed-sql-builder-core
    provides: "SelectQ/predicate/Expr layer (linq.sql.eq/gt/in_list, ColumnRef/Operand), sql.QueryBuilder/Query.build(dialect), DialectCaps gates and 163-test baseline"
provides:
  - "src/sql_insert.blood (namespace linq.sql): InsertQ.on_conflict<T, U>, do_nothing<T>, do_update<T, U: sql.ToVal> with duplicate-target/duplicate-assignment/target-required/mode-mix deferred Usage guards reusing ON CONFLICT rendering and has_on_conflict gate"
  - "src/sql_insert_tests.blood (namespace linq): sql write upsert golden (both-dialect golden SQL/params, repeated do_update, multi-target do_nothing returning_star, MySQL gate, error matrix) and sql write upsert sqlite roundtrip (SQLite Memory DO NOTHING None + count, DO UPDATE returning updated row with kept id)"
  - "src/sql_delete.blood (namespace linq.sql): DeleteQ<T> six-field deferred builder, delete<T>(), where/where_if/where_eq/allow_unbounded/returning_star/with_prepare, to_query/to_query_for/build/to_sql, exec/returning_one/returning_opt/returning_all"
  - "src/sql_delete_tests.blood (namespace linq): DUser fixture and sql write delete golden, guards and errors, bind limit and prepare, sqlite returning tests"
  - "Mandatory DELETE WHERE guard: empty/blank/errored predicates record deferred sql.Error; no WHERE without allow_unbounded() fails sql.Error.Usage at to_query/build/exec; Option.None where_eq renders IS NULL"
affects: [06-03, 06-04, 06-05, 06-06, phase-6]

actuals:
  tokens: 8605
  tasks: 2
  commits: 4
  plan_head_before: 2ef8f8d0dd2deee3478c31f5c6cabed20551fa4e
  plan_head_after: aea2d9e6f3bf7852053181e3b6409aa21ad6246b

tech-stack:
  added: []
  patterns:
    - "Upsert chaining on InsertQ: on_conflict(col) appends typed target columns in call order; do_nothing/do_update require >=1 target and forbid mixing; repeatable do_update binds each value through sql.ToVal.to_val + push_val with duplicate-assignment rejection"
    - "DeleteQ<T> own sql.Query-based builder: wheres Vec<sql.Query>, unbounded/returning flags, prepare_mode and deferred err (first error wins); render_delete uses sql.begin/where_all/push_query/push_ident and reuses query_deferred_error/error_query from sql_select.blood"
    - "Predicate hardening for destructive DML: DeleteQ.where rejects empty/blank (is_empty or zero-param trimmed .Sqlite build) and preserves errored predicates; where_if(false, ok) drops only ok predicates; render_delete refuses no-WHERE unless explicit allow_unbounded()"
    - "Dialect gates for DELETE: delete_query_for applies DialectCaps.has_returning and max_bind_params (SQLite 32,766 / PostgreSQL 32,767) returning an errored Query preserving PrepareMode; to_query() is structural-guard preview only; exec/returning_* fail deferred q.err before Db.dialect() and delegate to sql.Query runners"
    - "Golden SQL + SQLite Memory test pairing for writes: exact .Sqlite/.Postgres SQL and Vec<sql.Val> params plus real in-memory SQLite DO NOTHING/DO UPDATE/RETURNING/exec behavior"

key-files:
  created:
    - src/sql_delete.blood
    - src/sql_delete_tests.blood
  modified:
    - src/sql_insert.blood
    - src/sql_insert_tests.blood

key-decisions:
  - "Upsert surface reuses the existing 06-01 conflict rendering and has_on_conflict gate unchanged: on_conflict appends typed columns via column_query with exact-duplicate deferred Usage, do_nothing requires a target and rejects DoUpdate, do_update requires a target, rejects DoNothing, rejects duplicate assignment columns and binds values via sql.ToVal.to_val + push_val (D-04, SQL-09, SQL-12)"
  - "DeleteQ<T> is an own six-field sql.Query builder (table, wheres, unbounded, returning, prepare_mode, err); where rejects empty/blank predicates and preserves errored predicate errors through query_deferred_error, where_if(false, ok) drops while errored predicates survive, and where_eq delegates to linq.sql.eq so Option.None renders IS NULL (D-03, SQL-08)"
  - "render_delete records deferred sql.Error.Usage for zero WHERE predicates unless allow_unbounded() (including an empty where_all result); delete_query_for gates has_returning and max_bind_params with errored Query preserving PrepareMode, to_query() applies only the structural guard, and execution methods fail deferred q.err before Db.dialect() then delegate to sql.Query exec/returning_* (D-03, SQL-08, SQL-14, T-06-07..T-06-10)"
  - "Upsert roundtrip count assertion deviates minimally from the plan prose by building the count query and running raw pkg/sql sql.scalar<i64>(s, p)? because SelectQ.scalar/query_* execution helpers are delivered in plan 06-04; no production API was added (Rule 3 deviation)"
  - "TDD RED evidence recorded semantically for both 06-02 tasks: Blood 0.0.24 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02/03/04/05 and 06-01 precedent"
  - "Shared requirement IDs SQL-08, SQL-09, SQL-12, SQL-14 (also declared by sibling Phase 6 plans 06-03..06-06) stayed blocked by the ready-ids gate; none marked complete here"

patterns-established:
  - "Upsert DSL chain: insert<T>().set(...).on_conflict(col)...do_nothing()/do_update(col, value)...returning_*(); repeated target columns and assignments preserve call order; errors stay deferred first-wins"
  - "Delete builder chain: delete<T>().where(...)/where_if(cond, ...)/where_eq(col, value)...allow_unbounded()...returning_star()/with_prepare(mode); no-WHERE guard enforced at render so to_query preview and execution agree"
  - "Destructive predicate safety: reject empty/blank predicates at mutator time and preserve errored predicates instead of dropping them (mirroring but stricter than SelectQ.where)"

requirements-completed: [SQL-08, SQL-09, SQL-12, SQL-14]

coverage:
  - id: D1
    description: "InsertQ upsert surface (on_conflict/do_nothing/do_update) rendering ON CONFLICT (...) DO NOTHING / DO UPDATE SET ... with bound sql.Val params, repeated assignments, multi-target returning_star, MySQL has_on_conflict gate and deferred Usage error matrix"
    requirement: "SQL-09"
    verification:
      - kind: unit
        ref: "src/sql_insert_tests.blood#sql write upsert golden"
        status: pass
      - kind: integration
        ref: "src/sql_insert_tests.blood#sql write upsert sqlite roundtrip"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 171 passed failed=0 both modes after Task 1; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "DeleteQ<T> builder: golden .Sqlite/.Postgres DELETE SQL/params, Option-aware where_eq IS NULL, multi-where AND parentheses, mandatory WHERE guard and allow_unbounded, blank/empty predicate rejection, where_if semantics, bind-limit/prepare modes and SQLite Memory returning_all/exec/returning_opt None"
    requirement: "SQL-08"
    verification:
      - kind: unit
        ref: "src/sql_delete_tests.blood#sql write delete golden"
        status: pass
      - kind: unit
        ref: "src/sql_delete_tests.blood#sql write delete guards and errors"
        status: pass
      - kind: unit
        ref: "src/sql_delete_tests.blood#sql write delete bind limit and prepare"
        status: pass
      - kind: integration
        ref: "src/sql_delete_tests.blood#sql write delete sqlite returning"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 175 passed failed=0 both modes after Task 2; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Full package gate stays green: blood check ok, 175 tests passed in dev and release, blood lint 0 findings, 9 verified dependencies, package.blood/package.lock/blood-lint.json/AGENTS.md/docs unchanged, no main/dbg/ffi/std.Unsafe or free exec/query/scalar helpers in linq.sql"
    requirement: "SQL-14"
    verification:
      - kind: other
        ref: "blood check; blood test (175 passed failed=0); blood test --release (175 passed failed=0); blood lint (ok: 0 lint findings); blood pkg lock --offline (pkg: 9 verified dependencies)"
        status: pass
    human_judgment: false

duration: "3 min (208 s)"
completed: 2026-12-27
status: complete
---

# Phase 06 Plan 02: InsertQ Upsert and DeleteQ Builder Summary

**Typed upsert `on_conflict`/`do_nothing`/`do_update` on `InsertQ` with `has_on_conflict` gate plus a full typed `DeleteQ<T>` builder with mandatory WHERE guard, Option-aware predicates, returning and bind-limit gates, golden SQL on both dialects and SQLite Memory roundtrips**

## Performance

- **Duration:** 3 min (208 s)
- **Started:** 2026-12-26T23:59:11Z
- **Completed:** 2026-12-27T00:02:39Z
- **Tasks:** 2/2 completed
- **Files modified:** 4 (2 created, 2 modified)

## Accomplishments

- Task 1: added `pub fn InsertQ.on_conflict<T, U>`, `do_nothing<T>`, `do_update<T, U: sql.ToVal>` to `src/sql_insert.blood` with duplicate conflict-target/assignment rejection (`sql.Error.Usage`), required conflict target, and `do_nothing`/`do_update` mutual exclusion; all errors are deferred first-error-wins and values bind through `sql.ToVal.to_val`/`push_val`; the existing 06-01 conflict rendering (`ON CONFLICT ("col", ...) DO NOTHING` / `DO UPDATE SET "age" = ?`) and `has_on_conflict` gate in `insert_query_for` were reused unchanged. Added `sql write upsert golden` (exact `.Sqlite`/`.Postgres` golden SQL/params, repeated `do_update` adding `, "bio" = ?` with `Text("x")`, multi-target `do_nothing().returning_star()`, MySQL `Usage` gate with PostgreSQL `Ok`, and the full deferred-`Usage` error matrix) and `sql write upsert sqlite roundtrip` (SQLite Memory seed, `DO NOTHING` returns `Option.None` and count stays 1, `DO UPDATE` returns the updated row with `age == 35` and `id == 1` kept) in `src/sql_insert_tests.blood` (D-04, SQL-09, SQL-12, SQL-14).
- Task 2: created `src/sql_delete.blood` (`namespace linq.sql`) with the six-field `DeleteQ<T>` deferred builder (`table`, `wheres`, `unbounded`, `returning`, `prepare_mode`, `err`), `delete<T>()`, move-chain `where` (rejects empty/blank predicates, preserves errored predicate errors, rejects zero-param blank SQLite builds), `where_if` (true -> `where`, false drops ok / preserves errored), `where_eq` (delegates to `linq.sql.eq`: `Option.None` -> `IS NULL`), `allow_unbounded`, `returning_star`, `with_prepare`, private `render_delete`/`delete_query_for`, read-borrow `to_query`/`to_query_for`/`build`/`to_sql`, and execution `exec`/`returning_one`/`returning_opt`/`returning_all`; no-WHERE renders deferred `Usage` unless `allow_unbounded()`, `has_returning` and `max_bind_params` gates return errored Queries preserving `PrepareMode`, and all SQL is assembled through `sql.begin`/`lit`/`push_query`/`push_ident`/`where_all`/`record_error` reusing namespace-private `query_deferred_error`/`error_query`. Created `src/sql_delete_tests.blood` (`namespace linq`) with `DUser` and `sql write delete golden`, `sql write delete guards and errors`, `sql write delete bind limit and prepare`, `sql write delete sqlite returning` (D-03, SQL-08, SQL-12, SQL-14).
- Full plan gate green: `blood check` → `ok: check`; `blood test` → `175 passed failed=0` (169 after 06-01 + 2 upsert + 4 delete tests); `blood test --release` → `175 passed failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; Task 1/Task 2/plan anchors exit 0; `package.blood`/`package.lock`/`blood-lint.json`/`AGENTS.md`/`docs/` unchanged; no `fn main`/`dbg`/`ffi`/`std.Unsafe`/`sql.unsafe_raw` in non-test src and no `sql.pg`/`sql.sqlite` in non-test src; no free `exec`/`query_*`/`scalar*` in `linq.sql`.

## Task Commits

Each task was committed atomically (TDD RED → GREEN):

1. **Task 1 RED: Add failing upsert golden and sqlite roundtrip tests** - `21f1402` (test)
2. **Task 1 GREEN: Implement InsertQ upsert conflict targets, do nothing and do update** - `859eb86` (feat)
3. **Task 2 RED: Add failing delete golden, guard, bind limit and sqlite returning tests** - `8a40639` (test)
4. **Task 2 GREEN: Implement typed DeleteQ builder with mandatory WHERE guard and returning** - `aea2d9e` (feat)

**Plan metadata:** commit created after this file (`docs(06-02): complete upsert and delete builder plan`)

_Note: Both tasks are TDD (`tdd="true"`); each has a separate RED and GREEN commit and no REFACTOR commit was needed._

## TDD Gate Compliance

- Task 1 (`type="auto" tdd="true"`, behavior-adding): RED commit `21f1402` (`test(06-02): add failing upsert golden and sqlite roundtrip tests`) precedes GREEN commit `859eb86` (`feat(06-02): implement InsertQ upsert conflict targets, do nothing and do update`).
  - **RED:** appended `sql write upsert golden` and `sql write upsert sqlite roundtrip` to `src/sql_insert_tests.blood`; `blood test` exited 2 with `refused=2` — `[check] rejected dot_call: on_conflict` at `src/sql_insert_tests.blood:336:14` and `:510:35` (`listed=0 picked=171 executed=50 passed=169 failed=0 skipped=0 refused=2`). Semantic assessment: intentional RED, both new tests are refused solely because `InsertQ` has no `on_conflict`/`do_nothing`/`do_update` methods yet; the 169 existing tests still pass.
  - **GREEN:** added the three upsert mutators to `src/sql_insert.blood`; `blood check` ok, `blood test` 171 passed failed=0, `blood test --release` 171 passed failed=0, `blood lint` 0 findings; Task 1 grep anchor exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/06-02/task1-red.json` (`gsd_run check tdd-red-evidence` → `INVALID_RED (invalid_record)` — Blood 0.0.24 output format unsupported, semanticAssessment recorded, matching Phase 1/02/03/04/05 and 06-01 precedent).
- Task 2 (`type="auto" tdd="true"`, behavior-adding): RED commit `8a40639` (`test(06-02): add failing delete golden, guard, bind limit and sqlite returning tests`) precedes GREEN commit `aea2d9e` (`feat(06-02): implement typed DeleteQ builder with mandatory WHERE guard and returning`).
  - **RED:** created `src/sql_delete_tests.blood` with `DUser` and four tests; `blood test` exited 2 with `refused=1` — `[load] rejected unbound_name: linq.sql.delete is not bound ... at src/sql_delete_tests.blood:14:14, :74:19, :128:20, :184:35` (`listed=0 picked=0 executed=0 passed=0 failed=0 skipped=0 refused=1`). Semantic assessment: intentional RED, the new file is refused solely because `namespace linq.sql` has no `delete<T>()` entry yet; no unrelated failures.
  - **GREEN:** created `src/sql_delete.blood` with the full `DeleteQ<T>` surface; `blood check` ok, `blood test` 175 passed failed=0, `blood test --release` 175 passed failed=0, `blood lint` 0 findings; Task 2 grep anchor exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/06-02/task2-red.json` (`INVALID_RED (invalid_record)`, semanticAssessment recorded).
- No REFACTOR commit needed for either task. Gate regex check: `test(06-02)` commits `21f1402`, `8a40639` precede `feat(06-02)` commits `859eb86`, `aea2d9e`.

## Files Created/Modified

- `src/sql_delete.blood` - new `namespace linq.sql` DELETE builder module: `DeleteQ<T>` six-field deferred state, `delete<T>()`, private `delete_note_err`/`render_delete`/`delete_query_for`, move-chain `where`/`where_if`/`where_eq`/`allow_unbounded`/`returning_star`/`with_prepare`, read-borrow `to_query`/`to_query_for`/`build`/`to_sql`, execution `exec`/`returning_one`/`returning_opt`/`returning_all`, all with `///` docs naming C# analogues and mandatory-WHERE/v1 limitations
- `src/sql_delete_tests.blood` - new `namespace linq` test file: `DUser` `@derive(sql.Table, Eq, Show)` fixture (table `wusers`) and four tests covering golden both-dialect SQL/params, Option-aware `where_eq`, where guards/errors, 32,766/32,767 bind-limit boundary + prepare mode preservation, and SQLite Memory `returning_all`/`exec`/`returning_opt`/unbounded error
- `src/sql_insert.blood` - added `on_conflict`, `do_nothing`, `do_update` upsert mutators with `///` docs naming C# upsert analogue and v1 limitations (no `excluded`, conflict WHERE/partial-index filter, multi-row chunking); existing `render_insert` conflict rendering and `insert_query_for` `has_on_conflict` gate reused unchanged
- `src/sql_insert_tests.blood` - appended `sql write upsert golden` and `sql write upsert sqlite roundtrip` upsert tests

## Decisions Made

- Upsert surface reuses the existing 06-01 conflict rendering and `has_on_conflict` gate unchanged: `on_conflict` appends typed columns via `column_query` with exact-duplicate deferred `Usage`, `do_nothing` requires a target and rejects `DoUpdate`, `do_update` requires a target, rejects `DoNothing`, rejects duplicate assignment columns and binds values via `sql.ToVal.to_val` + `push_val` (D-04, SQL-09, SQL-12).
- `DeleteQ<T>` is an own six-field `sql.Query` builder (`table`, `wheres`, `unbounded`, `returning`, `prepare_mode`, `err`); `where` rejects empty/blank predicates and preserves errored predicate errors through `query_deferred_error`, `where_if(false, ok)` drops while errored predicates survive, and `where_eq` delegates to `linq.sql.eq` so `Option.None` renders `IS NULL` (D-03, SQL-08).
- `render_delete` records deferred `sql.Error.Usage` for zero WHERE predicates unless `allow_unbounded()` (including an empty `where_all` result); `delete_query_for` gates `has_returning` and `max_bind_params` with errored Query preserving `PrepareMode`; `to_query()` applies only the structural guard; execution methods fail deferred `q.err` before `Db.dialect()` then delegate to `sql.Query` `exec`/`returning_*` (D-03, SQL-08, SQL-14, T-06-07..T-06-10).
- Upsert roundtrip count assertion deviates minimally from plan prose by building the count query and running raw pkg/sql `sql.scalar<i64>(s, p)?` because `SelectQ.scalar`/`query_*` execution helpers are delivered in plan 06-04; no production API was added (Rule 3 deviation).
- TDD RED evidence recorded semantically for both 06-02 tasks: Blood 0.0.24 test output format is unsupported by `gsd_run check tdd-red-evidence` (`INVALID_RED invalid_record`), matching Phase 1/02/03/04/05 and 06-01 precedent.
- Shared requirement IDs `SQL-08`, `SQL-09`, `SQL-12`, `SQL-14` (also declared by sibling Phase 6 plans 06-03..06-06) stayed blocked by the ready-ids gate; none marked complete here.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Adapted upsert SQLite count assertion to existing API**
- **Found during:** Task 1 (`sql write upsert sqlite roundtrip`)
- **Issue:** The plan's behavior bullet asserted the post-`DO NOTHING` count via `linq.sql.from<WUser>().where(...).count().scalar<i64>`, but `SelectQ.scalar` (and the other `SelectQ` execution helpers) are introduced by plan `06-04` and do not exist in the repo at plan `06-02`.
- **Fix:** Built the count query with the existing builder (`let (cs, cp) = cq.build(.Sqlite)?`) and executed it through pkg/sql `let cnt: i64 = sql.scalar<i64>(cs, cp)?`, the same pattern used by `src/sql_sqlite_tests.blood`; the count assertion (`1`) is unchanged and no production API was added.
- **Files modified:** `src/sql_insert_tests.blood`
- **Verification:** `blood check` ok; `blood test`/`--release` 171 passed after Task 1 and 175 passed after Task 2; SQLite Memory roundtrip test passes.
- **Committed in:** `21f1402` (Task 1 RED test commit)

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Test-only adaptation to the current phase's API surface; intended behavior fully verified. No production scope creep.

## Issues Encountered

- **TDD RED classifier format gap (same as Phase 1/02/03/04/05 and 06-01):** `gsd_run check tdd-red-evidence` supports TAP/JUnit/swift-testing/unittest/go-test only; Blood 0.0.24 `blood test` output is detected as `format: unknown`, yielding `INVALID_RED (invalid_record)`. RED was validated semantically for both tasks: Task 1 exited 2 with `refused=2` naming missing `on_conflict`; Task 2 exited 2 with `refused=1` naming unbound `linq.sql.delete`. Evidence records with `semanticAssessment` are at `.gsd/tdd-evidence/06-02/task{1,2}-red.json` (ignored evidence directory).
- **Shared requirements SQL-08, SQL-09, SQL-12, SQL-14 stayed blocked by ready-ids gate:** all four are also declared by sibling plans (`06-03..06-06` without SUMMARY yet), so `requirements.ready-ids` expected to keep them blocked; `REQUIREMENTS.md` is not marked complete here, matching the Phase 2/3/4/5 and 06-01 shared-ID precedent.
- **Sequential execution on main:** the repo uses `branching_strategy: none`; per the orchestrator's sequential-mode dispatch on the main working tree, all four task commits were made directly on `main` (consistent with plans 01-01 through 06-01).

## Threat Flags

None — no new security-relevant surface beyond the plan's threat model. Plan mitigations implemented: T-06-06 conflict targets/assignment columns come from typed `sql.Col<U>` via `column_query`/`push_query`, values bind via `ToVal.to_val`/`push_val`, duplicates and missing targets record deferred `Usage`, and `insert_query_for` keeps the `has_on_conflict` gate; T-06-07 `render_delete` records `Usage` for missing/empty WHERE unless `allow_unbounded()`, and `DeleteQ.where` rejects empty/blank predicates while preserving errored ones; T-06-08 `where_eq` delegates to `linq.sql.eq` rendering `IS NULL` (never `= NULL`); T-06-09 `delete_query_for`/`insert_query_for` reject `param_count() > max_bind_params` preserving `PrepareMode` with 32,766/32,767 boundary tests; T-06-10 `has_returning` gate on MySQL and `to_query()` structural-preview separation asserted; T-06-SC manifest, `package.lock` and `blood-lint.json` unchanged (`9 verified dependencies`), no new deps or free `exec`/`query_*`/`scalar*` helpers.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Plan 06-02 is complete on Blood 0.0.24: `linq.sql.insert<T>()` now supports typed upsert via `on_conflict`/`do_nothing`/`do_update` with golden `.Sqlite`/`.Postgres` SQL, MySQL capability gate and SQLite Memory roundtrips; `linq.sql.delete<T>()`/`DeleteQ<T>` builds guarded typed DELETE statements with Option-aware predicates, `allow_unbounded`, `returning*`, `with_prepare`, bind-limit gate and SQLite Memory returning/exec.
- 175 tests pass in dev and release, `blood lint` reports 0 findings, `blood pkg lock --offline` reports 9 verified dependencies. Ready for `06-03` (`UpdateQ<T>` over `sql.Update`), `06-04` (`SelectQ` execution helpers) and sibling Phase 6 plans; shared requirements `SQL-08`, `SQL-09`, `SQL-12`, `SQL-14` remain blocked until all declaring siblings produce summaries. No blockers.

---

## Self-Check: PASSED

- Created files exist: `src/sql_delete.blood`, `src/sql_delete_tests.blood`; modified files exist: `src/sql_insert.blood`, `src/sql_insert_tests.blood`.
- Commits exist and are ancestors of HEAD: `21f1402`, `859eb86`, `8a40639`, `aea2d9e`.
- Frontmatter reconciliation: `plan_head_before` `2ef8f8d0dd2deee3478c31f5c6cabed20551fa4e` → `plan_head_after` `aea2d9e6f3bf7852053181e3b6409aa21ad6246b` count 4 = `commits: 4` (`actuals.tasks: 2`, `actuals.tokens: 8605` = 34423 diff chars / 4).
- Plan verification commands pass: `blood check` → `ok: check`; `blood test` → `175 passed failed=0`; `blood test --release` → `175 passed failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; plan anchor greps exit 0; `package.blood`/`package.lock`/`blood-lint.json`/`AGENTS.md`/`docs/` unchanged; no `fn main`/`dbg`/`ffi`/`std.Unsafe`/`sql.unsafe_raw` or `sql.pg`/`sql.sqlite` in non-test src; no free `exec`/`query_*`/`scalar*` in `linq.sql`.
- TDD gate: `test(06-02)` commits `21f1402`, `8a40639` precede `feat(06-02)` commits `859eb86`, `aea2d9e`; no `refactor(06-02)` needed.
- Coverage block classification complete (D1–D3 all `human_judgment: false` with passing automated verification).

---
*Phase: 06-sql-writes-execution-transactions*
*Completed: 2026-12-27*
