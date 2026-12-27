---
phase: 05-typed-sql-builder-core
plan: 03
subsystem: "linq typed SQL builder: SelectQ aliases, projections, ordering, pagination, count and render gates"
tags: [blood-0.0.24, linq, sql-builder, linq-sql, SelectQ, from_as, select_as, distinct, where_if, order_by, limit, offset, count, bind-limit, tdd]

requires:
  - phase: 05-typed-sql-builder-core
    provides: "05-01: namespace linq.sql typed @derive(sql.Table) fixtures, ColumnRef<T>/Operand<T> traits, column_query and SelectQ<T> deferred builder with read-borrow to_query/build/to_sql and eq/and/gt predicates"
provides:
  - "src/sql_select.blood (namespace linq.sql): from_as<T>(alias), SelectQ.select_as/select_query/distinct/where_if and SELECT DISTINCT rendering"
  - "src/sql_select.blood (namespace linq.sql): SelectQ.order_by plus asc/desc/order ordering helpers rendered with explicit NULLS placement"
  - "src/sql_select.blood (namespace linq.sql): SelectQ.limit/offset/first bound parameters with dialect offset-only rendering and portable to_query sentinel"
  - "src/sql_select.blood (namespace linq.sql): SelectQ.count<T>() portable COUNT(*) AS \"count\" helper clearing distinct/order/limit/offset"
  - "src/sql_select.blood (namespace linq.sql): SelectQ.with_prepare, to_query_for and build(dialect) bind-limit gate via dialect.caps().max_bind_params"
  - "src/sql_select_tests.blood: ten golden/edge tests covering model handles/aliases, identifier validation, projections/distinct, where_if, ordering/nulls, limit/offset/first, offset-only dialects, count helper, prepare/to_query_for and bind-limit/malicious input"
affects: [05-04, 05-05, 05-06, phase-5, phase-6]

actuals:
  tokens: 7890
  tasks: 2
  commits: 4
  plan_head_before: 8e3b7d3db25e5629e0dce1b8a1bdaba9bf6e39bf
  plan_head_after: 6135f46621ed4014515c6662a6a859f25336cddc

tech-stack:
  added: []
  patterns:
    - "Alias/projection builders: from_as builds FROM T.table() AS push_ident(alias) with default T.cols_as(alias); select_as writes ColumnRef + AS push_ident(alias); select_query splices trusted sql.Query projections; first explicit projection replaces default T.cols(), later calls append"
    - "where_if(cond, pred): true appends non-empty pred; false omits ok pred but preserves errored pred; where ignores only empty ok queries; errored select_query/where preds bubble at build as deferred Usage"
    - "Ordering render: orders is Vec<sql.Query> joined by sql.order_by(q.orders) in render_full after body and before limit/offset; asc/desc default NULLS LAST and order emits explicit dir+nulls through pkg/sql; empty order items emit no ORDER BY"
    - "Pagination: limit/offset bind u64 via push_to_val (deferred Usage above i64::MAX); first overrides limit to 1; push_limit_offset renders SQLite LIMIT -1 OFFSET ?, Postgres OFFSET $n and neutral to_query LIMIT ? OFFSET ? with i64::MAX sentinel"
    - "count() destructures SelectQ, records deferred Usage for compound first_arm, projects COUNT(*) AS push_ident(\"count\"), preserves from/wheres and clears distinct/orders/limit/offset/first_arm/rest; with_prepare propagates through to_query/to_query_for/build; build gates params.len() > dialect.caps().max_bind_params"
    - "TDD evidence pattern: failing tests committed first (test(05-03), observed load refusal recorded at .gsd/tdd-evidence/05-03/task{1,2}-red.json), then implementation committed (feat(05-03))"

key-files:
  created: []
  modified:
    - src/sql_select.blood
    - src/sql_select_tests.blood

key-decisions:
  - "from_as<T>(alias) builds FROM T.table() AS push_ident(alias) and defaults projections to T.cols_as(alias); aliases flow through push_ident/T.cols_as so pkg/sql validates and quotes them at build with deferred sql.Error.Usage for invalid aliases (D-01, SQL-01)"
  - "select_as/select_query push projections; the first explicit projection replaces default T.cols() and later calls append; distinct sets distinct_flag and render_body emits SELECT DISTINCT (D-02, D-04, SQL-03)"
  - "where_if(true, pred) appends non-empty pred, where_if(false, ok pred) omits, and where_if(false, errored pred) preserves the deferred error so predicates are never silently lost; where keeps ignoring only empty ok queries (D-03, D-09)"
  - "order_by appends items rendered by sql.order_by between body and limit/offset; asc/desc default NULLS LAST and order passes explicit sql.Dir/sql.Nulls; empty ordering items emit no ORDER BY (D-04, SQL-03)"
  - "limit/offset bind u64 through push_to_val (deferred Usage above i64::MAX); first sets/overrides LIMIT 1; offset-only renders SQLite LIMIT -1 OFFSET ?, Postgres OFFSET $n, and neutral to_query LIMIT ? OFFSET ? with i64::MAX sentinel; to_query_for(dialect) renders dialect-native with prepare mode (D-04, D-08, SQL-03, SQL-10)"
  - "count() returns SelectQ<u64> projecting COUNT(*) AS \"count\" via push_ident(\"count\"), clearing distinct/orders/limit/offset and first_arm/rest while preserving from/joins/wheres/groups/havings/ctes/prepare_mode/err; compound first_arm records deferred Usage (D-02, D-04, D-08, SQL-03)"
  - "with_prepare(mode) propagates through to_query/to_query_for/build; build enforces params.len() <= dialect.caps().max_bind_params (SQLite 32,766 / PostgreSQL 32,767) with sql.Error.Usage (D-08, SQL-10)"
  - "TDD RED evidence recorded semantically for both 05-03 tasks: Blood 0.0.24 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02/03/04 and 05-01/05-02 precedent"
  - "Shared requirement IDs SQL-01, SQL-03, SQL-10 (also declared by sibling Phase 5 plans) stayed blocked by the ready-ids gate; none marked complete here"

patterns-established:
  - "SelectQ conditional predicate pattern: where_if preserves errored predicates when skipped; empty ok predicates are omitted without rendering WHERE"
  - "Dialect-native query handoff: to_query() stays dialect-neutral portable with i64::MAX offset sentinel while to_query_for(dialect) renders dialect-specific offset-only form and preserves with_prepare mode for Phase 6 execution"
  - "Bind-limit gate in build: render via render_full(Some(dialect)), build the Query(dialect)?, then compare params.len() with dialect.caps().max_bind_params"

requirements-completed: [SQL-01, SQL-03, SQL-10]

coverage:
  - id: D1
    description: "Typed model handles/aliases and projections: from_as alias-qualified defaults, select_as/select_query, distinct rendering and identifier validation delegated to pkg/sql push_ident/T.cols_as with deferred Usage"
    requirement: "SQL-01"
    verification:
      - kind: unit
        ref: "src/sql_select_tests.blood#sql model table handles and aliases"
        status: pass
      - kind: unit
        ref: "src/sql_select_tests.blood#sql model identifier validation"
        status: pass
      - kind: unit
        ref: "src/sql_select_tests.blood#sql select projections and distinct"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 142 passed failed=0 both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Conditional predicates and deferred errors: where ignores empty ok predicates and preserves errored predicates; where_if true/false semantics preserve errored predicates when false and omit ok predicates without WHERE"
    requirement: "SQL-03"
    verification:
      - kind: unit
        ref: "src/sql_select_tests.blood#sql select where_if and deferred errors"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (142 passed failed=0 both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Ordering with explicit NULLS placement: order_by/asc/desc/order rendered through sql.order_by with multi-item join, alias-qualified column support and empty-item omission for both dialects"
    requirement: "SQL-03"
    verification:
      - kind: unit
        ref: "src/sql_select_tests.blood#sql select ordering nulls"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (142 passed failed=0 both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Pagination and portable count: limit/offset/first bound params and u64 bounds, dialect offset-only SQL and neutral sentinel to_query, and count() projecting COUNT(*) AS \"count\" while clearing distinct/order/limit/offset"
    requirement: "SQL-03"
    verification:
      - kind: unit
        ref: "src/sql_select_tests.blood#sql select limit offset and first"
        status: pass
      - kind: unit
        ref: "src/sql_select_tests.blood#sql select offset only dialects"
        status: pass
      - kind: unit
        ref: "src/sql_select_tests.blood#sql select count helper"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (142 passed failed=0 both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Render contracts: with_prepare propagation through to_query/to_query_for/build, to_query_for dialect parity, dialect max_bind_params gate (32,766/32,767 boundary) and malicious value parameterization"
    requirement: "SQL-10"
    verification:
      - kind: unit
        ref: "src/sql_select_tests.blood#sql render prepare mode and to_query_for"
        status: pass
      - kind: unit
        ref: "src/sql_select_tests.blood#sql render bind limit and malicious input"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint && blood pkg lock --offline (ok: check; 142 passed failed=0 both modes; ok: 0 lint findings; pkg: 9 verified dependencies)"
        status: pass
    human_judgment: false

duration: "3 min (225 s)"
completed: 2026-12-26
status: complete
---

# Phase 05 Plan 03: SelectQ Projections, Ordering, Pagination, Count and Render Gates Summary

**Typed `linq.sql` SELECT builder gains alias/identifier-validated `from_as`/`select_as`/`select_query` projections, `distinct`, error-preserving `where_if`, explicit NULLS ordering, bound `limit`/`offset`/`first` with dialect offset-only forms, portable `count()`, `to_query_for`/`with_prepare` and a build-time bind-limit gate**

## Performance

- **Duration:** 3 min (225 s)
- **Started:** 2026-12-26T21:48:40Z
- **Completed:** 2026-12-26T21:52:25Z
- **Tasks:** 2/2 completed
- **Files modified:** 2 (0 created, 2 modified)

## Accomplishments

- Task 1 (TDD RED→GREEN): extended `src/sql_select.blood` (`namespace linq.sql`) with `from_as<T>(alias)` (`FROM T.table() AS push_ident(alias)` with default `T.cols_as(alias)`), `SelectQ.select_as`, `SelectQ.select_query`, `SelectQ.distinct`, `SelectQ.where_if` and `SELECT DISTINCT` rendering in `render_body`; extended `src/sql_select_tests.blood` with four tests `sql model table handles and aliases`, `sql model identifier validation`, `sql select projections and distinct`, `sql select where_if and deferred errors` covering model handles, valid `U_1`/128-byte aliases, invalid alias deferred `sql.Error.Usage` for `from_as`/`select_as`/`col_as`, explicit projection replacement/append, raw `select_query`, `SELECT DISTINCT`, empty/errored predicates and `and`-combined WHERE with both-dialect golden SQL/params (D-01, D-02, D-03, D-08, D-09, SQL-01, SQL-03).
- Task 2 (TDD RED→GREEN): extended `src/sql_select.blood` with `SelectQ.order_by`, `asc`/`desc`/`order` ordering helpers, ORDER BY rendering in `render_full`, `SelectQ.limit`/`offset`/`first`, portable `COUNT(*) AS "count"` `SelectQ.count<T>()`, `SelectQ.with_prepare`, `SelectQ.to_query_for` and `build(dialect)` enforcing `params.len() <= dialect.caps().max_bind_params`; extended `src/sql_select_tests.blood` with six tests `sql select ordering nulls`, `sql select limit offset and first`, `sql select offset only dialects`, `sql select count helper`, `sql render prepare mode and to_query_for`, `sql render bind limit and malicious input` covering both dialects, offset-only SQLite/Postgres/neutral sentinel, u64 bounds, count clearing, prepare mode propagation, `to_query_for` parity, 32,766/32,767 bind-limit boundary and malicious value parameterization (D-02, D-04, D-08, SQL-01, SQL-03, SQL-10).
- Full plan gate: `blood check` → `ok: check`; `blood test` → `passed=142 failed=0`; `blood test --release` → `passed=142 failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; Task 1/Task 2/plan grep anchors exit 0; `src/sql_expr.blood`, `package.blood`, `package.lock`, `blood-lint.json`, `AGENTS.md` and `docs/` unchanged; no `fn main`/`dbg`/`ffi`/`std.Unsafe` in modified sources.

## Task Commits

Each task was committed atomically (TDD RED → GREEN):

1. **Task 1 RED: Add failing sql model and select projection tests** - `5a358a3` (test)
2. **Task 1 GREEN: Implement sql select aliases projections and distinct** - `142024c` (feat)
3. **Task 2 RED: Add failing sql ordering limit and render tests** - `99563ba` (test)
4. **Task 2 GREEN: Implement sql select ordering pagination count and render gates** - `6135f46` (feat)

**Plan metadata:** commit created after this file (`docs(05-03): complete select projections ordering pagination and render gates plan`)

_Note: Both tasks are TDD (`tdd="true"`); each has a separate RED and GREEN commit and no REFACTOR commit was needed. The Task 2 GREEN commit also repeats the malicious-input literal in the test (instead of moving a shared `evil` variable twice) to satisfy the Blood 0.0.24 ownership checker without using `.clone()` on a string literal._

## TDD Gate Compliance

- Task 1 (`type="auto" tdd="true"`, behavior-adding): RED commit `5a358a3` (`test(05-03): add failing sql model and select projection tests`) precedes GREEN commit `142024c` (`feat(05-03): implement sql select aliases projections and distinct`).
  - **RED:** appended `sql model table handles and aliases`, `sql model identifier validation`, `sql select projections and distinct`, `sql select where_if and deferred errors` to `src/sql_select_tests.blood`; `blood test` exited 2 with `refused=1` — `[load] rejected unbound_name: linq.sql.from_as` at `src/sql_select_tests.blood:92:13`, `111:22` and `174:16` (listed=0 picked=0 executed=0 passed=0 failed=0 skipped=0 refused=1). Semantic assessment: intentional RED, the new test file is refused solely because `namespace linq.sql` lacks `from_as` and the Task 1 `SelectQ` APIs; no unrelated failures.
  - **GREEN:** added `from_as`, `select_as`, `select_query`, `distinct`, `where_if` and `SELECT DISTINCT` rendering in `src/sql_select.blood`; `blood check` ok, `blood test` 136 passed failed=0, `blood test --release` 136 passed failed=0, `blood lint` 0 findings; Task 1 grep anchor exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/05-03/task1-red.json` (`gsd_run check tdd-red-evidence` → `INVALID_RED (invalid_record)` — Blood 0.0.24 output format unsupported, `semanticAssessment` recorded, matching Phase 1/02/03/04 and 05-01/05-02 precedent).
- Task 2 (`type="auto" tdd="true"`, behavior-adding): RED commit `99563ba` (`test(05-03): add failing sql ordering limit and render tests`) precedes GREEN commit `6135f46` (`feat(05-03): implement sql select ordering pagination count and render gates`).
  - **RED:** appended `sql select ordering nulls`, `sql select limit offset and first`, `sql select offset only dialects`, `sql select count helper`, `sql render prepare mode and to_query_for`, `sql render bind limit and malicious input`; `blood test` exited 2 with `refused=1` — `[load] rejected unbound_name: linq.sql.order` at `src/sql_select_tests.blood:248:19` and `linq.sql.asc` at `353:19`, `370:19` (listed=0 picked=0 executed=0 passed=0 failed=0 skipped=0 refused=1). Semantic assessment: intentional RED, the new Task 2 tests are refused solely because the ordering/pagination/count/render APIs are not implemented yet; no unrelated failures.
  - **GREEN:** added `order_by`, `asc`/`desc`/`order`, ORDER BY rendering in `render_full`, `limit`/`offset`/`first`, `count`, `with_prepare`, `to_query_for` and the `build` bind-limit gate; fixed the test's moved literal reuse without `.clone()`; `blood check` ok, `blood test` 142 passed failed=0, `blood test --release` 142 passed failed=0, `blood lint` 0 findings; Task 2 and plan grep anchors exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/05-03/task2-red.json` (`INVALID_RED (invalid_record)`, `semanticAssessment` recorded).
- No REFACTOR commit needed for either task. Gate regex check: `test(05-03)` commits `5a358a3`, `99563ba` and `feat(05-03)` commits `142024c`, `6135f46` present; each GREEN commit descends from its RED commit.

## Files Created/Modified

- `src/sql_select.blood` - extended `namespace linq.sql` SELECT builder: `from_as`, `SelectQ.select_as`/`select_query`/`distinct`/`where_if`, `SELECT DISTINCT` rendering in `render_body`, `SelectQ.order_by`, `asc`/`desc`/`order`, ORDER BY rendering in `render_full`, `SelectQ.limit`/`offset`/`first`, `SelectQ.count<T>()` (`COUNT(*) AS "count"`), `SelectQ.with_prepare`/`to_query_for`, `build` bind-limit gate via `dialect.caps().max_bind_params` — all with `///` docs naming C# analogues and safety semantics
- `src/sql_select_tests.blood` - added ten tests: `sql model table handles and aliases`, `sql model identifier validation`, `sql select projections and distinct`, `sql select where_if and deferred errors`, `sql select ordering nulls`, `sql select limit offset and first`, `sql select offset only dialects`, `sql select count helper`, `sql render prepare mode and to_query_for`, `sql render bind limit and malicious input`

## Decisions Made

- `from_as<T>(alias)` builds `FROM T.table() AS push_ident(alias)` and defaults projections to `T.cols_as(alias)`; aliases flow through `push_ident`/`T.cols_as` so pkg/sql validates and quotes them at build with deferred `sql.Error.Usage` for invalid aliases (D-01, SQL-01).
- `select_as`/`select_query` push projections; the first explicit projection replaces default `T.cols()` and later calls append; `distinct` sets `distinct_flag` and `render_body` emits `SELECT DISTINCT` (D-02, D-04, SQL-03).
- `where_if(true, pred)` appends non-empty pred, `where_if(false, ok pred)` omits, and `where_if(false, errored pred)` preserves the deferred error so predicates are never silently lost; `where` keeps ignoring only empty ok queries (D-03, D-09).
- `order_by` appends items rendered by `sql.order_by` between body and limit/offset; `asc`/`desc` default `NULLS LAST` and `order` passes explicit `sql.Dir`/`sql.Nulls`; empty ordering items emit no `ORDER BY` (D-04, SQL-03).
- `limit`/`offset` bind u64 through `push_to_val` (deferred `Usage` above `i64::MAX`); `first` sets/overrides `LIMIT 1`; offset-only renders SQLite `LIMIT -1 OFFSET ?`, Postgres `OFFSET $n`, and neutral `to_query` `LIMIT ? OFFSET ?` with `i64::MAX` sentinel; `to_query_for(dialect)` renders dialect-native with prepare mode (D-04, D-08, SQL-03, SQL-10).
- `count()` returns `SelectQ<u64>` projecting `COUNT(*) AS "count"` via `push_ident("count")`, clearing distinct/orders/limit/offset and `first_arm`/rest while preserving from/joins/wheres/groups/havings/ctes/prepare_mode/err; compound `first_arm` records deferred `Usage` (D-02, D-04, D-08, SQL-03).
- `with_prepare(mode)` propagates through `to_query`/`to_query_for`/`build`; `build` enforces `params.len() <= dialect.caps().max_bind_params` (SQLite 32,766 / PostgreSQL 32,767) with `sql.Error.Usage` (D-08, SQL-10).
- TDD RED evidence recorded semantically for both 05-03 tasks: Blood 0.0.24 test output format is unsupported by `gsd_run check tdd-red-evidence` (`INVALID_RED invalid_record`), matching Phase 1/02/03/04 and 05-01/05-02 precedent.
- Shared requirement IDs `SQL-01`, `SQL-03`, `SQL-10` (also declared by sibling Phase 5 plans) stayed blocked by the ready-ids gate; none marked complete here.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- **TDD RED classifier format gap (same as Phase 1/02/03/04/05-01/05-02):** `gsd_run check tdd-red-evidence` supports TAP/JUnit/swift-testing/unittest/go-test only; Blood 0.0.24 `blood test` output is detected as `format: unknown`, yielding `INVALID_RED (invalid_record)`. RED was validated semantically for both tasks: Task 1 exited 2 with `refused=1` naming unbound `linq.sql.from_as`; Task 2 exited 2 with `refused=1` naming unbound `linq.sql.order`/`linq.sql.asc`. Evidence records with `semanticAssessment` are at `.gsd/tdd-evidence/05-03/task{1,2}-red.json` (ignored evidence directory).
- **Shared requirements SQL-01, SQL-03, SQL-10 stayed blocked by ready-ids gate:** all three are also declared by sibling plans in Phase 5 with no SUMMARY yet, so `requirements.ready-ids` returns `ready: []` with all three in `blocked`; `REQUIREMENTS.md` is not marked complete here, matching the prior-phase shared-ID precedent.
- **Plan bookkeeping count discrepancy:** the plan prose says `count()` destructures "all 17 fields" while the enumerated `SelectQ<T>` layout has 16 fields (matching the 05-01 interface and existing struct); implemented the exact 16-field destructuring with ignored fields (`projs: _`, etc.), no extra field invented.
- **Test literal move during Task 2:** reusing the bound `evil` string in two `sql.Val.Text(evil)` assertions triggered `[access] rejected use_after_move`; fixed by repeating the literal in both assertions instead of calling `.clone()` on a string literal (keeps Blood 0.0.24 `needless_clone` clean). Folded into the Task 2 GREEN commit.
- **Sequential execution on main:** the repo uses `branching_strategy: none`; per the orchestrator's sequential-mode dispatch on the main working tree, all four task commits were made directly on `main` (consistent with plans 01-01 through 05-02).

## Threat Flags

None — no new security-relevant surface beyond the plan's threat model. Plan mitigations implemented: T-05-10 aliases/projections flow through `push_ident`/`T.cols_as` (validated, dialect-quoted at build; invalid fail `Usage`), raw `select_query` documented as trusted-query escape hatch; T-05-11 limit/offset bind `u64` via `push_to_val` with deferred `Usage` above `i64::MAX` and dialect-gated offset-only forms (tests cover `u64.MAX`); T-05-12 `build(dialect)` enforces `params.len() <= dialect.caps().max_bind_params` with boundary tests (32,766 passes SQLite, 32,767 fails SQLite and passes PostgreSQL); T-05-13 `where`/`where_if` preserve errored predicates and `count()` rejects compound with deferred `Usage`; T-05-14 `with_prepare` propagates across `to_query`/`to_query_for`/`build` and `to_query_for(.dialect).build(.dialect)` equals `build(.dialect)`; T-05-SC `package.blood`/`package.lock`/`blood-lint.json`/`AGENTS.md`/`docs/` untouched, `blood pkg lock --offline` → 9 verified dependencies, no `blood pkg add`, no `ffi`/`std.Unsafe`/`fn main`/`dbg`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Phase 5 plan 05-03 is complete on Blood 0.0.24: `linq.sql` now has typed model aliases/validation, projections/distinct, conditional predicates, ordering with explicit NULLS placement, bound limit/offset/first with dialect offset-only forms, portable `count()`, prepare-mode propagation, `to_query_for` and the build bind-limit gate, with 142 tests passing in dev and release, 0 lint findings, 9 verified dependencies, and manifest/lock/lint config unchanged.
- Ready for `05-04` (joins/grouping/aggregates building on this `SelectQ<T>` surface), `05-05` (extended SQL, gates in `to_query_for`, compound rendering) and `05-06` (integration tests and Form S docs). Shared requirements `SQL-01`, `SQL-03`, `SQL-10` remain blocked until all declaring siblings produce summaries. No blockers.

---

## Self-Check: PASSED

- Modified files exist: `src/sql_select.blood`, `src/sql_select_tests.blood`.
- Commits exist and are ancestors of HEAD: `5a358a3`, `142024c`, `99563ba`, `6135f46`.
- Frontmatter reconciliation: `plan_head_before` `8e3b7d3db25e5629e0dce1b8a1bdaba9bf6e39bf` → `plan_head_after` `6135f46621ed4014515c6662a6a859f25336cddc` count 4 = `commits: 4` (`actuals.tasks: 2`, `actuals.tokens: 7890` = 31562 diff chars / 4).
- Plan verification commands pass: `blood check` → `ok: check`; `blood test` → `passed=142 failed=0`; `blood test --release` → `passed=142 failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; Task 1/Task 2/plan grep anchors exit 0; only `src/sql_select.blood` and `src/sql_select_tests.blood` changed since plan head; `src/sql_expr.blood`, `package.blood`, `package.lock`, `blood-lint.json`, `AGENTS.md`, `docs/` unchanged; no `fn main`/`dbg`/`ffi`/`std.Unsafe` in modified sources.
- TDD gate: `test(05-03)` commits `5a358a3`, `99563ba` precede `feat(05-03)` commits `142024c`, `6135f46`; no `refactor(05-03)` needed.
- Coverage block classification complete (D1–D5 all `human_judgment: false` with passing automated verification).

---
*Phase: 05-typed-sql-builder-core*
*Completed: 2026-12-26*
