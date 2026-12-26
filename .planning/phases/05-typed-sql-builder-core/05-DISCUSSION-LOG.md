# Phase 5: Typed SQL Builder Core - Discussion Log

> **Audit trail only.** Decisions are in `05-CONTEXT.md`.

**Date:** 2026-12-26
**Mode:** auto (`--auto`, single-pass, recommended defaults)

## Areas auto-resolved
- Typed model & builder core — D-01 (`@derive(sql.Table)`/`sql.Col<T>` reuse, aliases/identifier validation), D-02 (`SelectQ<T>` fragments + deferred `sql.Error`, `to_query`/`build(dialect)`/`to_sql` via pkg/sql), D-03 (typed predicates + `opt`/`where_if`, 3VL/Option/empty IN safety), D-04 (SELECT projections/from/distinct/where/order_by nulls/limit/offset/first/count), D-05 (inner/left joins + typed on + aliases), D-06 (`group_by`/`having`/aggregates).
- Extended SQL, rendering, safety, tests — D-07 (subqueries EXISTS/IN (SELECT), CTEs WITH, set ops UNION/INTERSECT/EXCEPT, scalar expressions arithmetic/lower/upper/coalesce/CASE), D-08 (dialect placeholders/quoting/bound params/in-list bind limits/deferred errors), D-09 (golden SQL .Sqlite/.Postgres + DialectCaps + edge tests, no DB), D-10 (docs/README/gates, no new deps).

## Discretion
- Exact builder/wrapper type names, query composition layout, scalar-expression API shape, chunking API: probe-verified in 05-RESEARCH / planner.

## Deferred Ideas
- Phase 6 writes/execution/transactions; SQLX-01/SQLX-02; MySQL/DuckDB — out of Phase 5.
