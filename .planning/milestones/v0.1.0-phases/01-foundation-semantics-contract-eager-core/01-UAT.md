---
status: complete
phase: 01-foundation-semantics-contract-eager-core
source: [01-01-SUMMARY.md, 01-02-SUMMARY.md, 01-03-SUMMARY.md, 01-04-SUMMARY.md, 01-05-SUMMARY.md]
started: 2026-12-26T15:05:00Z
updated: 2026-12-26T15:05:00Z
---

## Current Test

[testing complete]

## Tests

### 1. Read docs/contract.md and docs/operators.md end-to-end and compare with 01-CONTEXT.md decisions D-01..D-16
expected: Every Phase 1 operator name and semantic rule matches the implemented surface and the locked decisions; the C# mapping frame is coherent; nothing documents a non-Phase-1 API as available.
result: pass

### 2. Review prohibition 01-01/P1: no sql.pg/pg/tls runtime deps and no executable entry point
expected: Runtime deps hold only pkg/sql (sql, source .Blood, caps [.Clock]); sql.pg/pg/tls/tls.io are test_deps/test_only; no entry field and no fn main in src/.
result: pass

### 3. Review prohibition 01-01/P2: no from(...), map_ref, filter/map aliases, or cloned variants
expected: No from(...) entry, no map_ref, no filter/map aliases and no *_cloned variants exist; only canonical from_*/filter_map/where/select names.
result: pass

### 4. Review prohibition 01-02/P1: no duplicate or alias operator names; filter_map only addition
expected: No duplicate/alias operator names in Seq<T> or docs; filter_map is the only System.Linq addition; aliases absent from source and public surface.
result: pass

### 5. Review prohibition 01-02/P2: no implicit default fallback for empty sequences
expected: docs/contract.md and docs/operators.md document no implicit DefaultIfEmpty()/last_or_default fallback; first_or_default has the explicit T: std.Default bound only.
result: pass

### 6. Review prohibition 01-02/P3: no documentation of non-Phase-1 APIs as available
expected: All broader families, lazy/DSL/SQL forms and element_at/sum/average are marked as later-phase roadmap items or explicit omissions; no non-Phase-1 API is documented as available.
result: pass

### 7. Review prohibition 01-03/P1: no all() method or alias names; _where predicate suffix
expected: No all() method exists (grep fn Seq.all( absent and blood map --sig has no all); predicate variants are any_where/all_where/count_where.
result: pass

### 8. Review prohibition 01-03/P2: no T: Clone on pipeline operators; elements move
expected: where/filter_map/select/index/take/skip signatures carry no T: std.Clone bound and move elements via move s.items; non-Copy str tests pass.
result: pass

### 9. Review prohibition 01-04/P1: std.NotFound for empty first/last; no implicit default fallbacks
expected: first and last declare fails { std.NotFound }; no first_or or last_or_default exist; first_or_default requires T: std.Default.
result: pass

### 10. Review prohibition 01-04/P2: min/max/min_by/max_by use std ordering, no raw < / >
expected: min/max call std.num.min/std.num.max; min_by/max_by compare via std.Ord.unordered and std.Ord.cmp; no raw < or > ordering comparisons in src/lib.blood.
result: pass

### 11. Review prohibition 01-05/P1: to_map duplicate fails before value selector, no silent overwrite
expected: to_map computes key(x), checks out.contains(k) and fails Error.DuplicateKey before val(x); test with captured counter shows calls == 1 on [1,2] duplicate.
result: pass

### 12. Review prohibition 01-05/P2: no runtime NaN-key validation or coercion; document limitation
expected: No NaN checks or coercion in to_map/to_set/to_lookup; docs/contract.md documents the NaN != NaN std.Map/Set limitation and edge test asserts len 3 and lookup(NaN) None.
result: pass

### 13. Review prohibition 01-05/P3: no T: Clone on materializers, to_vec moves internal Vec
expected: Signatures of to_vec/to_set/to_map/to_lookup/each carry no T: std.Clone bound; to_vec returns s.items directly; no .clone() calls in materializers.
result: pass

## Summary

total: 13
passed: 13
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps

[none yet]
