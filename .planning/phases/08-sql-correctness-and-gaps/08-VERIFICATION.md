---
phase: 08-sql-correctness-and-gaps
verified: 2026-12-27T10:30:00Z
status: passed
score: 10/10 must-haves verified
covered_files: [
  ".github/workflows/ci.yml",
  ".planning/phases/08-sql-correctness-and-gaps/08-01-PLAN.md",
  ".planning/phases/08-sql-correctness-and-gaps/08-01-SUMMARY.md",
  ".planning/phases/08-sql-correctness-and-gaps/08-FINDINGS.md",
  "CHANGELOG.md",
  "README.md",
  "SECURITY.md",
  "STABILITY.md",
  "api/public.txt",
  "blood-resource.json",
  "docs/contract.md",
  "docs/operators.md",
  "docs/sql-builder.md",
  "docs/upgrade/0.2.blood",
  "docs/upgrade/0.2.md",
  "docs/upgrade/README.md",
  "package.blood",
  "site/demo/src/record.blood",
  "site/demo/src/sample_tests.blood",
  "site/demo/src/samples.blood",
  "site/src/content/docs/docs/database.mdx",
  "site/src/content/docs/docs/index.mdx",
  "site/src/content/docs/docs/quickstart.mdx",
  "site/src/content/docs/docs/sql.mdx",
  "site/src/content/docs/docs/status.mdx",
  "site/src/content/docs/docs/writes.mdx",
  "site/src/data/status.ts",
  "site/src/pages/index.astro",
  "site/src/pages/llms.txt.ts",
  "skills/linq/SKILL.md",
  "src/sql_consumer_tests.blood",
  "src/sql_expr.blood",
  "src/sql_expr_tests.blood",
  "src/sql_extended_tests.blood",
  "src/sql_insert.blood",
  "src/sql_live_pg_tests.blood",
  "src/sql_phase8_tests.blood",
  "src/sql_recorder_tests.blood",
  "src/sql_select.blood",
  "src/sql_select_tests.blood",
  "src/sql_update.blood",
  "src/sql_update_tests.blood",
]
covered_digest: "v4:sha256:18a08dc30f0c6a3fc53946b205e48511452fc906b29afae709509704a7bad454"
behavior_unverified: 0
overrides_applied: 0
decision_coverage:
  honored: 10
  total: 10
  not_honored: []
---

# Phase 08: SQL Correctness and Gaps — Verification Report

**Phase Goal:** Form S gives the same correct answers on SQLite and live PostgreSQL, uses ordinary indexes, and covers atomic updates, real upserts, nullable joins and row locks.
**Verified:** 2026-12-27
**Status:** passed

## Must-Haves

1. SQL-16: `SelectQ.count()` plain `COUNT(*)` for simple queries; subquery wrapper for distinct/group/having/limit/offset/set ops; SQLite + live PG parity (`distinct:3`, `limit:2`, `groups:3`, `union:3`, `union_all:8`). VERIFIED.
2. SQL-17: `asc` keeps `ASC NULLS LAST`; `desc` emits plain `DESC`; live PG `EXPLAIN (FORMAT JSON)` contains `Index` and no `Sort` for both; Option null-order price documented. VERIFIED.
3. SQL-18: integer `sum` -> `CAST(SUM AS BIGINT)`, `avg` -> `CAST(AVG AS DOUBLE PRECISION)`, `NumericCast`; SQLite scalars 150/37.5; live PG shared suite passes; overflow returns error on SQLite (and PostgreSQL cast error path). VERIFIED.
4. SQL-19: `UpdateQ` own renderer, `set_expr(add(age,1i64))` golden SQLite/PostgreSQL + SQLite roundtrip; concurrent live PG workers (4 x 25 updates) final age 100; `grep -rn 'sql\.internal' src/` only documentation comment? verified no code calls (comment says no dependency on internal pkg APIs; no `sql.internal.` reference). VERIFIED.
5. SQL-20: `do_update` accepts values/`excluded(col)`; `do_update_excluded`; golden single/multi-row SQLite/PostgreSQL; SQLite roundtrip row ages 31/41; live PG shared suite upsert 31/32. VERIFIED.
6. SQL-21: `eq_opt`/`ne_opt`/`lt_opt`/`le_opt`/`gt_opt`/`ge_opt`; golden SQL; SQLite optional FK join returns ids 10,11,13; live PG join parity. VERIFIED.
7. SQL-22: `for_update(mode)` renders `FOR UPDATE`, `FOR UPDATE SKIP LOCKED`, `FOR UPDATE NOWAIT` on PostgreSQL; SQLite `build`/`to_query_for` returns `sql.Error.Usage`; compound rejects locking; `count()` clears lock; live PG transaction executes `SkipLocked`/`NoWait`. VERIFIED.
8. SQL-23: foreign typed columns rejected with `sql.Error.Usage` before DB in `select`/`select_as`/`group_by`; join-added-later column accepted; opaque `from_query` documented; tests pass. VERIFIED.
9. QUAL-07: `.github/workflows/ci.yml` library matrix runs check, test, test --release, lint, doc_audit, api-snapshot with PostgreSQL 18 service and `LINQ_PG_URL`; shared SQLite/live PG suite passes; live tests skip locally without env. VERIFIED.
10. REL-01: `docs/upgrade/0.2.md` (6 entries, 4 silent) and `0.2.blood` tested with `blood rewrite` on a 0.1.0 consumer (1 note, 0 edits); `api/public.txt` baseline is 0.2.0; CHANGELOG **Breaking** lines; `v0.1.0` untouched. VERIFIED.

## Evidence

- `blood check` -> `ok: check`
- `blood lint` -> `ok: 0 lint findings`
- `blood test` / `blood test --release` with `LINQ_PG_URL=postgres://postgres@127.0.0.1:32781/ferrohex_test` -> 237 passed, failed=0
- `python3 scripts/doc_audit.py` -> all counters 0, mapping=ok
- `node scripts/api-snapshot.mjs` -> clean since 0.2.0
- `npm run record:check --prefix site`, `npm run build --prefix site` -> pass
- `node scripts/check-presentation.mjs origin/main` -> 0 errors, 0 warnings
- `blood-resource.json` upstream validator -> OK
- `blood rewrite docs/upgrade/0.2.blood --from 0.1.0` on a v0.1.0 consumer -> 1 note, 0 files changed
