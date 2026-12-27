---
phase: 13-production-proof
plan: 01
subsystem: "production evidence, query tags, CI matrices, benchmarks, sample app"
tags: [blood-0.0.24, linq, sql, postgresql, ci, production]
requirements: [PROD-01, PROD-02, PROD-03, REL-04]
---
# Phase 13 Summary — Production Proof

- Added `src/sql_tag.blood` + `src/sql_tag_tests.blood` (validated fixed comment tag in `sql.SlowLog`, static shape/`PrepareMode` preserved, no params logged).
- Added live `EXPLAIN` plan helper test (`src/sql_plan_tests.blood`), PgBouncer transaction-mode test (`src/sql_pgbouncer_tests.blood`), and `src/sql_prod_tests.blood` (migration/cache clearing plus env-gated 1M keyset latency and fixed-rate p99 profiles).
- CI `.github/workflows/ci.yml`: PostgreSQL 14/18 matrix, PgBouncer 1.26 transaction-mode job, allocation baseline gate (`scripts/check-bench-allocs.mjs` over 31 benchmarks).
- Added SQL build benchmarks `bench_sql_build_linq` / `bench_sql_build_pkg` (1,468 ns/21 allocs/6,696 B vs 85 ns/4 allocs/608 B, 7 samples) and updated baseline/docs.
- Added `samples/kardio_app` pinned to `linq v0.3.0` (4 verified deps; check/test/release pass) and API freeze note (591 names, 0 changed since 0.3.0).
- `docs/production-proof.md` links every ORM-READINESS §4 item and every 1.0 condition in `STABILITY.md` (copied to site reference); updated `docs/benchmarks.md`, `docs/sql-builder.md` production notes, README/site/skill/status, CHANGELOG 0.4.0, release notes, `api/public.txt` 0.4.0 (591 names).
- Verification: `blood check` ok, `blood lint` 0, tests 264/264 dev+release with and without live PostgreSQL, doc audit all 0, API snapshot 0 changes, site record check/build 25 pages 1,292 links, check-presentation 0 errors/0 warnings; sample app tests pass; `npm run` site clean.
- Not-yet 1.0 conditions honestly listed: Blood compatibility promise, two stable minor releases over 90 days, external projects using linq. Phase 10 external promotion items remain owner-approved.
