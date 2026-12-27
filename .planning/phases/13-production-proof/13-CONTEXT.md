# Phase 13: Production Proof — Context

**Gathered:** 2026-12-27
**Status:** Implemented (PROD-01, PROD-02, PROD-03, REL-04)

## Decisions
- **D-01:** `docs/production-proof.md` is the single evidence table: each STABILITY.md 1.0 condition and each ORM-READINESS §4 checklist item links to a test, a published number, upstream `pkg/sql` test, or an explicit "Not yet" with reason. It is copied into the site reference pages.
- **D-02:** Query tags are a pure wrapper `linq.sql.tag_query(q, tag)` that validates 1–64 ASCII `[A-Za-z0-9_.:-]` chars and prepends `/*tag*/ ` while preserving static/dynamic shape and `PrepareMode`. `src/sql_tag_tests.blood` proves the tag appears in `sql.SlowLog` `sql` field, no parameter values are logged, and `prepare()` still yields a non-zero `stmt_id`.
- **D-03:** Plan helper: `src/sql_plan_tests.blood` runs `EXPLAIN (FORMAT JSON)` on live PostgreSQL, rejects `Seq Scan` for an indexed descending query and accepts the rejection for an unindexed one; keyset tests additionally check `Index` and no `Sort`.
- **D-04:** CI covers PostgreSQL 14 and 18 (`postgres` matrix job), PgBouncer 1.26 transaction mode (`pgbouncer` job with `stmt_cache: .Off`), and allocations (`allocations` job comparing `blood bench --samples 1 --json` to `benchmarks/baseline.json` via `scripts/check-bench-allocs.mjs`). Statement counts are asserted in tests with `sql.QueryBudget`.
- **D-05:** Live migration test `prod migration clears cached statements` proves a cached `SELECT *` fails after `ALTER TABLE ADD COLUMN` and succeeds after `sql.pg.Pg.clear_stmt_caches()`. Documented in `docs/sql-builder.md` production notes with `statement_timeout` advice.
- **D-06:** Measured production numbers on local live PostgreSQL 18.7 (x86_64 Linux, container loopback): keyset 1,000,000 rows page 1 median 0.124 ms, page after id 999,990 median 0.144 ms (7 runs); fixed-rate 200 req/s / 4-connection pool with 20 ms `pg_sleep` queries, 200 samples: p50 20.40 ms, p99 23.21 ms; SQL build+render linq 1,468 ns / 21 allocs / 6,696 B vs pkg/sql 85 ns / 4 allocs / 608 B. Reproducible profile tests are env-gated on `LINQ_PG_PROFILE_OUT` / `LINQ_PG_LOAD_OUT`, so CI skips the heavy timing runs while the migration test runs in every live job.
- **D-07:** `samples/kardio_app` is a standalone Kardio-style package pinned to `v0.3.0` (`1b30880d...`) with `package.lock`; `blood pkg lock` (4 verified deps), `blood check`, `blood test` and `blood test --release` pass. It exercises into/Joined-left/load_by/keyset/versioned/exec_chunked_with/escaped search/where_required/tag_query.
- **D-08:** API freeze for Kardio: `v0.3.0` baseline is 591 names; `v0.4.0` changes none (0 changed/removed, 0 added).
