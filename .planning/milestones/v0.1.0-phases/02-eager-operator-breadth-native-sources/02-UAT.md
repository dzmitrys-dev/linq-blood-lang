---
status: complete
phase: 02-eager-operator-breadth-native-sources
source: [02-01-SUMMARY.md, 02-02-SUMMARY.md, 02-03-SUMMARY.md, 02-04-SUMMARY.md, 02-05-SUMMARY.md, 02-06-SUMMARY.md]
started: 2026-12-26T16:35:00Z
updated: 2026-12-26T16:35:00Z
---

## Current Test

[testing complete]

## Tests

### 1. Review judgment-tier prohibition 02-01/P1: MUST NOT index the internal Vec with caller u64 indices or trap on out-of-range element_at; return std.NotFound / None instead (D-06, D-12)
expected: element_at and element_at_opt scan with a u64 equality counter over move s.items without Vec indexing; out of range (including std.u64.MAX and empty) fails std.NotFound / returns None; tests cover out-of-range, std.u64.MAX and empty.
result: pass

### 2. Review judgment-tier prohibition 02-01/P2: MUST NOT add runtime NaN guards or change std.Map/std.Set NaN semantics; NaN limitation stays documented only (D-12)
expected: No runtime NaN checks or coercion in src/; docs/contract.md documents the std.Map/std.Set NaN limitation; tests assert group_by/distinct NaN length 3 without guards.
result: pass

### 3. Review judgment-tier prohibition 02-02/P1: MUST NOT use Set.items() or add a Clone bound to distinct/union/intersect/except; recover owned elements via Map + into_entries (D-05)
expected: set_ops.blood uses Map<T, ()>/Map<K, T> + collect_map_keys/collect_map_values over into_entries; no Set.items() in set_ops; no T: Clone bounds on the eight set operations.
result: pass

### 4. Review judgment-tier prohibition 02-02/P2: MUST NOT call Map.remove or rely on map order after removal in grouping/join/set operators (D-02)
expected: No .remove( call in src/; grouping/join/set operators only insert/push_entry/get_cloned/into_entries; docs/contract.md documents the no-removal ordering caveat.
result: pass

### 5. Review judgment-tier prohibition 02-02/P3: MUST NOT add runtime NaN-key guards to hash collections; document the std.Map/std.Set limitation instead (D-12)
expected: No NaN-key guards in group/set_ops; docs/contract.md documents the limitation; tests assert distinct([NaN, NaN, 1.0]) length 3 and group_by NaN length 3.
result: pass

### 6. Review judgment-tier prohibition 02-03/P1: MUST NOT implement range with end-exclusive semantics or unchecked start + count arithmetic; guard count == 0 and check start.checked_add(count - 1) (D-09, D-12)
expected: generate.blood early-returns on count == 0, calls start.checked_add(count - 1)? before the loop, and yields start..start+count-1; tests cover count semantics, MAX edges and std.Overflow.
result: pass

### 7. Review judgment-tier prohibition 02-03/P2: MUST NOT accumulate sum with plain + or @overflow(wrap); use checked_add (D-08, D-12)
expected: Seq.sum folds Num.zero() with Num.checked_add(acc, x)?; no @overflow in src/; u8/u64/i8 overflow tests fail std.Overflow.
result: pass

### 8. Review judgment-tier prohibition 02-03/P3: MUST NOT require T: Clone on range, empty, reverse, take_while, skip_while, chunk, zip, concat, append, prepend, default_if_empty or select_many; only repeat requires Clone (D-03, D-04, D-06)
expected: Signatures of those operators have no T: std.Clone bound; only repeat<T: std.Clone> requires Clone; non-Copy str tests pass through reverse/chunk/zip/concat/append/prepend/default_if_empty.
result: pass

### 9. Review judgment-tier prohibition 02-04/P1: MUST NOT add separate try-suffixed alias operators; select/where/aggregate/each accept fallible callbacks in place (D-10, D-13)
expected: No try-suffixed public operator names in src/; lib.blood:122,135,429,488 declare fails E in place; infallible and fallible call sites both compile and pass.
result: pass

### 10. Review judgment-tier prohibition 02-04/P2: MUST NOT declare the failure variable E in the generic parameter list <...>; E stays implicit in the callback type and return row so infallible callers infer no failure (D-10)
expected: Seq.where<T>, Seq.select<T, U>, Seq.aggregate<T, A>, Seq.each<T> do not list E in <...>; E appears only in callback type and return row; 34 Phase 1 infallible call sites unchanged.
result: pass

### 11. Review judgment-tier prohibition 02-04/P3: MUST NOT name CountExt methods after std inherent Vec/[T] names or return collection types from the trait; only scalars (D-11)
expected: CountExt methods are count_where -> u64, any_where -> bool, all_where -> bool, position -> Option<u64>; no collection returns; Vec<T> and [T] impls present; blood lint 0 findings.
result: pass

### 12. Review judgment-tier prohibition 02-05/P1: MUST NOT store key selector or comparator closures in Ordered; tie classes are tracked as groups: Vec<u64> (D-01)
expected: Ordered<T> has only priv seq: Seq<T> and priv groups: Vec<u64>; order_by/then_by use sort_by with std.Ord.cmp and no stored callbacks.
result: pass

### 13. Review judgment-tier prohibition 02-05/P2: MUST NOT add an order_by_with comparator overload in this release (deferred to CONV-01) (D-01)
expected: No order_by_with in src/; docs/operators.md and docs/contract.md mark comparator overloads as omitted/deferred to CONV-01.
result: pass

### 14. Review judgment-tier prohibition 02-05/P3: MUST NOT omit the ? on failing delegations or drop the documented failure rows (std.NotFound, std.Overflow, Error) (D-01, D-12)
expected: Every failing Ordered delegation (where/select/first/last/to_map/aggregate/each/single/single_opt/element_at/sum/average) propagates via ?; failure propagation test passes.
result: pass

### 15. Review judgment-tier prohibition 02-06/P1: MUST NOT document C# NaN ordering (NaN is last ascending, first descending under std.Ord) or claim SQL NULL == NULL semantics for join keys
expected: docs/contract.md and docs/operators.md state NaN last ascending / first descending differs from C#; Option keys None == None is in-memory only and SQL NULL differs.
result: pass

### 16. Review judgment-tier prohibition 02-06/P2: MUST NOT leave later-phase markers on operators that Phase 2 implemented; the scope note must reflect the Phase 2 surface
expected: docs/operators.md scope note states the Phase 2 eager surface is complete and only lazy/DSL/SQL remain later; no implemented Phase 2 operator is marked future/Phase 3+.
result: pass

### 17. Review judgment-tier prohibition 02-06/P3: MUST NOT change package.blood, package.lock or blood-lint.json in this plan, and MUST NOT add a main entry
expected: Those three files were last changed only in Phase 1 commit c5e80ea; no fn main exists in src/; blood pkg lock --offline reports 9 verified dependencies.
result: pass

## Summary

total: 17
passed: 17
issues: 0
pending: 0
skipped: 0
blocked: 0

## Gaps

[none yet]
