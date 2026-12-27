# Phase 11 Verification — Rows and Relations

**Verified:** 2026-12-27
**Status:** passed

## Goal-backward checks

| Success criterion | Evidence | Result |
|---|---|---|
| `into<R>()` selects only `R.columns()`; unknown column fails before a query | `src/sql_rows_tests.blood` golden SQL + `QueryBudget(0)` error tests; SQLite execution | Passed |
| `Joined<A, B>` decodes two tables with `id`; left join gives `Option<B>` | `src/sql_rows_tests.blood` inner/left join decoding of `orm11_users`/`orm11_orders` (colliding `id`) | Passed |
| `load_by` uses one statement per chunk, removes duplicates, runs nothing for empty keys | `src/sql_rows_tests.blood` empty-key `QueryBudget(0)`/Recorder check; dedupe and chunk assertions | Passed |
| Filters, order, nullable FKs; 100 parents + 3 relations = 4 statements via `sql.QueryBudget` | `src/sql_rows_tests.blood` on SQLite and live PostgreSQL | Passed |
| Aliased joins and lists reuse prepared statements | spy `Db` non-zero stable `stmt_id`; live PostgreSQL `pg_prepared_statements` adds one then reuses | Passed |
| Works on SQLite and live PostgreSQL | `LINQ_PG_URL=... blood test` (261/261) and `--release` (261/261) | Passed |

## Commands run

- `blood check` — `ok: check`
- `blood lint` — `ok: 0 lint findings`
- `LINQ_PG_URL='postgres://postgres@127.0.0.1:32781/ferrohex_test' BLOOD_NO_VERDICT_CACHE=1 blood test` — 261 passed
- `LINQ_PG_URL=... BLOOD_NO_VERDICT_CACHE=1 blood test --release` — 261 passed
- `BLOOD_NO_VERDICT_CACHE=1 blood test` (no DB env) — 261 passed (env-gated live tests use assertion-only branch)
- `python3 scripts/doc_audit.py` — all gates 0, `mapping=ok`
- `node scripts/api-snapshot.mjs` — `since 0.3.0: 0 changed or removed, 0 of them not announced, 0 added`
- `npm run record:check --prefix site`, `npm run build --prefix site` — clean
- `node scripts/check-presentation.mjs origin/main` — 0 errors, 0 warnings

## Known limits (documented in `///`, `docs/sql-builder.md`, `docs/contract.md`)

- `Joined` treats a matched right row whose every selected column is NULL as no match.
- `into` on joined/opaque sources skips main-table column membership validation; use `select_joined`.
- Generic `sql.in_list` stays dynamic-shape; use `with_prepare(.Always)` for caching.
- SQLite exposes no public prepared-statement hit counter; proven via stable non-zero `stmt_id` + live PostgreSQL `pg_prepared_statements`.
