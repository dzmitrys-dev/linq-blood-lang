---
gsd_state_version: "1.0"
milestone: v0.1.0
current_phase: 07
current_phase_name: Quality Gates, Docs & Publish Readiness
status: executing
stopped_at: Completed 07-05-PLAN.md
last_updated: "2026-12-27T02:50:12.431Z"
last_activity: 2026-12-27
last_activity_desc: Phase 06 complete, transitioned to Phase 7
state_head: 9e0feee52d98f9031d1c0c7c3385189e71dbbf37
progress:
  total_phases: 7
  completed_phases: 6
  total_plans: 38
  completed_plans: 37
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-26)

**Core value:** Give Blood developers one idiomatic, typed LINQ interface for data — from in-memory collections to SQL — so `linq` becomes the standard query library of the Blood ecosystem.
**Current focus:** Phase 7 — Quality Gates, Docs & Publish Readiness

## Current Position

Phase: 07 (Quality Gates, Docs & Publish Readiness) — READY TO EXECUTE
Plan: 6 of 6
Status: Ready to execute
Last activity: 2026-12-27 — Phase 06 complete, transitioned to Phase 7
Progress: [█████████░] 86%

## Performance Metrics

**Velocity:**
- Total plans completed: 32
- Average duration: -
- Total execution time: 0.0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 01 | 5 | - | - |
| 02 | 6 | - | - |
| 03 | 6 | - | - |
| 04 | 3 | - | - |
| 05 | 6 | - | - |
| 06 | 6 | - | - |

**Recent Trend:**
- Last 5 plans: -
- Trend: -

*Updated after each plan completion*
**Per-Plan Metrics:**

| Plan | Duration | Tasks | Files |
|------|----------|-------|-------|
| Phase 01 P01 | 2 min | 2 tasks | 6 files |
| Phase 01 P02 | 1 min | 2 tasks | 4 files |
| Phase 01 P03 | 2 min | 2 tasks | 3 files |
| Phase 01 P04 | 3 min | 2 tasks | 3 files |
| Phase 01 P05 | 2 min | 2 tasks | 3 files |
| Phase 02 P01 | 4 min | 2 tasks | 5 files |
| Phase 02 P02 | 4 min | 3 tasks | 4 files |
| Phase 02 P03 | 4 min | 3 tasks | 6 files |
| Phase 02 P04 | 4 min (252 s) | 2 tasks | 5 files |
| Phase 02 P05 | 6 min (393 s) | 3 tasks | 2 files |
| Phase 02 P06 | 3 min (185 s) | 2 tasks | 3 files |
| Phase 03 P01 | 3 min (173 s) | 3 tasks | 5 files |
| Phase 03 P02 | 2 min (125 s) | 2 tasks | 5 files |
| Phase 03 P03 | 2 min (123 s) | 2 tasks | 2 files |
| Phase 03 P04 | 4 min (252 s) | 3 tasks | 4 files |
| Phase 03 P05 | 3 min (192 s) | 2 tasks | 2 files |
| Phase 03 P06 | 3 min (206 s) | 2 tasks | 3 files |
| Phase 04 P01 | 3 min (188 s) | 2 tasks | 3 files |
| Phase 04 P02 | 4 min (246 s) | 2 tasks | 3 files |
| Phase 04 P03 | 3 min (198 s) | 2 tasks | 3 files |
| Phase 05 P01 | 5 min (317 s) | 2 tasks | 4 files |
| Phase 05 P02 | 4 min (274 s) | 2 tasks | 2 files |
| Phase 05 P03 | 3 min (225 s) | 2 tasks | 2 files |
| Phase 05 P04 | 3 min (185 s) | 2 tasks | 2 files |
| Phase 05 P05 | 7 min (469 s) | 2 tasks | 2 files |
| Phase 05 P06 | 6 min (388 s) | 3 tasks | 6 files |
| Phase 06 P01 | 4 min (279 s) | 2 tasks | 2 files |
| Phase 06 P02 | 3 min (208 s) | 2 tasks | 4 files |
| Phase 06 P03 | 4 min (254 s) | 2 tasks | 2 files |
| Phase 06 P04 | 3 min (201 s) | 2 tasks | 2 files |
| Phase 06 P05 | 2 min (165 s) | 3 tasks | 3 files |
| Phase 06 P06 | 6 min (382 s) | 2 tasks | 4 files |
| Phase 07 P01 | 10 min (632 s) | 3 tasks | 13 files |
| Phase 07 P03 | 3 min (184 s) | 2 tasks | 9 files |
| Phase 07 P04 | 8 min | 2 tasks | 2 files |
| Phase 07 P02 | 3 min (237 s) | 3 tasks | 13 files |
| Phase 07 P05 | 5 min | 2 tasks | 3 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- [Roadmap]: 7 phases — Foundation/eager core → eager breadth → lazy core → query DSL → SQL build core → SQL writes/execution → quality/publish.
- [Roadmap]: Phase 3 (lazy) and Phase 5 (SQL build) depend only on Phase 1 naming/contract freeze, so they can run in parallel with Phases 2/4; Phase 4 depends on Phase 2, Phase 6 on Phase 5, Phase 7 on Phases 3/4/6.
- [Roadmap]: SQL-13 (subqueries, CTEs, set ops, scalar expressions) is v1 per REQUIREMENTS.md even though research SUMMARY listed advanced SQL as deferred; Phase 5 covers it.
- [Phase 01]: Constructor ownership follows D-05: from_vec/from_map/from_option/from_range* move; from_slice/from_set clone elements; from_str yields Unicode scalar std.text.Char via s.chars()
- [Phase 01]: Every Seq.from_* associated constructor delegates to the matching free linq.from_* function (D-01)
- [Phase 01]: Task 2 used TDD RED->GREEN commits (test(01-01) db26693 then feat(01-01) 739a996); task 1 tracer wrote its test first and observed RED before implementing in c5e80ea
- [Phase 01]: from_str scalar count asserted via to_vec().len() because Seq.count arrives in plan 01-03
- [Phase 01]: docs/contract.md records D-14 refinement: key selector T -> K borrows and runs first; duplicate-key check happens before (move T) -> V value selector; Seq<(K,V)> selectors extract p.0/p.1
- [Phase 01]: docs/operators.md freezes 8 constructors, 6 pipeline operators and 23 Phase 1 terminals; broader System.Linq families and lazy/DSL/SQL forms marked as later-phase roadmap items; explicit omissions table included
- [Phase 01]: README.md consumer guidance documents only Dep { name: "linq", caps: [.Clock] } (transitive pkg/sql .Clock) and warns sql.pg/pg/tls/tls.io are test-only with unaudited crypto/TLS
- [Phase 01]: filter_map/index/take/skip follow the verified 01-PATTERNS bodies: consuming move s: Seq<T>, no Clone bound, zero subtraction on counts (D-06, D-12)
- [Phase 01]: any/any_where/all_where use for...else short-circuit shape (lint-clean); all_where is vacuously true on empty (D-09) and no all() method was added (D-16)
- [Phase 01]: count_where returns u64 counting matching elements (read-borrow T -> bool); count() delegates to s.items.len()
- [Phase 01]: TDD RED evidence recorded semantically for both tasks: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching the 01-01 precedent
- [Phase 01]: first/last fail std.NotFound on empty; first_opt/last_opt return Option; first_or_default is an explicit T: std.Default opt-in (no first_or/last_or_default) (D-09, D-11)
- [Phase 01]: find/find_map/position return Option; find_map consumes T and skips None; position returns a 0-based u64 index (EAGER-29)
- [Phase 01]: min/max use std.num.min/max; min_by/max_by use std.Ord.unordered + cmp (first-wins ties; NaN keys lose to ordered, all-NaN keeps first); aggregate is a left fold returning init on empty (D-10, D-12, D-13)
- [Phase 01]: TDD RED evidence recorded semantically for both tasks: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching the 01-01/01-03 precedent
- [Phase 01]: to_map computes the borrowing key first, checks contains and fails Error.DuplicateKey before calling val (D-11, D-14); to_set dedups via Set.new()+insert; to_lookup appends duplicate-key values via Map.push_entry; each visits in order with (move T) -> () and zero calls on empty (EAGER-33)
- [Phase 01]: NaN keys in to_map insert separately (len 3) and lookup(NaN) misses — std.Map/Set limitation asserted without runtime guard (D-12)
- [Phase 01]: Full Phase 1 gate green in dev and release: blood check ok, 33 tests failed=0 in both modes, blood lint 0 findings, blood pkg lock --offline reports 9 verified dependencies (PKG-02)
- [Phase 01]: TDD RED evidence recorded semantically for Task 1: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching the 01-01/01-03/01-04 precedent
- [Phase 02]: element_at scans with a u64 equality counter (no Vec indexing or subtraction), fails std.NotFound out of range incl. std.u64.MAX and empty; element_at_opt returns Option<T> and never traps (D-06, D-12)
- [Phase 02]: linq.Error.MultipleMatches unit variant added; single fails std.NotFound on empty and MultipleMatches on >1 (reads at most two elements); single_opt returns Option and fails MultipleMatches on >1 (D-07, D-12)
- [Phase 02]: contains/sequence_equal use std.Eq with read-borrow comparisons, short-circuit and length+order, no Clone/Hash bounds (D-06)
- [Phase 02]: docs/operators.md and docs/contract.md synced in the same task commits for ElementAt/ElementAtOrDefault, Single/SingleOrDefault, Contains, SequenceEqual and MultipleMatches (D-14)
- [Phase 02]: TDD RED evidence recorded semantically for both tasks: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching the Phase 1 precedent
- [Phase 02]: group_by returns Map<K, Vec<T>> in first-appearance key order via Map.push_entry with encounter-order buckets; key selector read-borrows, no T bounds, empty->empty Map, NaN keys insert separately (std.Map limitation) (EAGER-10, D-02, D-12)
- [Phase 02]: join has T: Clone + I: Clone with a local Map<K, Vec<I>> index and get_cloned(k) ?? Vec.new() buckets, outer-then-inner order with cartesian duplicate matches, Option keys match None == None; group_join requires only I: Clone with owned Vec<I> bucket and empty bucket on miss (EAGER-12, EAGER-13, D-03)
- [Phase 02]: Set ops distinct*/union*/intersect*/except* keep first-occurrence order without duplicates using zero-clone Map<T, ()>/Map<K, T> + Set membership and collect_map_keys/collect_map_values over into_entries bound to a local; no Clone bounds, no Map.remove; NaN limitation asserted by tests (EAGER-17..20, D-05, D-12)
- [Phase 02]: to_lookup (Phase 1) unchanged and re-verified against the shared group_by key-order and duplicate-append contract (EAGER-11)
- [Phase 02]: TDD RED evidence recorded semantically for all three 02-02 tasks: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1 and 02-01 precedent
- [Phase 02]: Shared requirement EAGER-11 (also declared by 02-06) stayed blocked by the ready-ids gate; marked complete: EAGER-10, EAGER-12, EAGER-13, EAGER-17..20
- [Phase 02]: linq.Num exposes zero (from {}), add, checked_add (fails std.Overflow), div and to_f64 for u8..u64/i8..i64/f32/f64; integer checked_add delegates to std.<T>.checked_add with ?, floats return a + b and never fail; div is plain / and never called by sum/average (EAGER-30, D-08, D-12)
- [Phase 02]: Seq.sum folds with Num.checked_add(acc, x)? so integer overflow fails std.Overflow (empty -> zero, float NaN/Inf propagate); Seq.average accumulates Num.to_f64 in f64, divides by std.u64.to_f64(n), fails std.NotFound on empty and never inherits integer sum overflow (EAGER-30, D-08, T-02-09, T-02-12)
- [Phase 02]: linq.range(start, count) implements C# count semantics: early return on count == 0, start.checked_add(count - 1)? fails std.Overflow before the start + i loop; linq.repeat requires T: std.Clone; linq.empty<T>() has no bounds (EAGER-32, D-09, T-02-10)
- [Phase 02]: select_many flattens (move T) -> Vec<U> in order; reverse reverses in place; take_while/skip_while read-borrow and short-circuit (no predicate call after first false); chunk(size) arms chunk(0) -> empty and emits a partial trailing chunk (EAGER-06, EAGER-09, EAGER-22, EAGER-23, D-06)
- [Phase 02]: zip reverses both sides and pairs with try_pop until the shorter side ends; default_if_empty uses only the explicit move fallback; concat/append/prepend consume arguments and preserve order without Clone/aliases (EAGER-14, EAGER-15, EAGER-16, D-03, D-04, T-02-13)
- [Phase 02]: TDD RED evidence recorded semantically for all three tasks: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1 / 02-01 / 02-02 precedent
- [Phase 02]: Shared requirements EAGER-30 and EAGER-32 (also declared by 02-06) stayed blocked by the ready-ids gate; marked complete: EAGER-06, EAGER-09, EAGER-14, EAGER-15, EAGER-16, EAGER-22, EAGER-23
- [Phase 02]: Fallible callbacks for select/where/aggregate/each use the implicit failure variable E (never in <...>) and propagate via ?; infallible callers keep no failure row and no ?, with no try-suffixed aliases (EAGER-34, D-10, D-13, T-02-16)
- [Phase 02]: collect_result returns Result<Vec<T>, E> (not fails E), short-circuits at the first .Err via ?, returns .Ok empty on empty and requires no T: Clone (EAGER-34, D-10, T-02-14)
- [Phase 02]: Borrowed-slice helpers take xs: [T] read-borrow: where_slice_copy<T: std.Copy>, where_slice_clone<T: std.Clone>, select_slice(f: T -> U from { xs, f }) with owned U, count_where_slice -> u64; Vec and arrays auto-borrow (EAGER-35, D-11, T-02-15)
- [Phase 02]: CountExt<T> is scalar-only (count_where -> u64, any_where -> bool, all_where -> bool, position -> Option<u64>) for Vec<T> and [T] with for...else short-circuit bodies and no std inherent name collisions (EAGER-35, D-11, D-13, T-02-15)
- [Phase 02]: TDD RED evidence recorded semantically for both tasks: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1 / 02-01 / 02-02 / 02-03 precedent
- [Phase 02]: Ordered<T> wraps Seq<T> plus groups: Vec<u64> tie-group ids compressed with std.Ord.cmp(...) == .Equal; no stored key selectors/closures and no order_by_with overload (EAGER-07, EAGER-08, D-01, D-12, T-02-18)
- [Phase 02]: Seq.order_by/order_by_descending sort precomputed Vec<(T, K)> pairs with stable Vec.sort_by + std.Ord.cmp (no K: Clone, no sort_by_key); NaN follows std.Ord (last ascending, first descending, NaN keys tie-grouped and refinable) (D-01, D-12, T-02-19)
- [Phase 02]: Ordered.then_by/then_by_descending refine ties only by stably re-sorting (element, old group, new key) and re-compressing equal (group, key) runs (D-01)
- [Phase 02]: Ordered delegates all 29 Seq pipeline operators and 32 terminals (63 Ordered methods): ? on every failing delegation, non-ordering operators return Seq, order_by variants return fresh Ordered, failure rows preserved (D-01, D-13, T-02-20)
- [Phase 02]: Task 3 contains assertion corrected to fixture row ORow{id:1,a:2,b:1} true plus ORow{id:1,a:2,b:2} false (plan bullet fixture mismatch deviation); EAGER-07/EAGER-08 ready and marked complete
- [Phase 02]: docs/contract.md extended to the full Phase 2 semantic contract (Ordered stability/ties/NaN last ascending/first descending, grouping/join ordering + Option-key SQL caveat, set-op first-occurrence + NaN limitation, Error.MultipleMatches, Num/sum/average/overflow/range policy, untrusted keys, borrowed-slice layer); docs/operators.md lists the complete Phase 2 vocabulary, naming rules, C# mapping rows and updated omissions (EAGER-11, EAGER-30, EAGER-32, EAGER-34, EAGER-35, D-14)
- [Phase 02]: README.md moved to Phase 2 status with verified Phase 2 quick-start examples (order_by/take, then_by, sum/average, group_by) and Phase 1/2 marked done; Dep { name: linq, caps: [.Clock] } and the test-only unaudited crypto/TLS caveat kept intact
- [Phase 02]: Full Phase 2 gate green: blood check ok, blood test and blood test --release 66 passed failed=0, blood lint 0 findings, blood pkg lock --offline 9 verified dependencies, doc anchors exit 0, no fn main in src, manifest/lock unchanged
- [Phase 02]: Shared requirements EAGER-11, EAGER-30, EAGER-32, EAGER-34, EAGER-35 settled and marked complete on 02-06; Phase 2 complete
- [Phase 03]: linq.iter.from wraps any I: std.Iter<T> in Lazy<I, T>, which implements std.Iter<T> itself (for/Vec.extend work); chain methods consume move self and no blanket impls or extension traits exist (D-01, LAZY-01)
- [Phase 03]: Streaming adapters store only capture-free fn pointers called via local bindings; select_many takes fn(move T) -> J with J: std.Iter<U> and drains each inner iterator through cur: Option<J> (D-02, D-03, T-03-02)
- [Phase 03]: take(0) returns None before pulling, skip clears left = 0 on source end without underflow, take(std.u64.MAX) keeps all, index counts u64 from zero, fuse makes .None sticky and chain is the canonical lazy concatenation (no concat alias) (D-03, D-07, T-03-01, T-03-03)
- [Phase 03]: Five private @budget(max_heap_allocs: 0) wrappers in src/lazy_budget_tests.blood prove streaming chains allocate nothing in dev and release; blood-lint.json affine lists all 25 linq.iter.* structs with allow empty (LAZY-09, D-08, T-03-04)
- [Phase 03]: Phase 3 plan 03-01 gate green: blood check ok, blood test and blood test --release 81 passed failed=0, blood lint 0 findings, blood pkg lock --offline 9 verified dependencies, package.blood/package.lock unchanged, no main()
- [Phase 03]: TDD RED evidence recorded semantically for all three 03-01 tasks: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02 precedent
- [Phase 03]: Shared requirements LAZY-01/02/03/09 (also declared by 03-06) stayed blocked by ready-ids gate; none marked complete yet, settling on 03-06
- [Phase 03]: Policy traits linq.Pred<T> (check), linq.MapFn<T, U> (apply) and linq.FilterMapper<T, U> (apply) live in root namespace linq with read-borrowed state (p: Self/m: Self) and from {} owned results; state stays immutable and aggregation belongs in terminal inline closures (D-02, T-03-06)
- [Phase 03]: _with is the single policy suffix (where_with/select_with/filter_map_with/take_while_with/skip_while_with); base names keep fn-pointer forms with no _p/_policy/overload variants (D-02, D-03)
- [Phase 03]: Policy state P moves into WhereP/MapP/FilterMapP/TakeWhileP/SkipWhileP once and is read-borrowed per item; no P: Copy bound so non-Copy Vec policies work without cloning and copy policies pass @budget(max_heap_allocs: 0) via lazy_budget_policies (D-02, D-08, T-03-07)
- [Phase 03]: External namespace consumer code qualifies linq.Pred<u64>/linq.FilterMapper<u64, u64> impls and linq.iter.Lazy<std.Range, u64> without imports; the 03-01 blood-lint.json affine list already covers the five policy structs so lint config stayed unchanged (D-02, D-10, T-03-08)
- [Phase 03]: TDD RED evidence recorded semantically for 03-02 Task 1: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02 and 03-01 precedent
- [Phase 03]: Shared requirement LAZY-04 (also declared by 03-06) stayed blocked by ready-ids gate; none marked complete yet, settling on 03-06
- [Phase 03]: Phase 3 plan 03-02 gate green: blood check ok, blood test and blood test --release 85 passed failed=0, blood lint 0 findings, blood pkg lock --offline 9 verified dependencies, package.blood/package.lock/blood-lint.json unchanged, no fn main
- [Phase 03]: linq.iter.VecIter<T> (T: std.Storable) stores reversed Vec and yields original order via try_pop(); from_vec moves without clones and reverses in place, from_slice clones under T: Clone + Storable while the source slice stays readable (D-06, LAZY-08, T-03-11, T-03-12)
- [Phase 03]: linq.iter.OptionIter<T> (T: std.Storable) holds Option<T> plus a done flag and yields 0/1 via std.Option.take(mut s.o); from_option moves the payload with no clone (D-06)
- [Phase 03]: from_map consumes Map via into_entries() in insertion order with K,V: std.Storable and no Eq/Hash bounds; from_set consumes Set and clones items via Set.items() in Set order (D-06, LAZY-08)
- [Phase 03]: from_str owns copied std.text.Char scalars via concrete s.chars(); from_chars/from_char_indices own concrete copies of Chars/CharIndices; direct linq.iter.from(chars) stays concrete for/Vec.extend only (cannot_mutate_immutable_borrow documented; Chars/CharIndices never cross generic terminals) (D-06, T-03-10, T-03-11)
- [Phase 03]: TDD RED evidence recorded semantically for both 03-03 tasks: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02 and 03-01/03-02 precedent
- [Phase 03]: Shared requirement LAZY-08 (also declared by 03-06) stayed blocked by ready-ids gate; none marked complete yet, settling on 03-06
- [Phase 03]: Phase 3 plan 03-03 gate green: blood check ok, blood test and blood test --release 87 passed failed=0, blood lint 0 findings, blood pkg lock --offline 9 verified dependencies, package.blood/package.lock/blood-lint.json unchanged, no main()
- [Phase 03]: Lazy terminals consume move s via while std.Iter.next loops and accept inline closures including capturing ones; stored adapter callbacks remain capture-free fn pointers (D-02, D-05)
- [Phase 03]: aggregate and each carry the implicit fails E row and propagate the first failure via ? stopping traversal; to_map fails linq.Error.DuplicateKey before the value selector (D-14 parity) and to_set dedups via Set.new()+insert with no T: std.Clone bound (LAZY-06, D-05)
- [Phase 03]: any pulls at most one element; any_where and all_where short-circuit at the deciding element (3 predicate calls in tests) and all_where is vacuously true on empty (D-05)
- [Phase 03]: element_at and element_at_opt scan with a u64 equality counter without Vec indexing or subtraction so std.u64.MAX and empty never trap; sum folds with linq.Num.checked_add (std.Overflow) and average accumulates f64 with a u64 count failing std.NotFound on empty (LAZY-07, T-03-14)
- [Phase 03]: min/max reuse std.num.min/max; min_by/max_by duplicate private lazy_key_better_min/max helpers (std.Ord.unordered + cmp) for first-wins ties and NaN-loses parity because linq root priv helpers are invisible from namespace linq.iter (A13, T-03-17)
- [Phase 03]: collect_result returns Result<Vec<T>, E> short-circuiting at the first .Err via ? with .Ok(empty) on empty and no Clone bound; ok_values/err_values stream Ok/Err payloads zero-allocation without callbacks (LAZY-10, D-09)
- [Phase 03]: Phase 3 plan 03-04 gate green: blood check ok, blood test and blood test --release 95 passed failed=0, blood lint 0 findings, blood pkg lock --offline 9 verified dependencies, package.blood/package.lock/blood-lint.json unchanged, no main()
- [Phase 03]: TDD RED evidence recorded semantically for all three 03-04 tasks: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02 and 03-01..03-03 precedent
- [Phase 03]: Shared requirements LAZY-06/07/10 (also declared by 03-06) stayed blocked by ready-ids gate; none marked complete yet, settling on 03-06
- [Phase 03]: Buffering layer src/lazy_buffer.blood: chunk/distinct/reverse drain on first next (T: Storable; distinct Eq+Hash, no Clone), while order_by/group_by/distinct_by (+ _with) drain and buffer eagerly at call time returning Lazy<VecIter<...>, ...> cursors (D-04, Pattern 5)
- [Phase 03]: chunk holds one chunk buffer with std.mem.take, chunk(0) returns None without pulling (tested over LazyRevive), trailing partial chunk kept, chunk(1) singletons and chunk(u64.MAX) one chunk; distinct uses zero-clone Map<T, ()> first-occurrence order with inherited NaN limitation (len 3 asserted); reverse stores encounter order and try_pop yields reversed once (non-Copy str tested)
- [Phase 03]: order_by/order_by_with sort stably via free helper sort_keyed_pairs (Vec.sort_by + std.Ord.cmp, ties keep order, NaN last ascending, tuple/struct key for multi-key, no then_by/order_by_descending); group_by/group_by_with use Map.push_entry first-appearance keys with encounter-order buckets; distinct_by/distinct_by_with keep first occurrence per key via Map<K, T> contains/insert without T: Clone
- [Phase 03]: Buffering is measured not claimed zero-allocation: no @budget on adapters or src/lazy_buffer_tests.blood; std.perf.heap_allocs() delta > 0 asserted for reverse over 0..100; adapters stay affine (no @derive(Copy)) and existing 03-01 blood-lint.json affine list covers ChunkIt/DistinctIt/ReverseIt/VecIter
- [Phase 03]: TDD RED evidence recorded semantically for both 03-05 tasks: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02 and 03-01..03-04 precedent
- [Phase 03]: docs/contract.md Form L section documents one-shot compile-time use_after_move semantics, fuse sticky .None for non-fused sources (LazyRevive example), and materialize-with-to_vec re-iteration (D-07)
- [Phase 03]: Streaming vs buffering documented explicitly: streaming adapters are deferred, O(1) stack and zero-allocation (@budget wrappers in src/lazy_budget_tests.blood); chunk/distinct/reverse are deferred-buffering on first next; order_by/group_by/distinct_by (+ _with) are eager-buffered at call because generic fn(T) -> K cannot be stored in impl std.Iter::next; buffering is measured with std.perf.heap_allocs() and relies on finite inputs (D-04, D-08)
- [Phase 03]: Callback/policy contract records capture-free fn pointer types, compile-time rejection of capturing/effectful closures, root linq.Pred/MapFn/FilterMapper traits with immutable read-borrowed state and from {} owned results, the _with policy suffix, and inline capturing closures only in terminals (D-02, D-03)
- [Phase 03]: Source ownership table and Chars/CharIndices limitation documented: from_vec/from_map/from_option move, from_slice/from_set clone, from_str/from_chars/from_char_indices own text copies; direct linq.iter.from(s.chars()) is concrete for/Vec.extend only and generic terminals fail cannot_mutate_immutable_borrow; std.text.Char is not hashable (D-06)
- [Phase 03]: docs/operators.md freezes Form L vocabulary with _with policy forms, C# System.Linq Form L mapping rows (AsEnumerable -> linq.iter.from, Concat -> chain, ...), lazy omissions (single*, contains/sequence_equal, to_lookup, then_by/order_by_descending, concat alias, fold/reduce) and updated eager order_by_with wording (D-03, D-04, D-05, D-10)
- [Phase 03]: README.md moved to Phase 3 status with verified Form L quick-start and policy example, source converter list and Phase 3 marked done in Roadmap while keeping the exact Dep { name: "linq", caps: [.Clock] } line and sql.pg/pg/tls/tls.io test-only unaudited crypto/TLS caveat (D-10)
- [Phase 03]: Full Phase 3 gate recorded green: blood check ok, blood test and blood test --release 100 passed failed=0, blood lint ok: 0 lint findings, blood pkg lock --offline pkg: 9 verified dependencies, docs/README anchors exit 0, no fn main in src (LAZY-01..LAZY-10, D-10)
- [Phase 04]: Query<T> is an opaque move-only newtype holding only priv seq: linq.Seq<T> with no accessors, no stored closures and no @derive(Copy); where/select/select_many and the 11 terminals delegate immediately to Seq methods with ? on fallible calls (D-01, D-02, D-07, D-08, DSL-01, DSL-03)
- [Phase 04]: Namespace qualification inside linq.query uses linq.Seq/linq.from_*; namespace consumer compiles qualified linq.query.* calls, typed linq.query.Query<u64>, all eight from_* builders, empty first() try and qc_ local fixtures (D-01, D-09)
- [Phase 04]: TDD RED evidence recorded semantically for both 04-01 tasks: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02 and 03-01..03-05 precedent
- [Phase 04]: Shared requirements DSL-01 and DSL-03 (also declared by 04-02/04-03) stayed blocked by ready-ids gate; none marked complete yet, settling on 04-03
- [Phase 04]: Query.group_by_into uses the single form C signature f: (move Query<(K, Vec<T>)>) -> Query<U> built from q.seq.group_by(key).into_entries() rewrapped via linq.from_vec; no alternate continuation forms and no fallible continuation variant (D-04)
- [Phase 04]: OrderedQuery<T> wraps only priv ordered: linq.Ordered<T> (no accessor, no Copy); then_by*/order_by* return OrderedQuery while where/select/select_many/join/group_join/distinct/distinct_by/let_ return Query and group_by returns Map (tie metadata dropped); no into/group_by_into on OrderedQuery (D-05)
- [Phase 04]: Every clause/terminal delegates one-line to public Seq/Ordered methods (q.seq.* / o.ordered.*) with ? on fallible where/select/first/each/aggregate; no access to Seq.items/Ordered.seq/Ordered.groups; linq.* qualified in namespace linq.query (D-03, D-04, D-05, D-08)
- [Phase 04]: Query.let_ and OrderedQuery.let_ project (T, U) through Seq.select/Ordered.select with an infallible inline closure, no T: Clone bound; let_ is canonical and no with alias exists (D-06)
- [Phase 04]: TDD RED evidence recorded semantically for both 04-02 tasks: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02 and 03-01..03-05 and 04-01 precedent
- [Phase 04]: Shared requirement IDs DSL-02 and DSL-03 (also declared by 04-03) stayed blocked by ready-ids gate; none marked complete here, settling on 04-03
- [Phase 04]: QOrd test fixture derives std.Hash in addition to Copy/Eq/Show/std.Default so OrderedQuery.distinct() (T: Eq + Hash) metadata-drop parity compiles (Rule 3 deviation)
- [Phase 04]: docs/contract.md Form Q section records eager/immediate semantics over owned Seq<T>: no deferred in-memory plan, no stored closures, thin delegation to shared Seq/Ordered with no duplicated operator implementations, and move-only single-use Query<T>/OrderedQuery<T> (D-01, D-02, D-08, DSL-04)
- [Phase 04]: docs/contract.md documents Form Q clauses, form C group_by_into, infallible into continuations, let_ tuple projection with no with alias, OrderedQuery metadata drop with Query-only continuations, the 11 terminals (no predicate-less all), and inherited unseeded hash/HashDoS/NaN limitations (D-04..D-07, D-12)
- [Phase 04]: docs/operators.md freezes Form Q vocabulary, Form Q naming rules (let_, all_where, fixed form C, no attached constructors, no extra aliases/clauses/terminals), ### Form Q mapping rows and Form Q omissions citing docs/contract.md (D-06, D-07, D-09)
- [Phase 04]: README marks Phase 4 (done) with Form Q quick-start and keeps the exact Dep { name: "linq", caps: [.Clock] } line, pkg/sql note, sql.pg/pg/tls/tls.io test-only unaudited caveat and docs links (D-09, DSL-04)
- [Phase 04]: Full Phase 4 gate green: blood check ok, blood test and blood test --release 115 passed failed=0, blood lint ok: 0 lint findings, blood pkg lock --offline pkg: 9 verified dependencies, package.blood/package.lock/blood-lint.json unchanged, no fn main in src, docs/README anchors exit 0
- [Phase 04]: Both 04-03 tasks are documentation-only (type=auto, no tdd=true) so no TDD RED/GREEN commits were produced; shared requirements DSL-01..DSL-04 are ready to mark complete now that 04-01/04-02/04-03 all have summaries
- [Phase 05]: namespace linq.sql reuses @derive(sql.Table)/sql.Col<T>/sql.Table only (no second schema or derive); from<T>() starts from T.table() with default T.cols() and the first explicit select replaces the default projection (D-01, SQL-01)
- [Phase 05]: SelectQ<T> holds the full deferred layout (16 enumerated fields: default_projs, projs, from, joins, distinct_flag, wheres, groups, havings, orders, limit_n, offset_n, ctes, first_arm, rest, prepare_mode, err); move-chain methods consume move q while to_query/build/to_sql read-borrow q so one builder renders both dialects without clone (D-02, SQL-03)
- [Phase 05]: All SQL is assembled only through sql.begin/lit/push_query/push_to_val/push_val/record_error/finish and rendered by sql.Query.build(dialect); identifiers flow through sql.Col/Col.of and every caller value binds as sql.Val with fixed tokens only in lit (D-02, D-08, SQL-10, T-05-01, T-05-02, T-05-04)
- [Phase 05]: Operand<T>/ColumnRef<T>/TextKind tie operand types to column types; Option<U> maps None to IS NULL/IS NOT NULL for eq/ne and records deferred sql.Error.Usage for ordering and between; in_list/not_in_list delegate to pkg/sql (empty 1 = 0 / 1 = 1, NULL 3VL) (D-03, SQL-02, T-05-03)
- [Phase 05]: where_if(false, errored pred) preserves the error instead of dropping the predicate; where ignores only empty ok predicates; not(empty) stays empty; opt(None, f) never calls f and inline capturing closures work for Some (D-03, D-09, T-05-05)
- [Phase 05]: TDD RED evidence recorded semantically for both 05-01 tasks: Blood 0.0.24 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02 and 03-01..03-05 precedent
- [Phase 05]: Tracer feedback gate (auto mode active: workflow.auto_advance true) re-ran the Task 1 verify green and logged tracer verified end-to-end before expanding to Task 2
- [Phase 05]: Shared requirement IDs SQL-01, SQL-02, SQL-03, SQL-10 (also declared by sibling plans 05-03/05-06) stayed blocked by the ready-ids gate; none marked complete here
- [Phase 05]: Scalar arithmetic add/sub/mul/div share private bin_expr wrapping every operation in parentheses so nested expressions render ((... ) * ?) without relying on precedence (D-07, SQL-13)
- [Phase 05]: lower/upper accept T: TextKind + ColumnRef<T> (str and Option<str>) and render fixed LOWER/UPPER tokens around the column/expression; coalesce takes two Operand<T>; aggregates count_all/count/sum/avg/min/max return Expr<u64>/Expr<T>/Expr<f64> and accept columns or Expr<T> operands (D-06, SQL-05, SQL-13)
- [Phase 05]: Expr.build/to_sql read-borrow e and delegate to sql.Query.build(dialect)? so one expression renders .Sqlite then .Postgres; Expr.to_query consumes move e (D-07, D-10)
- [Phase 05]: CASE builders SimpleCase/SimpleCaseR/SearchedCase store sql.Query branches built via arg_query so all WHEN/THEN/ELSE operands become bound parameters or pushed column/expr SQL; .else_ returns Expr<U>/Expr<T>, .end() returns Expr<Option<U>>/Expr<Option<T>> with no ELSE (D-07, SQL-13)
- [Phase 05]: TDD RED evidence recorded semantically for both 05-02 tasks: Blood 0.0.24 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02/03/04 and 05-01 precedent
- [Phase 05]: Shared requirement IDs SQL-05, SQL-10, SQL-13 (also declared by sibling Phase 5 plans) stayed blocked by the ready-ids gate; none marked complete here
- [Phase 05]: from_as<T>(alias) builds FROM T.table() AS push_ident(alias) and defaults projections to T.cols_as(alias); aliases flow through push_ident/T.cols_as so pkg/sql validates and quotes them at build with deferred sql.Error.Usage for invalid aliases (D-01, SQL-01)
- [Phase 05]: select_as/select_query push projections; the first explicit projection replaces default T.cols() and later calls append; distinct sets distinct_flag and render_body emits SELECT DISTINCT (D-02, D-04, SQL-03)
- [Phase 05]: where_if(true, pred) appends non-empty pred, where_if(false, ok pred) omits, and where_if(false, errored pred) preserves the deferred error so predicates are never silently lost; where keeps ignoring only empty ok queries (D-03, D-09)
- [Phase 05]: order_by appends items rendered by sql.order_by between body and limit/offset; asc/desc default NULLS LAST and order passes explicit sql.Dir/sql.Nulls; empty ordering items emit no ORDER BY (D-04, SQL-03)
- [Phase 05]: limit/offset bind u64 through push_to_val (deferred Usage above i64::MAX); first sets/overrides LIMIT 1; offset-only renders SQLite LIMIT -1 OFFSET ?, Postgres OFFSET $n, and neutral to_query LIMIT ? OFFSET ? with i64::MAX sentinel; to_query_for(dialect) renders dialect-native with prepare mode (D-04, D-08, SQL-03, SQL-10)
- [Phase 05]: count() returns SelectQ<u64> projecting COUNT(*) AS "count" via push_ident("count"), clearing distinct/orders/limit/offset and first_arm/rest while preserving from/joins/wheres/groups/havings/ctes/prepare_mode/err; compound first_arm records deferred Usage (D-02, D-04, D-08, SQL-03)
- [Phase 05]: with_prepare(mode) propagates through to_query/to_query_for/build; build enforces params.len() <= dialect.caps().max_bind_params (SQLite 32,766 / PostgreSQL 32,767) with sql.Error.Usage (D-08, SQL-10)
- [Phase 05]: TDD RED evidence recorded semantically for both 05-03 tasks: Blood 0.0.24 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02/03/04 and 05-01/05-02 precedent
- [Phase 05]: Shared requirement IDs SQL-01, SQL-03, SQL-10 (also declared by sibling Phase 5 plans) stayed blocked by the ready-ids gate; none marked complete here
- [Phase 05]: `join` is the single canonical inner-join method rendering `INNER JOIN <table> AS <alias> ON <on>`; `left_join` renders `LEFT JOIN`; no `inner_join` alias exists (D-05, PKG-03)
- [Phase 05]: Join aliases pass through push_ident and table/ON fragments are pushed Queries; empty or errored ON records/propagates deferred sql.Error.Usage, and multiple joins preserve call order and parameter order with PostgreSQL $n rebasing (D-05, D-08, SQL-04, SQL-10)
- [Phase 05]: group_by(col) appends column_query(col) to groups in call order; having(pred) drops only empty ok predicates and preserves errored ones; render_body emits GROUP BY via sql.join_queries(groups, ", ") and HAVING via sql.and_all(havings) after WHERE (D-06, SQL-05)
- [Phase 05]: Typed aggregate expressions work in projections, HAVING, ORDER BY and over scalar expressions (sum(add(total, 0.0f64))); count() keeps groups/HAVING/WHERE while clearing distinct/order/limit/offset (D-04, D-06, SQL-03, SQL-05, SQL-13)
- [Phase 05]: TDD RED evidence recorded semantically for both tasks: Blood 0.0.24 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02/03/04 and 05-01..05-03 precedent
- [Phase 05]: Shared requirement IDs SQL-04, SQL-05, SQL-10 remained blocked by the ready-ids gate because sibling Phase 5 plans declare them without summaries yet; none marked complete here
- [Phase 05]: cte stores an owned name copy + dialect-neutral sub.to_query(); SelectQ.with appends definitions in call order and render_full emits WITH "name" AS (<body>) via push_ident/push_query (invalid names deferred Usage; no recursive CTE/column-list) (D-07, SQL-13)
- [Phase 05]: from_query/from_cte/from_subquery start with default * projection; from_query empty source records deferred Usage through note_err without losing existing errors; from_cte/from_subquery validate names/aliases through push_ident (D-07, SQL-13)
- [Phase 05]: exists/in_subquery splice sub.to_query() via push_query so holes rebase; correlated references use col_as outer aliases; from_query/from_subquery/exists/in_subquery accept trusted builder output only (D-07, T-05-19, T-05-20)
- [Phase 05]: All six set ops share add_set_op/set_op_sql with read-borrow other: prior error wins, errored second arm copies its error, first/second-arm tails or CTE/compound second arms record deferred Usage; outer order_by/limit/offset/first/with/with_prepare apply to the whole compound and CTE prefix precedes arms (D-07, D-08, SQL-13)
- [Phase 05]: gate_error is the documented explicit Dialect.Sqlite match rejecting INTERSECT ALL/EXCEPT ALL (DialectCaps lacks set-op ALL flag); build fails Usage, to_query_for(.Sqlite) returns errored Query preserving PrepareMode, to_query_for(.Postgres) renders; to_query() stays dialect-neutral without gates/bind-limit and Phase 6 must use to_query_for(Db.dialect()) or build (D-02, D-07, D-08, SQL-10, T-05-21, T-05-23)
- [Phase 05]: Compound body mutators (select/select_as/select_query/distinct/where/where_if/group_by/having/join/left_join) call reject_if_compound and record deferred Usage instead of mutating unused single-select fields; count() already errors on compound (05-03) (D-07, D-08, T-05-22)
- [Phase 05]: TDD RED evidence recorded semantically for both 05-05 tasks: Blood 0.0.24 test output format unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02/03/04 and 05-01..05-04 precedent
- [Phase 05]: Shared requirement IDs SQL-10, SQL-13 remained blocked by the ready-ids gate because sibling Phase 5 plan 05-06 declares them without a SUMMARY yet; none marked complete here
- [Phase 05]: SQLite Memory tests seed via lite_seed executing create_table_sql(.Sqlite) plus bound sql.exec inserts, then verify real SQLite execution of NULL equality, IN, BETWEEN, ASCII case-insensitive LIKE, NULLS ordering, limit/offset/offset-only (build and neutral to_query), first, count scalar, inner join, group/having aggregates, CTE, IN subquery, correlated EXISTS and set ops without a server (D-09, SQL-04, SQL-05, SQL-10, SQL-13)
- [Phase 05]: sql.Recorder(.Postgres) parity asserts calls.len() == 2 and that recorded Query{sql, params} equals build(.Postgres) (SELECT ... WHERE "id" = $1 LIMIT $2, params [Int(11), Int(1)]); sql.pg.DEFAULT_MAX_SIZE == 10u64 proves the test-only dependency while sql.pg is never imported in non-test src (T-05-24, T-05-26, SQL-10)
- [Phase 05]: namespace consumer uses only a local CNote fixture and qualified public linq.sql.* API with typed SelectQ<CNote>/Expr<i64>/Cte annotations, select_as(lower(...)), Option-NULL eq, in_list, desc, limit, cte/with/from_cte, union, with_prepare(sql.PrepareMode.Always), Result<(str, Vec<sql.Val>), sql.Error> error handling and visible sql.Dialect/sql.Error types (D-01..D-08, SQL-01, SQL-13)
- [Phase 05]: docs/sql-builder.md is the new Form S guide covering build(dialect)/to_sql/to_query/to_query_for/with_prepare, typed model and identifier validation, predicates/Option/3VL/LIKE caveats, SELECT/joins/grouping/aggregates, extended SQL (WITH RECURSIVE unsupported, SQLite ALL gate, compound restrictions/mutator rejection/precedence), bind-limit table 32,766/32,767/65,535 with chunked execution note, dynamic-shape/with_prepare caching, pkg/sql boundaries, dialect table, examples and limitations (D-01..D-10, SQL-01..SQL-13)
- [Phase 05]: docs/contract.md gained ## Typed SQL builder (Form S) after Form Q (deferred first-error-wins model, strict Option/3VL/empty predicates, SQL vs in-memory divergence, join/group/set-op rules, rendering invariants and bind limit, to_query vs to_query_for execution contract, caching, pkg/sql boundaries with sql-builder.md link); docs/operators.md gained Form S vocabulary, Form S naming rules, ### Form S mapping and Form S explicit omissions with updated scope/mapping intros (D-09, D-10)
- [Phase 05]: README.md reflects Phase 5: status strip, Form S description, verified build-only quick-start (linq.sql.from<User> example rendering SQLite LIMIT ? / PostgreSQL LIMIT $1 golden output), canonical join/count/Option/empty IN/LIKE/bind-limit/to_query_for notes, docs/sql-builder.md link, documentation list and roadmap Phase 5 (done) with Phases 6-7 upcoming; exact Dep line, pkg/sql note and sql.pg/pg/tls/tls.io test-only unaudited caveat preserved (D-10, T-05-25, T-05-27)
- [Phase 05]: Full Phase 5 gate green: blood check ok; blood test and blood test --release 159 passed failed=0 (119 baseline + 40 SQL tests: sql_expr_tests 12, sql_select_tests 15, sql_extended_tests 7, sql_sqlite_tests 4, sql_consumer_tests 2); blood lint ok: 0 lint findings; blood pkg lock --offline pkg: 9 verified dependencies; package.blood/package.lock/blood-lint.json unchanged from da4a5e0; no fn main in src; anchors exit 0 (D-09, D-10, T-05-28)
- [Phase 05]: Tasks are type auto without tdd="true" (Task 1 is test-only against the already implemented 05-01..05-05 API; Tasks 2-3 are docs/README+gate), so no TDD RED/GREEN commit sequence applies; commits are one test(05-06) and two docs(05-06) commits
- [Phase 05]: Shared requirements SQL-01, SQL-02, SQL-03, SQL-04, SQL-05, SQL-10, SQL-13 are declared by sibling Phase 5 plans all with SUMMARYs, so requirements.ready-ids returns all seven ready and 05-06 marks them complete
- [Phase 06]: InsertQ<T> owns table/columns/row metadata/conflict/returning/prepare/err state and renders only via sql.begin/lit/push_query/push_val/push_ident/record_error plus reused column_query/error_query; deferred first-error-wins errors surface at build/to_query_for/exec (D-01, D-05, SQL-06)
- [Phase 06]: set/set_many bind every value through sql.ToVal.to_val and push_val; duplicate columns, row-count mismatch, empty set_many, default_values mixing and ToVal failures record deferred sql.Error.Usage first-wins; to_query() is preview without gates/bind-limit (D-01, D-08, T-06-01, T-06-02)
- [Phase 06]: insert_query_for applies DialectCaps.has_on_conflict/has_returning and max_bind_params (SQLite 32,766 / PostgreSQL 32,767) returning an errored Query preserving PrepareMode; render_insert emits RETURNING <R.columns()> via push_ident unless returning_star() (D-01, D-08, SQL-06, SQL-14, T-06-03, T-06-04)
- [Phase 06]: exec/returning_one/returning_opt/returning_all fail deferred q.err before Db.dialect(), then execute to_query_for(Db.dialect()) through sql.Query runners; callers use binding annotations because Blood 0.0.24 requires all type args on generic-receiver methods (D-01, D-05, SQL-06, SQL-11)
- [Phase 06]: TDD RED evidence recorded semantically for both 06-01 tasks: Blood 0.0.24 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02/03/04/05 precedent
- [Phase 06]: Tracer feedback gate (auto mode active: workflow.auto_advance true) re-ran the Task 1 verify green (166 passed dev/release, lint 0) and logged tracer verified end-to-end before expanding to Task 2
- [Phase 06]: Shared requirement IDs SQL-06, SQL-11, SQL-12, SQL-14 (also declared by sibling Phase 6 plans 06-02..06-06) stayed blocked by the ready-ids gate; none marked complete here
- [Phase 06]: Upsert surface reuses the existing 06-01 conflict rendering and has_on_conflict gate unchanged: on_conflict appends typed columns via column_query with exact-duplicate deferred Usage, do_nothing requires a target and rejects DoUpdate, do_update requires a target, rejects DoNothing, rejects duplicate assignment columns and binds values via sql.ToVal.to_val + push_val (D-04, SQL-09, SQL-12)
- [Phase 06]: DeleteQ<T> is an own six-field sql.Query builder (table, wheres, unbounded, returning, prepare_mode, err); where rejects empty/blank predicates and preserves errored predicate errors through query_deferred_error, where_if(false, ok) drops while errored predicates survive, and where_eq delegates to linq.sql.eq so Option.None renders IS NULL (D-03, SQL-08)
- [Phase 06]: render_delete records deferred sql.Error.Usage for zero WHERE predicates unless allow_unbounded() (including an empty where_all result); delete_query_for gates has_returning and max_bind_params with errored Query preserving PrepareMode, to_query() applies only the structural guard, and execution methods fail deferred q.err before Db.dialect() then delegate to sql.Query exec/returning_* (D-03, SQL-08, SQL-14, T-06-07..T-06-10)
- [Phase 06]: Upsert roundtrip count assertion deviates minimally from plan prose by building the count query and running raw pkg/sql sql.scalar<i64>(s, p)? because SelectQ.scalar execution helpers are delivered in plan 06-04; no production API was added (Rule 3 deviation)
- [Phase 06]: TDD RED evidence recorded semantically for both 06-02 tasks: Blood 0.0.24 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02/03/04/05 and 06-01 precedent
- [Phase 06]: Shared requirement IDs SQL-08, SQL-09, SQL-12, SQL-14 (also declared by sibling Phase 6 plans 06-03..06-06) stayed blocked by the ready-ids gate; none marked complete here
- [Phase 06]: UpdateQ<T> wraps sql.Update as Option<sql.Update> + Option<sql.Error>; mutators destructure let UpdateQ { u, err } = move q, preserve state on Err and keep the first deferred error; update<T>() defers sql.Update.new failure into err with None state (D-02, SQL-07)
- [Phase 06]: Typed set converts via sql.ToVal.to_val and delegates to sql.Update.set; set_null/set_default/set_if_some delegate directly; where delegates to sql.Update.where_query, where_if(false, ok) drops while errored predicates survive, where_eq delegates to linq.sql.eq so Option.None renders IS NULL and never = NULL (D-02, SQL-07, T-06-11, T-06-12)
- [Phase 06]: build delegates sql.Update.build and adds the dialect bind-parameter limit (params.len() > max_bind_params -> sql.Error.Usage: SQLite 32,766 / PostgreSQL 32,767); to_sql reuses build; exec/returning_* fail deferred err before Db and delegate to sql.Update.exec/returning_one/returning_opt/returning_all; UpdateQ has no with_prepare (pkg/sql Update auto-cache preserved) (D-02, SQL-07, SQL-11, SQL-14, T-06-15)
- [Phase 06]: Patch interop delegates set_patch to sql.Update.set_patch (sql.FieldPatch/std.FieldPatch PatchField) and apply_patch to P.apply(patch, mut uu) for @derive(sql.Patch), preserving field-order SET, not_null Constraint, Default gate and sql.patch_one SQL parity (D-02, SQL-07, SQL-15, T-06-13)
- [Phase 06]: to_query re-encodes deterministic sql.Update.build output with rehole_qmark/rehole_dollar (tries .Sqlite then .Postgres, applies structural guards only, documents raw sql.frag literal ?/$n caveat); to_query_for renders target dialect, rejects bind-limit overflow and returns errored Query preserving PrepareMode.Auto; build/exec/returning_* remain the execution path (D-02, D-08, SQL-07, SQL-14, T-06-14)
- [Phase 06]: TDD RED evidence recorded semantically for both 06-03 tasks: Blood 0.0.24 output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1..5 and 06-01/06-02 precedent
- [Phase 06]: Shared requirement IDs SQL-07, SQL-11, SQL-12, SQL-14, SQL-15 (also declared by sibling Phase 6 plans 06-04..06-06) stayed blocked by the ready-ids gate; none marked complete here
- [Phase 06]: SelectQ execution surface is exactly five extension methods (query_as, query_one, query_opt, scalar, scalar_opt) in src/sql_exec.blood; no free functions in linq.sql, no SelectQ.exec and no implicit-transaction wrappers (D-05, SQL-11, T-06-16)
- [Phase 06]: Every helper renders through q.to_query_for(sql.Db.dialect()) before delegating to pkg/sql Query runners so dialect gates, native offset and bind-limit apply before execution; deferred builder errors fail before any SQL runs (D-05, SQL-11, T-06-16, T-06-19)
- [Phase 06]: Row decoding delegates entirely to pkg/sql sql.Row/FromVal semantics: alias via @sql.Row(column: ...), duplicate/missing requested columns -> sql.Error.Decode, extra ignored, Option NULL -> None, strict FromVal types (D-07, SQL-15, T-06-18)
- [Phase 06]: Transaction interop proven without implicit tx: sql.tx_write + provide { sql.InTx(tx.id()) } commit/rollback, direct sql.tx tx.exec(to_query_for(d)), sql.tx_with(.Deferred) tx.query_opt<XUser>, uncommitted visibility via query_opt/query_one/scalar_opt (D-05, D-06, SQL-11, SQL-12, SQL-14, T-06-17)
- [Phase 06]: TDD RED evidence recorded semantically for 06-04 Task 1: Blood 0.0.24 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1..5 and 06-01..06-03 precedent
- [Phase 06]: Shared requirement IDs SQL-11, SQL-12, SQL-14, SQL-15 (also declared by sibling Phase 6 plans 06-05/06-06) stayed blocked by the ready-ids gate; none marked complete here
- [Phase 06]: SQLite Memory integration tests prove the full write lifecycle (insert/select/update/patch/delete returning, defaults, guards), transactions commit/rollback/direct/savepoint and sql.migrate/MemoryWith/derived CRUD coexistence (D-03..D-07, SQL-06..09, SQL-11, SQL-12, SQL-14, SQL-15)
- [Phase 06]: Recorder tests assert exact RecordedCall sequences and SQL/params for Postgres/SQLite write and tx paths, patch_one/apply_patch SQL parity, injection-safe bound params, sql.pg compile smoke and DialectCaps matrix (D-06, D-07, SQL-12, SQL-14, SQL-15, T-06-20..T-06-24)
- [Phase 06]: All four API forms verified from namespace consumer_all with local CFUser fixture: linq.from_vec, linq.iter.from, linq.query.from_vec and linq.sql build plus SQLite Memory insert-select-update-delete execution (PKG-05, D-09, SQL-11, SQL-12, SQL-14)
- [Phase 06]: Tasks in 06-05 are type auto without tdd=true (test-only against already implemented 06-01..06-04 API), so no TDD RED/GREEN commit sequence applies; commits are three test(06-05) commits
- [Phase 06]: Shared requirements PKG-05, SQL-06, SQL-07, SQL-08, SQL-09, SQL-11, SQL-12, SQL-14, SQL-15 stayed blocked by the ready-ids gate because sibling 06-06 declares all of them without a SUMMARY yet; none marked complete here
- [Phase 06]: Task 2 Recorder tx tests push_exec(1i64) alongside push_begin because sql.Recorder defaults Exec to 0; Task 1 savepoint helper uses Result match instead of bare assert to keep needs { sql.Db } fails { sql.Error } (both confined to new test files)
- [Phase 06]: Docs document only implemented 06-01..06-05 APIs (canonical .where, upsert v1 limits, no auto chunking, no UpdateQ.with_prepare, no SelectQ.exec, no free execution functions, live PG optional)
- [Phase 06]: Consumer manifest docs record exact Dep+Grant lines, explain caps-omitted package.blood, and list SQLite (sql.sqlite.Memory) and PostgreSQL (sql.pg) adapter manifests with the unaudited crypto/TLS caveat (D-09, D-10, PKG-05)
- [Phase 06]: Recorded Open Question decisions: UpdateQ.to_query/to_query_for re-encoding caveat for raw sql.frag literal ?/$n, live PostgreSQL optional/CI, PG NUMERIC -> Val.Text for SUM(BIGINT)/AVG(INTEGER/BIGINT), PgBouncer PoolConfig { stmt_cache: .Off } (D-06, D-08, SQL-12, SQL-15)
- [Phase 06]: Full Phase 6 gate observed: blood check ok; blood test and blood test --release 196 passed failed=0; blood lint ok: 0 lint findings; blood pkg lock --offline pkg: 9 verified dependencies; guard confirms no caps ceiling, unchanged package.lock/blood-lint.json from 5cfeb11, no fn main and no non-test sql.pg/sql.sqlite (D-10)
- [Phase 06]: Fresh Git consumer smoke (file:// local tag v0.1.0, Dep+Grant .Clock) resolved pkg: 2 verified dependencies and ok: check
- [Phase 06]: Both 06-06 tasks are documentation/README-only type auto without tdd=true, so no TDD RED/GREEN commit sequence applies
- [Phase 07]: scripts/doc_audit.py implements gate contract A-F with strict prescribed regexes (read-only stdlib parser incl. trait methods/fields/variants, multi-line fails/needs signatures, CLI --structure-only/--mapping-only/--namespace/--files); baseline HEAD undocumented=3 missing_csharp=96 missing_failure=10 missing_laziness=20 missing_example=408 mapping=fail; research floors 8/16/405 differed (e.g. counted) and no gate was weakened (D-01, D-02, T-07-01)
- [Phase 07]: Root namespace linq /// docs enriched comment-only across lib/access/slice/fallible/order/group/set_ops/ops_more/generate/num: C# analogues, Example: calls on all 147 pub fn, failure notes preserved; --namespace linq exits 0 (D-02, QUAL-02)
- [Phase 07]: docs/operators.md gained Form S type names CompareOp/TextKind (Predicates), ConflictMode (Write builders), Cte/SetOp (Extended SQL); --mapping-only exits 0; mapping/omissions sections unchanged (D-01, QUAL-01)
- [Phase 07]: Tracer feedback gate auto mode (workflow.auto_advance=true) re-ran Task 1 verify green before expansion; no TDD RED/GREEN commits apply (plan type=execute, tasks tracer/auto without tdd=true): commits cfa55ea feat, 927e695 docs, 87afea3 docs
- [Phase 07]: Shared requirements QUAL-01/QUAL-02 also declared by 07-02 stayed blocked by requirements.ready-ids; full audit after plan remains missing_csharp=51 missing_failure=10 missing_laziness=20 missing_example=261 mapping=ok for pending 07-02 lazy/query/sql
- [Phase 07]: Chosen D-03 workspace layout: root workspace.blood members [".", "examples"] and toolchain 0.0.24 moved out of package.blood (Blood 0.0.24 probe rejects standalone nested .Path); examples has no entry/toolchain/grants and root deps/test_deps/grants stay unchanged (QUAL-03, D-03)
- [Phase 07]: package.lock refresh limited to removing test_only: true on bsqlite and sql.sqlite (9 verified dependencies; root runtime dep only pkg/sql; consumer fetch remains 2 deps) (QUAL-03, D-03, D-05)
- [Phase 07]: Observed example outputs via blood run: eager sum: 6, lazy total: 60, query evens: 2, sql rows: 1; workspace blood test/release 209 passed failed=0 (206 root + 3 example tests), blood lint 0 findings, blood check ok (QUAL-03)
- [Phase 07]: No TDD RED/GREEN commit sequence applies: plan type=execute, both tasks auto without tdd=true; commits 596d61f feat (workspace + examples) and 6e08730 test (example tests) (QUAL-03)
- [Phase 07]: QUAL-03 is declared only by 07-03; requirements.ready-ids returned it ready and marked it complete
- [Phase 07]: 07-04 added src/parity_tests.blood with five E↔L↔Q parity/edge tests (terminals/errors, combining/partitioning with _with policies, empty/one/ties/NaN/overflow/ordering, query DSL triple) and src/property_tests.blood with six seeded verify.property laws (seed 7, trials 32, 24-element u64 inputs)
- [Phase 07]: 07-04 is test-only (plan type=execute, tasks test files against existing API; semantic RED recorded, no production/manifest/docs edits): blood check ok, blood test and --release 220 passed failed=0 (206 root + 3 example + 11 new), blood lint 0 findings, blood pkg lock --offline 9 verified deps; Form L lacks order_by_descending/then_by/join/group_join/let_/into/group_by_into so those parity checks are E↔Q (lazy tuple-key equivalent for order_by), per contract
- [Phase 07]: QUAL-04 is declared only by 07-04; requirements.ready-ids returns it ready and marks it complete
- [Phase 07]: Form L/Q/S /// docs completed comment-only across 13 src files: full doc-audit baseline missing_csharp=51 missing_failure=10 missing_laziness=20 missing_example=261 -> all zeros exit 0 (D-01, D-02, QUAL-01, QUAL-02)
- [Phase 07]: docs/operators.md mapping/omissions/type names and contract/sql-builder cross-links audited consistent; --mapping-only exit 0 with no doc edits needed
- [Phase 07]: No TDD RED/GREEN sequence: plan type=execute, tasks type=auto without tdd=true and documentation-only; commits 6b3b130, 4f3cc1e, 4ad13a1
- [Phase 07]: Shared requirements QUAL-01 and QUAL-02 (also declared by 07-01) ready and marked complete after 07-02 SUMMARY; full blood gates green (220 passed dev+release, lint 0, 9 verified deps)
- [Phase 07]: 07-05 added src/bench.blood with 29 private bench_* functions (21 core direct/eager/lazy + 8 buffering eager/lazy), deterministic last-iteration black_box checksums, eager xs.clone() cost disclosed, lazy Range sources; blood bench --json save/compare green (D-04, QUAL-05)
- [Phase 07]: 07-05 observed allocation contrast: direct and lazy streaming 0 allocs/0 heap/0 copies vs eager allocations (where 9/16448/1, select 10/24648/1, fold 1/8200/1 isolating clone); buffering measured separately (order_by 29/28, group_by 91/94, distinct 36/35, chunk 198/197 allocs)
- [Phase 07]: 07-05 docs/benchmarks.md (Blood 0.0.24, Clang 21.1.8, x86-64-v3) records observed --samples 5 tables, buffering section, 9 @budget wrappers (lazy zero allocation 4 tests), lazy buffering allocates, same-host baseline caveat and profile (2 allocs/128B)
- [Phase 07]: 07-05 benchmarks/baseline.json is blood bench --save v1 (29 rows, x86_64-unknown-linux-gnu), compare exit 0 at samples 3 and 5; same-host only, not a CI gate
- [Phase 07]: 07-05 has no TDD RED/GREEN sequence: plan type=execute, tasks auto without tdd=true; commits d6c0d08 feat and 9e0feee docs; QUAL-05 declared only by 07-05 and marked complete

### Pending Todos

None yet.

### Blockers/Concerns


## Deferred Items

Items acknowledged and deferred at milestone close, most recent first:

| Category | Item | Status | Deferred At | Milestone |
|----------|------|--------|-------------|-----------|
| *(none)* | | | | |

## Session Continuity

Last session: 2026-12-27T02:50:12.084Z
Stopped at: Completed 07-05-PLAN.md
Resume file: None
