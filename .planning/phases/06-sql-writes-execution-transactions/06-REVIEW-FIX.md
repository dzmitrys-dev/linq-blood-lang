---
phase: 06-sql-writes-execution-transactions
fixed_at: 2026-12-27T01:07:47Z
review_path: .planning/phases/06-sql-writes-execution-transactions/06-REVIEW.md
iteration: 1
findings_in_scope: 10
fixed: 10
skipped: 0
status: all_fixed
---

# Phase 06: Code Review Fix Report

**Fixed at:** 2026-12-27T01:07:47Z
**Source review:** `.planning/phases/06-sql-writes-execution-transactions/06-REVIEW.md`
**Iteration:** 1

**Summary:**
- Findings in scope: 10
- Fixed: 10
- Skipped: 0

## Fixed Issues

### CR-01: `rehole_dollar` integer overflow trap and overly broad `$` scanning in `UpdateQ.to_query`/`to_query_for`

**Files modified:** `src/sql_update.blood`, `src/sql_update_tests.blood`
**Commit:** `b0d6c7b`
**Status:** fixed: requires human verification
**Applied fix:** Replaced unchecked placeholder accumulation with checked `u64` arithmetic (`acc > (std.u64.MAX - d) / 10u64` -> deferred `sql.Error.Usage`), and made both `rehole_qmark` and `rehole_dollar` scan rendered SQL with `sql.internal.skip_sql_span` (pkg/sql lexical rules for quoted literals/identifiers, comments and PostgreSQL dollar-quoted literals). `$` starts a placeholder only when `sql.internal.can_start_dollar_token` holds and ASCII digits follow; non-numeric `$` stays literal. Updated `UpdateQ.to_query`/`to_query_for` doc comments. Added `sql write update to_query placeholder scanning` regression tests for the 26-digit `$` overflow (`to_query_for(.Postgres)` returns errored query/build `Usage`, no trap), literal `'$1'`, `$$abc$$`, tagged `$q$abc $1$q$`, a `-- $1` comment, and SQLite literal `'?'` parity.

### CR-02: Single `--`-ending WHERE predicate swallows `RETURNING` in `DeleteQ`

**Files modified:** `src/sql_delete.blood`, `src/sql_delete_tests.blood`, `src/sql_recorder_tests.blood`
**Commit:** `b167a6e`
**Status:** fixed: requires human verification
**Applied fix:** `render_delete` now emits a newline separator (`\nRETURNING ...`) before appended `RETURNING` clauses whenever a WHERE clause is present (unbounded DELETE without WHERE keeps `" RETURNING ..."`), terminating trailing line comments in all dialects. Updated existing golden SQL expectations (delete golden and Recorder test). Added `sql write delete comment returning separator` (single/multi WHERE `--` golden for SQLite and PostgreSQL), `sql write delete comment returning recorder postgres` (Recorder `Returning` SQL), and `sql write delete comment returning sqlite` (SQLite Memory `returning_all`, multi-WHERE `returning_star`, `returning_one`, `returning_opt`).

### WR-01: README multi-row INSERT snippet mixed `set` with `set_many`

**Files modified:** `README.md`
**Commit:** `0164599`
**Status:** fixed
**Applied fix:** Changed the README multi-row INSERT example's `.set(User.c().bio, Option<str>.None)` to `.set_many(User.c().bio, [Option<str>.None, Option<str>.None])`, keeping all four columns aligned at two rows (same pattern covered by existing multi-row INSERT tests).

### WR-02: Transaction snippets ignored the `exec()` failure

**Files modified:** `README.md`, `docs/sql-builder.md`
**Commit:** `66718c8`
**Status:** fixed
**Applied fix:** Changed the `sql.tx_write` transaction snippets in README and `docs/sql-builder.md` to `.exec()?`, and documented that `?` propagates `sql.Error` out of the `tx_write` body (rolling back on body error).

### WR-03: `DeleteQ.where` rendered predicates under `.Sqlite` and rejected valid PostgreSQL predicates

**Files modified:** `src/sql_delete.blood`, `src/sql_delete_tests.blood`
**Commit:** `3c1beda`
**Status:** fixed: requires human verification
**Applied fix:** `DeleteQ.where` still rejects empty/blank/errored predicates, but no longer records a `.Sqlite` render failure as a deferred error: a failed opportunistic blank-check render (for example a valid PostgreSQL dollar-quoted literal) is ignored and dialect-specific syntax validation is deferred to `build`/`exec` for the target dialect. Documented the behavior on `DeleteQ.where`. Added `sql write delete pg dollar quote predicate` covering `sql.and_all([sql.frag("age > 10"), sql.frag(r"bio::text <> $$it's$$")])`: `.build(.Postgres)` succeeds with golden SQL, `.to_query_for(.Postgres)` is ok, and `.build(.Sqlite)` fails `sql.Error.Syntax`.

### WR-04: `InsertQ` allowed `default_values()` combined with upsert

**Files modified:** `src/sql_insert.blood`, `src/sql_insert_tests.blood`, `docs/sql-builder.md`, `docs/contract.md`
**Commit:** `5fafcef`
**Status:** fixed: requires human verification
**Applied fix:** `render_insert` now rejects `q.default_values && conflict_mode != None` with deferred `sql.Error.Usage` on every dialect (SQLite rejects `DEFAULT VALUES ON CONFLICT`; uniform rejection keeps dialects aligned and avoids a dialect branch). Documented the v1 limitation on `InsertQ.default_values`, `docs/sql-builder.md` and `docs/contract.md`. Added `sql write insert default values upsert rejected` covering `do_nothing`/`do_update` on `.Sqlite`/`.Postgres` builds, `to_query`/`to_query_for` errors, and SQLite Memory `exec` returning `Usage`.

### WR-05: Documentation drift in execution paths, rendering invariants, patch duplicates and `InTx` rules

**Files modified:** `docs/sql-builder.md`, `docs/contract.md`, `docs/operators.md`, `README.md`
**Commit:** `bc58667`
**Status:** fixed
**Applied fix:** Corrected docs to match implementation: enumerated real execution render paths (`SelectQ` -> `to_query_for`; `InsertQ`/`DeleteQ` -> internal `insert_query_for`/`delete_query_for` with gates and bind-limit checks; `UpdateQ.exec`/`returning_*` delegate to `sql.Update` and rely on built-in adapters for bind-limit enforcement); carved out the documented `UpdateQ.to_query`/`to_query_for` re-encoding bridge from the "no hand-built SQL / manual placeholder rewriting" invariant; updated the re-encoding caveat to reflect literal/comment/dollar-quote skipping; clarified duplicate patch columns (rejected by `@derive(sql.Patch)` at derive time, and any duplicate reaching `sql.Update` from a custom `sql.Patch` fails `sql.Error.Usage` at apply time — verified `pkg/sql/derive/patch.blood` `check_unique_col`); narrowed the regular-helper-function rule to inline block-taking helpers (`sql.tx*`/`sql.savepoint`/`sql.tx_retry_with`) while ordinary `needs { sql.Db }` builder helpers may be called directly inside `provide { sql.InTx(...) }`. Updated bind-limit wording in `docs/contract.md`.

### WR-06: Unreachable impossible-state guards in write renderers

**Files modified:** `src/sql_delete.blood`, `src/sql_insert.blood`
**Commit:** `8f56198`
**Status:** fixed: requires human verification
**Applied fix:** Removed unreachable guards and documented the invariants with comments: `render_delete` no longer checks `w.is_empty()` inside the non-empty `q.wheres` branch; `render_insert` drops the impossible `q.row_count is Option.None` condition (keeps the real empty `cols` guard) and removes the unreachable `conflict_cols.len() == 0` / `upsert_assigns.len() == 0` checks in the upsert branches. Behavior for all reachable states is unchanged; existing guard/error tests still verify the public API invariants.

### IN-01: `UpdateQ.to_query`/`to_query_for` reset `static_shape` to true for dynamic-shape predicates

**Files modified:** `src/sql_update.blood`, `src/sql_update_tests.blood`, `docs/sql-builder.md`, `docs/contract.md`
**Commit:** `496f003`
**Status:** fixed: requires human verification
**Applied fix:** `UpdateQ` now tracks a `dynamic_shape` flag, set from predicates appended through `where`/`where_if`/`where_eq` using `query_is_dynamic_shape` (compares `sql.Query` equality against a clone spliced with empty dynamic `sql.unsafe_raw("")`, relying on documented `Eq` including `static_shape`), preserved through all builder operations; `rehole_qmark`/`rehole_dollar` mark the reconstructed `sql.Query` dynamic via `push_query(sql.unsafe_raw(""))` when needed. Documented propagation in `docs/sql-builder.md` and `docs/contract.md`. Added `sql write update to_query preserves dynamic shape` covering `sql.ident`, `sql.unsafe_raw`, linq `in_list` (dynamic) and typed `where_eq` (static), for both `to_query` and `to_query_for`.

### IN-02: Write builders ignored `sql.Col.table` and accepted columns of other tables

**Files modified:** `src/sql_expr.blood`, `src/sql_insert.blood`, `src/sql_update.blood`, `src/sql_delete.blood`, `src/sql_insert_tests.blood`, `src/sql_update_tests.blood`, `src/sql_delete_tests.blood`, `docs/sql-builder.md`, `docs/contract.md`, `docs/operators.md`
**Commit:** `cf69517`
**Status:** fixed: requires human verification
**Applied fix:** Added default `column_table(x: Self) -> Option<str>` to `ColumnRef` (overridden by `sql.Col<T>` to return `sql.Col.table(x)`; `Expr<T>` inherits `None`). Write builders now validate `sql.Col.table(col) == T.table_name()` (or `col.column_table()` for `where_eq`) and record deferred `sql.Error.Usage` on mismatch: `InsertQ.set`/`set_many`/`on_conflict`/`do_update`, `UpdateQ.set`/`set_null`/`set_default`/`set_if_some`/`set_patch`/`where_eq`, and `DeleteQ.where_eq` (added `T: sql.Table` bounds where needed). Documented that computed `Expr` operands, `@derive(sql.Patch)` field names and arbitrary `where(pred)` fragments are not table-checked. Added `sql write insert rejects foreign table columns`, `sql write update rejects foreign table columns`, and `sql write delete rejects foreign table columns` regression tests (including that `Expr` operands still work).

## Skipped Issues

None.

## Verification

Verification ran in the isolated worktree
`/home/dzmitry/Coding/linq-blood-lang/.claude/worktrees/rf-06-3879897-1798332990`
(branch `gsd-reviewfix/06-3879897`, final commit `cf69517`), not in the main checkout;
the branch was then fast-forwarded to `main` (`cf69517`) during cleanup:

- `blood check` -> `ok: check`
- `blood test` -> `ok listed=0 picked=206 executed=86 passed=206 failed=0 skipped=0 refused=0 cached=120`
- `blood test --release` -> `ok listed=0 picked=206 executed=206 passed=206 failed=0 skipped=0 refused=0`
- `blood lint` -> `ok: 0 lint findings`
- `blood pkg lock --offline` -> `pkg: 9 verified dependencies`
- `package.blood`, `package.lock`, and `blood-lint.json` were not modified.

---

_Fixed: 2026-12-27T01:07:47Z_
_Fixer: the agent (gsd-code-fixer)_
_Iteration: 1_
