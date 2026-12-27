---
phase: 02-eager-operator-breadth-native-sources
verified: 2026-12-27T03:36:23Z
status: passed
score: 32/32 must-haves verified
covered_files:
  - .planning/phases/02-eager-operator-breadth-native-sources/02-01-PLAN.md
  - .planning/phases/02-eager-operator-breadth-native-sources/02-01-SUMMARY.md
  - .planning/phases/02-eager-operator-breadth-native-sources/02-02-PLAN.md
  - .planning/phases/02-eager-operator-breadth-native-sources/02-02-SUMMARY.md
  - .planning/phases/02-eager-operator-breadth-native-sources/02-03-PLAN.md
  - .planning/phases/02-eager-operator-breadth-native-sources/02-03-SUMMARY.md
  - .planning/phases/02-eager-operator-breadth-native-sources/02-04-PLAN.md
  - .planning/phases/02-eager-operator-breadth-native-sources/02-04-SUMMARY.md
  - .planning/phases/02-eager-operator-breadth-native-sources/02-05-PLAN.md
  - .planning/phases/02-eager-operator-breadth-native-sources/02-05-SUMMARY.md
  - .planning/phases/02-eager-operator-breadth-native-sources/02-06-PLAN.md
  - .planning/phases/02-eager-operator-breadth-native-sources/02-06-SUMMARY.md
  - README.md
  - blood-lint.json
  - docs/contract.md
  - docs/operators.md
  - package.blood
  - package.lock
  - src/access.blood
  - src/access_tests.blood
  - src/fallible.blood
  - src/fallible_tests.blood
  - src/generate.blood
  - src/generate_tests.blood
  - src/group.blood
  - src/group_join_tests.blood
  - src/lib.blood
  - src/more_ops_tests.blood
  - src/num.blood
  - src/num_tests.blood
  - src/ops_more.blood
  - src/order.blood
  - src/order_tests.blood
  - src/set_ops.blood
  - src/set_ops_tests.blood
  - src/slice.blood
  - src/slice_tests.blood
  - workspace.blood
covered_digest: "v4:sha256:ffc9755810f563a852a691451f3480b9b57eeb5f05f002d0b6c942ffdbe3d3f0"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: passed
  previous_score: 32/32
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 2: Eager Operator Breadth & Native Sources — Verification Report

**Phase Goal:** Form E is feature-complete: every System.Linq-derived eager operator family works on `Seq<T>` with native Blood sources, tested edge-case semantics, fallible callbacks, and `[T]` helpers.
**Verified:** 2026-12-27T03:36:23Z on HEAD `c260d49` (Blood 0.0.24)
**Status:** passed
**Re-verification:** Post-release refresh — previous report's literals were made stale by intentional later-phase evolution; no gaps or regressions found.

> **MVP mode note.** `ROADMAP.md` marks Phase 2 with `**Mode:** mvp`, but the phase goal is not User Story format (`gsd_run query user-story.validate` → `false`). Verification was performed goal-backward against the ROADMAP Success Criteria and PLAN must-haves, matching the Phase 1/2 precedent. For a strict MVP-formatted goal, run `/gsd-mvp-phase 02`.

## Later-Phase Evolution (Superseding Stale Literals, Not Gaps)

- **Blood 0.0.24 migration:** `workspace.blood:3` pins `toolchain: "0.0.24"`; `package.blood` no longer carries a `toolchain` field (commit `da4a5e0`); `src`/`docs` headers target Blood 0.0.24.
- **Caps ceiling removed:** `package.blood` intentionally omits a `caps:` ceiling (commit `a9ee4f8`); runtime dep remains only `pkg/sql` with `.Clock`, test deps/grants intact, and README carries the `.Git` consumer `Dep` with `caps: [.Clock]` plus `Grant { via: ["linq", "sql"], caps: [.Clock] }` and the `sql.pg` test-only **unaudited** crypto/TLS caveat.
- **Docs/README/`///` enrichment:** Phase 7 (commits `cfa55ea`, `927e695`, `87afea3`, `0ddf7c3`, `f4abdc0`, `e5b0021`) extended `docs/contract.md` to 1258 lines, `docs/operators.md` to 819 lines and README to 505 lines with Forms L/Q/S, full C# mapping, `///` docs and `scripts/doc_audit.py`; Phase 2 contract/vocabulary/mapping anchors remain present.
- **Benchmarks/examples moved:** Phase 7 added workspace member `examples` and moved benchmarks/private `bench_*` there (commit `dda946d`); no `fn main` exists in the library `src/`.
- **Lint affine list:** `blood-lint.json` adds an `affine` list for lazy iterators (Phase 3); Phase 2 files themselves lint clean. `package.blood`/`package.lock`/`blood-lint.json` changed only in later-phase commits, not in Phase 2.
- **Lazy `order_by_with`:** Phase 3 added `Lazy.order_by_with` as a `linq.MapFn<T, K>` policy form (not a comparator overload); eager `order_by_with` comparator overload remains absent (deferred CONV-01), and docs explicitly distinguish them.
- **Prior human items resolved:** `02-UAT.md` (status complete) records all 17 judgment-tier prohibitions as `result: pass` (17/17); `02-SECURITY.md` records `threats_open: 0`.

## Goal Achievement

### Observable Truths

Rows 1–5 are ROADMAP Phase 2 Success Criteria; rows 6–32 are the 27 PLAN frontmatter must-have truths from plans 02-01..02-06.

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | `order_by`/`order_by_descending` with `then_by`/`then_by_descending` (stable, via an ordered-builder type) and `reverse` sort as specified; `group_by` and `to_lookup` return `Map<K, Vec<V>>` in first-appearance order with duplicate keys appended. | ✓ VERIFIED | `src/order.blood:7-10,20-41,83-153` (`Ordered<T>` with `groups: Vec<u64>`, stable `Vec.sort_by` + `std.Ord.cmp`, tie-only refine); `src/ops_more.blood:21-29` (`reverse`); `src/group.blood:12-20` (`Map.push_entry`); `src/lib.blood:552` (`to_lookup` append); `order_tests.blood#order_by stable ties and descending`, `#then_by and then_by_descending refine ties`, `group_join_tests.blood#group_by first appearance key order`, `#to_lookup duplicates append per group_by contract`; pass |
| 2 | `join`, `group_join`, `zip`, `default_if_empty(fallback)`, `concat`/`append`/`prepend`, `select_many`, and `chunk` return System.Linq-equivalent results, including for empty and different-length inputs. | ✓ VERIFIED | `src/group.blood:30-79`; `src/ops_more.blood:7-19,71-165`; tests `group_join_tests.blood#join preserves outer then inner order`, `#group_join empty bucket and inner order`, `more_ops_tests.blood#select_many flattens owned vecs`, `#chunk sizes and zero guard`, `#zip stops at shorter sequence`, `#default_if_empty explicit fallback`, `#concat append prepend order`; pass |
| 3 | `distinct`/`distinct_by`, `union`/`union_by`, `intersect`/`intersect_by`, and `except`/`except_by` keep first-occurrence order without duplicates; `contains`/`sequence_equal`, `single`/`single_opt` (typed error for 0 or more than 1 match), `element_at`/`element_at_opt`, and `take_while`/`skip_while` behave per contract. | ✓ VERIFIED | `src/set_ops.blood:31-186`; `src/access.blood:8-100`; `src/ops_more.blood:31-69`; tests `set_ops_tests.blood` (6), `access_tests.blood` (4), `more_ops_tests.blood#take_while and skip_while short circuit`; pass |
| 4 | `linq.Num` is implemented for `u8..u64`, `i8..i64`, `f32`, and `f64`; `sum` uses `checked_add` and fails `std.Overflow`; `average` returns `f64`; `range(start, count)` uses C# count semantics (not end), and `repeat(value, count)`/`empty<T>()` generate sequences. | ✓ VERIFIED | `src/num.blood:12-134` (trait + 10 impls; `sum` `checked_add`; `average` `f64`); `src/generate.blood:10-42` (count semantics, `start.checked_add(count - 1)?`, Clone repeat, empty); `num_tests.blood` (3), `generate_tests.blood` (2); pass |
| 5 | Fallible eager callbacks (`fails E`) propagate via `?` for `select`/`where`/`aggregate`/`each` plus `collect_result`; free functions over `[T]` and a scalar-only extension trait (e.g. `count_where`) work without colliding with `std` inherent names. | ✓ VERIFIED | `src/lib.blood:157,171,502,568` (implicit `E`, `?`); `src/fallible.blood:8-15`; `src/slice.blood:6-137` (four `[T]` free functions + scalar-only `CountExt<T>` on `Vec<T>`/`[T]`); `fallible_tests.blood` (2), `slice_tests.blood` (3); pass |
| 6 | `element_at(index)` returns the owned element at the 0-based `u64` position and fails `std.NotFound` when out of range (including `u64::MAX` and empty), while `element_at_opt(index)` returns `Option<T>` and never traps (EAGER-28, D-06, D-12). | ✓ VERIFIED | `src/access.blood:8-35` equality-counter scan over `move s.items` without Vec indexing; `access_tests.blood#element_at and element_at_opt edges` (out-of-range, `std.u64.MAX`, empty, `_opt`); pass |
| 7 | `contains(value)` takes `T: std.Eq` with a read-borrow needle, short-circuits on the first equal element and returns `false` on empty; `sequence_equal(other)` compares length and element order with `std.Eq` (empty == empty is true) (EAGER-25, D-06). | ✓ VERIFIED | `src/access.blood:73-100`; `access_tests.blood#contains and sequence_equal` (empty, needle reusable, order, length, empty==empty, non-Copy `str`); pass |
| 8 | `linq.Error` gains the unit variant `MultipleMatches`; `single()` fails `std.NotFound` on empty and `MultipleMatches` above one match (reads at most two elements); `single_opt()` returns `None`/`Some` and fails `MultipleMatches` above one match (EAGER-27, D-07, D-12). | ✓ VERIFIED | `src/lib.blood:7-12` (`Error { DuplicateKey, MultipleMatches }`); `src/access.blood:37-71`; `access_tests.blood#single and single_opt errors`, `#access terminals non copy str`; pass |
| 9 | The tracer keeps the docs it touches in sync: `docs/operators.md` maps `ElementAt`/`ElementAtOrDefault`, `Single`/`SingleOrDefault`, `Contains` and `SequenceEqual`, and `docs/contract.md` records the `element_at*`/`single*`/`MultipleMatches` failure rules (D-14). | ✓ VERIFIED | `docs/operators.md` mapping rows present; `docs/contract.md` Errors/access rules present (`MultipleMatches` 4 hits); `verify.key-links` docs link exit 0; docs audited clean |
| 10 | All new public items carry `///` doc comments, follow the frozen `snake_case` naming and callback conventions with no aliases, and `blood check`, `blood test` and `blood lint` stay green with the 34 Phase 1 tests plus the new access tests (D-13, D-14). | ✓ VERIFIED | `scripts/doc_audit.py` exit 0 (`undocumented=0 ... mapping=ok`); forbidden aliases grep 0; `blood check` ok; `blood test`/`--release` 220/220 with Phase 1+2 tests active; `blood lint` 0 findings |
| 11 | `group_by(key)` returns `Map<K, Vec<T>>` in first-appearance key order with bucket elements in encounter order, key selector `T -> K` read-borrow, `K: std.Eq + std.Hash`, no `T` bounds, empty → empty `Map`; `to_lookup` keeps appending duplicates in encounter order and shares the same first-appearance key order (EAGER-10, EAGER-11, D-02, D-13). | ✓ VERIFIED | `src/group.blood:12-20`; `src/lib.blood:552`; `group_join_tests.blood#group_by first appearance key order`, `#to_lookup duplicates append per group_by contract`, `#group_by non copy str keys and buckets`; pass |
| 12 | `join(inner, outer_key, inner_key, result)` is an inner join: outer order primary then inner match order, duplicate keys yield cartesian matches, empty either side yields an empty `Seq`, `Option` keys compare with std `Eq` (`None == None`), result selector `(move T, move I) -> R` with `T: Clone + I: Clone` (EAGER-12, D-03). | ✓ VERIFIED | `src/group.blood:30-58`; `group_join_tests.blood#join preserves outer then inner order`, `#join non copy str keys and order`; pass |
| 13 | `group_join(inner, outer_key, inner_key, result)` emits each outer element once with an owned `Vec<Inner>` of matches in inner order (empty Vec when none), result selector `(move T, move Vec<I>) -> R`, `I: Clone` only and no `T: Clone` (EAGER-13, D-03). | ✓ VERIFIED | `src/group.blood:60-79` signature only `I: std.Clone`; `group_join_tests.blood#group_join empty bucket and inner order`, `#group_join non copy str buckets`; pass |
| 14 | `distinct`/`distinct_by`, `union`/`union_by`, `intersect`/`intersect_by` and `except`/`except_by` preserve first-occurrence order without duplicates using zero-clone `Map<T, ()>`/`Map<K, T>` + `into_entries` extraction; NaN keys follow documented `std.Map`/`std.Set` limitation with no runtime guard (EAGER-17..20, D-05, D-12). | ✓ VERIFIED | `src/set_ops.blood:4-29` helpers + `:31-186` all eight operators; `set_ops_tests.blood` 6 tests incl. first occurrence, `_by`, empty, NaN length 3, non-Copy `str`; pass |
| 15 | Tests cover empty/one/many, duplicate keys, cartesian matches, Option keys, key and element ordering, the `_by` keyed variants and the NaN distinct length; `blood check`, `blood test` and `blood lint` stay green (D-14). | ✓ VERIFIED | `group_join_tests.blood` (7 active) + `set_ops_tests.blood` (6 active) cover all edges; current gates green (220/220 dev+release, lint 0) |
| 16 | Public trait `linq.Num` exposes `zero()`, `add`, `checked_add` `fails std.Overflow`, `div`, `to_f64` and is implemented for ten primitive numeric types; `sum` folds `checked_add` (empty → zero), `average` accumulates `to_f64` in `f64`, fails `std.NotFound` on empty (EAGER-30, D-08, D-12). | ✓ VERIFIED | `src/num.blood:12-134`; `num_tests.blood` 3 tests (10 types, empty, overflow, NaN/Inf); pass |
| 17 | `range(start, count)` yields `count` values `start..start+count-1` (C# count semantics), `count == 0` empty, overflow fails `std.Overflow`; `repeat(value, count)` repeats `T: std.Clone`; `empty<T>()` empty (EAGER-32, D-09, D-12). | ✓ VERIFIED | `src/generate.blood:10-42`; `generate_tests.blood` 2 tests (count, MAX/overflow, str/0, empty); pass |
| 18 | `select_many`, `reverse`, `take_while`/`skip_while` (read-borrow, short-circuit), `chunk` (partial trailing chunk, `chunk(0)` empty), `zip` (shorter side), `default_if_empty(fallback)` (explicit only), `concat`/`append`/`prepend` (order preserved, consume args) (EAGER-06, EAGER-09, EAGER-14..16, EAGER-22, EAGER-23, D-03, D-04, D-06, D-13). | ✓ VERIFIED | `src/ops_more.blood:7-165`; `more_ops_tests.blood` 7 tests incl. call counters, chunk 0/1/MAX/partial, zip both directions, non-Copy `str`; pass |
| 19 | Tests cover all ten numeric types, empty sums/averages, `u8`/`u64`/`i8` overflow, float NaN/Infinity, range MAX edges/overflow, repeat non-Copy `str`/zero, chunk(0)/1/MAX/partial, zip directions, predicate call counters and non-Copy `str`; gates stay green (D-14). | ✓ VERIFIED | `num_tests.blood` (3), `generate_tests.blood` (2), `more_ops_tests.blood` (7) all active/pass in release; `blood check`/`lint` green |
| 20 | `select`, `where`, `aggregate` and `each` accept fallible callbacks (`fails E`) and propagate via `?`; `E` stays implicit in callback type and return row so infallible callers unchanged; all 34 Phase 1 tests pass; no try-suffixed aliases (EAGER-34, D-10, D-13). | ✓ VERIFIED | `src/lib.blood:157,171,502,568`; no `*_try` public names; `fallible_tests.blood#fallible select where aggregate each propagate`; all 34 Phase 1 tests still present/passing |
| 21 | `collect_result` consumes `Seq<Result<T, E>>` → `Result<Vec<T>, E>`, short-circuits at first `.Err`, returns `.Ok([])` on empty for Copy and non-Copy items (EAGER-34, D-10). | ✓ VERIFIED | `src/fallible.blood:8-15`; `fallible_tests.blood#collect_result ok err empty non copy`; pass |
| 22 | Borrowed-slice free functions `where_slice_copy`, `where_slice_clone`, `select_slice`, `count_where_slice` take `xs: [T]` without consuming; `Vec<T>`/arrays auto-borrow; callbacks return owned values (EAGER-35, D-11). | ✓ VERIFIED | `src/slice.blood:6-59`; `slice_tests.blood#slice free functions do not consume source` (source intact, array auto-borrow, non-Copy `str`, empty); pass |
| 23 | Scalar-only extension trait `linq.CountExt<T>` exposes `count_where`, `any_where`, `all_where`, `position` for `Vec<T>` and `[T]`, never reuses std inherent collection names, short-circuits, `for ... else` lint-clean bodies (EAGER-35, D-11, D-13). | ✓ VERIFIED | `src/slice.blood:61-137` shared slice helpers + trait + both impls; `slice_tests.blood#count ext scalar methods on vec and slice`, `#count ext non copy annotated predicates`; `blood lint` 0 |
| 24 | Tests cover fallible propagation success/failure, short-circuit counts, unchanged infallible sites, `collect_result` Ok/Err/empty/non-Copy `str`, non-consuming slice helpers, `CountExt` on `Vec<T>`/`[T]` with typed literals; gates green (D-14). | ✓ VERIFIED | `fallible_tests.blood` (2) + `slice_tests.blood` (3) active/pass; current gates green |
| 25 | `order_by`/`order_by_descending` return `Ordered<T>` performing stable key sort by `T -> K` (`K: std.Ord`), equal keys preserve encounter order, NaN follows `std.Ord` (last ascending, first descending), empty/single work; `reverse` separate from 02-03 (EAGER-07, D-01, D-12, D-13). | ✓ VERIFIED | `src/order.blood:7-10,20-41,47-77`; `order_tests.blood#order_by stable ties and descending`; pass |
| 26 | `then_by`/`then_by_descending` refine ties only, stably, through `Ordered<T>` groups vector without storing closures; multi-key chains and `str`/tuple keys work (EAGER-08, D-01). | ✓ VERIFIED | `src/order.blood:80-153`; no stored callbacks in `Ordered`; `order_tests.blood#then_by and then_by_descending refine ties`; pass |
| 27 | `Ordered<T>` delegates every `Seq` pipeline operator and terminal of the combined Phase 1+2 surface: 63 public methods (`then_by*` + 61 delegations), `?` on every failing delegation, returns `Seq` for non-ordering ops and `Ordered` for ordering ops (D-01, D-13). | ✓ VERIFIED | `grep -c '^pub fn Ordered\.' src/order.blood` = 63; `:163-583` delegations include `?` on failing paths; `order_tests.blood#ordered delegates pipeline operators`, `#ordered delegates terminals`, `#ordered delegated failures propagate`; pass |
| 28 | Tests cover stable ties, both descending variants, triple chains, NaN asc/desc/refinement, `str`/tuple keys, empty/single, representative delegations, delegated failure propagation; gates green (D-14). | ✓ VERIFIED | `order_tests.blood` 5 tests cover all listed; gates 220/220 dev+release, lint 0, check ok |
| 29 | `docs/contract.md` documents Phase 2 semantic contract: ordering stability/ties/NaN, `group_by`/`to_lookup` order, joins/Option SQL caveat, set-op first-occurrence/NaN, short-circuit, `chunk(0)`, `zip`, explicit fallback, errors `MultipleMatches`, `Num`/`sum`/`average`/`range`, fallible callbacks, slice layer/`CountExt`, `Ordered` delegation, map remove caveat, untrusted keys (D-01..D-14). | ✓ VERIFIED | `docs/contract.md` (1258 lines) retains all Phase 2 sections (Ownership, Empty, Ordered/NaN, Grouping/joins, Set ops, Errors, Overflow/Num, Untrusted keys, Borrowed-slice, plus later forms); grep anchors `MultipleMatches`, `CountExt`, `then_by`, `collect_result`, `order_by`, `Num`, `where_slice_copy` all present; docs link verified |
| 30 | `docs/operators.md` documents complete Phase 2 vocabulary (ordered builder, new pipeline ops, terminals, generators, `Num`, fallible callbacks, slice helpers/`CountExt`) with naming rules (`_by`, `_slice`, no aliases, no comparator overload) and C# mapping rows/omissions (D-01..D-14). | ✓ VERIFIED | `docs/operators.md` (819 lines) has `## Canonical vocabulary (Phase 2 eager surface)` with exact 8 constructors/29 pipeline/32 terminals/13 generators/Num/fallible/slice; C# mapping rows `ElementAtOrDefault`, `SingleOrDefault`, `OrderBy`, `ThenBy`, `GroupBy`, `SelectMany`, `SequenceEqual`, `CountExt`; omissions include comparator/`order_by_with` note and Form L/Q/S additions |
| 31 | `README.md` reflects Phase 2 status/roadmap and verified quick-start using Phase 2 operators; consumer manifest capability `.Clock` and `sql.pg` test-only unaudited caveat intact (D-14). | ✓ VERIFIED | Phase 7 README supersedes stale Phase-2 snapshot: current README (505 lines) documents Form E complete, exhibits `order_by`/`then_by`/`sum`/`average`/`group_by` quick-start, lists `.Git` consumer `Dep` with `caps: [.Clock]`, `Grant { via: ["linq", "sql"], caps: [.Clock] }`, and preserves test-only `unaudited` crypto/TLS caveat; links to `docs/contract.md`/`docs/operators.md` verified |
| 32 | Full phase gate: `blood check` ok, `blood test` + `--release` failed=0, `blood lint` 0 findings, `blood pkg lock --offline` 9 verified dependencies, doc anchors pass (D-14). | ✓ VERIFIED | At HEAD `c260d49`: `blood check` -> `ok: check` exit 0; `blood test` -> `picked=220 executed=86 passed=220 failed=0 ... cached=134` exit 0; `blood test --release` -> `picked=220 executed=220 passed=220 failed=0` exit 0; `blood lint` -> `ok: 0 lint findings` exit 0; `blood pkg lock --offline` -> `pkg: 9 verified dependencies` exit 0; `python3 scripts/doc_audit.py` -> all zero + `mapping=ok` exit 0; doc anchors present |

**Score:** 32/32 truths verified (5 roadmap SC + 27 plan truths; 0 present-behavior-unverified)

Behavior-dependent truths (stable ordering/ties, short-circuit call counts, fallible propagation short-circuit, delegated failure propagation) are backed by passing tests in `order_tests.blood`, `more_ops_tests.blood`, `fallible_tests.blood`, `slice_tests.blood`, not symbol presence alone.

### Required Artifacts

All 25 plan-declared artifact entries (22 unique paths) pass `verify.artifacts` exit 0 on all 6 plans.

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `src/access.blood` | access terminals `element_at`, `element_at_opt`, `single`, `single_opt`, `contains`, `sequence_equal` | ✓ EXISTS + SUBSTANTIVE + WIRED | 100 lines; equality-counter scan; typed errors; called from `access_tests.blood`; `verify.artifacts` passed |
| `src/lib.blood` | `linq.Error.MultipleMatches`, fallible in-place `where`/`select`/`aggregate`/`each`, unchanged Phase 1 surface | ✓ EXISTS + SUBSTANTIVE + WIRED | 572 lines; `Error { DuplicateKey, MultipleMatches }`; implicit `E` + `?`; all Phase 1 tests pass; used across modules/tests |
| `src/access_tests.blood` | EAGER-25/27/28 access tests | ✓ EXISTS + SUBSTANTIVE | 4 active tests incl. out-of-range, `std.u64.MAX`, empty, exhaustive `catch`, non-Copy `str`; pass |
| `src/group.blood` | `group_by`, `join`, `group_join` | ✓ EXISTS + SUBSTANTIVE + WIRED | 79 lines; `Map.push_entry` grouping/index; bounds per D-03; called from `group_join_tests.blood`; pass |
| `src/set_ops.blood` | 8 set operators + map extraction helpers | ✓ EXISTS + SUBSTANTIVE + WIRED | 186 lines; zero-clone `Map` + `into_entries`, `Set` membership, no `Set.items()`/`remove`/`Clone`; 6 tests pass |
| `src/group_join_tests.blood` | EAGER-10/11/12/13 tests | ✓ EXISTS + SUBSTANTIVE | 7 active tests incl. order, cartesian, Option keys, empty, non-Copy `str`; pass |
| `src/set_ops_tests.blood` | EAGER-17..20 tests | ✓ EXISTS + SUBSTANTIVE | 6 active tests incl. first-occurrence, `_by`, NaN length 3, non-Copy `str`; pass |
| `src/num.blood` | `linq.Num`, 10 impls, `Seq.sum`/`Seq.average` | ✓ EXISTS + SUBSTANTIVE + WIRED | 134 lines; `checked_add` sum, `f64` average; called from `num_tests.blood` and `order.blood`; pass |
| `src/generate.blood` | `range`, `repeat`, `empty` | ✓ EXISTS + SUBSTANTIVE + WIRED | 42 lines; count semantics + `checked_add(count - 1)?`; called from `generate_tests.blood`; pass |
| `src/ops_more.blood` | `select_many`, `reverse`, `take_while`, `skip_while`, `chunk`, `zip`, `default_if_empty`, `concat`, `append`, `prepend` | ✓ EXISTS + SUBSTANTIVE + WIRED | 165 lines; documented bounds (no Clone except repeat); called from `more_ops_tests.blood`; pass |
| `src/num_tests.blood` | EAGER-30 tests | ✓ EXISTS + SUBSTANTIVE | 3 active tests (10 types, empty, overflow, NaN/Inf, big average); pass |
| `src/generate_tests.blood` | EAGER-32 tests | ✓ EXISTS + SUBSTANTIVE | 2 active tests (count semantics, MAX edges/overflow, repeat str/0, empty); pass |
| `src/more_ops_tests.blood` | EAGER-06/09/14/15/16/22/23 tests | ✓ EXISTS + SUBSTANTIVE | 7 active tests (counters, chunk edges, zip both directions, non-Copy `str`); pass |
| `src/fallible.blood` | `Seq.collect_result` | ✓ EXISTS + SUBSTANTIVE + WIRED | 15 lines; `Result<Vec<T>, E>` with `?` short-circuit; 2 tests pass |
| `src/slice.blood` | 4 `[T]` free helpers + scalar-only `CountExt<T>` | ✓ EXISTS + SUBSTANTIVE + WIRED | 137 lines; non-consuming `xs: [T]`, private shared helpers, `Vec<T>` and `[T]` impls; 3 tests pass; lint clean |
| `src/fallible_tests.blood` | EAGER-34 tests | ✓ EXISTS + SUBSTANTIVE | 2 active tests with `Bang` fixture, propagation counters, unchanged infallible calls, Copy/`str` collect_result; pass |
| `src/slice_tests.blood` | EAGER-35 tests | ✓ EXISTS + SUBSTANTIVE | 3 active tests incl. source intact, captures, annotated non-Copy predicates, short-circuit, empty; pass |
| `src/order.blood` | `Ordered<T>`, `order_by*`, `then_by*`, helpers, 61 delegating methods (63 methods) | ✓ EXISTS + SUBSTANTIVE + WIRED | 584 lines; `groups: Vec<u64>`; no stored closures; failing delegations use `?`; 63 methods; 5 tests pass |
| `src/order_tests.blood` | EAGER-07/08 ordering/delegation tests | ✓ EXISTS + SUBSTANTIVE | 5 active tests covering ties/desc/triple/NaN/str/tuple/empty/singleton, delegations, failure propagation; pass |
| `docs/contract.md` | Phase 2 extended semantic contract | ✓ EXISTS + SUBSTANTIVE | 1258 lines; all D-01..D-14 rules preserved alongside later forms; doc-audit/mapping clean; linked from README/operators |
| `docs/operators.md` | Phase 2 vocabulary, naming rules, C# mapping, omissions | ✓ EXISTS + SUBSTANTIVE | 819 lines; exact Phase 2 vocabulary; mapping rows/omissions present; doc-audit `mapping=ok` |
| `README.md` | Phase 2 status/examples plus consumer manifest and caveat | ✓ EXISTS + SUBSTANTIVE | 505 lines after Phase 7 enrichment; Form E complete, quick-start uses Phase 2 ops, `.Clock` manifest/Grant + unaudited caveat intact; links verified |

**Artifacts:** 22/22 unique artifacts verified (`verify.artifacts` 25/25 pass, exit 0 on all 6 plans)

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `src/access_tests.blood` | `src/access.blood` | `element_at`, `element_at_opt`, `single`, `single_opt`, `contains`, `sequence_equal` calls | ✓ WIRED | `verify.key-links` verified; 4 tests pass |
| `src/access.blood` | `src/lib.blood` | `single`/`single_opt` raise `Error.MultipleMatches` | ✓ WIRED | `verify.key-links` verified; pattern in both files; pass |
| `docs/operators.md` | `docs/contract.md` | mapping notes cite semantic contract | ✓ WIRED | `verify.key-links` verified; links/citations present |
| `src/group_join_tests.blood` | `src/group.blood` | `group_by`, `join`, `group_join` calls | ✓ WIRED | `verify.key-links` verified; 7 tests pass |
| `src/set_ops_tests.blood` | `src/set_ops.blood` | `distinct`/`union`/`intersect`/`except` + `_by` calls | ✓ WIRED | `verify.key-links` verified; 6 tests pass |
| `src/group_join_tests.blood` | `src/lib.blood` | `to_lookup` order verified against `group_by` | ✓ WIRED | `verify.key-links` verified; test passes |
| `src/num_tests.blood` | `src/num.blood` | `Num` calls and `Seq.sum`/`Seq.average` | ✓ WIRED | `verify.key-links` verified; 3 tests pass |
| `src/generate_tests.blood` | `src/generate.blood` | `range`, `repeat`, `empty` calls | ✓ WIRED | `verify.key-links` verified; 2 tests pass |
| `src/more_ops_tests.blood` | `src/ops_more.blood` | all ten combining/partitioning calls | ✓ WIRED | `verify.key-links` verified; 7 tests pass |
| `src/fallible_tests.blood` | `src/lib.blood` | fallible callbacks propagate via `?` through helper `fails` rows | ✓ WIRED | `verify.key-links` verified; test passes |
| `src/fallible_tests.blood` | `src/fallible.blood` | `collect_result` on Result-item sequences | ✓ WIRED | `verify.key-links` verified; test passes |
| `src/slice_tests.blood` | `src/slice.blood` | slice helpers and `CountExt` calls on `Vec`/`[T]` | ✓ WIRED | `verify.key-links` verified; 3 tests pass |
| `src/order_tests.blood` | `src/order.blood` | `order_by`/`then_by` chains and delegation calls | ✓ WIRED | `verify.key-links` verified; 5 tests pass |
| `src/order.blood` | `src/lib.blood` | `Ordered` delegations to `Seq` methods | ✓ WIRED | `verify.key-links` verified; all 61 delegations present/exercised |
| `src/order.blood` | `src/num.blood` | `Ordered.sum`/`average` delegate to `Seq.sum`/`average` | ✓ WIRED | `verify.key-links` verified; tests assert sum/average/overflow |
| `README.md` | `docs/contract.md` | markdown link | ✓ WIRED | `verify.key-links` verified; target exists |
| `README.md` | `docs/operators.md` | markdown link | ✓ WIRED | `verify.key-links` verified; target exists |
| `docs/operators.md` | `docs/contract.md` | mapping notes/naming rules cite contract | ✓ WIRED | `verify.key-links` verified; target exists |

**Wiring:** 18/18 key links verified (`verify.key-links` exit 0 on all 6 plans; 3/3 each)

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| `src/access.blood` | output element/bool | `move s.items` scan (and `move other.items` for `sequence_equal`) | Yes — results come from receiver elements; no static fallback | ✓ FLOWING |
| `src/group.blood` | `Map<K, Vec<T>>` buckets / join output | `move s.items` + local `Map` index from `move inner.items` | Yes — groups/joins built from actual elements; empty sides yield empty | ✓ FLOWING |
| `src/set_ops.blood` | output `Vec<T>` | `move s.items` / `move other.items` through `Map`/`Set` + `into_entries` | Yes — owned elements recovered from inputs | ✓ FLOWING |
| `src/num.blood` | accumulator | `Num.zero()` + each element via `Num.checked_add`/`to_f64` | Yes — computed from sequence contents; empty identity per contract | ✓ FLOWING |
| `src/generate.blood` | `Seq.items` | `start + i` in `range`, `value.clone()` in `repeat`, `Vec.new()` in `empty` | Yes — real generated values; `empty` documented zero-element generator | ✓ FLOWING |
| `src/ops_more.blood` | output `Seq` elements | `move s.items`, callback results, `move other.items` | Yes — flattened/reversed/zipped/concatenated from real inputs | ✓ FLOWING |
| `src/fallible.blood` | `Result<Vec<T>, E>` | each item `?`-extracted and pushed; first `.Err` returned | Yes — no swallowing; empty → `.Ok([])` | ✓ FLOWING |
| `src/slice.blood` | filtered/projected `Vec` / scalar | `xs: [T]` read-borrow loops, predicates and `f(x)` | Yes — source slice is real caller input, source intact | ✓ FLOWING |
| `src/order.blood` | `Ordered.seq` / delegated results | precomputed `Vec<(T, K)>` sorted with `std.Ord.cmp`; delegations call `Seq` methods | Yes — sorted from real keys/elements; no static returns | ✓ FLOWING |

No UI/DB in this in-memory library; input → operator → terminal traces show no static return, hardcoded literal or mock output.

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Toolchain | `blood --version` | `blood 0.0.24 (store vintage #e480e909)` | ✓ PASS |
| Type/ownership/effect check | `blood check` | `ok: check`, exit 0 | ✓ PASS |
| Declared test count & names | `blood test --list` | `ok listed=220 picked=220 executed=0 ...`; all 39 Phase 2 tests + 34 Phase 1 tests present (73 total Phase 1+2; 220 with later forms) | ✓ PASS |
| Dev test suite | `blood test` | `ok listed=0 picked=220 executed=86 passed=220 failed=0 skipped=0 refused=0 cached=134`, exit 0 | ✓ PASS |
| Release test suite | `blood test --release` | `ok listed=0 picked=220 executed=220 passed=220 failed=0 skipped=0 refused=0`, exit 0 | ✓ PASS |
| Lint (incl. `unmarked_copy`) | `blood lint` | `ok: 0 lint findings`, exit 0 | ✓ PASS |
| Lock resolution | `blood pkg lock --offline` | `pkg: 9 verified dependencies`, exit 0 | ✓ PASS |
| Documentation audit | `python3 scripts/doc_audit.py` | `doc-audit: undocumented=0 missing_csharp=0 missing_failure=0 missing_laziness=0 missing_example=0 mapping=ok`, exit 0 | ✓ PASS |
| Public surface counts | `grep` counts on HEAD | 69 `Seq` methods (37 in `lib.blood` + operators), 63 `Ordered` methods, 10 `Num` impls, 39 Phase 2 tests; 0 forbidden Phase 2 aliases; 0 `fn main` in `src/` | ✓ PASS |
| Phase 2 review fixes | inspection of `02-REVIEW-FIX.md` items at HEAD | WR-01, IN-01, IN-02, IN-03 all present in current code/tests/docs | ✓ PASS |
| Gate hygiene | `git status --short` before/after checks | clean (verifier created only VERIFICATION.md; generated `scripts/__pycache__` removed) | ✓ PASS |

### Probe Execution

N/A — no phase-declared probes, no `scripts/*/tests/probe-*.sh` files exist; Phase 2 is a pure in-memory Blood library. Plan verification blocks declare only command/grep checks.

### Requirements Coverage

| Requirement | Source Plan(s) | Description | Status | Evidence |
|-------------|----------------|-------------|--------|----------|
| `EAGER-06` | 02-03 | `select_many` flattens `T -> iterable<U>` | ✓ SATISFIED | `src/ops_more.blood:7-19`; `more_ops_tests.blood#select_many flattens owned vecs`; pass |
| `EAGER-07` | 02-05 | `order_by`/`order_by_descending` stable key sort `K: std.Ord` | ✓ SATISFIED | `src/order.blood:20-41`; `order_tests.blood#order_by stable ties and descending`; pass |
| `EAGER-08` | 02-05 | `then_by`/`then_by_descending` refine ties via ordered-builder | ✓ SATISFIED | `src/order.blood:83-153`; `order_tests.blood#then_by and then_by_descending refine ties`; pass |
| `EAGER-09` | 02-03 | `reverse` reverses order | ✓ SATISFIED | `src/ops_more.blood:21-29`; `more_ops_tests.blood#reverse order and non copy`; pass |
| `EAGER-10` | 02-02 | `group_by` returns `Map<K, Vec<V>>` in first-appearance order | ✓ SATISFIED | `src/group.blood:12-20`; `group_join_tests.blood#group_by first appearance key order`; pass |
| `EAGER-11` | 02-02, 02-06 | `to_lookup` multimap; duplicates appended | ✓ SATISFIED | `src/lib.blood:552`; `group_join_tests.blood#to_lookup duplicates append per group_by contract`; pass |
| `EAGER-12` | 02-02 | `join` inner join by keys with result selector | ✓ SATISFIED | `src/group.blood:30-58`; `group_join_tests.blood#join preserves outer then inner order`, `#join non copy str keys and order`; pass |
| `EAGER-13` | 02-02 | `group_join` yields `Vec<Inner>` per outer | ✓ SATISFIED | `src/group.blood:60-79`; `group_join_tests.blood#group_join empty bucket and inner order`; pass |
| `EAGER-14` | 02-03 | `zip` pairs up to shorter sequence | ✓ SATISFIED | `src/ops_more.blood:95-113`; `more_ops_tests.blood#zip stops at shorter sequence`; pass |
| `EAGER-15` | 02-03 | `default_if_empty(fallback)` explicit fallback | ✓ SATISFIED | `src/ops_more.blood:115-128`; `more_ops_tests.blood#default_if_empty explicit fallback`; pass |
| `EAGER-16` | 02-03 | `concat`/`append`/`prepend` concatenate | ✓ SATISFIED | `src/ops_more.blood:130-165`; `more_ops_tests.blood#concat append prepend order`; pass |
| `EAGER-17` | 02-02 | `distinct`/`distinct_by` keep first occurrence | ✓ SATISFIED | `src/set_ops.blood:31-62`; `set_ops_tests.blood#distinct and distinct_by first occurrence`; pass |
| `EAGER-18` | 02-02 | `union`/`union_by` merge without duplicates | ✓ SATISFIED | `src/set_ops.blood:64-106`; `set_ops_tests.blood#union and union_by first then unseen`; pass |
| `EAGER-19` | 02-02 | `intersect`/`intersect_by` keep intersection without duplicates | ✓ SATISFIED | `src/set_ops.blood:108-149`; `set_ops_tests.blood#intersect and intersect_by order and empty`; pass |
| `EAGER-20` | 02-02 | `except`/`except_by` keep difference without duplicates | ✓ SATISFIED | `src/set_ops.blood:151-186`; `set_ops_tests.blood#except and except_by order and empty`; pass |
| `EAGER-22` | 02-03 | `take_while`/`skip_while` limit by predicate | ✓ SATISFIED | `src/ops_more.blood:31-69`; `more_ops_tests.blood#take_while and skip_while short circuit`; pass |
| `EAGER-23` | 02-03 | `chunk(size)` chunks into `Vec<T>` | ✓ SATISFIED | `src/ops_more.blood:71-93`; `more_ops_tests.blood#chunk sizes and zero guard`; pass |
| `EAGER-25` | 02-01 | `contains` / `sequence_equal` | ✓ SATISFIED | `src/access.blood:73-100`; `access_tests.blood#contains and sequence_equal`; pass |
| `EAGER-27` | 02-01 | `single`/`single_opt`; typed error for 0 or >1 match | ✓ SATISFIED | `src/access.blood:37-71`, `src/lib.blood:7-12`; `access_tests.blood#single and single_opt errors`; pass |
| `EAGER-28` | 02-01 | `element_at`/`element_at_opt` by `u64` index | ✓ SATISFIED | `src/access.blood:8-35`; `access_tests.blood#element_at and element_at_opt edges`; pass |
| `EAGER-30` | 02-03, 02-06 | `linq.Num` 10 types; `sum` `checked_add`/`std.Overflow`; `average` `f64` | ✓ SATISFIED | `src/num.blood:12-134`; `num_tests.blood` (3); pass |
| `EAGER-32` | 02-03, 02-06 | `range` count semantics; `repeat`; `empty<T>()` | ✓ SATISFIED | `src/generate.blood:10-42`; `generate_tests.blood` (2); pass |
| `EAGER-34` | 02-04, 02-06 | Fallible callbacks `fails E` via `?`; `collect_result` | ✓ SATISFIED | `src/lib.blood:157,171,502,568`; `src/fallible.blood:8-15`; `fallible_tests.blood` (2); pass |
| `EAGER-35` | 02-04, 02-06 | `[T]` free helpers + scalar-only extension trait without std collisions | ✓ SATISFIED | `src/slice.blood:6-137`; `slice_tests.blood` (3); lint 0; pass |

**Coverage:** 24/24 Phase 2 requirements satisfied; 0 orphaned requirements (REQUIREMENTS.md Phase 2 IDs all present in plans and marked Complete).

### Decision Coverage

All trackable CONTEXT.md decisions are honored by shipped artifacts.

- `decision_coverage`: `{ "honored": 14, "total": 14, "not_honored": [] }`
- D-01..D-14 verified against current code/tests/docs: ordering stable + `Ordered<T>` ties/no comparator; `group_by`/`to_lookup` order/no removal; joins/zip/fallback/concat order; set-op first-occurrence/no guards; `take_while`/`skip_while`/`chunk(0)`/access errors; `single` typed errors `MultipleMatches`; `Num`/`sum` checked/`average` f64; `range` count/`repeat` Clone/`empty`; fallible `E` implicit + `collect_result`; slice helpers + scalar-only `CountExt`; `Error.MultipleMatches`; naming/callback conventions; docs/tests/gates. Carried-forward Phase 1 decisions remain intact (consuming `Seq`, opaque items, no aliases, explicit `_opt`/fallback, etc.).

### Prohibitions (Must-NOT)

17 judgment-tier prohibitions (plans 02-01..02-06) rechecked at current HEAD; all compliant. `02-UAT.md` records 17/17 `result: pass`; 0 test-tier prohibitions.

| # | Plan/Item | Prohibition (MUST NOT) | Tier | Current HEAD evidence | Status |
|---|-----------|-------------------------|------|-----------------------|--------|
| 1 | 02-01/P1 | Index internal Vec with caller `u64` or trap out-of-range `element_at` | judgment | `src/access.blood:8-35` equality counter, no `[...]`; tests out-of-range/MAX/empty | ✓ COMPLIANT (UAT pass) |
| 2 | 02-01/P2 | Add runtime NaN guards/change `std.Map`/`Set` NaN semantics | judgment | no NaN guards in `src/`; `docs/contract.md:234-245` documents limitation; tests NaN len 3 | ✓ COMPLIANT (UAT pass) |
| 3 | 02-02/P1 | Use `Set.items()` or add `Clone` bound to 8 set ops; recover via `Map`+`into_entries` | judgment | `src/set_ops.blood` uses `Map`/`Set.contains` + `into_entries`, no `Set.items()`, no `Clone` bounds | ✓ COMPLIANT (UAT pass) |
| 4 | 02-02/P2 | Call `Map.remove` or rely on order after removal | judgment | no `.remove(` in `src/`; only insert/push_entry/get_cloned/into_entries; caveat documented | ✓ COMPLIANT (UAT pass) |
| 5 | 02-02/P3 | Add runtime NaN-key guards; document limitation instead | judgment | no runtime NaN guards; `docs/contract.md` NaN limitation; tests `distinct`/`group_by` NaN len 3 | ✓ COMPLIANT (UAT pass) |
| 6 | 02-03/P1 | End-exclusive `range` or unchecked `start + count`; guard 0/`checked_add(count - 1)` | judgment | `src/generate.blood:10-24` early return 0 + `start.checked_add(count - 1)?`; tests MAX/overflow | ✓ COMPLIANT (UAT pass) |
| 7 | 02-03/P2 | Accumulate `sum` with plain `+`/`@overflow(wrap)`; use `checked_add` | judgment | `src/num.blood:111-118` uses `Num.checked_add(acc, x)?`; no `@overflow` in `src/`; overflow tests pass | ✓ COMPLIANT (UAT pass) |
| 8 | 02-03/P3 | Require `T: Clone` on range/empty/reverse/take_while/skip_while/chunk/zip/concat/append/prepend/default_if_empty/select_many; Clone only on `repeat` | judgment | signatures show only `repeat<T: std.Clone>`; non-Copy `str` tests pass through other ops | ✓ COMPLIANT (UAT pass) |
| 9 | 02-04/P1 | Add try-suffixed alias operators; fallible callbacks in place | judgment | no `*_try` public names in `src/`; `lib.blood:157,171,502,568` fallible in place; infallible/fallible sites pass | ✓ COMPLIANT (UAT pass) |
| 10 | 02-04/P2 | Declare failure variable `E` in `<...>`; E implicit only in callback/return row | judgment | signatures `Seq.where<T>`, `Seq.select<T, U>`, `Seq.aggregate<T, A>`, `Seq.each<T>` omit E in generics; all 34 Phase 1 call sites unchanged | ✓ COMPLIANT (UAT pass) |
| 11 | 02-04/P3 | Name `CountExt` methods after std inherent `Vec`/`[T]` names or return collections; scalars only | judgment | `CountExt` methods `count_where -> u64`, `any_where -> bool`, `all_where -> bool`, `position -> Option<u64>`; impls `Vec<T>`/`[T]`; lint 0 | ✓ COMPLIANT (UAT pass) |
| 12 | 02-05/P1 | Store key selector/comparator closures in `Ordered`; tie classes as `groups: Vec<u64>` | judgment | `src/order.blood:7-10` fields only `priv seq`/`priv groups: Vec<u64>`; `sort_by` + `std.Ord.cmp`; no stored callbacks | ✓ COMPLIANT (UAT pass) |
| 13 | 02-05/P2 | Add `order_by_with` comparator overload (deferred CONV-01) | judgment | no eager `order_by_with` in `src/`; docs omissions mark comparator overload deferred; Phase 3 lazy `order_by_with` is `MapFn` policy form, not comparator (later-phase intentional) | ✓ COMPLIANT (UAT pass) |
| 14 | 02-05/P3 | Omit `?` on failing delegations or drop failure rows (`std.NotFound`, `std.Overflow`, `Error`) | judgment | `src/order.blood:163-583` failing delegations use `?`; `order_tests.blood#ordered delegated failures propagate` passes | ✓ COMPLIANT (UAT pass) |
| 15 | 02-06/P1 | Document C# NaN ordering or claim SQL `NULL == NULL` for join keys | judgment | docs state NaN last asc/first desc differs from C#; Option `None == None` in-memory only, SQL NULL differs (`docs/contract.md:174-180,209-214,836-837`) | ✓ COMPLIANT (UAT pass) |
| 16 | 02-06/P2 | Leave later-phase markers on Phase 2 operators; scope note reflects Phase 2 surface | judgment | `docs/operators.md` `Scope note` declares Phase 2 eager surface complete; later Form L/Q/S clearly documented as shipped additions, not pending markers for Phase 2 ops | ✓ COMPLIANT (UAT pass) |
| 17 | 02-06/P3 | Change `package.blood`/`package.lock`/`blood-lint.json` in that plan; add `main` entry | judgment | git history shows these changed only in later phases (not Phase 2); no `fn main` in `src/`; `blood pkg lock --offline` 9 verified deps | ✓ COMPLIANT (UAT pass) |

**Prohibition summary:** 17 judgment-tier prohibitions, 0 test-tier; all 17 rechecked compliant and accepted via completed `02-UAT.md` (17/17 pass). No `unverified-prohibition` items remain.

### Test Quality Audit

| Test File | Linked Req | Active | Skipped | Circular | Assertion Level | Verdict |
|-----------|-----------|--------|---------|----------|-----------------|---------|
| `src/access_tests.blood` | EAGER-25, EAGER-27, EAGER-28 | 4 | 0 | none | Value + error-path + non-Copy `str` | PASS |
| `src/group_join_tests.blood` | EAGER-10..13 | 7 | 0 | none | Value (key/bucket/id order, cartesian, Option keys, non-Copy `str`) | PASS |
| `src/set_ops_tests.blood` | EAGER-17..20 | 6 | 0 | none | Value (first-occurrence vectors, NaN len 3, `_by`, non-Copy `str`) | PASS |
| `src/num_tests.blood` | EAGER-30 | 3 | 0 | none | Value + error-path (10 types, exact sums/averages, overflow, NaN/Inf) | PASS |
| `src/generate_tests.blood` | EAGER-32 | 2 | 0 | none | Value + error-path (count semantics, MAX edges, overflow, str/0, empty) | PASS |
| `src/more_ops_tests.blood` | EAGER-06, 09, 14..16, 22, 23 | 7 | 0 | none | Value + behavioral (counters, chunk 0/1/MAX/partial, zip both sides, str) | PASS |
| `src/fallible_tests.blood` | EAGER-34 | 2 | 0 | none | Behavioral + value (propagation, counters, unchanged infallible, collect_result) | PASS |
| `src/slice_tests.blood` | EAGER-35 | 3 | 0 | none | Value + behavioral (source intact, captures, annotated non-Copy, short-circuit) | PASS |
| `src/order_tests.blood` | EAGER-07, 08 | 5 | 0 | none | Value + behavioral (exact tie/desc/triple/NaN/refine orders, 61 delegations, failures) | PASS |
| Phase 1 suite (`skeleton`/`source`/`pipeline`/`terminal`/`edge`) | Phase 1 regressions + EAGER-34 infallible unchanged | 34 | 0 | none | Value + behavioral (all still active/passing after fallible signature changes) | PASS |

**Disabled tests on requirements:** 0 — no skip/disable patterns in Phase 2 test files.
**Circular patterns detected:** 0 — no file-writing/generation code; expected values are independent literals/math.
**Insufficient assertions:** 0 — every requirement has value-level or behavioral assertions; non-Copy regression coverage present (39 Phase 2 tests).

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| — | — | None: scan of `src/*.blood`, `docs/*.md`, `README.md`, `package.blood`, `blood-lint.json`, `workspace.blood` found no debt markers (`TBD`/`FIXME`/`XXX`/`TODO`/`HACK`/`PLACEHOLDER`), placeholder prose, empty implementations/static empty returns, `console.log`, `dbg`, `fn main`, `@overflow(wrap)`, `Map.remove`, forbidden Phase 2 aliases, or `NaN`/`Set.items()` guards in Phase 2 operators; `order_by_with` appears only in Phase 3 `src/lazy_buffer.blood` as the intentional `MapFn` policy form documented as not a comparator | — | None |

**Anti-patterns:** 0 found (0 blockers, 0 warnings).

### Human Verification Required

None — all 17 prior judgment-tier prohibitions are recorded `result: pass` in completed `02-UAT.md`; no `<human-check>` blocks were deferred by Phase 2 plans; pure in-memory library (no UI/visual/external-service checks); `behavior_unverified: 0` (all behavior-dependent truths have passing tests).

### Gaps Summary

**Gaps not found.** All 32/32 must-haves verified (5 roadmap SC + 27 plan truths); 22/22 unique artifacts verified (25/25 plan artifact entries pass `verify.artifacts`); 18/18 key links wired; 24/24 Phase 2 requirements satisfied (0 orphaned); 14/14 CONTEXT decisions honored; 17/17 judgment-tier prohibitions compliant and UAT-accepted; 0 anti-patterns; current gates green on Blood 0.0.24 at HEAD `c260d49` (`blood check` ok, `blood test` 220/220, `blood test --release` 220/220, `blood lint` 0 findings, `blood pkg lock --offline` 9 verified dependencies, `scripts/doc_audit.py` clean); 46/46 SUMMARY commit hashes valid; no implementation files modified by this refresh.

Later-phase changes (Blood 0.0.24 workspace pin, caps ceiling removal, Phase 7 docs/README/`///` enrichment, examples/benchmark relocation, lazy policy `order_by_with`) supersede stale literal details in the prior report and are intentional evolution, not gaps.

### Verification Metadata

**Verification approach:** Goal-backward (ROADMAP Phase 2 Success Criteria + PLAN must_haves and prohibitions) refreshed on current HEAD against Blood 0.0.24
**Must-haves source:** `ROADMAP.md` Phase 2 Success Criteria (5) + `02-01..02-06-PLAN.md` frontmatter (27 plan truths, 22 artifacts entries, 18 key links, 17 judgment-tier prohibitions)
**Automated checks:** 7 current gate commands passed (`blood check`, `blood test`, `blood test --release`, `blood lint`, `blood pkg lock --offline`, `blood test --list`, `scripts/doc_audit.py`); `verify.artifacts` 25/25; `verify.key-links` 18/18; `verify.commits` 46/46; `check.decision-coverage-verify` 14/14
**Human checks required:** 0 remaining (17/17 UAT complete in `02-UAT.md`; 0 planner `<human-check>` blocks)
**Fingerprint:** `v4:sha256:ffc9755810f563a852a691451f3480b9b57eeb5f05f002d0b6c942ffdbe3d3f0` over 38 covered files (12 plan/summary + 26 repo files; added `workspace.blood` for the 0.0.24 toolchain pin)

---

_Verified: 2026-12-27T03:36:23Z_
_Verifier: the agent (gsd-verifier)_
