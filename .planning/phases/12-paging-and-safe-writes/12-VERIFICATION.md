# Phase 12 Verification — Paging and Safe Writes

**Verified:** 2026-12-27
**Status:** passed

| Success criterion | Evidence | Result |
|---|---|---|
| Keyset forwards/backwards, mixed directions, repeated values, PG index | `src/sql_safe_tests.blood` SQLite + live PostgreSQL pages and live `EXPLAIN` | Passed |
| Non-unique or nullable key refused clearly | metadata validation tests with `QueryBudget(0)` | Passed |
| Versioned update separates stale/missing; one of two writers wins | `Updated`/`Stale`/`NotFound` tests; concurrent writers on SQLite file + live PG | Passed |
| 100,000-row upsert chunked and all-or-nothing; duplicate keys clear error | live PG 100,000-row upsert, 7 statements, rollback count=0; duplicate key `sql.Error.Constraint` | Passed |
| `each_batch` memory flat on 1,000,000 rows | live PG 1,000,000 rows, 201 statements, first/last/max heap allocs 20,056 / 20,054 / 20,056; SQLite `@budget` | Passed |
| `where_required` refuses empty predicate on select/update/delete | `orm12 where_required` tests; predicate error preserved | Passed |
| `contains`/`starts_with` escape `%`/`_` | SQLite + live PG hostile-string tests | Passed |

Commands: `blood check`, `blood lint` (0), `blood test` and `--release` with and without `LINQ_PG_URL` (261/261 each), `python3 scripts/doc_audit.py` (all 0, mapping ok), `node scripts/api-snapshot.mjs`, `npm run record:check --prefix site`, `npm run build --prefix site`, `node scripts/check-presentation.mjs origin/main` (0 errors, 0 warnings).
