# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Before 1.0, a minor
version can change the interface. [STABILITY.md](STABILITY.md) says what you can rely on.

## Unreleased

- Updated for Blood 0.0.30 and tested with it on Linux. The published 0.5.0 also installs and runs there.
- Since Blood 0.0.29 the generated SQL has more brackets: `WHERE ("id" = ?)` instead of `WHERE "id" = ?`, and
  `WHERE ((a) AND (b))` instead of `WHERE (a) AND (b)`. Blood's `sql` package writes them, so that an `OR` or a comment
  inside a condition cannot change the rest. Queries return the same rows. A test of yours that compares SQL text needs the new text.
- A package of yours that names `crypto.awslc` in `deps` needs `caps: [.Random]` there.
- Updated for Blood 0.0.28: CI/setup uses v0.0.28, the lockfile resolves v0.0.28, `Grant` entries carry `source: .Blood`, and `sql.sqlite` requires the `Random` capability in manifests and test `provide` blocks.
- Tested with Blood 0.0.28 on Linux.

## 0.5.0 - 2026-12-29

### Changed

- **Breaking:** 24 names that pass a moved value to your function now ask for `std.Storable`, because Blood 0.0.26
  refuses the call without it. Generic code that calls them must change, and values that hold a function are refused: see
  [storable callbacks](docs/upgrade/0.5.md#linq-0-5-storable-callbacks).
- **Breaking:** an app that names `sql.Table`, `sql.Db` or another part of `sql` declares the package `sql` itself. Blood 0.0.26
  asks for it: see [declare sql](docs/upgrade/0.5.md#linq-0-5-declare-sql).
- linq works with Blood 0.0.24, 0.0.25 and 0.0.26. 0.4.1 does not compile with 0.0.26. The texts of the tag `v0.5.0` say that
  linq needs Blood 0.0.26; that was wrong.
- linq installs with two commands. The `Grant` line is not needed any more.
- The sample app stays on linq 0.3.0 and Blood 0.0.25.

## 0.4.1 - 2026-12-27

### Fixed

- `linq.sql.KeysetQ.where_required(pred)` now provides the same fail-closed filter guard as
  `SelectQ.where_required`: an empty, blank or whitespace-only predicate (including `opt(None, ...)`)
  records deferred `sql.Error.Usage` before any database call, an errored predicate preserves its
  own error, and a valid predicate preserves `after`/`before`/`limit`, `query_as` and `each_batch`.
- A guard added with `SelectQ.where_required(pred)` before `.keyset()` remains active through
  `.keyset()`; regression tests cover both SQLite and live PostgreSQL. Fixes issue #1.

## 0.4.0 - 2026-12-27

### Added

- Production proof: `docs/production-proof.md` links every ORM-READINESS §4 item and every 1.0
  condition to a test, a measured number, or an explicit not-yet.
- Live PostgreSQL production tests (`src/sql_prod_tests.blood`): migration cache clearing, a
  reproducible 1,000,000-row keyset latency profile, and a fixed-rate full-pool p99 profile.
- SQL builder build-cost benchmarks (`bench_sql_build_linq` vs `bench_sql_build_pkg`) and the
  allocation baseline now covers all 31 benchmarks.
- `samples/kardio_app`: a Kardio-style sample package pinned to linq `v0.3.0`.
- Production notes for PostgreSQL `statement_timeout`, `Pg.clear_stmt_caches()` after migrations,
  and the non-escaped `like` caveat in `docs/sql-builder.md`.

## 0.3.0 - 2026-12-27

### Added

- Phase 12 paging and safe writes: `SelectQ.keyset()` and `KeysetQ` (`key_asc`, `key_desc`,
  `after`, `before`, `where`, `limit`, `query_as`, `each_batch`).
- Optimistic updates: `UpdateQ.versioned` and `VersionedUpdateQ.exec_versioned()` return
  `UpdateOutcome` (`Updated`, `Stale`, `NotFound`).
- `InsertQ.exec_chunked` and `exec_chunked_with` split large writes; `where_required` fails closed
  on `SelectQ`/`UpdateQ`/`DeleteQ`; `contains`/`starts_with`/`ends_with` escape `%`, `_` and `\\`.
- Phase 11 rows/relations: `SelectQ.into<T, R>()` projects only `R.columns()` and rejects unknown
  columns before the database. `Joined<A, B>` and `SelectQ.select_joined` decode joined pairs with
  colliding `id`; a left join gives `Option<B>`. `SelectQ.load_by` / `load_by_opt` deduplicate and
  chunk keys, run no statement for an empty key list, and build static-shape cached `IN` lists.
- Phase 13 query tags: `linq.sql.tag_query` prefixes `/*tag*/` for `sql.SlowLog` without turning
  off prepared statements.
- CI: PostgreSQL 14/18 matrix, PgBouncer transaction-mode job, deterministic allocation baseline
  gate, and live PostgreSQL plan-check tests.

## 0.2.0 - 2026-12-27

### Breaking

- **Breaking:** `linq.sql.sum` and `linq.sql.avg` now cast integer results so SQLite and live
  PostgreSQL decode the documented number type (PostgreSQL integer results were text before), and
  require `linq.sql.NumericCast`. See [linq-0-2-sum-avg](docs/upgrade/0.2.md#linq-0-2-sum-avg).
- **Breaking:** `linq.sql.InsertQ.do_update` accepts an `Operand<U>` (plain values, `excluded(col)` and
  expressions) instead of only `U: sql.ToVal`. See
  [linq-0-2-do-update](docs/upgrade/0.2.md#linq-0-2-do-update).
- **Breaking (silent):** `linq.sql.SelectQ.count` now counts the rows the query itself returns
  (`distinct`, `group_by`, `having`, `limit`, `offset`, set operations). See
  [linq-0-2-count-rows](docs/upgrade/0.2.md#linq-0-2-count-rows).
- **Breaking (silent):** `linq.sql.desc` no longer adds `NULLS LAST`; PostgreSQL now returns NULLs
  first so a descending index is used. Use `linq.sql.order(col, sql.Dir.Desc, sql.Nulls.Last)` for the
  old order. See [linq-0-2-desc-nulls](docs/upgrade/0.2.md#linq-0-2-desc-nulls).
- **Breaking (silent):** a typed column from a table outside `from`/`join` in `select`, `select_as` or
  `group_by` now fails with `sql.Error.Usage` before the query runs. See
  [linq-0-2-foreign-columns](docs/upgrade/0.2.md#linq-0-2-foreign-columns).
- **Breaking (silent):** `linq.sql.UpdateQ.to_query`/`to_query_for` render directly; an unquoted
  placeholder-shaped token in raw `sql.frag` is no longer re-encoded. See
  [linq-0-2-update-expr](docs/upgrade/0.2.md#linq-0-2-update-expr).

### Added

- Site and guides: <https://dzmitrys-dev.github.io/linq-blood-lang/>.
- Logo, agent skill (`skills/linq/SKILL.md`), `llms.txt`, and continuous integration.
- `STABILITY.md`: what can break, how long a warning lasts, and when 1.0 comes. CI fails when a
  public signature changes without a line in the [upgrade guide](docs/upgrade/README.md).
- `linq.sql.UpdateQ.set_expr` for SQL expressions such as `age = age + 1`, with `UpdateQ` rendering its
  own SQL (no `sql.internal` dependency).
- `linq.sql.excluded(col)` and `linq.sql.InsertQ.do_update_excluded(col)` for multi-row upserts.
- `linq.sql.eq_opt` / `ne_opt` / `lt_opt` / `le_opt` / `gt_opt` / `ge_opt` for comparing an
  `Option<T>` column with a plain `T` value or column.
- `linq.sql.SelectQ.for_update` with `LockMode.ForUpdate`, `SkipLocked` and `NoWait` on PostgreSQL;
  SQLite rejects locking queries with `sql.Error.Usage`.
- A shared SQLite/live PostgreSQL query suite, PostgreSQL `EXPLAIN` index test, and concurrent
  `age = age + 1` test in CI.

### Fixed

- `count()` counted the wrong rows with `distinct`, `limit`, `offset`, `group_by`, `having` or set
  operations.
- `desc()` forced a full sort on PostgreSQL by always adding `NULLS LAST`.
- `sum` and `avg` of integer columns failed to decode on PostgreSQL; overflow is now an explicit error.
- A column of another table could compile in a query and fail at run time or read a same-named column.

### Changed

- `UpdateQ` builds its SQL directly and keeps `sql.Patch`/`sql.FieldPatch` interop; the release
  prepares `docs/upgrade/0.2.md` and `docs/upgrade/0.2.blood` for `blood rewrite`.

## 0.1.0 - 2026-12-26

First version, for Blood 0.0.24.

- `linq`: queries over collections that run at once.
- `linq.iter`: lazy pipelines over any `std.Iter`.
- `linq.query`: a query chain with `let_`, joins and grouping.
- `linq.sql`: typed `SELECT`, `INSERT`, upsert, `UPDATE` and `DELETE` for SQLite and PostgreSQL.
