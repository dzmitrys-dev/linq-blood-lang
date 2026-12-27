---
phase: 12-paging-and-safe-writes
plan: 01
subsystem: "keyset paging, optimistic updates, chunked writes, fail-closed filters, escaped search"
tags: [blood-0.0.24, linq, sql, sqlite, postgresql, orm]
requirements: [ORM-05, ORM-06, ORM-07, ORM-08, ORM-09]
---
# Phase 12 Summary — Paging and Safe Writes

- Added `src/sql_safe.blood` (1,060 lines) and `src/sql_safe_tests.blood` (1,512 lines); branch commit `19360f9` merged into main at `e2405b0`.
- ORM-05: `SelectQ.keyset -> KeysetQ` (`key_asc`, `key_desc`, `after`, `before`, `where`, `limit`, `query_as`, `each_batch`, query/build helpers); forward/backward mixed-direction keyset; repeated sort values visit every row once; `EXPLAIN` on live PostgreSQL uses index order without `Sort`; nullable/non-unique last key refused before DB.
- ORM-06: `UpdateQ.versioned` / `VersionedUpdateQ.exec_versioned` returns `UpdateOutcome.Updated/Stale/NotFound`; atomic version predicate; one winner among same-version writers on SQLite file DB and live PostgreSQL.
- ORM-07: `InsertQ.exec_chunked` / `exec_chunked_with` split by bind cap and columns inside one transaction/savepoint, roll back on failure, reject duplicate upsert conflict keys; live PostgreSQL 100,000-row upsert = 7 statements, rollback leaves 0 rows; `each_batch` on 1,000,000 live PostgreSQL rows stays flat at ~20k heap allocations per 5,000-row batch; SQLite 10,000-row `@budget` passes.
- ORM-08: `where_required` on `SelectQ`/`UpdateQ`/`DeleteQ` fails closed with `sql.Error.Usage` on empty/blank predicates and preserves predicate errors.
- ORM-09: `contains`/`starts_with`/`ends_with` escape `%`, `_`, `\` and bind with `LIKE ? ESCAPE '\'`; tested on SQLite and live PostgreSQL with hostile strings.
- Docs: `docs/operators.md` mapping, `docs/sql-builder.md`, `docs/contract.md`, site SQL guide, README, CHANGELOG 0.3.0, release notes, API baseline `api/public.txt` (591 names, 0 changed/removed, 41 added since 0.2.0).
- Verification: `blood check` ok, `blood lint` 0, `blood test` and `--release` 261 passed with and without live PostgreSQL env; doc audit all 0; site record check/build clean; check-presentation 0 errors/0 warnings.
- Limits documented: keyset metadata checks only known main tables; `each_batch` needs projected keys and explicit type args; `exec_chunked` has no `RETURNING`; duplicate conflict keys only checked for `DO UPDATE` inserted columns.
