# Phase 2: Eager Operator Breadth & Native Sources - Discussion Log

> **Audit trail only.** Decisions are in `02-CONTEXT.md`.

**Date:** 2026-12-26
**Mode:** auto (`--auto`, single-pass, recommended defaults selected without prompts)

## Areas auto-resolved
- Ordering & grouping — D-01 (stable order_by/then_by ordered-builder), D-02 (`Map<K, Vec<T>>` first-appearance `group_by`).
- Joins, concatenation, set ops — D-03 (outer-then-inner `join`, `group_join`, `zip`, explicit `default_if_empty`), D-04 (`concat`/`append`/`prepend`), D-05 (first-occurrence set ops, no runtime NaN guards).
- Partitioning, quantifiers, element access — D-06 (`take_while`/`skip_while`, `chunk(0)` empty, `contains`/`sequence_equal`, `element_at*`), D-07 (`single`/`single_opt` with `linq.Error.MultipleMatches`).
- Numeric abstraction & generation — D-08 (`linq.Num` for 10 numeric types, `sum` checked_add fails `std.Overflow`, `average -> f64` empty fails `std.NotFound`), D-09 (`range(start,count)`, `repeat`, `empty`).
- Effects, slice helpers, error/docs contract — D-10 (fallible callbacks via `?` + `collect_result`), D-11 (`[T]` free functions + scalar-only `CountExt::count_where`), D-12 (`linq.Error.MultipleMatches`), D-13 (Phase 1 naming/callback conventions), D-14 (docs/tests/gates).

## Discretion
- Exact ordered-builder mechanics, `linq.Num` method set, fallible callback signature shape: probe-verified in 02-RESEARCH and planner.

## Deferred Ideas
- `order_by_with`, lazy/DSL/SQL forms, benchmarks/full mapping table — later phases.
