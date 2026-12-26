---
phase: 05-typed-sql-builder-core
plan: 02
subsystem: "linq typed SQL builder: scalar expressions, typed aggregates, CASE builders and Expr rendering"
tags: [blood-0.0.24, linq, sql-builder, linq-sql, Expr, aggregates, CASE, bind-params, tdd]

requires:
  - phase: 05-typed-sql-builder-core
    provides: "05-01: namespace linq.sql Expr<T>, ColumnRef<T>/Operand<T>/TextKind traits, predicate layer and SelectQ<T> tracer with read-borrow build/to_sql/to_query"
provides:
  - "src/sql_expr.blood (namespace linq.sql): arg_query/bin_expr/fn1 helpers, add/sub/mul/div, lower/upper/coalesce, count_all/count/sum/avg/min/max and Expr.to_query/build/to_sql"
  - "src/sql_expr.blood (namespace linq.sql): SimpleCase<T>, SimpleCaseR<T, U>, SearchedCase<T>, case_of/case_when, .when/.else_/.end and private render_simple_case/render_searched_case"
  - "src/sql_expr_tests.blood: six golden tests sql scalar arithmetic, sql scalar lower upper coalesce, sql aggregate expressions, sql case simple, sql case searched, sql case without else"
affects: [05-03, 05-04, 05-05, 05-06, phase-5, phase-6]

actuals:
  tokens: 6615
  tasks: 2
  commits: 4
  plan_head_before: 5dbb19a3899d8bd8851a566d2158d731118f13b6
  plan_head_after: 39be3a35e84a3bdedbebf186d9547dd62ecf67e6

tech-stack:
  added: []
  patterns:
    - "Scalar/aggregate expression builders: every operand flows through Operand.write_expr (bound push_to_val holes or pushed column/expr queries) while fixed function/operator tokens use QueryBuilder.lit only; arithmetic is always parenthesized; avg returns Expr<f64>"
    - "CASE builder family: move-chain case_of/case_when -> SimpleCase/SimpleCaseR/SearchedCase with .when/.else_/.end; .else_ returns Expr<T>, .end() returns Expr<Option<T>> without ELSE; moved structs are destructured and branch queries pushed by index without cloning"
    - "Expr render surface: read-borrow Expr.build(dialect)/to_sql(dialect) delegate to sql.Query.build(dialect) so one Expr renders .Sqlite and .Postgres; Expr.to_query consumes move e and returns the inner sql.Query"

key-files:
  created: []
  modified:
    - src/sql_expr.blood
    - src/sql_expr_tests.blood

key-decisions:
  - "Scalar arithmetic add/sub/mul/div share private bin_expr which wraps every operation in parentheses so nested expressions render ((... ) * ?) and never rely on operator precedence (D-07, SQL-13)"
  - "lower/upper accept T: TextKind + ColumnRef<T> (str and Option<str>) and render fixed LOWER/UPPER tokens around the column/expression; coalesce takes two Operand<T>; aggregates count_all/count/sum/avg/min/max return Expr<u64>/Expr<T>/Expr<f64> and accept columns or Expr<T> operands (D-06, SQL-05, SQL-13)"
  - "Expr.build/to_sql read-borrow e and delegate to sql.Query.build(dialect)? so one expression renders .Sqlite then .Postgres; Expr.to_query consumes move e (D-07, D-10)"
  - "CASE builders: SimpleCase/SimpleCaseR/SearchedCase store sql.Query branches built via arg_query so all WHEN/THEN/ELSE operands become bound parameters or pushed column/expr SQL; .else_ returns Expr<U>/Expr<T>, .end() returns Expr<Option<U>>/Expr<Option<T>> with no ELSE (D-07, SQL-13)"
  - "TDD RED evidence recorded semantically for both tasks: Blood 0.0.24 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02/03/04 and 05-01 precedent"
  - "Shared requirement IDs SQL-05, SQL-10, SQL-13 (also declared by sibling plans) stayed blocked by the ready-ids gate; none marked complete here"

patterns-established:
  - "Operand wrapping: arg_query(x: Operand<T>) turns any operand into sql.Query via write_expr; bin_expr/coalesce/CASE renderers splice operands and fixed tokens into one QueryBuilder"
  - "CASE chain rendering: let Struct { field, ... } = move c; push (arg_query(v), arg_query(r)) into Vec<(sql.Query, sql.Query)>; iterate by index with push_query; read-borrow build renders both dialects"
  - "TDD evidence pattern: failing test file committed first (test(05-02)), observed load refusal recorded at .gsd/tdd-evidence/05-02/task{1,2}-red.json, then implementation committed (feat(05-02))"

requirements-completed: [SQL-05, SQL-10, SQL-13]

coverage:
  - id: D1
    description: "Scalar expressions: val/col/col_as, parenthesized add/sub/mul/div, lower/upper/coalesce, read-borrow Expr.build/to_sql and consuming Expr.to_query with bound params for .Sqlite and .Postgres"
    requirement: "SQL-13"
    verification:
      - kind: unit
        ref: "src/sql_expr_tests.blood#sql scalar arithmetic"
        status: pass
      - kind: unit
        ref: "src/sql_expr_tests.blood#sql scalar lower upper coalesce"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 132 passed failed=0 both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Typed aggregate expressions: count_all/count/sum/avg (avg typed Expr<f64>)/min/max over columns and Expr<T> operands, usable in predicates such as gt(sum(age), 100i64) and sum(add(age, 1i64))"
    requirement: "SQL-05"
    verification:
      - kind: unit
        ref: "src/sql_expr_tests.blood#sql aggregate expressions"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (132 passed failed=0 both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Simple and searched CASE builders: case_of/case_when, .when/.else_/.end, bound WHEN/THEN/ELSE operands, column/expression results, no-ELSE Expr<Option<T>> and malicious result string parameterization for both dialects"
    requirement: "SQL-13"
    verification:
      - kind: unit
        ref: "src/sql_expr_tests.blood#sql case simple"
        status: pass
      - kind: unit
        ref: "src/sql_expr_tests.blood#sql case searched"
        status: pass
      - kind: unit
        ref: "src/sql_expr_tests.blood#sql case without else"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (132 passed failed=0 both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Dialect-correct expression/CASE rendering through sql.Query.build: ? placeholders for .Sqlite and $n for .Postgres with exact Vec<sql.Val> order and no literal values in SQL text"
    requirement: "SQL-10"
    verification:
      - kind: unit
        ref: "src/sql_expr_tests.blood#sql scalar lower upper coalesce (to_sql/to_query parity)"
        status: pass
      - kind: unit
        ref: "src/sql_expr_tests.blood#sql case searched (evil result in params only)"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (132 passed failed=0 both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false

duration: "4 min (274 s)"
completed: 2026-12-26
status: complete
---

# Phase 05 Plan 02: Scalar Expressions, Typed Aggregates and CASE Builders Summary

**Scalar expressions, typed aggregates and simple/searched CASE builders rendering parenthesized, bound-parameter SQL for SQLite and PostgreSQL**

## Performance

- **Duration:** 4 min (274 s)
- **Started:** 2026-12-26T21:37:03Z
- **Completed:** 2026-12-26T21:41:37Z
- **Tasks:** 2/2 completed
- **Files modified:** 2 (0 created, 2 modified)

## Accomplishments

- Task 1 (TDD RED→GREEN): extended `src/sql_expr.blood` with private `arg_query`/`bin_expr`/`fn1` helpers, `add`/`sub`/`mul`/`div` (parenthesized `Operand.write_expr` SQL), `lower`/`upper`/`coalesce`, typed aggregates `count_all`/`count`/`sum`/`min`/`max`/`avg` (`avg` returns `Expr<f64>`, aggregates accept columns or `Expr<T>`), plus read-borrow `Expr.build`/`Expr.to_sql` and consuming `Expr.to_query`; added golden tests `sql scalar arithmetic`, `sql scalar lower upper coalesce`, `sql aggregate expressions` covering both dialects and exact parameter vectors (D-06, D-07, D-10, SQL-05, SQL-10, SQL-13).
- Task 2 (TDD RED→GREEN): extended `src/sql_expr.blood` with `SimpleCase<T>`, `SimpleCaseR<T, U>`, `SearchedCase<T>`, `case_of`, `case_when`, `.when`/`.else_`/`.end` and private `render_simple_case`/`render_searched_case`; every WHEN/THEN/ELSE operand goes through `arg_query` (`Operand.write_expr`) and only fixed tokens use `lit`; `.else_` returns `Expr<U>`/`Expr<T>`, `.end()` returns `Expr<Option<U>>`/`Expr<Option<T>>` with no `ELSE`; added golden tests `sql case simple`, `sql case searched`, `sql case without else` (column/expression results, malicious result string bound as parameter, both dialects).
- Full plan gate: `blood check` → `ok: check`; `blood test` → `passed=132 failed=0`; `blood test --release` → `passed=132 failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; Task 1/Task 2/plan grep anchors exit 0; only `src/sql_expr.blood` and `src/sql_expr_tests.blood` changed since plan head; no `fn main`/`dbg`/`ffi`/`std.Unsafe`.

## Task Commits

Each task was committed atomically (TDD RED → GREEN):

1. **Task 1 RED: Add failing sql scalar/aggregate tests** - `eefde7c` (test)
2. **Task 1 GREEN: Implement sql scalar expressions, aggregates and Expr render helpers** - `d0d9436` (feat)
3. **Task 2 RED: Add failing sql case tests** - `26269d9` (test)
4. **Task 2 GREEN: Implement simple and searched sql case builders** - `39be3a3` (feat)

**Plan metadata:** commit created after this file (`docs(05-02): complete scalar expressions types and case builders plan`)

_Note: Both tasks are TDD (`tdd="true"`); each has a separate RED and GREEN commit and no REFACTOR commit was needed._

## TDD Gate Compliance

- Task 1 (`type="auto" tdd="true"`, behavior-adding): RED commit `eefde7c` (`test(05-02): add failing sql scalar expression and aggregate tests`) precedes GREEN commit `d0d9436` (`feat(05-02): implement sql scalar expressions aggregates and expr render helpers`).
  - **RED:** added `sql scalar arithmetic`, `sql scalar lower upper coalesce` and `sql aggregate expressions` to `src/sql_expr_tests.blood`; `blood test` exited 2 with `refused=1` — `[load] rejected unbound_name: linq.sql.add` at `src/sql_expr_tests.blood:306:26`, `linq.sql.lower` at `335:30`, `linq.sql.count_all` at `384:24` (listed=0 picked=0 executed=0 passed=0 failed=0 skipped=0 refused=1). Semantic assessment: intentional RED, the new tests are refused solely because the Task 1 scalar/aggregate/Expr-render functions are not implemented yet; no unrelated failures.
  - **GREEN:** extended `src/sql_expr.blood` with `arg_query`/`bin_expr`/`fn1`, `add`/`sub`/`mul`/`div`, `lower`/`upper`/`coalesce`, `count_all`/`count`/`sum`/`min`/`max`/`avg`, `Expr.to_query`/`build`/`to_sql`; `blood check` ok, `blood test` 132 passed failed=0, `blood test --release` 132 passed failed=0, `blood lint` 0 findings; Task 1 grep anchor exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/05-02/task1-red.json` (`gsd_run check tdd-red-evidence` → `INVALID_RED (invalid_record)` — Blood 0.0.24 output format unsupported, semanticAssessment recorded, matching Phase 1/02/03/04 and 05-01 precedent).
- Task 2 (`type="auto" tdd="true"`, behavior-adding): RED commit `26269d9` (`test(05-02): add failing sql case tests`) precedes GREEN commit `39be3a3` (`feat(05-02): implement simple and searched sql case builders`).
  - **RED:** added `sql case simple`, `sql case searched` and `sql case without else` to `src/sql_expr_tests.blood`; `blood test` exited 2 with `refused=1` — `[load] rejected unbound_name: linq.sql.case_of` at `src/sql_expr_tests.blood:438:18` and `linq.sql.case_when` at `463:18` and `522:56` (listed=0 picked=0 executed=0 passed=0 failed=0 skipped=0 refused=1). Semantic assessment: intentional RED, the new CASE tests are refused solely because `case_of`/`case_when` and the CASE builders are not implemented yet; no unrelated failures.
  - **GREEN:** extended `src/sql_expr.blood` with `SimpleCase`/`SimpleCaseR`/`SearchedCase`, `case_of`/`case_when`, `.when`/`.else_`/`.end`, `render_simple_case`/`render_searched_case`; `blood check` ok, `blood test` 132 passed failed=0, `blood test --release` 132 passed failed=0, `blood lint` 0 findings; Task 2 grep anchor exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/05-02/task2-red.json` (`INVALID_RED (invalid_record)`, semanticAssessment recorded).
- No REFACTOR commit needed for either task. Gate regex check: `test(05-02)` commits `eefde7c`, `26269d9` and `feat(05-02)` commits `d0d9436`, `39be3a3` present; each GREEN commit descends from its RED commit.

## Files Created/Modified

- `src/sql_expr.blood` - extended `namespace linq.sql` expression module: `arg_query`/`bin_expr`/`fn1` helpers, `add`/`sub`/`mul`/`div`, `lower`/`upper`/`coalesce`, `count_all`/`count`/`sum`/`min`/`max`/`avg`, `Expr.to_query`/`build`/`to_sql`, `SimpleCase<T>`/`SimpleCaseR<T, U>`/`SearchedCase<T>`, `case_of`/`case_when`, `.when`/`.else_`/`.end`, `render_simple_case`/`render_searched_case` — all with `///` docs naming C# analogues and bound-parameter guarantees
- `src/sql_expr_tests.blood` - added six golden tests: `sql scalar arithmetic`, `sql scalar lower upper coalesce`, `sql aggregate expressions`, `sql case simple`, `sql case searched`, `sql case without else` covering exact SQL and `Vec<sql.Val>` order for `.Sqlite` and `.Postgres`

## Decisions Made

- Scalar arithmetic `add`/`sub`/`mul`/`div` share private `bin_expr`, which wraps every operation in parentheses so nested expressions render `((\"age\" + ?) * ?)` and never rely on precedence (D-07, SQL-13).
- `lower`/`upper` accept `T: TextKind` + `ColumnRef<T>` (implemented for `str`/`Option<str>`) and render fixed `LOWER`/`UPPER` tokens around the column/expression; `coalesce` takes two `Operand<T>` values; aggregates `count_all`/`count`/`sum`/`avg`/`min`/`max` return `Expr<u64>`/`Expr<T>`/`Expr<f64>` and accept columns or `Expr<T>` operands (D-06, SQL-05, SQL-13).
- `Expr.build`/`Expr.to_sql` read-borrow `e` and delegate to `sql.Query.build(dialect)?` so one expression renders `.Sqlite` then `.Postgres`; `Expr.to_query` consumes `move e` and returns the inner `sql.Query` (D-07, D-10).
- CASE builders `SimpleCase`/`SimpleCaseR`/`SearchedCase` store `sql.Query` branches built via `arg_query` so all WHEN/THEN/ELSE operands become bound parameters or pushed column/expr SQL; `.else_` returns `Expr<U>`/`Expr<T>`, `.end()` returns `Expr<Option<U>>`/`Expr<Option<T>>` with no `ELSE` (D-07, SQL-13).
- TDD RED evidence recorded semantically for both tasks: Blood 0.0.24 test output format is unsupported by `gsd_run check tdd-red-evidence` (`INVALID_RED invalid_record`), matching Phase 1/02/03/04 and 05-01 precedent.
- Shared requirement IDs `SQL-05`, `SQL-10`, `SQL-13` (also declared by sibling plans in Phase 5) stayed blocked by the ready-ids gate; none marked complete here.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- **TDD RED classifier format gap (same as Phase 1/02/03/04/05-01):** `gsd_run check tdd-red-evidence` supports TAP/JUnit/swift-testing/unittest/go-test only; Blood 0.0.24 `blood test` output is detected as `format: unknown`, yielding `INVALID_RED (invalid_record)`. RED was validated semantically for both tasks: Task 1 exited 2 with `refused=1` naming unbound `linq.sql.add`/`lower`/`count_all`; Task 2 exited 2 with `refused=1` naming unbound `linq.sql.case_of`/`case_when`. Evidence records with `semanticAssessment` are at `.gsd/tdd-evidence/05-02/task{1,2}-red.json` (ignored evidence directory).
- **Shared requirements SQL-05, SQL-10, SQL-13 stayed blocked by ready-ids gate:** all three are also declared by sibling plans (05-03..05-06 with no SUMMARY yet), so `requirements.ready-ids` returns an empty ready list; `REQUIREMENTS.md` is not marked complete here, matching the 05-01 and earlier-phases shared-ID precedent.
- **Sequential execution on main:** the repo uses `branching_strategy: none`; per the orchestrator's sequential-mode dispatch on the main working tree, all four task commits were made directly on `main` (consistent with plans 01-01 through 05-01).

## Threat Flags

None — no new security-relevant surface beyond the plan's threat model. Plan mitigations implemented: T-05-06 every arithmetic/coalesce/CASE WHEN/THEN/ELSE operand flows through `Operand.write_expr`/`arg_query` (`push_to_val`/`push_val`) with fixed tokens only in `lit`; T-05-07 generic `Operand<T>`/`ColumnRef<T>`/`TextKind` bounds tie operands to columns/types, `bin_expr` always parenthesizes, `avg` returns `Expr<f64>` while `sum`/`min`/`max` return `Expr<T>`, and golden tests assert nested parenthesization and both-dialect placeholders; T-05-08 expression/CASE composition uses `push_query`/`push_to_val` deferred error propagation and `Expr.build`/`to_sql` fail `sql.Error`; T-05-09 only `sql.Error` surfaces and `sql case searched` asserts the malicious result string stays in `params` and never appears in SQL; T-05-SC `package.blood`/`package.lock`/`blood-lint.json`/`AGENTS.md`/`docs/` untouched, `blood pkg lock --offline` → `pkg: 9 verified dependencies`, no `blood pkg add`, no `ffi`/`std.Unsafe`/`fn main`/`dbg`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Phase 5 plan 05-02 is complete on Blood 0.0.24: `linq.sql` now has scalar expressions (`add`/`sub`/`mul`/`div`, `lower`/`upper`/`coalesce`), typed aggregates (`count_all`/`count`/`sum`/`avg`/`min`/`max`) and simple/searched CASE builders, with 132 tests passing in dev and release, 0 lint findings, 9 verified dependencies, and manifest/lock/lint config unchanged.
- Ready for `05-03` (SELECT builder core), `05-04` (joins/grouping/aggregates using these `Expr<T>` values in projections/HAVING/ORDER BY), `05-05` (extended SQL) and `05-06` (integration tests/docs), which build on the exact expression/aggregate/CASE interfaces provided here. Shared requirements `SQL-05`, `SQL-10`, `SQL-13` remain blocked until all declaring siblings produce summaries. No blockers.

---

## Self-Check: PASSED

- Modified files exist: `src/sql_expr.blood`, `src/sql_expr_tests.blood`.
- Commits exist and are ancestors of HEAD: `eefde7c`, `d0d9436`, `26269d9`, `39be3a3`.
- Frontmatter reconciliation: `plan_head_before` `5dbb19a3899d8bd8851a566d2158d731118f13b6` → `plan_head_after` `39be3a35e84a3bdedbebf186d9547dd62ecf67e6` count 4 = `commits: 4` (`actuals.tasks: 2`, `actuals.tokens: 6615` = 26461 diff chars / 4).
- Plan verification commands pass: `blood check` → `ok: check`; `blood test` → `passed=132 failed=0`; `blood test --release` → `passed=132 failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; Task 1/Task 2/plan anchor greps exit 0; only `src/sql_expr.blood` and `src/sql_expr_tests.blood` changed since plan head; no `fn main`/`dbg`/`ffi`/`std.Unsafe` in changed sources.
- TDD gate: `test(05-02)` commits `eefde7c`, `26269d9` precede `feat(05-02)` commits `d0d9436`, `39be3a3`; no `refactor(05-02)` needed.
- Coverage block classification complete (D1–D4 all `human_judgment: false` with passing automated verification).

---
*Phase: 05-typed-sql-builder-core*
*Completed: 2026-12-26*
