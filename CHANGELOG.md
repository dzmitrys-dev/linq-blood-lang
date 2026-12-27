# Changelog

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Before 1.0, a minor
version can change the interface. [STABILITY.md](STABILITY.md) says what you can rely on.

## Unreleased

### Added

- Site and guides: <https://dzmitrys-dev.github.io/linq-blood-lang/>.
- Logo, agent skill (`skills/linq/SKILL.md`), `llms.txt`, and continuous integration.
- `STABILITY.md`: what can break, how long a warning lasts, and when 1.0 comes. CI fails when a
  public signature changes without a line in the [upgrade guide](docs/upgrade/README.md).

### Known defects

- `count()` ignores `distinct`, `limit` and `offset`, and is wrong or fails with `group_by`.
- `desc()` always adds `NULLS LAST`, so PostgreSQL skips an ordinary index.
- On PostgreSQL, `sum` of an `i64` column and `avg` of any integer column fail to decode.
- A column of another table compiles in a query. The query then fails, or reads the column with the same
  name.

These are defects of 0.1.0. Version 0.2.0 will fix them. The
[status page](https://dzmitrys-dev.github.io/linq-blood-lang/docs/status/) has workarounds.

## 0.1.0 - 2026-12-26

First version, for Blood 0.0.24.

- `linq`: queries over collections that run at once.
- `linq.iter`: lazy pipelines over any `std.Iter`.
- `linq.query`: a query chain with `let_`, joins and grouping.
- `linq.sql`: typed `SELECT`, `INSERT`, upsert, `UPDATE` and `DELETE` for SQLite and PostgreSQL.
