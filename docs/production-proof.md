# Production proof and the road to 1.0

This page links each condition of 1.0 in [STABILITY.md](../STABILITY.md) and each item of the
production checklist in `.planning/research/ORM-READINESS.md` §4 to a test, a published number, or
an honest "not yet" with the reason. Status checked 2026-12-27.

## When 1.0 comes (STABILITY.md)

| Condition | Evidence | Status |
|---|---|---|
| Blood is 1.0 or gives a written compatibility promise | <https://github.com/anomalyco/blood> (still 0.0.24 pre-alpha) | Not yet |
| CI fails when a public signature changes without an upgrade-guide line | `.github/workflows/ci.yml` runs `node scripts/api-snapshot.mjs`; `api/public.txt` is the 0.3.0 baseline; `docs/upgrade/0.2.md` announces the three 0.2.0 changes and 0.3.0 adds names only | Implemented; CI green on 0.3.0 |
| Tests pin the documented behavior | `blood test` / `--release` (261 tests at 0.3.0) include contract, parity, property, SQL golden, SQLite Memory, live PostgreSQL, ORM rows/relations and safe-write tests; `docs/contract.md` is the rule source | Implemented |
| Two minor releases in a row, over at least 90 days, break nothing stable | `CHANGELOG.md` has 0.1.0, 0.2.0 and 0.3.0; 0.2.0 intentionally breaks documented 0.1 behavior and 0.3.0 breaks nothing | Not yet (time) |
| The known SQL defects are fixed | `docs/upgrade/0.2.md`, `src/sql_phase8_tests.blood`, `src/sql_live_pg_tests.blood`, `08-VERIFICATION.md` | Fixed in 0.2.0 |
| The SQL builder is tested on a live PostgreSQL | `.github/workflows/ci.yml` `library` and `postgres` jobs run the shared suite on PostgreSQL 18 and 14 with `LINQ_PG_URL`; `src/sql_live_pg_tests.blood` | Implemented |
| Two projects of other people use linq, or one and Kardio | No external dependants recorded yet; track in the first-8-weeks metrics log | Not yet |

## ORM-READINESS §4 checklist

Evidence is updated as Phases 11–13 land. Items without a row are not claimed yet.

| Area | Item | Evidence / number | Status |
|---|---|---|---|
| Correctness | One query suite gives equal results on SQLite and live PostgreSQL (NULL, empty lists, limits) | `src/sql_live_pg_tests.blood` shared parity test (`distinct:3`, `limit:2`, `groups:3`, `union:3`, `union_all:8`, `sum_age:150`, `avg_age_ok:true`, `sum_score_ok:true`, `desc:4,3`, `join:10,11,13,`, `upsert:31,32`); CI `postgres` matrix | Done |
| Correctness | Keyset paging visits every row exactly once when sort values repeat | `src/sql_safe_tests.blood`: forward/backward pages with duplicate sort values on SQLite and live PostgreSQL; live `EXPLAIN` shows index scan | Done |
| Correctness | An empty `where_required` never reaches the database | `src/sql_safe_tests.blood` `orm12 where_required ...` tests on SelectQ/UpdateQ/DeleteQ (SQLite + golden) | Done |
| Concurrency | Of two writers with the same version, exactly one succeeds | `src/sql_safe_tests.blood` concurrent writers test (SQLite file DB + live PostgreSQL): one `Updated`, one `Stale` | Done |
| Concurrency | Forced `40001` and `40P01` errors re-run the whole transaction | `pkg/sql` retry tests (`sql.tx_retry*`); not duplicated by linq | Covered upstream |
| Concurrency | A stuck query ends within its limit and its connection is not reused in a bad state | `sql.pg` pool lifetime/health and timeout tests (`pkg/sql.pg`); document Kardio role for role timeouts | Upstream + documented |
| Performance | 100 parents with three relations take exactly four statements, checked with `sql.QueryBudget` | `src/sql_rows_tests.blood` QueryBudget tests (SQLite + live PostgreSQL) | Done |
| Performance | Build time and allocations per query, against hand-written `pkg/sql` | Benchmarks baseline (`benchmarks/baseline.json`); CI `allocations` job fails on allocation growth; a direct pkg/sql comparison is planned | In progress |
| Performance | Prepared-statement hit rate for joins and lists | `src/sql_rows_tests.blood`: spy `Db` non-zero stable `stmt_id`; live PostgreSQL `pg_prepared_statements` adds one entry then reuses on repeat | Done |
| Performance | Keyset latency on page 1 and after 1,000,000 rows | Not yet measured on a 1M-row live table | Pending |
| Performance | Peak memory for a batched read of 1,000,000 rows | `src/sql_safe_tests.blood`: live PostgreSQL 1,000,000-row `each_batch` batch 5000, 201 statements, first/last/max heap allocations 20,056 / 20,054 / 20,056 (~20k per batch, 4,010,838 total); SQLite 10,000-row `@budget` probe passes (`max_heap_allocs: 25000`) | Done |
| Performance | p99 at a fixed request rate with a full pool | Not yet measured; needs a load harness | Pending |
| Compatibility | CI covers the oldest supported PostgreSQL and current one | `.github/workflows/ci.yml` `postgres` job: PostgreSQL 14 and 18 | Implemented |
| Compatibility | PgBouncer transaction mode is tested | `.github/workflows/ci.yml` `pgbouncer` job runs `src/sql_pgbouncer_tests.blood` with PgBouncer 1.26 transaction mode and `stmt_cache: .Off`; verified locally with `edoburu/pgbouncer:latest` and local `LINQ_PGBOUNCER_URL` | Implemented |
| Compatibility | A migration during traffic does not leave broken cached statements | `pkg/sql`/`pkg/sql.pg` `Pg.clear_stmt_caches` + migration tests; linq relies on `sql.Db` | Upstream + documented |
| Security | Hostile values never appear in SQL text; tags and aliases are validated | `src/sql_phase8_tests.blood` injection tests; `src/sql_update_tests.blood`; `scripts/check-presentation.mjs` guard; `docs/contract.md` invariants | Done |
| Security | Logs contain no parameter values | `src/sql_tag_tests.blood` verifies `sql.SlowLog` fields contain `sql` with `/*tag*/` and no `params`; `pkg/sql` `SlowLog` only logs `op`/`sql`/elapsed | Done |
| Security | The PostgreSQL TLS risk is stated | README, SECURITY.md, `sql.pg` README, `docs/sql-builder.md` | Done |

## Measured numbers

- 300,000-row PostgreSQL 18.7 table, 7 runs, `ORDER BY id DESC LIMIT 10`: median **0.052 ms**
  with an `Index Only Scan Backward` vs median **22.042 ms** with `DESC NULLS LAST` plus
  `Seq Scan` + `Sort` (`docs/articles/nulls-last.md`, `docs/articles/nulls-last.sql`).
- CI `allocations` job compares every benchmark's `allocs_per_iter`, `heap_bytes_per_iter` and
  `buffer_copies_per_iter` with `benchmarks/baseline.json` (29 benchmarks).
- Phase 12 evidence: live PostgreSQL 100,000-row chunked upsert = 7 chunks/statements inside one
  transaction (`QueryBudget(20)`); rollback test after `CHECK (val >= 0)` failure leaves `count=0`;
  `each_batch` live 1,000,000 rows = 200 pages + final empty page (201 statements), per-batch heap
  allocations first/last/max = 20,056 / 20,054 / 20,056; SQLite `each_batch` 10,000 rows =
  40 pages / 41 statements with `@budget(max_heap_allocs: 25000)` passing.
