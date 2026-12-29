# Production proof and the road to 1.0

This page links each condition of 1.0 in [STABILITY.md](../STABILITY.md) and each item of the
production checklist in `.planning/research/ORM-READINESS.md` §4 to a test, a published number, or
an honest "not yet" with the reason. Status checked 2026-12-27.

## When 1.0 comes (STABILITY.md)

| Condition | Evidence | Status |
|---|---|---|
| Blood is 1.0 or gives a written compatibility promise | <https://github.com/anomalyco/blood> (still 0.0.26 pre-alpha) | Not yet |
| CI fails when a public signature changes without an upgrade-guide line | `.github/workflows/ci.yml` runs `node scripts/api-snapshot.mjs`; `api/public.txt` is the 0.5.0 baseline (592 names); `docs/upgrade/0.2.md` announces the three 0.2.0 changes and `docs/upgrade/0.5.md` the 24 new bounds of 0.5.0; 0.3.0/0.4.0/0.4.1 change no existing name | Implemented; CI green on 0.3.0, 0.4.0 and 0.4.1 |
| Tests pin the documented behavior | `blood test` / `--release` (265 tests at 0.4.1) include contract, parity, property, SQL golden, SQLite Memory, live PostgreSQL, ORM rows/relations, safe-write and production tests; `docs/contract.md` is the rule source | Implemented |
| Two minor releases in a row, over at least 90 days, break nothing stable | `CHANGELOG.md` has 0.1.0, 0.2.0, 0.3.0, 0.4.0 and 0.5.0; 0.2.0 intentionally breaks documented 0.1 behavior and 0.3.0/0.4.0 break nothing; 0.5.0 breaks generic callers because Blood 0.0.26 demands it, so the count starts again | Not yet (time) |
| The known SQL defects are fixed | `docs/upgrade/0.2.md`, `src/sql_phase8_tests.blood`, `src/sql_live_pg_tests.blood`, `08-VERIFICATION.md` | Fixed in 0.2.0 |
| The SQL builder is tested on a live PostgreSQL | `.github/workflows/ci.yml` `library` and `postgres` jobs run the shared suite on PostgreSQL 18 and 14 with `LINQ_PG_URL`; `src/sql_live_pg_tests.blood` | Implemented |
| Two projects of other people use linq, or one and Kardio | No external dependants recorded yet; track in the first-8-weeks metrics log | Not yet |

## ORM-READINESS §4 checklist

All rows below were re-checked on 2026-12-27 for the 0.4.0 release; rows marked "Not yet" are
the conditions that need time, Blood 1.0, or other people rather than more linq code.

| Area | Item | Evidence / number | Status |
|---|---|---|---|
| Correctness | One query suite gives equal results on SQLite and live PostgreSQL (NULL, empty lists, limits) | `src/sql_live_pg_tests.blood` shared parity test (`distinct:3`, `limit:2`, `groups:3`, `union:3`, `union_all:8`, `sum_age:150`, `avg_age_ok:true`, `sum_score_ok:true`, `desc:4,3`, `join:10,11,13,`, `upsert:31,32`); CI `postgres` matrix | Done |
| Correctness | Keyset paging visits every row exactly once when sort values repeat | `src/sql_safe_tests.blood`: forward/backward pages with duplicate sort values on SQLite and live PostgreSQL; live `EXPLAIN` shows index scan | Done |
| Correctness | An empty `where_required` never reaches the database | `src/sql_safe_tests.blood` `orm12 where_required ...` tests on SelectQ/UpdateQ/DeleteQ (SQLite + golden) | Done |
| Concurrency | Of two writers with the same version, exactly one succeeds | `src/sql_safe_tests.blood` concurrent writers test (SQLite file DB + live PostgreSQL): one `Updated`, one `Stale` | Done |
| Concurrency | Forced `40001` and `40P01` errors re-run the whole transaction | `pkg/sql` maps `40001`/`40P01` to `Error.Busy` (`sql_pg_tests.blood`) and tests retries (`middleware_tests.blood`: `mw_tx_retry_succeeds_first_try_and_works_with_in_tx`, `mw_tx_retry_recovers_after_two_busy_failures`, `mw_tx_retry_exhaustion_non_retryable_zero_attempts_and_begin_commit_busy`); linq delegates transactions to `pkg/sql` | Upstream tests |
| Concurrency | A stuck query ends within its limit and its connection is not reused in a bad state | `pkg/sql.pg` pool lifetime/health and acquire timeout tests (`sql_pg_tests.blood` `R2: driver opt-outs, cross-pool tx_id isolation, warmup with existing idle, and timeout deadline`, `LRU stmt_cache ... clear_stmt_caches`); consumers set a role/connection `statement_timeout` (PostgreSQL default is off; see `docs/sql-builder.md` production notes) | Upstream tests + documented |
| Performance | 100 parents with three relations take exactly four statements, checked with `sql.QueryBudget` | `src/sql_rows_tests.blood` QueryBudget tests (SQLite + live PostgreSQL) | Done |
| Performance | Build time and allocations per query, against hand-written `pkg/sql` | `examples/src/bench.blood` `bench_sql_build_linq` vs `bench_sql_build_pkg` (7 samples): median 1,468 ns / 21 allocs / 6,696 B vs 85 ns / 4 allocs / 608 B per build+render; baseline and CI `allocations` job gate both | Done |
| Performance | Prepared-statement hit rate for joins and lists | `src/sql_rows_tests.blood`: spy `Db` non-zero stable `stmt_id`; live PostgreSQL `pg_prepared_statements` adds one entry then reuses on repeat | Done |
| Performance | Keyset latency on page 1 and after 1,000,000 rows | `src/sql_prod_tests.blood` profile test (`LINQ_PG_PROFILE_OUT`) on live PostgreSQL 18.7, 1,000,000 rows, primary-key keyset, 7 runs: page 1 median **0.124 ms**, page after id 999,990 median **0.144 ms** | Measured |
| Performance | Peak memory for a batched read of 1,000,000 rows | `src/sql_safe_tests.blood`: live PostgreSQL 1,000,000-row `each_batch` batch 5000, 201 statements, first/last/max heap allocations 20,056 / 20,054 / 20,056 (~20k per batch, 4,010,838 total); SQLite 10,000-row `@budget` probe passes (`max_heap_allocs: 25000`) | Done |
| Performance | p99 at a fixed request rate with a full pool | `src/sql_prod_tests.blood` `prod load p99 profile` (`LINQ_PG_LOAD_OUT`): 4 workers staggered 5 ms at a 20 ms period (200 req/s) against max_size=4, each request a linq `SELECT` with `pg_sleep(0.02)`, 200 samples: p50 **20.40 ms**, p99 **23.21 ms** | Measured |
| Compatibility | CI covers the oldest supported PostgreSQL and current one | `.github/workflows/ci.yml` `postgres` job: PostgreSQL 14 and 18 | Implemented |
| Compatibility | PgBouncer transaction mode is tested | `.github/workflows/ci.yml` `pgbouncer` job runs `src/sql_pgbouncer_tests.blood` with PgBouncer 1.26 transaction mode and `stmt_cache: .Off`; verified locally with `edoburu/pgbouncer:latest` and local `LINQ_PGBOUNCER_URL` | Implemented |
| Compatibility | A migration during traffic does not leave broken cached statements | `src/sql_prod_tests.blood` `prod migration clears cached statements`: after `ALTER TABLE ADD COLUMN`, reusing the cached `SELECT *` plan fails, then `sql.pg.Pg.clear_stmt_caches()` lets the same `Stmt` succeed | Done |
| Security | Hostile values never appear in SQL text; tags and aliases are validated | `src/sql_phase8_tests.blood` injection tests; `src/sql_update_tests.blood`; `scripts/check-presentation.mjs` guard; `docs/contract.md` invariants | Done |
| Security | Logs contain no parameter values | `src/sql_tag_tests.blood` verifies `sql.SlowLog` fields contain `sql` with `/*tag*/` and no `params`; `pkg/sql` `SlowLog` only logs `op`/`sql`/elapsed | Done |
| Security | The PostgreSQL TLS risk is stated | README, SECURITY.md, `sql.pg` README, `docs/sql-builder.md` | Done |

## API freeze for Kardio

`v0.3.0` is the frozen API baseline for Kardio's first integration: `api/public.txt` had 591 public
names, `v0.4.0` changed none of them, and `v0.4.1` adds one method requested by issue #1
(`linq.sql.KeysetQ.where_required`; 592 names; 0 changed or removed since `0.3.0`; checked by
`node scripts/api-snapshot.mjs`). `v0.3.0`, `v0.4.0` and `v0.4.1` all break nothing. `v0.5.0` adds the bound `std.Storable` to 24 names. The pinned
sample below is checked against the `v0.3.0` tag.

## Sample Kardio app on a pinned release

[`samples/kardio_app`](../samples/kardio_app/package.blood) is a standalone Blood package pinned to
`linq` `v0.3.0` (`1b30880d8c083c8c86d2613f48e17361b20b9178`) with `sql.sqlite` from Blood 0.0.24. It
models authors, posts, comments and tags and exercises `into`, joined rows with a left join,
`load_by` (including an empty-key `QueryBudget(0)` check), keyset feed pages, optimistic edit
(`Updated`/`Stale`/`NotFound`), chunked import, escaped search, `where_required` and `tag_query`.

- `blood pkg lock` — `pkg: 4 verified dependencies`
- `blood check` — `ok: check`
- `blood test` and `blood test --release` — 1 passed each (`kardio sample pinned linq v0.3.0`)

## Measured numbers

- 300,000-row PostgreSQL 18.7 table, 7 runs, `ORDER BY id DESC LIMIT 10`: median **0.052 ms**
  with an `Index Only Scan Backward` vs median **22.042 ms** with `DESC NULLS LAST` plus
  `Seq Scan` + `Sort` (`docs/articles/nulls-last.md`, `docs/articles/nulls-last.sql`).
- CI `allocations` job compares every benchmark's `allocs_per_iter`, `heap_bytes_per_iter` and
  `buffer_copies_per_iter` with `benchmarks/baseline.json` (31 benchmarks).
- SQL build cost (7 samples, same host): `linq.sql` build+render median **1,468 ns**, 21 allocs,
  6,696 heap B vs hand-written `pkg/sql` **85 ns**, 4 allocs, 608 heap B per query
  (`docs/benchmarks.md`).
- Keyset latency on live PostgreSQL 18.7 with 1,000,000 rows (7 runs, primary-key keyset, page
  size 10, loopback container): page 1 median **0.124 ms**, page after id 999,990 median
  **0.144 ms**; existing `EXPLAIN` tests show an `Index` scan without `Sort`.
- Fixed-rate pool p99 on live PostgreSQL 18.7 (pool `max_size=4`, 200 req/s, 20 ms `pg_sleep`
  query per request, 200 samples): p50 **20.40 ms**, p99 **23.21 ms**.
- Phase 12 evidence: live PostgreSQL 100,000-row chunked upsert = 7 chunks/statements inside one
  transaction (`QueryBudget(20)`); rollback test after `CHECK (val >= 0)` failure leaves `count=0`;
  `each_batch` live 1,000,000 rows = 200 pages + final empty page (201 statements), per-batch heap
  allocations first/last/max = 20,056 / 20,054 / 20,056; SQLite `each_batch` 10,000 rows =
  40 pages / 41 statements with `@budget(max_heap_allocs: 25000)` passing.
