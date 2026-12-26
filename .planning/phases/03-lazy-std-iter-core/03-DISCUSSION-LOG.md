# Phase 3: Lazy `std.Iter` Core - Discussion Log

> **Audit trail only.** Decisions are in `03-CONTEXT.md`.

**Date:** 2026-12-26
**Mode:** auto (`--auto`, single-pass, recommended defaults)

## Areas auto-resolved
- Lazy API shape & callback strategy — D-01 (`linq.iter.from` → `Lazy<I,T>` move-self, implements `std.Iter`), D-02 (`fn` pointers + `Pred`/`MapFn`/`FilterMapper` policy traits/structs, no stored capturing closures), D-03 naming (`where`/`select`/`filter_map`/`select_many`/`take`/`skip`/`take_while`/`skip_while`/`chain`/`zip`/`index`/`fuse`), D-04 buffering adapters explicit (`chunk`/`distinct*`/`order_by`/`group_by`/`reverse`).
- Terminals, sources, one-shot & Result items — D-05 terminals (inline closures, `_where` naming, Phase 1/2 semantics), D-06 sources/converters with documented ownership/clone (`from_vec` Storable, `from_slice` clones, `from_map` entries, `from_set`, `from_option`, `from_str` Chars), D-07 one-shot single-pass documented/tested, D-08 `@budget(max_heap_allocs: 0)` zero-alloc proof, D-09 Result-item core incl. `collect_result`.
- Docs & quality — D-10 contract/operators/README/tests/gates, no new deps.

## Discretion
- Exact adapter/policy signatures, `select_many` strategy, converter bounds, Result-item API set: probe in 03-RESEARCH / planner.

## Deferred Ideas
- EFF-01, FUT-05, lazy joins — later milestones.
