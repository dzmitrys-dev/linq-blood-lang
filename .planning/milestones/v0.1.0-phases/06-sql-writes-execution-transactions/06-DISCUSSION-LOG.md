# Phase 6: SQL Writes, Execution & Transactions - Discussion Log

> **Audit trail only.** Decisions are in `06-CONTEXT.md`.

**Date:** 2026-12-27
**Mode:** auto (`--auto`, single-pass, recommended defaults)

## Areas auto-resolved
- Write builders — D-01 (`InsertQ<T>` single/multi-row/defaults, returning gated), D-02 (`UpdateQ<T>` typed set/null/default/if_some/patch + unbounded guard), D-03 (`DeleteQ<T>` mandatory WHERE guard/unbounded), D-04 (upsert `on_conflict` do_nothing/do_update gated by DialectCaps).
- Execution, transactions, dialects — D-05 (`exec`/`query_as`/`query_one`/`query_opt`/`scalar`/`scalar_opt` needs sql.Db fails sql.Error, tx interop, no implicit tx), D-06 (SQLite sqlite.Memory roundtrips + PostgreSQL golden/Recorder with test-only sql.pg; live PG when available; no runtime sql.pg), D-07 (SQL tests Recorder/golden/SQLite/caps/row/patch/tx), D-08 (interop/docs sql.Row/Patch/FieldPatch/Recorder/Tx/migrate boundaries), D-09 (PKG-05 all four forms + consumer test), D-10 (gates 0.0.24, 163 baseline tests green, no new deps).

## Discretion
- Exact builder/wrapper names, helper signatures, delegated pkg/sql Update vs own builder, returning shapes, tx helper names, optional live PG skip: probe-verified in 06-RESEARCH / planner.

## Deferred Ideas
- SQLX-01/SQLX-02, MySQL/DuckDB, ORM, Phase 7 quality/release.
