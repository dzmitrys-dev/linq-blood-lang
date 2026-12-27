# Phase 8 input: review of v0.1.0

**Reviewed:** 2026-12-27, commit `7d925ee` (tag `v0.1.0`), Blood 0.0.24.
**Method:** all non-test `src/*.blood` except `query.blood` and `lazy_traits.blood` read; `check`, `lint`, `test`, `test --release` and the four examples run in fresh clones; install into a new project; 26 Form S probes run on `sql.sqlite.Memory` and on a live PostgreSQL 18 container.

These are findings, not a design. Suggested fixes are starting points for planning.

## What holds

- `check` ok, `lint` 0, 220/220 tests in dev and release, examples run, `v0.1.0` installs by the README steps.
- On live PostgreSQL 18, 23 of 26 probes gave the expected answer: SELECT, HAVING, CASE, COALESCE, CTE, subquery, UNION, INTERSECT ALL, INSERT, upsert, UPDATE, DELETE. The other three are F-01, F-03 (`sum`, `avg`); a column from a foreign table (F-08) and an unbounded DELETE were rejected as expected.
- Values are always bound; DELETE without WHERE is refused.
- No defects found in the Form E and Form L code that was read.

## Defects

### F-01: `SelectQ.count()` returns a wrong number (SQL-16)

`src/sql_select.blood:471` replaces the projection with `COUNT(*)` and drops `distinct`, `limit` and `offset`.

Rows with ages 30, 30, 40:

| Query | Returned | Expected |
|---|---|---|
| `.select(age).distinct().count().scalar()` | 3 | 2 |
| `.limit(2).count().scalar()` | 3 | 2 |
| `.select(age).group_by(age).count().scalar()` | `sql.Error` (several rows) | 2 |

`docs/sql-builder.md:159` documents the clearing, but the result is silently wrong and differs from C# `Distinct().Count()`.
**Start from:** `SELECT COUNT(*) FROM (<query>) AS "q"` when the query has distinct, grouping, limit, offset or a set operation; keep plain `COUNT(*)` otherwise.

### F-02: `desc()` defeats PostgreSQL indexes (SQL-17)

`src/sql_select.blood:910` delegates to `sql.desc`, which always writes `DESC NULLS LAST`. An ordinary PostgreSQL index gives `NULLS FIRST` for a descending scan, so the planner sorts the whole table, even for a primary key.

Table of 300,000 rows, `ORDER BY id DESC ... LIMIT 10`, `EXPLAIN ANALYZE`, one run each:

| SQL | Plan | Time |
|---|---|---|
| `id DESC NULLS LAST` | parallel seq scan + sort | 14.5 ms |
| `id DESC` | backward index-only scan | 0.06 ms |

`ASC NULLS LAST` used the index. SQLite used the index for `DESC NULLS LAST` too.
**Start from:** write no `NULLS` clause for a NOT NULL column. For `Option` columns decide between equal order on both dialects and index use, and document the cost. `order(col, dir, nulls)` stays the explicit form.

### F-03: `sum` and `avg` of integers fail on PostgreSQL (SQL-18)

`src/sql_expr.blood:469` and `:500`. `SUM(BIGINT)` and `AVG(INTEGER/BIGINT)` return `NUMERIC`, which `sql.pg` decodes as text. `scalar<i64>()` and `scalar<f64>()` fail with `sql.Error.Decode`; the same code works on SQLite. The docs mention it (`docs/sql-builder.md:236-254`), but `sum` promises `Expr<T>` and `avg` promises `Expr<f64>`.
**Start from:** a dialect-aware `CAST` so the SQL type matches the Blood type; an overflow must be an error, not a wrong number.

## Gaps

- **F-04 (SQL-19): no expression in UPDATE.** `UpdateQ.set` (`src/sql_update.blood:70`) takes only a value, so `age = age + 1` needs a read first and can lose concurrent updates. `sql.Update` has no such operation, so this needs its own renderer. That would also remove `rehole_qmark`/`rehole_dollar` and the dependency on `sql.internal.*`, which may change with any Blood release.
- **F-05 (SQL-20): no `excluded` in upsert.** `do_update` (`src/sql_insert.blood:191`) takes a constant, so a multi-row upsert writes the same value to every conflicting row.
- **F-06 (SQL-21): `Option<T>` cannot be compared with `T`.** A join on a nullable foreign key (`orders.user_id: Option<i64>` with `users.id: i64`) does not compile and no helper converts the type.
- **F-07 (SQL-22): no row locking.** `for_update` with `skip_locked` and `nowait` was deferred as SQLX-01. Job queues and safe read-modify-write need it.
- **F-08 (SQL-23): a column of another table compiles.** `from<User>().select(Order.c().total)` passes `check` and fails only in the database, while INSERT and UPDATE reject it when built. Found later on 2026-12-27: the column is rendered without its table, so `from<Person>().select(Visit.c().id)` succeeds and reads `people.id`. For a missing name SQLite answers `NotFound`, the same as for no rows.
- **F-09 (QUAL-07): no CI and no live PostgreSQL tests.** F-02 and F-03 were invisible because PostgreSQL is covered only by golden SQL and `sql.Recorder`.

## Known upstream limit, not for this phase

`@derive(sql.Table)` in Blood 0.0.24 refuses refined fields: `email: Email` with `type Email = str where ...` gives `refined fields are not supported by sql.Table`. Document it in Limitations.
