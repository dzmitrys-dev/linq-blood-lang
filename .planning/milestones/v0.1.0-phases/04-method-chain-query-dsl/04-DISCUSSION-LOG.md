# Phase 4: Method-Chain Query DSL - Discussion Log

> **Audit trail only.** Decisions are in `04-CONTEXT.md`.

**Date:** 2026-12-26
**Mode:** auto (`--auto`, single-pass, recommended defaults)

## Areas auto-resolved
- Entry & query type — D-01 (`linq.query.from(Seq<T>)` + `from_*` convenience builders, thin eager `Query<T>` over `Seq<T>`).
- Core clauses — D-02 (`where`/`select`/`select_many` delegate to eager Seq), D-03 (`join`/`group_join` mirror eager semantics), D-05 (ordered-query wrapper over `Ordered<T>`), D-06 (`let_` tuple projection `(T,U)`, `distinct`/`distinct_by`).
- Grouping/continuations — D-04 (`group_by`/`group_by_into`/`into` inline immediate continuations matching eager results).
- Terminals & parity — D-07 (terminal set delegates to eager), D-08 (parity tests eager vs DSL, docs eager/immediate no deferred plan/no duplication).
- Docs & gates — D-09 (contract/operators/README, 102 existing tests stay green, no new deps).

## Discretion
- Exact wrapper/continuation type shapes and compile-feasible `let_`/`into`/`group_by_into` signatures: probe in 04-RESEARCH/planner.

## Deferred Ideas
- Query syntax/macros, deferred in-memory plan, SQL translation, full C# mapping table/benchmarks — later/out of scope.
