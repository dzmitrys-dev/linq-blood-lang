---
phase: 05-typed-sql-builder-core
plan: 06
subsystem: "linq Form S phase close-out: SQLite Memory/Recorder/consumer integration tests, Form S documentation and full Phase 5 gate"
tags: [blood-0.0.24, linq, sql-builder, linq-sql, sqlite-memory, recorder, sql-pg, consumer, docs, README, phase-gate]

requires:
  - phase: 05-typed-sql-builder-core
    provides: "05-01..05-05: namespace linq.sql typed model, predicates, SELECT core, joins/grouping/aggregates, extended SQL, compound gates and read-borrow build/to_query_for surface to test and document"
provides:
  - "src/sql_sqlite_tests.blood: LiteUser/LiteOrder @derive(sql.Table) fixtures, LiteIdRow/LiteJoinRow/LiteGroupRow @derive(Copy, sql.Row) fixtures, lite_seed and four tests (sql sqlite smoke filters ordering and pagination, sql sqlite smoke join group cte and sets, sql recorder postgres matches build, sql sqlpg test dep available)"
  - "src/sql_consumer_tests.blood: namespace consumer CNote fixture and two tests (sql consumer qualified namespace, sql consumer prepare and errors) exercising qualified public linq.sql.* API, typed annotations and pkg/sql types"
  - "docs/sql-builder.md: complete Form S guide covering build paths, typed model/identifiers, predicates/Option/3VL/LIKE, SELECT/joins/grouping/aggregates, extended SQL, rendering safety/bind limits/caching, pkg/sql boundaries, dialect differences, examples and limitations"
  - "docs/contract.md: ## Typed SQL builder (Form S) semantic contract section; docs/operators.md: Form S vocabulary, Form S naming rules, ### Form S mapping rows and Form S explicit omissions"
  - "README.md: Phase 5 (done) status/roadmap, Form S build-only quick-start with SQLite/PostgreSQL golden output, docs/sql-builder.md link and preserved exact Dep line/pkg/sql note/unaudited caveat"
  - "Recorded full Phase 5 gate: blood check ok; blood test and blood test --release 159 passed failed=0; blood lint ok: 0 lint findings; blood pkg lock --offline pkg: 9 verified dependencies; manifest/lock/lint config unchanged from da4a5e0; no fn main in src; anchors exit 0"
affects: [phase-5, phase-6, phase-7]

actuals:
  tokens: 17414
  tasks: 3
  commits: 3
  plan_head_before: d2bb34c9f3125f18832e229b1092041ad1eac850
  plan_head_after: 5d57555346e4f88d56ecb32ba6faea0075878f37

tech-stack:
  added: []
  patterns:
    - "SQLite Memory integration pattern: provide { std.sys.Clock.Fixed, sql.sqlite.Memory } with lite_seed() running create_table_sql(.Sqlite) + bound sql.exec inserts, then sql.query_as<T> / sql.scalar<i64> over build(.Sqlite) SQL"
    - "Recorder parity pattern: provide { sql.Recorder(.Postgres) } -> q.to_query().query_as<T>()? records [Dialect, Query{sql, params}]; the test matches calls[1] and compares recorded SQL/params with build(.Postgres)"
    - "External consumer pattern: namespace consumer with a local CNote fixture and qualified linq.sql.* calls plus sql.* package types, typed SelectQ<CNote>/Expr<i64>/Cte annotations and Result<(str, Vec<sql.Val>), sql.Error> error capture"
    - "Form S documentation tier: docs/sql-builder.md guide (features/safety/dialects/examples/limits), docs/contract.md ## Typed SQL builder (Form S) semantic section, docs/operators.md Form S vocabulary/naming/mapping/omissions, README Phase 5 status/quick-start/roadmap"
    - "Phase gate evidence recorded verbatim in SUMMARY (check/test dev+release/lint/lock/anchors/no-main/unchanged-manifest)"

key-files:
  created:
    - src/sql_sqlite_tests.blood
    - src/sql_consumer_tests.blood
    - docs/sql-builder.md
  modified:
    - docs/contract.md
    - docs/operators.md
    - README.md

key-decisions:
  - "SQLite Memory tests seed via lite_seed executing create_table_sql(.Sqlite) plus bound sql.exec inserts, then verify real SQLite execution of NULL equality, IN, BETWEEN, ASCII case-insensitive LIKE, NULLS ordering, limit/offset/offset-only (build and neutral to_query), first, count scalar, inner join, group/having aggregates, CTE, IN subquery, correlated EXISTS and set ops without a server (D-09, SQL-04, SQL-05, SQL-10, SQL-13)"
  - "sql.Recorder(.Postgres) parity asserts calls.len() == 2 and that recorded Query{sql, params} equals build(.Postgres) (SELECT ... WHERE \"id\" = $1 LIMIT $2, params [Int(11), Int(1)]); sql.pg.DEFAULT_MAX_SIZE == 10u64 proves the test-only dependency while sql.pg is never imported in non-test src (T-05-24, T-05-26, SQL-10)"
  - "namespace consumer uses only a local CNote fixture and qualified public linq.sql.* API with typed SelectQ<CNote>/Expr<i64>/Cte annotations, select_as(lower(...)), Option-NULL eq, in_list, desc, limit, cte/with/from_cte, union, with_prepare(sql.PrepareMode.Always), Result<(str, Vec<sql.Val>), sql.Error> error handling and visible sql.Dialect/sql.Error types (D-01..D-08, SQL-01, SQL-13)"
  - "docs/sql-builder.md is the new Form S guide covering build(dialect)/to_sql/to_query/to_query_for/with_prepare, typed model and identifier validation, predicates/Option/3VL/LIKE caveats, SELECT/joins/grouping/aggregates, extended SQL (WITH RECURSIVE unsupported, SQLite ALL gate, compound restrictions/mutator rejection/precedence), bind-limit table 32,766/32,767/65,535 with chunked execution note, dynamic-shape/with_prepare caching, pkg/sql boundaries, dialect table, examples and limitations (D-01..D-10, SQL-01..SQL-13)"
  - "docs/contract.md gained ## Typed SQL builder (Form S) after Form Q (deferred first-error-wins model, strict Option/3VL/empty predicates, SQL vs in-memory divergence, join/group/set-op rules, rendering invariants and bind limit, to_query vs to_query_for execution contract, caching, pkg/sql boundaries with sql-builder.md link); docs/operators.md gained Form S vocabulary, Form S naming rules, ### Form S mapping and Form S explicit omissions with updated scope/mapping intros (D-09, D-10)"
  - "README.md reflects Phase 5: status strip, Form S description, verified build-only quick-start (linq.sql.from<User> example rendering SQLite LIMIT ? / PostgreSQL LIMIT $1 golden output), canonical join/count/Option/empty IN/LIKE/bind-limit/to_query_for notes, docs/sql-builder.md link, documentation list and roadmap Phase 5 (done) with Phases 6-7 upcoming; exact Dep line, pkg/sql note and sql.pg/pg/tls/tls.io test-only unaudited caveat preserved (D-10, T-05-25, T-05-27)"
  - "Full Phase 5 gate green: blood check ok; blood test and blood test --release 159 passed failed=0 (119 baseline + 40 SQL tests: sql_expr_tests 12, sql_select_tests 15, sql_extended_tests 7, sql_sqlite_tests 4, sql_consumer_tests 2); blood lint ok: 0 lint findings; blood pkg lock --offline pkg: 9 verified dependencies; package.blood/package.lock/blood-lint.json unchanged from da4a5e0; no fn main in src; anchors exit 0 (D-09, D-10, T-05-28)"
  - "Tasks are type auto without tdd=\"true\" (Task 1 is test-only against the already implemented 05-01..05-05 API; Tasks 2-3 are docs/README+gate), so no TDD RED/GREEN commit sequence applies; commits are one test(05-06) and two docs(05-06) commits"
  - "Shared requirements SQL-01, SQL-02, SQL-03, SQL-04, SQL-05, SQL-10, SQL-13 are declared by sibling Phase 5 plans all with SUMMARYs, so requirements.ready-ids returns all seven ready and 05-06 marks them complete"

patterns-established:
  - "SQLite Memory smoke pattern: provide { std.sys.Clock.Fixed, sql.sqlite.Memory } + seeded fixtures + build(.Sqlite) SQL executed through sql.query_as<T>/sql.scalar<i64>"
  - "No-server verification stack: pure build golden SQL for both dialects, sql.Recorder(.Postgres) parity, sql.pg test-only compile check, namespace consumer external-API test"
  - "Documentation close-out pattern: guide (docs/sql-builder.md) + semantic contract (docs/contract.md Form S) + vocabulary/mapping/omissions (docs/operators.md) + README Phase status/quick-start/roadmap, all asserted by grep anchors"

requirements-completed: [SQL-01, SQL-02, SQL-03, SQL-04, SQL-05, SQL-10, SQL-13]

coverage:
  - id: D1
    description: "SQLite Memory smoke tests execute representative generated SQL without a server: NULL equality, IN, BETWEEN, ASCII case-insensitive LIKE, NULLS ordering, limit/offset, offset-only build and neutral to_query, first, count scalar, inner join, group/having aggregates, CTE, IN subquery, correlated EXISTS and union/union_all/except/intersect/outer tail"
    requirement: "SQL-13"
    verification:
      - kind: integration
        ref: "src/sql_sqlite_tests.blood#sql sqlite smoke filters ordering and pagination"
        status: pass
      - kind: integration
        ref: "src/sql_sqlite_tests.blood#sql sqlite smoke join group cte and sets"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 159 passed failed=0 both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "sql.Recorder(.Postgres) records Dialect + Query{sql, params} equal to build(.Postgres) for a where+first query, and sql.pg.DEFAULT_MAX_SIZE == 10u64 proves the test-only dependency compiles under blood test"
    requirement: "SQL-10"
    verification:
      - kind: integration
        ref: "src/sql_sqlite_tests.blood#sql recorder postgres matches build"
        status: pass
      - kind: unit
        ref: "src/sql_sqlite_tests.blood#sql sqlpg test dep available"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 159 passed failed=0 both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D3
    description: "namespace consumer compiles and passes qualified linq.sql.* public usage with typed SelectQ<CNote>/Expr<i64>/Cte annotations, select_as(lower(...)), Option-NULL eq, in_list, desc, limit, cte/with/from_cte, union, prepare-mode propagation, Result<(str, Vec<sql.Val>), sql.Error> error handling and visible sql.Dialect/sql.Error types"
    requirement: "SQL-01"
    verification:
      - kind: integration
        ref: "src/sql_consumer_tests.blood#sql consumer qualified namespace"
        status: pass
      - kind: integration
        ref: "src/sql_consumer_tests.blood#sql consumer prepare and errors"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 159 passed failed=0 both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D4
    description: "docs/sql-builder.md Form S guide covers build path, typed model/identifiers, predicates/Option/3VL/LIKE caveats, SELECT/joins/grouping/aggregates, extended SQL (WITH RECURSIVE unsupported, SQLite ALL gate, compound restrictions/precedence), bind-limit 32,766/32,767/65,535 chunked execution, dynamic-shape/with_prepare caching, pkg/sql boundaries, dialect differences, worked examples and limitations"
    requirement: "SQL-10"
    verification:
      - kind: other
        ref: "Task 2 grep anchor over docs/sql-builder.md (heading + build(dialect)/to_query_for/with_prepare/32,766/32,767/COUNT(*) AS/INTERSECT ALL/sql.migrate/sql.Row/sql.pg/unaudited/chunked execution/LIKE/Option/RECURSIVE/dynamic-shape) -> exit 0"
        status: pass
    human_judgment: false
  - id: D5
    description: "docs/contract.md gains ## Typed SQL builder (Form S) semantic contract (deferred errors, 3VL/Option, SQL vs in-memory divergence, join/group/set-op rules, rendering invariants and bind limit, to_query/to_query_for execution contract, caching, pkg/sql boundaries) and docs/operators.md gains Form S vocabulary, Form S naming rules, ### Form S mapping and Form S explicit omissions with updated intro scope notes"
    requirement: "SQL-13"
    verification:
      - kind: other
        ref: "Task 2 grep anchor over docs/contract.md and docs/operators.md (Form S headings, 3VL, bind limit, to_query_for, sql-builder.md, linq.sql.from, INNER JOIN, LEFT JOIN, count_all, Form S mapping) -> exit 0"
        status: pass
    human_judgment: false
  - id: D6
    description: "README.md reflects Phase 5 (Phase 5 (done), Form S description, build-only quick-start with build(.Sqlite)/build(.Postgres) golden output, sql-builder.md link, docs list/roadmap) and the full Phase 5 gate is green in dev and release with 9 verified dependencies, unchanged package files and no top-level executable entry"
    requirement: "SQL-05"
    verification:
      - kind: other
        ref: "task 3 README anchor (Phase 5 (done), Form S, linq.sql.from, build(.Sqlite), build(.Postgres), sql-builder.md, exact Dep line, sql.pg, unaudited) -> exit 0"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint; blood pkg lock --offline; git diff --quiet da4a5e0 -- package.blood package.lock blood-lint.json && test -f package.blood && test -d src && ! rg -q 'fn main' src -> exit 0"
        status: pass
    human_judgment: false

duration: "6 min (388 s)"
completed: 2026-12-26
status: complete
---

# Phase 05 Plan 06: SQLite Memory/Recorder/Consumer Integration Tests, Form S Docs and Phase 5 Gate Summary

**Form S closed end-to-end without a server: SQLite Memory smoke execution, `sql.Recorder(.Postgres)` parity with `build(.Postgres)`, `sql.pg` test-only compile check, external `namespace consumer` tests, complete Form S guide/contract/operators docs, README Phase 5 update and a green full Phase 5 gate (159 tests dev+release, 0 lint findings, 9 verified deps)**

## Performance

- **Duration:** 6 min (388 s)
- **Started:** 2026-12-26T22:14:14Z
- **Completed:** 2026-12-26T22:20:42Z
- **Tasks:** 3/3 completed
- **Files modified:** 6 (3 created, 3 modified)

## Accomplishments

- Task 1: created `src/sql_sqlite_tests.blood` (`namespace linq`) with `LiteUser`/`LiteOrder` `@derive(sql.Table, Eq, Show)` fixtures, `LiteIdRow`/`LiteJoinRow`/`LiteGroupRow` `@derive(Copy, sql.Row)` row fixtures, `lite_seed()` (`create_table_sql(.Sqlite)` DDL + bound `sql.exec` inserts) and four tests: `sql sqlite smoke filters ordering and pagination` (Option-NULL filter, IN + desc order, BETWEEN + ASC NULLS LAST, SQLite ASCII case-insensitive LIKE, limit/offset, offset-only via `build(.Sqlite)` and `to_query().build(.Sqlite)`, `first()`, `count()` via `sql.scalar<i64>`), `sql sqlite smoke join group cte and sets` (inner join 3 rows, group/having aggregates user 1 sum 125.0 n 2, CTE 2 rows, IN subquery 2 rows, correlated EXISTS 2 rows, union 3 / union_all 6 / except id 3 / intersect 2 rows, outer order_by+limit 2 rows), `sql recorder postgres matches build` (`provide { sql.Recorder(.Postgres) }`, `calls.len() == 2`, recorded SQL/params equal `build(.Postgres)` with exact `SELECT "id", "email", "bio", "age" FROM "users" WHERE "id" = $1 LIMIT $2` and `[Int(11), Int(1)]`) and `sql sqlpg test dep available` (`sql.pg.DEFAULT_MAX_SIZE == 10u64`); created `src/sql_consumer_tests.blood` (`namespace consumer`) with `CNote` fixture and tests `sql consumer qualified namespace` (typed `linq.sql.SelectQ<CNote>`, `select_as(linq.sql.lower(...))`, Option-NULL eq, `in_list`, `desc`, `limit`, golden Postgres SQL with 3 params, `linq.sql.Expr<i64>` sum build, `linq.sql.Cte` + `with` build, `union` build) and `sql consumer prepare and errors` (`with_prepare(sql.PrepareMode.Always)` propagation, invalid alias `Result<(str, Vec<sql.Val>), sql.Error>` error capture, `sql.Dialect`/`sql.Error` visibility) (D-09, SQL-01, SQL-04, SQL-05, SQL-10, SQL-13).
- Task 2: created `docs/sql-builder.md` (`# Typed SQL builder (Form S)`) covering the build path, typed model and identifier/alias validation examples, full predicate list with strict Option/3VL/empty-IN/LIKE caveats, SELECT builder clauses/offset-only forms/`count()` semantics/empty predicate rules, canonical `join` = INNER JOIN and `left_join`, grouping/aggregates with NULL/PG NUMERIC caveats, extended SQL (subqueries, CTEs without `WITH RECURSIVE`/column lists, set ops with SQLite ALL gate/compound restrictions/mutator rejection/precedence caveat, scalar expressions/CASE), rendering safety invariants, bind-limit table (`32,766` SQLite/`32,767` PostgreSQL/`65,535` MySQL/DuckDB) and Phase 6 chunked execution note, `to_query` vs `to_query_for` contract, dynamic-shape/`with_prepare` caching, pkg/sql interop/boundaries, dialect differences table, worked examples and limitations; extended `docs/contract.md` with `## Typed SQL builder (Form S)` after Form Q; extended `docs/operators.md` with `## Form S typed SQL vocabulary (linq.sql)`, `### Form S naming rules`, `### Form S mapping`, Form S explicit omissions and updated intro/scope/mapping notes (D-01..D-10, SQL-01..SQL-13).
- Task 3: updated `README.md` to Phase 5 status with Form S description, build-only quick-start (`linq.sql.from<User>()` example showing `build(.Sqlite)` `LIMIT ?` and `build(.Postgres)` `LIMIT $1` golden output), canonical join/count/Option/empty IN/LIKE/bind-limit/`to_query_for` notes, `docs/sql-builder.md` link, documentation list descriptions and `Phase 5 (done)` roadmap with Phases 6–7 upcoming, preserving the exact `Dep { name: "linq", caps: [.Clock] }` line, the transitive `pkg/sql` note and the test-only `sql.pg`/`pg`/`tls`/`tls.io` `unaudited` caveat; then ran the full Phase 5 gate in dev and release (D-10, T-05-25, T-05-27, T-05-28).
- Full Phase 5 gate is green: 159 tests (119 baseline + 40 SQL tests) pass in dev and release, 0 lint findings, 9 verified dependencies, package files unchanged from `da4a5e0`, no top-level executable entry, all Task/plan/README anchors exit 0.

## Phase 5 Gate Evidence

- `blood check` → `ok: check`
- `blood test` → `ok listed=0 picked=159 executed=40 passed=159 failed=0 skipped=0 refused=0 cached=119`
- `blood test --release` → `ok listed=0 picked=159 executed=159 passed=159 failed=0 skipped=0 refused=0`
- `blood lint` → `ok: 0 lint findings`
- `blood pkg lock --offline` → `pkg: 9 verified dependencies` (exit 0)
- `git diff --quiet da4a5e0 -- package.blood package.lock blood-lint.json && test -f package.blood && test -d src && ! rg -q 'fn main' src` → exit 0
- Task 1 grep anchor → exit 0; Task 2 grep anchor → exit 0; Task 3 README anchor → exit 0; plan-level anchor → exit 0
- Test inventory: 159 total tests; SQL tests 40 (`sql_expr_tests.blood` 12, `sql_select_tests.blood` 15, `sql_extended_tests.blood` 7, `sql_sqlite_tests.blood` 4, `sql_consumer_tests.blood` 2)

## Task Commits

Each task was committed atomically:

1. **Task 1: SQLite Memory smoke, Recorder parity, sql.pg check and namespace consumer tests** - `e8a50ff` (test)
2. **Task 2: Form S documentation — guide, contract and operators vocabulary/mapping/omissions** - `2165518` (docs)
3. **Task 3: README Phase 5 update and full Phase 5 gate** - `5d57555` (docs)

**Plan metadata:** created after this file (`docs(05-06): complete sqlite memory recorder consumer docs and phase 5 gate plan`)

_Note: Tasks are `type="auto"` without `tdd="true"` (Task 1 is test-only against the already implemented 05-01..05-05 API; Tasks 2–3 are docs/README+gate), so no TDD RED/GREEN commit sequence applies._

## Phase 5 Gate Compliance

- Task 1 (`type="auto"`, test-only): no implementation change was required — the `linq.sql` API from 05-01..05-05 already existed; the new SQLite Memory, Recorder, sql.pg and consumer tests passed on first `blood check` / `blood test` / `blood test --release` / `blood lint` runs (`159 passed failed=0`, `ok: 0 lint findings`). Committed as `test(05-06)` `e8a50ff`.
- Task 2 (`type="auto"`, docs-only): `docs/sql-builder.md`, `docs/contract.md` Form S section, `docs/operators.md` Form S vocabulary/naming/mapping/omissions; Task 2 anchor command exit 0. Committed as `docs(05-06)` `2165518`.
- Task 3 (`type="auto"`, README + gate): `README.md` Phase 5 update; full gate green and guard command exit 0. Committed as `docs(05-06)` `5d57555`.

## Files Created/Modified

- `src/sql_sqlite_tests.blood` — created: `LiteUser`/`LiteOrder` table fixtures, `LiteIdRow`/`LiteJoinRow`/`LiteGroupRow` copy row fixtures, `lite_seed()`, four tests (`sql sqlite smoke filters ordering and pagination`, `sql sqlite smoke join group cte and sets`, `sql recorder postgres matches build`, `sql sqlpg test dep available`).
- `src/sql_consumer_tests.blood` — created: `namespace consumer`, `CNote` fixture, two tests (`sql consumer qualified namespace`, `sql consumer prepare and errors`).
- `docs/sql-builder.md` — created: complete Form S typed SQL builder guide with overview, typed model, predicates, SELECT builder, joins, grouping/aggregates, extended SQL, rendering safety/caching, pkg/sql boundaries, dialect differences, worked examples and limitations.
- `docs/contract.md` — modified: appended `## Typed SQL builder (Form S)` semantic contract section after the Form Q section (all Phase 1–4 sections kept intact).
- `docs/operators.md` — modified: Form S vocabulary, `### Form S naming rules`, `### Form S mapping`, Form S explicit omissions, updated intro/scope note and mapping-section intro (existing Form E/L/Q sections kept intact).
- `README.md` — modified: Phase 5 status strip and Form S description, Form S quick-start example with both-dialect golden output, Form S notes, docs list and roadmap (`Phase 5 (done)`, Phases 6–7 upcoming); exact Dep line, pkg/sql note and test-only `unaudited` caveat preserved.

## Decisions Made

- SQLite Memory tests seed via `lite_seed()` executing `create_table_sql(.Sqlite)` plus bound `sql.exec` inserts, then verify real SQLite execution of NULL equality, IN, BETWEEN, ASCII case-insensitive LIKE, NULLS ordering, limit/offset/offset-only (`build` and neutral `to_query`), `first`, `count` scalar, inner join, group/having aggregates, CTE, IN subquery, correlated EXISTS and set ops without a server (D-09, SQL-04, SQL-05, SQL-10, SQL-13).
- `sql.Recorder(.Postgres)` parity asserts `calls.len() == 2` and recorded `Query{sql, params}` equals `build(.Postgres)` (`SELECT "id", "email", "bio", "age" FROM "users" WHERE "id" = $1 LIMIT $2`, params `[Int(11), Int(1)]`); `sql.pg.DEFAULT_MAX_SIZE == 10u64` proves the test-only dependency while `sql.pg` is never imported in non-test `src/` (T-05-24, T-05-26, SQL-10).
- `namespace consumer` uses only a local `CNote` fixture and qualified public `linq.sql.*` API with typed `SelectQ<CNote>`/`Expr<i64>`/`Cte` annotations, `select_as(lower(...))`, Option-NULL eq, `in_list`, `desc`, `limit`, `cte`/`with`/`from_cte`, `union`, `with_prepare(sql.PrepareMode.Always)`, `Result<(str, Vec<sql.Val>), sql.Error>` error handling and visible `sql.Dialect`/`sql.Error` types (D-01..D-08, SQL-01, SQL-13).
- `docs/sql-builder.md` is the new Form S guide covering `build(dialect)`/`to_sql`/`to_query`/`to_query_for`/`with_prepare`, typed model and identifier validation, predicates/Option/3VL/LIKE caveats, SELECT/joins/grouping/aggregates, extended SQL (`WITH RECURSIVE` unsupported, SQLite ALL gate, compound restrictions/mutator rejection/precedence), bind-limit table `32,766`/`32,767`/`65,535` with `chunked execution` note, dynamic-shape/`with_prepare` caching, `pkg/sql` boundaries, dialect table, examples and limitations (D-01..D-10, SQL-01..SQL-13).
- `docs/contract.md` gained `## Typed SQL builder (Form S)` after Form Q (deferred first-error-wins model, strict Option/3VL/empty predicates, SQL vs in-memory divergence, join/group/set-op rules, rendering invariants and bind limit, `to_query` vs `to_query_for` execution contract, caching, pkg/sql boundaries with `sql-builder.md` link); `docs/operators.md` gained Form S vocabulary, Form S naming rules, `### Form S mapping` and Form S explicit omissions with updated scope/mapping intros (D-09, D-10).
- `README.md` reflects Phase 5: status strip, Form S description, verified build-only quick-start (`linq.sql.from<User>` rendering SQLite `LIMIT ?` / PostgreSQL `LIMIT $1` golden output), canonical join/count/Option/empty IN/LIKE/bind-limit/`to_query_for` notes, `docs/sql-builder.md` link, documentation list and roadmap `Phase 5 (done)` with Phases 6–7 upcoming; exact Dep line, `pkg/sql` note and `sql.pg`/`pg`/`tls`/`tls.io` test-only `unaudited` caveat preserved (D-10, T-05-25, T-05-27).
- Full Phase 5 gate green: `blood check` ok; `blood test` and `blood test --release` 159 passed failed=0 (119 baseline + 40 SQL tests); `blood lint` 0 findings; `blood pkg lock --offline` 9 verified dependencies; `package.blood`/`package.lock`/`blood-lint.json` unchanged from `da4a5e0`; no `fn main` in `src`; anchors exit 0 (D-09, D-10, T-05-28).
- Tasks are `type="auto"` without `tdd="true"` (Task 1 is test-only against already implemented 05-01..05-05 API; Tasks 2–3 are docs/README+gate), so no TDD RED/GREEN commit sequence applies; commits are one `test(05-06)` and two `docs(05-06)` commits.
- Shared requirements `SQL-01`, `SQL-02`, `SQL-03`, `SQL-04`, `SQL-05`, `SQL-10`, `SQL-13` are declared by sibling Phase 5 plans all with SUMMARYs, so `requirements.ready-ids` returns all seven ready and 05-06 marks them complete.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Typed column handles and `u64` aggregate literal in the SQLite smoke test**
- **Found during:** Task 1 (SQLite Memory smoke tests)
- **Issue:** The plan prose used shorthand column names (`linq.sql.bio`, `id`) and `having(linq.sql.gt(linq.sql.count_all(), 1i64))`; `linq.sql.bio`/`id` are not functions (columns are `LiteUser.c().bio`/`LiteUser.c().id`) and `count_all()` returns `Expr<u64>`, whose `gt` operand must be `u64` (`1u64`) because `Operand<u64>` is not implemented for `i64`.
- **Fix:** Used typed handles (`LiteUser.c().bio`, `LiteUser.c().id`, `LiteOrder.c().user_id`, ...) and `1u64` for the `HAVING COUNT(*) > ?` literal, matching the 05-04 golden test convention.
- **Files modified:** `src/sql_sqlite_tests.blood`
- **Verification:** `blood check` ok; `blood test` and `blood test --release` 159 passed failed=0; `blood lint` 0 findings; Task 1 grep anchor exit 0.
- **Committed in:** `e8a50ff` (Task 1 commit)

**2. [Rule 3 - Blocking] Fresh first arm per set operation (move-chain ownership)**
- **Found during:** Task 1 (SQLite Memory set-operation smoke test)
- **Issue:** The plan prose reused a single `q1` across `q1.union(q2)`, `q1.union_all(q2)`, `q1.except(q2)`, `q1.intersect(q2)`; set-operation methods consume `move q` (the first arm), so reusing `q1` is a `use_after_move` compile error. `other` is read-borrow, so `q2` can be reused.
- **Fix:** Built a fresh `linq.sql.from<LiteUser>().select(LiteUser.c().id)` first arm for each set operation while passing the shared `q2` as the read-borrow second arm.
- **Files modified:** `src/sql_sqlite_tests.blood`
- **Verification:** `blood check` ok; `blood test` and `blood test --release` 159 passed failed=0; `blood lint` 0 findings.
- **Committed in:** `e8a50ff` (Task 1 commit)

---

**Total deviations:** 2 auto-fixed (1 bug, 1 blocking)
**Impact on plan:** Both fixes are compile-level adaptations to the implemented move/type signatures; behavior, test coverage and planned scope are unchanged.

## Issues Encountered

- **TDD gate not applicable to this plan:** plan frontmatter is `type: execute` and all three tasks are `type="auto"` without `tdd="true"`; Task 1 is integration test coverage for already implemented `linq.sql` APIs, and Tasks 2–3 are documentation/README plus the gate run. No RED/GREEN commits are expected; the task commits are `test(05-06)` + two `docs(05-06)`.
- **Sequential execution on main:** the repo uses `branching_strategy: none`; per the orchestrator's sequential-mode dispatch on the main working tree, all three task commits were made directly on `main` (consistent with 01-01..05-05).
- **No live PostgreSQL server:** PostgreSQL coverage is golden `build(.Postgres)` + `sql.Recorder(.Postgres)` parity + `sql.pg` test-only compile check; no server was needed or used.
- **Shared requirements now ready:** with 05-06's SUMMARY in place, all sibling Phase 5 plans have SUMMARY files; `requirements.ready-ids` returns `ready: [SQL-01, SQL-02, SQL-03, SQL-04, SQL-05, SQL-10, SQL-13]` and all seven are marked complete.

## Threat Flags

None — no new security-relevant surface beyond the plan's threat model. Mitigations implemented and verified: T-05-24 SQLite Memory tests execute generated SQL against `sql.sqlite.Memory` (NULL/IN/BETWEEN/LIKE/order/offset/join/group/CTE/EXISTS/IN/set ops), `sql.Recorder(.Postgres)` asserts recorded SQL/params equal `build(.Postgres)` and `namespace consumer` compiles qualified external usage; T-05-25 docs/contract/operators/README record only implemented APIs and corrected facts (PostgreSQL bind limit 32,767, SQLite ALL gate, canonical `join` = INNER JOIN with no second alias, no recursive CTE/column list, strict Option typing, LIKE caveats, `to_query_for` contract) and grep anchors assert the required phrases while unsupported APIs remain documented as omissions; T-05-26 `sql.pg`/`pg`/`tls`/`tls.io` stay test-only with the `unaudited` caveat and are never imported in non-test `src/`, while `package.blood`/`package.lock`/`blood-lint.json` still match `da4a5e0` and `blood pkg lock --offline` prints 9 verified dependencies; T-05-27 README keeps the exact `Dep { name: "linq", caps: [.Clock] }` line, transitive `pkg/sql` note and test-only caveat, marks Phase 5 done and leaves Phases 6–7 upcoming; T-05-28 the full gate (check/test dev+release/lint/lock/no-main/unchanged manifest/anchors) was executed and its observed outputs are recorded above; T-05-SC no package installs or manifest/lock/lint-config edits and no `ffi`/`std.Unsafe`/`fn main`/`dbg` in changed files.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Phase 5 is complete on Blood 0.0.24: Form S build path (`linq.sql`) is implemented (05-01..05-05), proven without a server via SQLite Memory smoke, Recorder Postgres parity, sql.pg test-only check and an external consumer namespace (05-06), and fully documented in `docs/sql-builder.md`, `docs/contract.md`, `docs/operators.md` and `README.md`; the full gate is green with 159 tests dev/release, 0 lint findings and 9 verified dependencies.
- Ready for Phase 6 (`/gsd-plan-phase 6`): SQL writes, execution and transactions over `pkg/sql` (INSERT/UPDATE/DELETE/upsert/returning, `exec`/`query_as`/`query_one`/`query_opt`/`scalar`/`scalar_opt`, `sql.tx*`, `sql.Row` decode, `sql.Patch`/`FieldPatch`, PostgreSQL NUMERIC caveat and `to_query_for(Db.dialect())` execution contract are documented as Phase 6 inputs). Blocker notes in STATE remain for Phase 5/6 but are resolved by this phase's verified facts (no manifest changes needed; no live PG server required). No blockers.

---

## Self-Check: PASSED

- Created files exist: `src/sql_sqlite_tests.blood`, `src/sql_consumer_tests.blood`, `docs/sql-builder.md`; modified files exist: `docs/contract.md`, `docs/operators.md`, `README.md`.
- Commits exist and are ancestors of HEAD: `e8a50ff`, `2165518`, `5d57555`.
- Frontmatter reconciliation: `plan_head_before` `d2bb34c9f3125f18832e229b1092041ad1eac850` → `plan_head_after` `5d57555346e4f88d56ecb32ba6faea0075878f37` count 3 = `commits: 3` (`actuals.tasks: 3`, `actuals.tokens: 17414` = 69656 diff chars / 4).
- Plan verification commands pass: `blood check` → `ok: check`; `blood test` → `passed=159 failed=0`; `blood test --release` → `passed=159 failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; Task 1/Task 2/Task 3/plan/README grep anchors exit 0; guard command (`package.blood`/`package.lock`/`blood-lint.json` unchanged from `da4a5e0`, `src` exists, no `fn main`) exit 0.
- Coverage block classification complete (D1–D6 all `human_judgment: false` with passing automated verification).

---
*Phase: 05-typed-sql-builder-core*
*Completed: 2026-12-26*
