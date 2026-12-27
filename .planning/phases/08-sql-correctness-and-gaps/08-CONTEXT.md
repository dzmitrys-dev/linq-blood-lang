# Phase 8: SQL Correctness and Gaps — Context

**Gathered:** 2026-12-27 (autonomous execution under user directive)
**Status:** Ready for planning/execution

<domain>
## Phase Boundary

Make Form S correct on SQLite and live PostgreSQL, close the SQL gaps named in `08-FINDINGS.md`, add live PostgreSQL CI coverage, prepare the 0.2.0 upgrade guide/changelog/API baseline, and ship the new 0.2.0 version without rewriting the published 0.1.0 tag. Requirements: SQL-16..SQL-23, QUAL-07, REL-01.
</domain>

<decisions>
## Implementation Decisions

- **D-01:** `SelectQ.count()` renders a plain `COUNT(*)` for simple queries and wraps complex queries (`distinct`, `group_by`, `having`, `limit`, `offset`, set operations) as `SELECT COUNT(*) AS "count" FROM (<query>) AS "q"`; locking clauses are cleared. First error wins; wrapped errors propagate.
- **D-02:** `asc` keeps `ASC NULLS LAST`; `desc` renders `col DESC` without `NULLS LAST` so PostgreSQL uses a descending index. Option columns use the dialect default (PostgreSQL NULLs first, SQLite NULLs last); `order(col, dir, nulls)` is the explicit portable form. Recorded as a silent change in `docs/upgrade/0.2.md`.
- **D-03:** `sum` casts integer types to `BIGINT`, `avg` casts to `DOUBLE PRECISION`, floats keep `SUM`; both require `T: NumericCast` (implemented for built-in numeric types and `Option<U>`). Overflow is a database error. PostgreSQL decode caveat removed.
- **D-04:** `UpdateQ` owns its renderer (fields, guards, `set_expr`, `Disallow`/`allow_unbounded`, returning, bind limit) and no longer calls `sql.internal.*` or re-encodes placeholders. `sql.Patch`/`FieldPatch` interop works through a dummy `sql.Update` accumulator whose SET list is parsed without internal APIs.
- **D-05:** `InsertQ.do_update` accepts `Operand<U>` (values, `excluded(col)`, expressions); `excluded(col)` renders `excluded."col"` for SQLite and PostgreSQL, including multi-row `set_many`; `do_update_excluded(col)` is shorthand.
- **D-06:** Nullable comparisons use `eq_opt`/`ne_opt`/`lt_opt`/`le_opt`/`gt_opt`/`ge_opt` because Blood forbids overlapping `Operand` impls; ordinary `eq`..`ge` keep strict `Option` / `IS NULL` behavior.
- **D-07:** `SelectQ.for_update(mode: LockMode = .ForUpdate)` renders `FOR UPDATE`, `FOR UPDATE SKIP LOCKED`, `FOR UPDATE NOWAIT` on PostgreSQL; SQLite rejects with `sql.Error.Usage`; compound queries reject locking; `count()` clears the lock.
- **D-08:** Typed columns passed to `select`, `select_as` and `group_by` are validated at render time against `from`/`join` tables (columns from a join added later are accepted; `from_query`/`from_cte`/`from_subquery` and raw `sql.Query` fragments are trusted/unchecked). No force/overlap with existing public signatures; `UpdateQ.where` keeps its read-parameter signature.
- **D-09:** CI runs `check`, `lint`, `test`, `test --release`, `doc_audit` and `api-snapshot` in the library matrix with a PostgreSQL 18 service and `LINQ_PG_URL`; live tests are skipped locally when `LINQ_PG_URL` is unset. Shared query suite asserts equal results on SQLite and live PostgreSQL; additional live tests cover `EXPLAIN` index use, concurrent `age = age + 1`, excluded upserts and row locks.
- **D-10:** Release `0.2.0` keeps `v0.1.0` untouched; update `package.blood`, `blood-resource.json`, README/site/skill/changelog/STABILITY/SECURITY, add `docs/upgrade/0.2.md` + `0.2.blood`, regenerate `api/public.txt` with `node scripts/api-snapshot.mjs --release`, run all presentation/site checks and tag a new annotated `v0.2.0`.

### Carried-forward locked decisions
- Blood 0.0.24; runtime dep only `pkg/sql`; test-only `verify`, `sql.sqlite`, `sql.pg` with grants; package `linq` MIT; no `main()` in library; no `sql.internal` in `src/`; no moving/deleting `v0.1.0`; public text changes follow `present-feature` and upgrade/breaking rules.
</decisions>
