---
phase: 05-typed-sql-builder-core
plan: 01
subsystem: "linq typed SQL builder: linq.sql expression/predicate layer and SelectQ tracer"
tags: [blood-0.0.24, linq, sql-builder, linq-sql, SelectQ, predicate, 3vl, injection-safety, tdd, tracer]

requires:
  - phase: 01-foundation-semantics-contract-eager-core
    provides: "package manifest with pkg/sql runtime dependency, lint/test gates, naming/semantics contract and Blood 0.0.24 baseline (119 tests)"
provides:
  - "src/sql_expr.blood (namespace linq.sql): Expr<T>, CompareOp, ColumnRef<T>, Operand<T>, TextKind, concrete primitive/Vec/Val operand impls plus Option<U> 3VL impl, col/col_as/val, eq/ne/lt/le/gt/ge, like/not_like, is_null/is_not_null, in_list/not_in_list, between, and/or/not, opt, where_if"
  - "src/sql_select.blood (namespace linq.sql): SetOp, Cte, SelectQ<T> full deferred field layout, from<T>(), select, where, render_body/render_full, push_limit_offset, read-borrow to_query/build/to_sql"
  - "src/sql_select_tests.blood: SelUser/SelOrder @derive(sql.Table) fixtures and sql tracer select from where build golden test for .Sqlite and .Postgres"
  - "src/sql_expr_tests.blood: ExprUser/ExprOrder fixtures and six sql predicate golden/3VL/IN-BETWEEN/logical/injection tests"
affects: [05-02, 05-03, 05-04, 05-05, 05-06, phase-5, phase-6]

actuals:
  tokens: 10491
  tasks: 2
  commits: 4
  plan_head_before: 80e33b7a0f0a7980cf6732eeee12662af73eccf7
  plan_head_after: c2d646c604db2e256f0aec347ec306a0d1972023

tech-stack:
  added: []
  patterns:
    - "Form S module layout: new namespace linq.sql source modules src/sql_expr.blood and src/sql_select.blood; sibling tests in namespace linq write builder calls qualified as linq.sql.* and package types as sql.* (Val/Dialect/Error/frag/ident); package sql.* resolves directly inside namespace linq.sql"
    - "Typed predicate layer: ColumnRef<T>/Operand<T>/TextKind bounds tie operands to sql.Col<T>/Expr<T>/primitives/Option<U>; values flow through push_to_val/push_val holes and fixed operator tokens use QueryBuilder.lit only"
    - "Option/3VL mapping: Option<U> None maps Eq/Ne to IS NULL/IS NOT NULL and records deferred sql.Error.Usage for Lt/Le/Gt/Ge; between rejects any NULL bound with deferred Usage; in_list/not_in_list delegate to pkg/sql (empty 1 = 0 / 1 = 1, NULL 3VL)"
    - "Move-chain SelectQ<T> with deferred state and read-borrow rendering: move-chain methods consume move q; to_query/build/to_sql read-borrow q so one builder renders .Sqlite and .Postgres without cloning"
    - "Rendering only through pkg/sql public API: sql.begin(holes, bytes) + lit/push_query/push_to_val/push_val/record_error/finish and sql.Query.build(dialect); push_limit_offset encodes dialect offset-only forms (SQLite LIMIT -1 OFFSET, Postgres OFFSET, neutral i64::MAX sentinel)"
    - "Error/empty predicate preservation: where ignores empty ok predicates but keeps errored ones; where_if(false, errored) preserves the deferred error; not(empty) stays empty; opt(None, f) never calls f"

key-files:
  created:
    - src/sql_expr.blood
    - src/sql_select.blood
    - src/sql_select_tests.blood
    - src/sql_expr_tests.blood
  modified: []

key-decisions:
  - "namespace linq.sql reuses @derive(sql.Table)/sql.Col<T>/sql.Table only (no second schema or derive); from<T>() starts from T.table() with default T.cols() and the first explicit select replaces the default projection (D-01, SQL-01)"
  - "SelectQ<T> holds the full deferred layout (default_projs, projs, from, joins, distinct_flag, wheres, groups, havings, orders, limit_n, offset_n, ctes, first_arm, rest, prepare_mode, err); move-chain methods consume move q while to_query/build/to_sql read-borrow q so one builder renders both dialects without clone (D-02, SQL-03)"
  - "All SQL is assembled only through sql.begin/lit/push_query/push_to_val/push_val/record_error/finish and rendered by sql.Query.build(dialect); identifiers flow through sql.Col/Col.of and every caller value binds as sql.Val with fixed tokens only in lit (D-02, D-08, SQL-10, T-05-01, T-05-02, T-05-04)"
  - "Operand<T>/ColumnRef<T>/TextKind tie operand types to column types; Option<U> maps None to IS NULL/IS NOT NULL for eq/ne and records deferred sql.Error.Usage for ordering and between; in_list/not_in_list delegate to pkg/sql (empty 1 = 0 / 1 = 1, NULL 3VL) (D-03, SQL-02, T-05-03)"
  - "where_if(false, errored pred) preserves the error instead of dropping the predicate; where ignores only empty ok predicates; not(empty) stays empty; opt(None, f) never calls f and inline capturing closures work for Some (D-03, D-09, T-05-05)"
  - "TDD RED evidence recorded semantically for both tasks: Blood 0.0.24 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02 and 03-01..03-05 precedent"
  - "Tracer feedback gate (auto mode active: workflow.auto_advance true) re-ran the Task 1 verify green and logged tracer verified end-to-end before expanding to Task 2"
  - "Shared requirement IDs SQL-01, SQL-02, SQL-03, SQL-10 (also declared by sibling plans 05-03/05-06) stayed blocked by the ready-ids gate; none marked complete here"

patterns-established:
  - "linq.sql module pair: src/sql_expr.blood for typed expressions/predicates and src/sql_select.blood for SelectQ<T>; fixtures @derive(sql.Table, Eq, Show) with @sql.Table(name: ...) in sibling tests"
  - "Predicate construction pattern: private compare(col, x, op) writes the column via ColumnRef then Operand.write_cmp; optional filter helpers stay infallible returning sql.Query with deferred errors"
  - "TDD evidence pattern: failing test file committed first (test(05-01)), observed load refusal recorded at .gsd/tdd-evidence/05-01/task{1,2}-red.json, then implementation committed (feat(05-01))"

requirements-completed: [SQL-01, SQL-02, SQL-03, SQL-10]

coverage:
  - id: D1
    description: "namespace linq.sql typed model fixtures and SelectQ<T> tracer from/select/where rendering golden .Sqlite/.Postgres SQL with bound params and read-borrow to_query/build/to_sql parity"
    requirement: "SQL-01"
    verification:
      - kind: unit
        ref: "src/sql_select_tests.blood#sql tracer select from where build"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 120 passed failed=0 both modes after Task 1; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "full typed predicate layer eq..ge, Option/3VL IS NULL and deferred Usage, LIKE/NOT LIKE, IS NULL predicates, IN/NOT IN with empty/NULL semantics, BETWEEN with NULL rejection, and/or/not, col/col_as operands, opt/where_if and injection parameterization for both dialects"
    requirement: "SQL-02"
    verification:
      - kind: unit
        ref: "src/sql_expr_tests.blood#sql predicate comparisons"
        status: pass
      - kind: unit
        ref: "src/sql_expr_tests.blood#sql predicate option null 3vl"
        status: pass
      - kind: unit
        ref: "src/sql_expr_tests.blood#sql predicate like and null"
        status: pass
      - kind: unit
        ref: "src/sql_expr_tests.blood#sql predicate in lists and between"
        status: pass
      - kind: unit
        ref: "src/sql_expr_tests.blood#sql predicate logical and optional filters"
        status: pass
      - kind: unit
        ref: "src/sql_expr_tests.blood#sql predicate injection stays param"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 126 passed failed=0 both modes after Task 2; ok: 0 lint findings)"
        status: pass
    human_judgment: false

duration: "5 min (317 s)"
completed: 2026-12-26
status: complete
---

# Phase 05 Plan 01: Typed SQL Expression Layer and SelectQ Tracer Summary

**`namespace linq.sql` typed `@derive(sql.Table)` model, `SelectQ<T>` deferred builder with read-borrow `.Sqlite`/`.Postgres` golden rendering, and full predicate layer with Option/3VL safety and bound-parameter injection resistance**

## Performance

- **Duration:** 5 min (317 s)
- **Started:** 2026-12-26T21:27:31Z
- **Completed:** 2026-12-26T21:32:48Z
- **Tasks:** 2/2 completed
- **Files modified:** 4 (4 created, 0 modified)

## Accomplishments

- Task 1 (tracer): created `src/sql_expr.blood` (`namespace linq.sql`) with `CompareOp`, `ColumnRef<T>`, `Operand<T>`, `write_op`/`prim_expr`/`prim_cmp`, tracer `Operand<i64>`/`Operand<str>` impls, `ColumnRef<T>` for `sql.Col<T>`, `column_query`/`compare` helpers and `eq`; created `src/sql_select.blood` with `SetOp`, `Cte`, the full `SelectQ<T>` deferred field layout (16 enumerated fields), `base_select<T>`, `from<T>()`, `select`, `where`, `render_body`/`render_full`, `push_limit_offset` and read-borrow `to_query`/`build`/`to_sql`; created `src/sql_select_tests.blood` with `SelUser`/`SelOrder` `@derive(sql.Table, Eq, Show)` fixtures and test `sql tracer select from where build` covering metadata handles, default/explicit projections, both-dialect golden SQL with bound params, one builder rendering both dialects, and `to_sql`/`to_query` parity (D-01, D-02, D-08, SQL-01, SQL-03, SQL-10).
- Task 2: extended `src/sql_expr.blood` with `Expr<T>`, `TextKind` (`str`/`Option<str>`), the full concrete `Operand<T>` impl set (bool, i8, i16, i32, i64, u8, u16, u32, u64, f32, f64, str, Vec<u8>, sql.Val), the `Operand<Option<U>>` 3VL impl, `ColumnRef`/`Operand` impls for `Expr<T>` and `sql.Col<T>`, `val`/`col`/`col_as`, `ne`/`lt`/`le`/`gt`/`ge`, `like`/`not_like`, `is_null`/`is_not_null`, `in_list`/`not_in_list`, `between`, `and`/`or`/`not`, `opt` and `where_if`; created `src/sql_expr_tests.blood` with `ExprUser`/`ExprOrder` fixtures and six golden tests `sql predicate comparisons`, `sql predicate option null 3vl`, `sql predicate like and null`, `sql predicate in lists and between`, `sql predicate logical and optional filters`, `sql predicate injection stays param` (D-03, D-08, D-09, SQL-02, SQL-10).
- Tracer feedback gate: auto mode active (`workflow.auto_advance: true`); the Task 1 verify was re-run end-to-end after the GREEN commit and passed (120 tests dev/release, lint 0), logged `⚡ Tracer verified end-to-end — expanding` before Task 2.
- Full plan gate green: `blood check` → `ok: check`; `blood test` → `passed=126 failed=0`; `blood test --release` → `passed=126 failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; Task 1/Task 2/plan grep anchors exit 0; `package.blood`/`package.lock`/`blood-lint.json`/`AGENTS.md`/`docs/` unchanged; no `fn main`/`dbg`/`ffi`/`std.Unsafe` in new SQL sources.

## Task Commits

Each task was committed atomically (TDD RED → GREEN):

1. **Task 1 RED: Add failing sql tracer select tests** - `1d96667` (test)
2. **Task 1 GREEN: Implement typed sql expression core and SelectQ tracer** - `527cf1e` (feat)
3. **Task 2 RED: Add failing sql predicate tests** - `c811e3f` (test)
4. **Task 2 GREEN: Implement sql predicate layer with option 3vl and injection safety** - `c2d646c` (feat)

**Plan metadata:** commit created after this file (`docs(05-01): complete typed SQL expression layer and SelectQ tracer plan`)

_Note: Both tasks are TDD (`tdd="true"`); each has a separate RED and GREEN commit and no REFACTOR commit was needed._

## TDD Gate Compliance

- Task 1 (`type="tracer" tdd="true"`, behavior-adding): RED commit `1d96667` (`test(05-01): add failing sql tracer select tests`) precedes GREEN commit `527cf1e` (`feat(05-01): implement typed sql expression core and SelectQ tracer`).
  - **RED:** created `src/sql_select_tests.blood` with `SelUser`/`SelOrder` fixtures and `sql tracer select from where build`; `blood test` exited 2 with `refused=1` — `[load] rejected unbound_name: linq.sql.from is not bound ... at src/sql_select_tests.blood:39:14` (listed=0 picked=0 executed=0 passed=0 failed=0 skipped=0 refused=1). Semantic assessment: intentional RED, the new test file is refused solely because `namespace linq.sql` and its `from<T>()` entry do not exist yet; no unrelated failures.
  - **GREEN:** created `src/sql_expr.blood` (CompareOp/ColumnRef/Operand/eq) and `src/sql_select.blood` (SetOp/Cte/SelectQ/from/select/where/render/build/to_sql/to_query); `blood check` ok, `blood test` 120 passed failed=0, `blood test --release` 120 passed failed=0, `blood lint` 0 findings; Task 1 grep anchor exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/05-01/task1-red.json` (`gsd_run check tdd-red-evidence` → `INVALID_RED (invalid_record)` — Blood 0.0.24 output format unsupported, semanticAssessment recorded, matching Phase 1/02 and 03-01..03-05 precedent).
- Task 2 (`type="auto" tdd="true"`, behavior-adding): RED commit `c811e3f` (`test(05-01): add failing sql predicate tests`) precedes GREEN commit `c2d646c` (`feat(05-01): implement sql predicate layer with option 3vl and injection safety`).
  - **RED:** created `src/sql_expr_tests.blood` with `ExprUser`/`ExprOrder` fixtures and six predicate tests; `blood test` exited 2 with `refused=1` — `[load] rejected unbound_name: linq.sql.ne` at lines 29:24 and 91:34, `linq.sql.like` at 131:28 and 273:38, `linq.sql.in_list` at 164:24, `linq.sql.and` at 205:26 (listed=0 picked=0 executed=0 passed=0 failed=0 skipped=0 refused=1). Semantic assessment: intentional RED, the new predicate test file is refused solely because the Task 2 predicate layer is not implemented yet; no unrelated failures.
  - **GREEN:** extended `src/sql_expr.blood` with `Expr<T>`, `TextKind`, the concrete `Operand<T>` impl set plus `Option<U>` 3VL impl, `Expr`/`Col` operand impls, `col`/`col_as`/`val`, `ne..ge`, `like`/`not_like`, `is_null`/`is_not_null`, `in_list`/`not_in_list`, `between`, `and`/`or`/`not`, `opt`, `where_if`; `blood check` ok, `blood test` 126 passed failed=0, `blood test --release` 126 passed failed=0, `blood lint` 0 findings; Task 2 grep anchor exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/05-01/task2-red.json` (`INVALID_RED (invalid_record)`, semanticAssessment recorded).
- No REFACTOR commit needed for either task. Gate regex check: `test(05-01)` commits `c811e3f`, `1d96667` and `feat(05-01)` commits `c2d646c`, `527cf1e` present; GREEN commits follow their RED commits.

## Files Created/Modified

- `src/sql_expr.blood` - new `namespace linq.sql` expression/predicate module: `Expr<T>`, `CompareOp`, `ColumnRef<T>`, `Operand<T>`, `TextKind`, concrete `Operand<T>` impls for bool/i8/i16/i32/i64/u8/u16/u32/u64/f32/f64/str/`Vec<u8>`/`sql.Val`, `Operand<Option<U>>` 3VL impl, `ColumnRef`/`Operand` for `Expr<T>` and `sql.Col<T>`, `val`/`col`/`col_as`, `eq`/`ne`/`lt`/`le`/`gt`/`ge`, `like`/`not_like`, `is_null`/`is_not_null`, `in_list`/`not_in_list`, `between`, `and`/`or`/`not`, `opt`, `where_if` — all with `///` docs naming C# analogues and bound-parameter guarantees
- `src/sql_select.blood` - new `namespace linq.sql` SELECT builder module: `SetOp`, `Cte`, `SelectQ<T>` full deferred layout (default_projs, projs, from, joins, distinct_flag, wheres, groups, havings, orders, limit_n, offset_n, ctes, first_arm, rest, prepare_mode, err), `base_select<T>`, `from<T>()`, `SelectQ.select`, `SelectQ.where`, `render_body`/`render_full`/`push_limit_offset`, read-borrow `SelectQ.to_query`/`build`/`to_sql` — all with `///` docs naming C# analogues
- `src/sql_select_tests.blood` - new `namespace linq` test file: `SelUser`/`SelOrder` `@derive(sql.Table, Eq, Show)` fixtures and `sql tracer select from where build` tracer golden test (metadata handles, both dialects, one builder read-borrow, `to_sql`/`to_query` parity)
- `src/sql_expr_tests.blood` - new `namespace linq` test file: `ExprUser`/`ExprOrder` fixtures and six tests covering comparisons, Option/3VL, LIKE/NULL, IN/NOT IN/BETWEEN, logical/optional filters with captured `opt` parameter and preserved `where_if` error, and injection safety

## Decisions Made

- `namespace linq.sql` reuses `@derive(sql.Table)`/`sql.Col<T>`/`sql.Table` only (no second schema or derive); `from<T>()` starts from `T.table()` with default `T.cols()` and the first explicit `select` replaces the default projection (D-01, SQL-01).
- `SelectQ<T>` holds the full deferred layout; move-chain methods consume `move q` while `to_query`/`build`/`to_sql` read-borrow `q` so one builder renders both dialects without clone (D-02, SQL-03).
- All SQL is assembled only through `sql.begin`/`lit`/`push_query`/`push_to_val`/`push_val`/`record_error`/`finish` and rendered by `sql.Query.build(dialect)`; identifiers flow through `sql.Col`/`Col.of` and every caller value binds as `sql.Val` with fixed tokens only in `lit` (D-02, D-08, SQL-10).
- `Operand<T>`/`ColumnRef<T>`/`TextKind` tie operand types to column types; `Option<U>` maps `None` to `IS NULL`/`IS NOT NULL` for `eq`/`ne` and records deferred `sql.Error.Usage` for ordering and `between`; `in_list`/`not_in_list` delegate to pkg/sql (empty `1 = 0`/`1 = 1`, NULL 3VL) (D-03, SQL-02).
- `where_if(false, errored pred)` preserves the error instead of dropping the predicate; `where` ignores only empty ok predicates; `not(empty)` stays empty; `opt(None, f)` never calls `f` and inline capturing closures work for `Some` (D-03, D-09).
- TDD RED evidence recorded semantically for both tasks: Blood 0.0.24 test output format is unsupported by `gsd_run check tdd-red-evidence` (`INVALID_RED invalid_record`), matching Phase 1/02 and 03-01..03-05 precedent.
- Tracer feedback gate (auto mode active: `workflow.auto_advance: true`) re-ran the Task 1 verify green and logged tracer verified end-to-end before expanding to Task 2.
- Shared requirement IDs `SQL-01`, `SQL-02`, `SQL-03`, `SQL-10` (also declared by sibling plans 05-03/05-06) stayed blocked by the ready-ids gate; none marked complete here.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- **TDD RED classifier format gap (same as Phase 1/02/03/04):** `gsd_run check tdd-red-evidence` supports TAP/JUnit/swift-testing/unittest/go-test only; Blood 0.0.24 `blood test` output is detected as `format: unknown`, yielding `INVALID_RED (invalid_record)`. RED was validated semantically for both tasks: Task 1 exited 2 with `refused=1` naming unbound `linq.sql.from`; Task 2 exited 2 with `refused=1` naming missing `linq.sql.ne`/`like`/`in_list`/`and`. Evidence records with `semanticAssessment` are at `.gsd/tdd-evidence/05-01/task{1,2}-red.json` (ignored evidence directory).
- **Shared requirements SQL-01, SQL-02, SQL-03, SQL-10 stayed blocked by ready-ids gate:** all four are also declared by sibling plans (`05-03`, `05-06`, etc. with no SUMMARY yet), so `requirements.ready-ids` returns `ready: []` with all four in `blocked`; `REQUIREMENTS.md` is not marked complete here, matching the Phase 2/3/4 shared-ID precedent.
- **Plan bookkeeping count discrepancies:** the plan prose says "full 17-field layout" for `SelectQ<T>` and "15 concrete `Operand<T>` impls", while the enumerated field list has 16 fields and the enumerated concrete operand type list has 14 types (bool, i8, i16, i32, i64, u8, u16, u32, u64, f32, f64, str, `Vec<u8>`, `sql.Val`). Implemented the exact enumerated lists (matching 05-RESEARCH's probe and the 05-03 interface, which also lists the same 16 fields); no extra field or impl was invented.
- **Sequential execution on main:** the repo uses `branching_strategy: none`; per the orchestrator's sequential-mode dispatch on the main working tree, all four task commits were made directly on `main` (consistent with plans 01-01 through 04-03).

## Threat Flags

None — no new security-relevant surface beyond the plan's threat model. Plan mitigations implemented: T-05-01 every predicate operand flows through `Operand.write_cmp`/`write_expr` (`push_to_val`/`push_val`) with fixed tokens in `lit`, and `sql predicate injection stays param` proves an evil value stays in `params` with no `DROP` in SQL; T-05-02 identifiers/aliases flow through `sql.Col`/`Col.of`/`push_ident`-validated pkg/sql paths and invalid `col_as` alias fails build with `sql.Error.Usage`; T-05-03 `Option<U>` maps `None` to `IS NULL`/`IS NOT NULL` for `eq`/`ne`, rejects NULL ordering/`between` with deferred `Usage`, and delegates `in_list`/`not_in_list` to pkg/sql (`1 = 0`/`1 = 1`, NULL 3VL); T-05-04 rendering uses only `sql.begin`/`lit`/`push_query`/`push_to_val`/`finish` and `sql.Query.build(dialect)` with no raw fragment smuggling; T-05-05 errored predicates are non-empty and preserved (`where`, `where_if(false, errored)`, `not`, `and`/`or`); T-05-SC `package.blood`/`package.lock`/`blood-lint.json`/`AGENTS.md`/`docs/` untouched, `blood pkg lock --offline` → 9 verified dependencies, no `blood pkg add`, no `ffi`/`std.Unsafe`/`fn main`/`dbg`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Phase 5 plan 05-01 is complete on Blood 0.0.24: `ns linq.sql` typed expression/predicate layer and `SelectQ<T>` tracer render golden SQL for `.Sqlite` and `.Postgres` with 126 tests passing in dev and release, 0 lint findings, 9 verified dependencies, and manifest/lock/lint config unchanged.
- Ready for `05-02` (scalar expressions, aggregates, CASE) and `05-03` (SELECT builder core) which extend `src/sql_expr.blood`/`src/sql_expr_tests.blood` and `src/sql_select.blood`/`src/sql_select_tests.blood` on the exact interfaces provided here. Shared requirements `SQL-01`, `SQL-02`, `SQL-03`, `SQL-10` remain blocked until all declaring siblings produce summaries. No blockers.

---

## Self-Check: PASSED

- Created files exist: `src/sql_expr.blood`, `src/sql_select.blood`, `src/sql_select_tests.blood`, `src/sql_expr_tests.blood`.
- Commits exist and are ancestors of HEAD: `1d96667`, `527cf1e`, `c811e3f`, `c2d646c`.
- Frontmatter reconciliation: `plan_head_before` `80e33b7a0f0a7980cf6732eeee12662af73eccf7` → `plan_head_after` `c2d646c604db2e256f0aec347ec306a0d1972023` count 4 = `commits: 4` (`actuals.tasks: 2`, `actuals.tokens: 10491` = 41967 diff chars / 4).
- Plan verification commands pass: `blood check` → `ok: check`; `blood test` → `passed=126 failed=0`; `blood test --release` → `passed=126 failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; plan anchor greps exit 0; `package.blood`/`package.lock`/`blood-lint.json`/`AGENTS.md`/`docs/` unchanged; no `fn main`/`dbg`/`ffi`/`std.Unsafe` in `src/sql_*.blood`.
- TDD gate: `test(05-01)` commits `1d96667`, `c811e3f` precede `feat(05-01)` commits `527cf1e`, `c2d646c`; no `refactor(05-01)` needed.
- Coverage block classification complete (D1–D2 both `human_judgment: false` with passing automated verification).

---
*Phase: 05-typed-sql-builder-core*
*Completed: 2026-12-26*
