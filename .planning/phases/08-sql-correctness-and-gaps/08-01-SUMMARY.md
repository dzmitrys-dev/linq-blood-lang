---
phase: 08-sql-correctness-and-gaps
plan: 01
subsystem: "SQL correctness, live PostgreSQL CI, 0.2.0 release"
tags: [blood-0.0.24, linq, sql, sqlite, postgresql, ci, release, upgrade]
requirements: [SQL-16, SQL-17, SQL-18, SQL-19, SQL-20, SQL-21, SQL-22, SQL-23, QUAL-07, REL-01]
key-files:
  created:
    - src/sql_phase8_tests.blood
    - src/sql_live_pg_tests.blood
    - docs/upgrade/0.2.md
    - docs/upgrade/0.2.blood
  modified:
    - src/sql_select.blood
    - src/sql_expr.blood
    - src/sql_insert.blood
    - src/sql_update.blood
    - .github/workflows/ci.yml
    - README.md
    - CHANGELOG.md
    - blood-resource.json
    - package.blood
    - api/public.txt
---

# Phase 8 Summary — SQL Correctness and Gaps

Implemented all Phase 8 requirements with a full gate on Blood 0.0.24:

- SQL-16: `SelectQ.count` counts returned rows (subquery wrapper for distinct/group/having/limit/offset/set ops; plain count otherwise).
- SQL-17: `desc` renders plain `DESC`; live PostgreSQL `EXPLAIN` test proves index scans for `asc`/`desc`.
- SQL-18: integer `sum` casts to `BIGINT`, `avg` casts to `DOUBLE PRECISION`; `NumericCast`; overflow is an error.
- SQL-19: `UpdateQ` own renderer, `set_expr`, patch interop preserved, no `sql.internal` references in `src/`.
- SQL-20: `do_update` accepts `Operand<U>` values/`excluded(col)`/expressions; `do_update_excluded`; multi-row upsert roundtrips on SQLite and live PostgreSQL.
- SQL-21: `eq_opt`/`ne_opt`/`lt_opt`/`le_opt`/`gt_opt`/`ge_opt` nullable-column comparisons; SQLite/live PG join on optional FK tested.
- SQL-22: `for_update` with `LockMode.ForUpdate`/`SkipLocked`/`NoWait`; SQLite returns `sql.Error.Usage`; PostgreSQL lock test passes.
- SQL-23: typed foreign columns in `select`/`select_as`/`group_by` rejected before DB; later joins accepted; raw/opaque sources documented.
- QUAL-07: CI library matrix adds PostgreSQL 18 service + `LINQ_PG_URL`; shared SQLite/live PostgreSQL suite passes; live tests skip locally without the env var; concurrent `age = age + 1` loses none.
- REL-01: `docs/upgrade/0.2.md` + `0.2.blood` (tested on a 0.1.0 consumer with `blood rewrite`), API baseline regenerated for 0.2.0, all public texts/site/changelog updated; `v0.1.0` untouched.

Verification: `blood check` ok; `blood lint` 0 findings; `blood test`/`--release` 237 passed (live PG env set); `doc_audit` exit 0; `api-snapshot` clean; `site record:check`/`build` clean; `check-presentation` 0 errors/0 warnings; examples run.
