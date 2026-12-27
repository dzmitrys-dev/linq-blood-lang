# Phase 13 Verification — Production Proof

**Verified:** 2026-12-27
**Status:** passed

| Success criterion | Evidence | Result |
|---|---|---|
| Every ORM-READINESS §4 item has a test or published number | `docs/production-proof.md` table (21 rows: Done/Measured/Upstream tests/Implemented; not-yet only for 1.0 time/Blood/external dependants) | Passed |
| CI covers oldest/current PostgreSQL and PgBouncer transaction mode | `.github/workflows/ci.yml`: `postgres` 14/18 matrix, `pgbouncer` job; green run `52077323013` on 0.3.0 (and local `LINQ_PGBOUNCER_URL` test) | Passed |
| CI fails when allocations or statement counts grow | `allocations` job + `scripts/check-bench-allocs.mjs` over 31 baseline rows; `QueryBudget` assertions in tests | Passed |
| Query tag appears in `sql.SlowLog` and keeps prepared statements | `src/sql_tag_tests.blood` (`p8 tag query appears in slow log and keeps prepared statements`): SlowLog `sql` contains `/*posts.list*/`, no `params`, `prepare().id() != 0` | Passed |
| Plan helper fails a test on unexpected full table scan | `src/sql_plan_tests.blood` (`p8 plan helper rejects a full table scan and accepts an index scan`) on live PostgreSQL | Passed |
| Sample Kardio app passes with pinned linq version | `samples/kardio_app` pinned `v0.3.0` (commit `1b30880d...`): `blood pkg lock` 4 verified deps, `blood check`, `blood test`, `blood test --release` pass | Passed |
| Each STABILITY.md 1.0 condition links to proof | `STABILITY.md` "When 1.0 comes" links `docs/production-proof.md#when-10-comes-stabilitymd`; proof page covers each condition | Passed |

## Commands run

- `blood check` — `ok: check`
- `blood lint` — `ok: 0 lint findings`
- `LINQ_PG_URL=postgres://postgres@127.0.0.1:32781/ferrohex_test BLOOD_NO_VERDICT_CACHE=1 blood test` — 265 passed
- `LINQ_PG_URL=... BLOOD_NO_VERDICT_CACHE=1 blood test --release` — 265 passed
- `BLOOD_NO_VERDICT_CACHE=1 blood test` (no DB env) — 265 passed
- `python3 scripts/doc_audit.py` — all gates 0, `mapping=ok`
- `node scripts/api-snapshot.mjs` — `since 0.4.0: 0 changed or removed, 0 of them not announced, 0 added`
- `npm run record:check --prefix site`, `npm run build --prefix site` — 25 pages, 1,292 links
- `node scripts/check-presentation.mjs origin/main` — 0 errors, 0 warnings
- `blood bench -k bench_ --samples 1 --json` + `node scripts/check-bench-allocs.mjs` — 31 benchmarks passed
- `samples/kardio_app`: `blood pkg lock` (4 verified deps), `blood check`, `blood test`, `blood test --release` — pass
- Profiles (local PG 18.7): keyset 1M page1 median 124,095 ns / after 1M median 144,101 ns; load 200 samples p50 20,399,274 ns / p99 23,211,556 ns
