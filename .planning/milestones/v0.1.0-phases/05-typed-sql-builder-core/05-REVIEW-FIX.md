---
phase: 05-typed-sql-builder-core
fixed_at: 2026-12-26T22:48:27Z
review_path: .planning/phases/05-typed-sql-builder-core/05-REVIEW.md
iteration: 1
findings_in_scope: 5
fixed: 5
skipped: 0
status: all_fixed
---

# Phase 05: Code Review Fix Report

**Fixed at:** 2026-12-26T22:48:27Z
**Source review:** `.planning/phases/05-typed-sql-builder-core/05-REVIEW.md`
**Iteration:** 1

**Summary:**
- Findings in scope: 5
- Fixed: 5
- Skipped: 0

## Fixed Issues

### CR-01: SQLite gate for `INTERSECT ALL` / `EXCEPT ALL` bypassed through nested subqueries and CTEs

**Files modified:** `src/sql_select.blood`, `src/sql_extended_tests.blood`
**Commit:** `8f5849c`
**Status:** fixed: requires human verification
**Applied fix:** Added rendered-SQL validation (`sqlite_set_op_all_in_sql`) for SQLite in `SelectQ.build` and `SelectQ.to_query_for`. Because `exists`/`in_subquery`/`from_subquery`/`cte` flatten nested `SelectQ` metadata into `sql.Query` and set-operation tokens are emitted verbatim by `set_op_sql`, checking the rendered SQL catches `INTERSECT ALL`/`EXCEPT ALL` at any nesting depth while leaving PostgreSQL rendering untouched. Added `sql extended nested set op all gate` regression coverage for `exists`, `in_subquery`, `from_subquery`, `cte`, nested set-op arm, `to_sql`, `to_query_for`, and `PrepareMode` preservation (SQLite fails with `sql.Error.Usage`; PostgreSQL renders golden SQL).

### WR-01: `SelectQ.count()` dropped deferred errors from discarded projections/ordering

**Files modified:** `src/sql_select.blood`, `src/sql_select_tests.blood`
**Commit:** `d410bce`
**Status:** fixed: requires human verification
**Applied fix:** Added `query_deferred_error` and `discarded_query_error`; `count()` now preserves the first deferred error among existing `err`, `default_projs`, discarded `projs`, and discarded `orders` (first-error-wins, extracting the original error via `sql.Query.build`). Added `sql select count preserves discarded errors` tests for invalid `select_as` alias, later projections, invalid `order_by` identifier, and default-projection errors on both dialects where applicable.

### WR-02: Empty `sql.Query` fragments in `select_query`, join table, and CASE conditions produced broken SQL

**Files modified:** `src/sql_select.blood`, `src/sql_expr.blood`, `src/sql_select_tests.blood`, `src/sql_expr_tests.blood`
**Commit:** `c9bbc3d`
**Status:** fixed: requires human verification
**Applied fix:** `SelectQ.select_query` now records deferred `sql.Error.Usage` and does not add an empty projection; `join_query` rejects an empty `table` with deferred `Usage` without writing `AS`/`ON` (preserving an errored `on`/`table`); `render_searched_case` records deferred `Usage` when a searched-CASE condition is empty (errored conditions still propagate via `push_query`) while empty simple-CASE paths are unaffected. Added regression tests `sql empty raw query fragments reject` and `sql case empty condition rejects` for both dialects and `end()`/`else_()` forms.

### IN-01: Documentation incompletely listed the `sql.Query` trust boundary

**Files modified:** `docs/sql-builder.md`, `docs/contract.md`
**Commit:** `58fe0a5`
**Status:** fixed
**Applied fix:** Expanded the safety/contract sections to state that every `sql.Query` parameter is a trusted SQL-fragment input, enumerating `select_query`, `from_query`, join `table`/`on`, `where`/`where_if`/`having`, `and`/`or`/`not`, `opt` closure results, `case_when`/`SearchedCase.when` conditions, and `order_by` items; clarified that only builder output, typed handles, or fixed validated fragments are allowed and that raw user input must never reach `sql.frag`/`sql.unsafe_raw` through any of these positions.

### IN-02: PostgreSQL `SUM`/`AVG` type documentation inaccurately generalized to `NUMERIC` → `Val.Text`

**Files modified:** `docs/sql-builder.md`, `docs/operators.md`
**Commit:** `dda164d`
**Status:** fixed
**Applied fix:** Documented PostgreSQL `SUM`/`AVG` result types per `@derive(sql.Table)` type mapping and `pkg/sql.pg` decoding: `INTEGER` columns (`i8`/`i16`/`i32`/`u8`/`u16`) → `SUM` `BIGINT` (`Val.Int`) / `AVG` `NUMERIC` (`Val.Text`); `BIGINT` columns (`i64`/`u32`/`u64`) → both `NUMERIC` (`Val.Text`); `f32` (`REAL`) → `SUM` `REAL` / `AVG` `DOUBLE PRECISION` (`Val.Real`); `f64` (`DOUBLE PRECISION`) → both `DOUBLE PRECISION` (`Val.Real`); `Option<T>` uses the same underlying type and `MIN`/`MAX` preserve the argument type. Updated both `docs/sql-builder.md` and `docs/operators.md` consistently.

## Skipped Issues

None.

## Verification

Verification ran in the isolated worktree
`/home/dzmitry/Coding/linq-blood-lang/.claude/worktrees/rf-05-3319063-1798324985`
(branch `gsd-reviewfix/05-3319063`, final commit `dda164d`), not in the main checkout:

- `blood check` → `ok: check`
- `blood test` → `picked=163 executed=44 passed=163 failed=0 skipped=0 refused=0 cached=119`
- `blood test --release` → `picked=163 executed=163 passed=163 failed=0 skipped=0 refused=0`
- `blood lint` → `ok: 0 lint findings`
- `blood pkg lock --offline` → `pkg: 9 verified dependencies`
- `package.blood`, `package.lock`, and `blood-lint.json` were not modified.

---

_Fixed: 2026-12-26T22:48:27Z_
_Fixer: the agent (gsd-code-fixer)_
_Iteration: 1_
