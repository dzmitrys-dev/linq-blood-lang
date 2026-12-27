---
phase: 01-foundation-semantics-contract-eager-core
verified: 2026-12-27T03:36:12Z
status: passed
score: 29/29 must-haves verified
covered_files:
  - .planning/phases/01-foundation-semantics-contract-eager-core/01-01-PLAN.md
  - .planning/phases/01-foundation-semantics-contract-eager-core/01-01-SUMMARY.md
  - .planning/phases/01-foundation-semantics-contract-eager-core/01-02-PLAN.md
  - .planning/phases/01-foundation-semantics-contract-eager-core/01-02-SUMMARY.md
  - .planning/phases/01-foundation-semantics-contract-eager-core/01-03-PLAN.md
  - .planning/phases/01-foundation-semantics-contract-eager-core/01-03-SUMMARY.md
  - .planning/phases/01-foundation-semantics-contract-eager-core/01-04-PLAN.md
  - .planning/phases/01-foundation-semantics-contract-eager-core/01-04-SUMMARY.md
  - .planning/phases/01-foundation-semantics-contract-eager-core/01-05-PLAN.md
  - .planning/phases/01-foundation-semantics-contract-eager-core/01-05-SUMMARY.md
  - LICENSE
  - README.md
  - blood-lint.json
  - docs/contract.md
  - docs/operators.md
  - package.blood
  - package.lock
  - src/edge_tests.blood
  - src/lib.blood
  - src/pipeline_tests.blood
  - src/skeleton_tests.blood
  - src/source_tests.blood
  - src/terminal_tests.blood
  - workspace.blood
covered_digest: "v4:sha256:d1c2d6e97bdfc458ba910f8df8d7640e5a2f97fdb424f8ba8952fb05f0330f94"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: passed
  previous_score: 29/29
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 1: Foundation, Semantics Contract & Eager Core Verification Report

**Phase Goal:** A Blood 0.0.23 developer can install the `linq` package and run an eager `Seq<T>` pipeline over any native Blood source, with a frozen naming/semantics contract and clean check/test/lint gates.
**Verified:** 2026-12-27T03:36:12Z
**Status:** passed
**Re-verification:** Yes — post-release refresh on current HEAD (Blood 0.0.24) after intentional later-phase evolution. Not a gap-closure round; previous report had no `gaps:` section. The body of the prior report carried an initial `human_needed` narrative whose 13 items were then resolved by `01-UAT.md` (13/13 pass, commit `6e70b0c`) and commit `25a0cf2` marked the committed frontmatter `passed`.

## Superseding Later-Phase Evolution

The original Phase 1 snapshot (Blood 0.0.23, single root package) was intentionally evolved by Phases 2–7. These changes supersede stale literal details; the original phase goal, 15 Phase 1 requirements, and 24 PLAN must-haves are verified against current HEAD with these adaptations:

| Stale Phase-1 literal | Current HEAD (intentional supersession) | Evidence |
|---|---|---|
| `toolchain: "0.0.23"` in `package.blood`; goal says "Blood 0.0.23 developer" | Blood **0.0.24** pinned at root `workspace.blood` (`members: [".", "examples"]`, `toolchain: "0.0.24"`); `package.blood` no longer carries `toolchain` | `workspace.blood:1-4`; commit `da4a5e0` (`chore: upgrade toolchain to Blood 0.0.24 and refresh lock`); `blood --version` → `blood 0.0.24`; `PROJECT.md` Constraints |
| `package.blood` `caps` ceiling `[.Clock, .Fs, .Stdio, .Net, .Random]` | `caps` ceiling removed in Phase 6 so consumers request only `Dep { ..., caps: [.Clock] }` + `Grant { via: ["linq", "sql"], caps: [.Clock] }` | `package.blood:1-20`; commit `a9ee4f8` (`simplify package caps`, `package.blood -1 line`); `README.md:44-62`; `docs/contract.md:1228` |
| Phase 1 doc skeleton (`docs/operators.md` 104 lines, `docs/contract.md` 179 lines, `README.md` 62 lines, no `///` docs) | Phase 7 enriched docs cover all four forms (`docs/operators.md` 819 lines, `docs/contract.md` 1258 lines, `README.md` 505 lines), every `pub` item carries `///` docs, doc-audit gate added; Phase 1 contract sections and naming rules intact | `docs/contract.md:1-388`; `docs/operators.md:1-62,549-647,769-819`; `README.md:1-110,405-430`; commits `927e695`, `cfa55ea`, `0ddf7c3` |
| Benchmarks in the library package | Moved to the `examples` workspace member (`examples/src/bench.blood`) so fresh consumers pass `blood check`; no `main()`/`entry` added to the library package | Commit `dda946d`; `examples/package.blood`; `.planning/phases/07-quality-gates-docs-publish-readiness/07-RELEASE-EVIDENCE.md:31-57`; no `fn main` in `src/` |
| `linq.Error` had only `DuplicateKey` | Phase 2 added `MultipleMatches` for `single*` (anticipated by D-11) — additive, documented | `src/lib.blood:4-12`; `docs/contract.md:266-294` |
| `where`/`select`/`aggregate`/`each` infallible | Phase 2 added implicit `fails E` callback support; infallible callbacks still unify with no failure row, so all Phase 1 call sites/tests compile unchanged | `src/lib.blood:157,171,502,568`; `docs/contract.md:87-95`; all 34 Phase 1 tests pass |
| Prohibition 01-02/P3: later-phase APIs must be marked as roadmap/omitted | Phases 2–6 implemented those APIs; Phase 7 docs document them as available in v0.1.0 while still listing unimplemented/deferred items under **Explicit omissions** | `docs/operators.md:769-819`; `README.md:1-35`; prohibition table below |

## Goal Achievement

### Observable Truths

Rows 1–5 are the ROADMAP Phase 1 Success Criteria contract; rows 6–29 are the 24 PLAN frontmatter `must_haves.truths`. Original must-have wording is preserved; evidence notes where intentional later-phase evolution supersedes a stale literal.

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Fresh consumer can depend on `linq` built for Blood 0.0.23 (runtime dependency only `pkg/sql`; test-only `pkg/verify`, `pkg/sql.sqlite`, `pkg/sql.pg` with grants; no `main()` in the library package), and `blood check`, `blood test`, and `blood lint` pass with the lint config (including `unmarked_copy`). | ✓ VERIFIED | Adapted to Blood **0.0.24** (`workspace.blood:3`; commit `da4a5e0`). `package.blood:1-20`: `name: "linq"`, `version: "0.1.0"`, `src: "src"`, `deps` only `sql` (`caps: [.Clock]`), `test_deps` `verify`/`sql.sqlite`/`sql.pg`, four `Grant` rows, no `entry`, no `caps` ceiling (Phase 6 supersession); `package.lock` 9 verified deps (`sql` runtime; `verify`/`sql.pg`/`pg`/`pool`/`tls`/`tls.io` `test_only: true`; `sql.sqlite`/`bsqlite` only via `test_deps`); no `fn main` in `src/`; fresh Git consumer smoke in `07-RELEASE-EVIDENCE.md:122-169` (`blood pkg add ... --caps Clock`, `blood check` ok, 1 test pass); current gates: `blood check` → `ok: check`, `blood test` → 220 passed / `failed=0`, `blood test --release` → 220 passed / `failed=0`, `blood lint` → `ok: 0 lint findings`; `blood-lint.json:1-11` (`lexicon: true`, `allow: []`, Phase 3 affine list) |
| 2 | `linq.from(...)` and all seven constructors (`from_vec`, `from_slice`, `from_map`, `from_set`, `from_option`, `from_str`, `from_range`) accept their native Blood sources and return a `Seq<T>`. | ✓ VERIFIED | Per locked D-01/D-04 the entry is the `from_*` family (8 incl. `from_range_inclusive`), free + `Seq.from_*`: `src/lib.blood:23-95` and `:100-151`; `src/source_tests.blood` 9 passing tests incl. `from_str yields unicode scalars`, ranges, empty sources, no Eq/Hash bounds; `src/edge_tests.blood#constructor ownership and order table` passes |
| 3 | A `Seq<T>` pipeline of `where`, `filter_map`, `select`, `index`, and `take`/`skip` produces the expected elements in documented order, and `any`/`all` short-circuit. | ✓ VERIFIED | `src/lib.blood:157-287` (`where`/`select` now `fails E` per Phase 2, infallible callers unify; `filter_map`/`index`/`take`/`skip`; `any`/`any_where`/`all_where` short-circuit; per D-15/D-16 no predicate-less `all()`); `src/pipeline_tests.blood` 6 passing tests incl. `take and skip edges` and non-Copy `str`; `src/terminal_tests.blood#any any_where all_where short circuit` asserts captured counters 1 and 2; all pass |
| 4 | Element access and scalar terminals behave per the contract: `first*`/`last*` fail `std.NotFound` on empty, `find`/`find_map`/`position` return `Option`, `min`/`max`/`min_by`/`max_by`/`aggregate`/`count` follow documented empty/ties rules, and `to_vec`/`to_map`/`to_set`/`to_lookup`/`each` materialize results. | ✓ VERIFIED | `src/lib.blood:292-572`; `src/terminal_tests.blood` 12 passing tests (first*/last*, find/find_map/position, min/max, min_by/max_by ties, aggregate left fold, to_map duplicate-before-value, to_set/to_lookup, each); `src/edge_tests.blood#empty sequence matrix` asserts every empty rule incl. `try ... is_err()` for `first`/`last`; `min max min_by max_by skip NaN` covers NaN both orders and all-NaN; all pass |
| 5 | The naming and semantic contract is documented in the repo: canonical `snake_case` operator vocabulary (one canonical operator per operation, `filter_map` the only addition), the C# mapping table frame, and rules for empty sequences, ties, errors, overflow/NaN, ordering, and ownership/move conventions. | ✓ VERIFIED | `docs/operators.md:15-62` canonical vocabulary (8 constructors; pipeline operators; 32 terminals incl. all Phase 1 ones), `:549-587` naming rules (one canonical operator, `_where` suffix, `filter_map` only addition, no aliases/`all()`/`from(...)`/`last_or_default`), `:589-647` C# mapping table (header line 598 `C# System.Linq \| linq (Blood 0.0.24) \| Notes` — 0.0.24 supersedes 0.0.23), `:769-819` explicit omissions; `docs/contract.md:15-388` Ownership (consuming `Seq`, constructor table, callback table, D-14 refinement), Empty sequences, Ties/ordering/NaN, NaN-key limitation, Ordering guarantees, Errors, Overflow/numeric policy, Untrusted keys, Constructors move/clone; docs extended by Phase 7 to all four forms; prose review pass recorded in `01-UAT.md` test 1 |
| 6 | `package.blood` declares `name: linq`, version 0.1.0, `src: src`, `toolchain: 0.0.23`, a non-empty caps ceiling `[.Clock, .Fs, .Stdio, .Net, .Random]`, runtime dep only `sql`, test-only deps `verify`/`sql.sqlite`/`sql.pg` with the four `Grant` rows, and no entry point in the library package (PKG-01). | ✓ VERIFIED | Literal `toolchain: 0.0.23` and caps ceiling are superseded: `controls` pin now `workspace.blood:3` (`"0.0.24"`, commit `da4a5e0`), caps ceiling removed in Phase 6 (`a9ee4f8`) for consumer `Dep { caps: [.Clock] }` + `Grant { via: ["linq","sql"] }`. Remaining contract holds verbatim: `package.blood:2-20` name/version/src, runtime dep only `sql`, test_deps `verify`/`sql.sqlite`/`sql.pg`, four `Grant` rows, no `entry`; no `fn main` in `src/`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; `blood check` ok |
| 7 | `blood pkg lock --offline` prints `pkg: 9 verified dependencies`; `blood check` prints `ok: check`; `blood test` reports `failed=0`; `blood lint` prints `ok: 0 lint findings` (PKG-01, PKG-02). | ✓ VERIFIED | Commands run at current HEAD: `blood pkg lock --offline` → `pkg: 9 verified dependencies` (exit 0); `blood check` → `ok: check`; `blood test` → `ok listed=0 picked=220 executed=86 passed=220 failed=0 skipped=0 refused=0 cached=134`; `blood test --release` → `ok listed=0 picked=220 executed=220 passed=220 failed=0 skipped=0 refused=0`; `blood lint` → `ok: 0 lint findings`; `git status --short` clean before/after |
| 8 | All eight constructors exist as `linq.from_*` free functions and `Seq.from_*` companions: `from_vec` (move), `from_slice` (clone, `T: std.Clone`), `from_map` (`into_entries` order), `from_set` (move Set + `Set.items` clone), `from_option` (move), `from_str` (Unicode scalars), `from_range` and `from_range_inclusive` (`u64`) (EAGER-01, D-01..D-05). | ✓ VERIFIED | `src/lib.blood:23-95` (all 8 free functions) and `:100-151` (8 `Seq.from_*` delegates); ownership matches signatures (`from_vec` moves Vec; `from_slice<T: std.Clone>` clones; `from_map<K,V>(move Map)` via `into_entries()`; `from_set<T: std.Clone>(move Set)` via `s.items()`; `from_option` moves payload; `from_str` iterates `s.chars()`; `from_range`/`from_range_inclusive` yield `u64`); `src/source_tests.blood` 9 tests + `src/edge_tests.blood#constructor ownership and order table`; `from_map`/`from_set` no Eq/Hash bound test passes |
| 9 | A minimal eager pipeline `from_vec -> where -> select -> to_vec` yields `[30, 40]` from `[1, 2, 3, 4]` and consumes the `Seq` without cloning (D-06, D-07, D-08). | ✓ VERIFIED | `src/skeleton_tests.blood:3-13` asserts exact `[30, 40]` and `Error.DuplicateKey` path; pipeline signatures take `move s: Seq<T>` (`src/lib.blood:157,171,512`), loops move `s.items`, no `.clone()` in operators, `to_vec` returns `s.items`; test passes |
| 10 | `from_str("a😀б")` yields 3 elements while `str.len()` is 7 bytes; `from_map` preserves Map insertion order; `from_set` dedupes duplicates; empty inputs construct empty `Seq` values (D-02, D-03, D-05). | ✓ VERIFIED | `src/source_tests.blood#from_str yields unicode scalars` (7 bytes, 3 chars, `["a", "😀", "б"]`), `#from_map preserves entry order` (`[2, 1]`), `#from_set yields unique items` (len 2, order `[3, 1]`), `#empty sources construct empty seqs` (8 empty sources len 0); `src/edge_tests.blood#from_str chars filter and convert` (`[97, 128512, 1073]`); all pass |
| 11 | `docs/operators.md` documents the frozen canonical snake_case vocabulary (8 constructors, 6 pipeline operators, all Phase 1 terminals), the naming rules (one canonical operator per operation, `_where` predicate suffix, `filter_map` the only documented addition, no aliases) and the explicit absences `all()`, `from(...)`, both-move `to_map` (PKG-03, D-01, D-14, D-15, D-16). | ✓ VERIFIED | Vocabulary grew in Phase 2 (now 8 constructors, 26+2+1 pipeline/ordering/grouping, 32 terminals) but contains all Phase 1 names and preserves the rules: `docs/operators.md:15-62`; naming rules `:549-587` (one canonical `snake_case` operator, `_where` suffix, `filter_map` the only addition, no `filter`/`map`/`fold`/`reduce`/`all()`/`first_or`/`map_ref`/`from(...)`/`*_cloned`, no `last_or_default`, no single `from(...)`, both-move `to_map` omission); `docs/operators.md:769-819` explicit omissions incl. `all()`, `from(...)`, both-move `to_map`; public surface `src/lib.blood` has no aliases |
| 12 | `docs/operators.md` contains the C# System.Linq mapping table frame with columns `C# System.Linq \| linq (Blood 0.0.23) \| Notes`, the core operator rows, and explicit omissions `Cast`, `OfType`, `LongCount`, `AsEnumerable`/`AsQueryable`, `ToArray`, `System.Index`/`Range` (PKG-03). | ✓ VERIFIED | `docs/operators.md:589-647`: table header `\| C# System.Linq \| linq (Blood 0.0.24) \| Notes \|` (0.0.24 supersedes 0.0.23) with core rows (`Where`, `Select`, `Take`/`Skip`, `First*`/`Last*`, `Any`/`All`, `Count`, `Min`/`Max`, `MinBy`/`MaxBy`, `Aggregate`, `ToList`, `ToDictionary`, `ToHashSet`, `ToLookup`, `ForEach`, `Index`, etc.), extended in Phase 7 with Form L/Q/S mapping sections (`:648-768`); explicit omissions `docs/operators.md:769-819` cover `Cast`, `OfType`, `LongCount`, `AsEnumerable`, `AsQueryable`, `ToArray`, `System.Index`/`Range`, no-arg `DefaultIfEmpty()`, `all()`, `from(...)`, both-move `to_map` |
| 13 | `docs/contract.md` documents the semantic contract: ownership/move rules for the 8 constructors and every callback shape, empty-sequence rules, ties/ordering/NaN rules, errors (`linq.Error.DuplicateKey`, `std.NotFound`), overflow/numeric policy, and the untrusted-key limitation (PKG-04, D-05..D-14). | ✓ VERIFIED | `docs/contract.md` headings: `## Ownership` `:15`, `### Constructor ownership` `:34`, `### Callback ownership` `:59` (incl. D-14 key-borrow/value-move), `## Empty sequences` `:105`, `## Ties, ordering, and NaN` `:152` with `### NaN keys in hash collections` `:234`, `## Ordering guarantees` `:247`, `## Errors` `:266` (`Error.DuplicateKey` + Phase 2 `MultipleMatches`, `std.NotFound`), `## Overflow and numeric policy` `:295`, `## Untrusted keys` `:335`, `## Constructors: move or clone` `:373`; extended by Phases 3–6 for Forms L/Q/S; revision `79f0f84` bounds preserved |
| 14 | `README.md` documents the consumer `Dep { name: "linq", caps: [.Clock] }`, the test-only unaudited crypto/TLS caveat for `sql.pg`, the verified quick eager example, and links to `docs/contract.md` and `docs/operators.md`; `LICENSE` contains the MIT License text (PKG-01). | ✓ VERIFIED | `README.md:44-62`: Blood 0.0.24 install command, required grant `Grant { via: ["linq", "sql"], caps: [.Clock] }`, complete `.Git` `Dep { name: "linq", source: ..., caps: [.Clock] }` (Phase 7 form supersedes skeleton literal; caps still `[.Clock]`), caps-ceiling omission rationale; `README.md:97-100` sql.pg/pg/tls/tls.io test-only + unaudited crypto/TLS caveat; `README.md:102-110` quick eager example `linq.from_vec(...).where{...}.select{...}.count()`; links `README.md:412` → `docs/operators.md`, `:418` → `docs/contract.md`; `LICENSE:1-21` MIT License `Copyright (c) 2026 Dzmitry Sukhau` |
| 15 | `where` filters with a read-borrow predicate `T -> bool`, preserves encounter order, skips non-matching elements and supports capturing locals (EAGER-02, D-06, D-07). | ✓ VERIFIED | `src/lib.blood:157-165`: signature `keep: T -> bool fails E` (Phase 2 fallible upgrade; infallible closure still unifies), moves items, pushes only `if keep(x)?`; `src/pipeline_tests.blood#where preserves order and captures` asserts `[5, 4, 2, 3]`; `#pipeline operators work on non copy str`; `src/edge_tests.blood#from_str chars filter and convert`; pass |
| 16 | `filter_map` takes `(move T) -> Option<U>`, keeps only `.Some` values in encounter order, drops `.None`, and works for non-Copy elements (`str`) and capturing closures (EAGER-03, D-07). | ✓ VERIFIED | `src/lib.blood:182-190`: signature `f: (move T) -> Option<U>`, pushes only `.Some(v)`; tests `filter_map keeps Some order`, `pipeline operators work on non copy str`, `callbacks capture locals and non copy elements flow`; pass |
| 17 | `select` projects with `(move T) -> U` without cloning and supports capturing locals (EAGER-04). | ✓ VERIFIED | `src/lib.blood:171-177`: signature `f: (move T) -> U fails E`, loop `out.push(f(x)?)`, no `Clone` bound; tests `select projects owned items` (incl. captured `bias`), `callbacks capture locals...`, non-Copy `str`; pass |
| 18 | `index` yields `(u64, T)` pairs with 0-based positions in encounter order (EAGER-05). | ✓ VERIFIED | `src/lib.blood:195-203`: `let i: u64 = 0`, push `(i, x)`, `i += 1`; test `index yields u64 positions` asserts `(0, 10)` and `(1, 20)`; empty matrix `index` count 0; pass |
| 19 | `take` and `skip` handle 0, len, greater-than-len, `std.u64.MAX`, empty input and `skip.take` / `take.skip` compositions without underflow or wrap (EAGER-21, D-12). | ✓ VERIFIED | `src/lib.blood:208-231`: `take` compares `out.len() < n`, `skip` compares `i >= n` (no subtraction); `src/pipeline_tests.blood#take and skip edges` covers 0, 1, len, beyond, `std.u64.MAX`, skip 0/1/len/beyond/max, `skip(1).take(2)`, `take(3).skip(1)`, empty input; empty matrix also checks counts; pass |
| 20 | `any()` short-circuits on the first element, `any_where(pred)` stops at the first match, `all_where(pred)` returns true vacuously on empty and stops at the first false; no `all()` method exists; `count()`/`count_where(pred)` return `u64` (EAGER-24, EAGER-31, D-09, D-15, D-16). | ✓ VERIFIED | `src/lib.blood:236-287` uses `for ... else { break ... }`; `src/terminal_tests.blood#any any_where all_where short circuit` asserts empty rules and counters `calls == 1`, `calls2 == 2`; `#count and count_where` asserts `3`, `0`, `2`, `0`; `grep -E 'fn Seq\.all\(' src/lib.blood` absent; pass |
| 21 | `first` and `last` return the first/last owned element and fail `std.NotFound` on empty; `first_opt`/`last_opt` return `Option`; `first_or_default` requires `T: std.Default` and returns `T.default()` on empty; no `first_or` or `last_or_default` exists (EAGER-26, D-09, D-11). | ✓ VERIFIED | `src/lib.blood:292-340`: `first`/`last` declare `fails { std.NotFound }`; `first_or_default<T: std.Default>` calls `T.default()`; tests `first and first_opt`, `first_or_default`, `last and last_opt`, empty matrix `try...is_err()`; grep confirms no `first_or\b`/`last_or_default` in eager core; pass |
| 22 | `find`, `find_map` and `position` return `Option`: first match, first `Some` (`None` values skipped, `T` consumed), 0-based `u64` index; all return `None` on empty or no match (EAGER-29, D-07, D-09). | ✓ VERIFIED | `src/lib.blood:346-381`: `find` read-borrow predicate, `find_map` `(move T) -> Option<U>`, `position` increments `u64` counter; `src/terminal_tests.blood#find find_map position` covers match/none/empty, `find_map` skipping `None`, 0-based `position`; empty matrix; pass |
| 23 | `min` and `max` return `Option<T>` (`None` on empty, no `fails`) and follow `std.num.min`/`std.num.max`: equal keeps the first argument, NaN loses to the ordered operand, two NaNs stay NaN (EAGER-31, D-09, D-12). | ✓ VERIFIED | `src/lib.blood:383-411` delegates to `std.num.min(best, x)`/`std.num.max(best, x)`, `Option<T>` return, no `fails`; tests `min max basic and empty`, `src/edge_tests.blood#min max min_by max_by skip NaN` (NaN first/second/all-NaN, ordered-before-NaN symmetry); pass |
| 24 | `min_by` and `max_by` return `Option<T>` with a borrowing key selector `T -> K`; equal keys keep the first encountered element (replace only on a strictly better key); unordered NaN keys lose to ordered keys and an all-unordered input keeps the first element (EAGER-31, D-07, D-10, D-12). | ✓ VERIFIED | `src/lib.blood:416-493`: `key_better_min`/`key_better_max` use `std.Ord.unordered` + `std.Ord.cmp` and replace only on `.Less`/`.Greater`; signatures take `key: T -> K`; tests `min_by max_by ties pick first` (min tie id 2, max tie id 1, empty None) and `skip NaN` (NaN key loses both orders, all-NaN keeps first); pass |
| 25 | `aggregate(init, f)` is a left fold in encounter order with `f: (move A, move T) -> A`; empty input returns `init` (EAGER-31, D-13). | ✓ VERIFIED | `src/lib.blood:502-508`: `let acc = move init`; loops `acc = f(acc, x)?` (Phase 2 fallible upgrade, infallible callback unifies); test `aggregate left fold and empty seed` (`10i64` with `acc - x` over `[1,2,3]` → `4`; empty `7u64` → `7`); empty matrix; pass |
| 26 | `to_map(move s, key: T -> K, val: (move T) -> V)` fails `{ linq.Error }`; a duplicate key raises `linq.Error.DuplicateKey` before the value selector is evaluated; the key selector borrows and is evaluated first; key insertion order is preserved; empty input gives an empty `Map` (EAGER-33, D-11, D-14). | ✓ VERIFIED | `src/lib.blood:523-533`: computes `k = key(x)` first, `if out.contains(k) { fail Error.DuplicateKey }` before `out.insert(k, val(x))`; test `to_map and duplicate key error` asserts success via `?`, len 3, value at key 2 = 20, key order `[2, 1]`, duplicate `.Err(e) => e == Error.DuplicateKey`, captured `calls` stays `1`; empty matrix to_map len 0; pass |
| 27 | `to_vec` returns the internal `Vec<T>` by move with no copy; `to_set` collapses duplicates (`T: std.Eq + std.Hash`); `to_lookup` returns `Map<K, Vec<V>>` appending duplicate-key values in encounter order; `each` visits every element in order with `(move T) -> ()` and empty input performs zero calls (EAGER-33, D-07, D-08, D-14). | ✓ VERIFIED | `src/lib.blood:512-514` `to_vec` returns `s.items`; `:539-545` `to_set` `Set.new()` + `insert`; `:552-560` `to_lookup` `Map.push_entry(k, v)`; `:568-572` `each` loops `f(x)?` (Phase 2 fallible upgrade); tests `to_set and to_lookup`, `each visits in order`, `to_lookup key order and NaN key limitation`; pass |
| 28 | Edge coverage: NaN keys in `to_map` insert separately and lookup misses (documented std limitation, no runtime guard); `from_str(Char)` filter/conversion works; non-Copy `str` flows through `first`/`min`/`find`/`min_by`; the empty-sequence matrix matches `docs/contract.md` (D-02, D-12). | ✓ VERIFIED | `src/edge_tests.blood` unchanged since Phase 1 (6 tests): `min max min_by max_by skip NaN`, `callbacks capture locals and non copy elements flow` (str through `first`, `min`, `find`, `min_by`), `from_str chars filter and convert` (`Char(97)`, codes `[97, 128512, 1073]`), `to_lookup key order and NaN key limitation` (`m.len() == 3`, `lookup(nan).is_none()`), `empty sequence matrix`, `constructor ownership and order table`; all pass |
| 29 | Full phase gate: `blood check` prints `ok: check`, `blood test` and `blood test --release` report `failed=0`, `blood lint` prints `ok: 0 lint findings`, and `blood pkg lock --offline` still prints `pkg: 9 verified dependencies` (PKG-02). | ✓ VERIFIED | At current HEAD: `blood check` → `ok: check`; `blood test` → `picked=220 passed=220 failed=0`; `blood test --release` → `picked=220 passed=220 failed=0` (34 Phase 1 tests still active and passing); `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; all exit 0; `git status --short` clean |

**Score:** 29/29 truths verified (5 roadmap SC + 24 plan truths; 0 present, behavior-unverified)

### Deferred Items

None — no failed truth was deferred. Stale Phase-1 literals (`0.0.23`, caps ceiling, doc skeleton) are intentionally superseded by later-phase evolution recorded above, not outstanding gaps.

### Advisory (New Scope, Unevidenced)

None — no new-scope blockers or unevidenced findings.

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `package.blood` | linq manifest: name/version/src, runtime dep only sql, test-only deps + grants, no entry; toolchain/caps ceiling per current project | ✓ EXISTS + SUBSTANTIVE | 20 lines (`:1-20`): `name: "linq"`, `version: "0.1.0"`, `src: "src"`, `deps` only `sql` (`source: .Blood, caps: [.Clock]`), `test_deps` `verify`/`sql.sqlite`/`sql.pg`, four `Grant` rows, no `entry`; toolchain now in `workspace.blood`, caps ceiling intentionally omitted (Phase 6) |
| `workspace.blood` | root workspace pinning current toolchain | ✓ EXISTS + SUBSTANTIVE | 4 lines (`:1-4`): `Workspace { members: [".", "examples"], toolchain: "0.0.24" }` (new home of toolchain pin after `da4a5e0`) |
| `package.lock` | generated lockfile with 9 verified dependencies | ✓ EXISTS + SUBSTANTIVE | 97 lines; 9 `LockedDep` entries: `sql` runtime; `verify`/`sql.pg`/`pg`/`pool`/`tls`/`tls.io` `test_only: true`; `sql.sqlite`/`bsqlite` only via manifest `test_deps`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`, unchanged by re-run |
| `blood-lint.json` | lint config with lexicon and empty allow list | ✓ EXISTS + SUBSTANTIVE | 11 lines: `{"lexicon": true, "allow": [], "affine": [<25 linq.iter adapter types>]}` (affine list added Phase 3); `blood lint` → `ok: 0 lint findings` |
| `src/lib.blood` | namespace linq: Error, opaque Seq, 8 constructors, pipeline ops, terminals, materializers | ✓ EXISTS + SUBSTANTIVE | 572 lines; `namespace linq`; `pub enum Error { DuplicateKey, MultipleMatches }`; `pub struct Seq<T> { priv items: Vec<T> }`; 8 free constructors + 8 `Seq.from_*`; 6 pipeline methods; 23 terminals/materializers; every `pub` item has `///` docs; no `TBD/FIXME/XXX/TODO`; no `main`; Phase 1 surface + Phase 2 `fails E` upgrade intact |
| `src/skeleton_tests.blood` | walking-skeleton end-to-end pipeline test | ✓ EXISTS + SUBSTANTIVE | 14 lines; `walking skeleton eager pipeline` asserts `[30, 40]` and `to_map` duplicate `.Err(e) => e == Error.DuplicateKey`; passes (unchanged since Phase 1) |
| `src/source_tests.blood` | EAGER-01 constructor tests + shared private fixtures | ✓ EXISTS + SUBSTANTIVE | 130 lines; `priv struct Entry`, `priv struct FKey`, `priv fn sorted_u64`, `priv fn char_texts`, `priv struct BareKey`; 9 tests covering 8 constructors, map order, set dedup/order, Option, Unicode scalars, ranges incl. `u64.MAX`, empty sources, no Eq/Hash bounds; all pass |
| `src/pipeline_tests.blood` | EAGER-02/03/04/05/21 pipeline tests | ✓ EXISTS + SUBSTANTIVE | 64 lines; 6 tests covering `where` capture/order, `filter_map`, `select`, `index`, `take`/`skip` boundary matrix, non-Copy `str`; all pass |
| `src/terminal_tests.blood` | EAGER-24/31/26/29/33 terminal tests | ✓ EXISTS + SUBSTANTIVE | 180 lines; 12 tests covering short-circuit call counters, count/count_where, first*/last*, find/find_map/position, min/max/ties, aggregate, to_map duplicate-before-value (`calls==1`) & key order, to_set, to_lookup, each; all pass |
| `src/edge_tests.blood` | NaN/tie, callback capture/non-Copy, Char, NaN-key limitation, empty matrix, ownership tests | ✓ EXISTS + SUBSTANTIVE | 191 lines; 6 tests incl. NaN both orders/all-NaN, non-Copy str flow, `[97, 128512, 1073]` scalar codes, NaN map len 3 + lookup None, full empty matrix, ownership/order table; all pass |
| `docs/contract.md` | PKG-04 semantic contract (extended by later phases) | ✓ EXISTS + SUBSTANTIVE | 1258 lines; required headings present at `:15` Ownership, `:34` Constructor ownership, `:59` Callback ownership, `:105` Empty sequences, `:152` Ties/ordering/NaN, `:234` NaN keys, `:247` Ordering guarantees, `:266` Errors, `:295` Overflow/numeric, `:335` Untrusted keys, `:373` Constructors move/clone; forms L/Q/S sections appended (`:389` onward); `DuplicateKey`, `MultipleMatches`, `std.NotFound`, `std.Overflow`, `std.Default`, `std.Ord.unordered`, `std.Ord.cmp`, `std.num.min`, `std.num.max`, `std.SecureMap`, `@overflow(wrap)` present |
| `docs/operators.md` | PKG-03 naming contract + C# mapping (extended by later phases) | ✓ EXISTS + SUBSTANTIVE | 819 lines; canonical vocabulary `:15-62` (8 constructors, pipeline/ordering/grouping, 32 terminals, free generators, Num, fallible, slice), naming rules `:549-587`, C# mapping `:589-647` (header `linq (Blood 0.0.24)`; Forms L/Q/S mappings `:648-768`), explicit omissions `:769-819`; links `docs/contract.md` at `:13,55,125,587` |
| `README.md` | package install/Dep+Grant, caveat, quick example, doc links (extended by Phase 7) | ✓ EXISTS + SUBSTANTIVE | 505 lines; Blood 0.0.24 install `:40-62`; `Grant { via: ["linq", "sql"], caps: [.Clock] }` `:51,62`; `.Git` `Dep { name: "linq", ..., caps: [.Clock] }` `:61`; `sql.pg`/`pg`/`tls`/`tls.io` test-only unaudited caveat `:97-100`; quick eager example `:102-110`; links `docs/operators.md` `:412`, `docs/contract.md` `:418` |
| `LICENSE` | MIT license text | ✓ EXISTS + SUBSTANTIVE | 21 lines; `MIT License`, `Copyright (c) 2026 Dzmitry Sukhau`, full permission/condition/disclaimer text |

**Artifacts:** 14/14 verified (13 plan-declared artifacts + `workspace.blood`; `verify.artifacts` 19/19 plan-declared entries pass, exit 0)

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `package.blood` | `package.lock` | `blood pkg lock --offline` generates lock from manifest | ✓ WIRED | `verify.key-links` verified (`Pattern found in target`, pattern `Lock \{`); re-run prints `pkg: 9 verified dependencies`, lock unchanged |
| `src/skeleton_tests.blood` | `src/lib.blood` | `from_vec -> where -> select -> to_vec` public pipeline | ✓ WIRED | `verify.key-links` verified; `src/skeleton_tests.blood:4-7` calls public pipeline; test passes `[30, 40]` |
| `src/source_tests.blood` | `src/lib.blood` | constructor calls `from_*` and `Seq.from_*` | ✓ WIRED | `verify.key-links` verified; tests call all 8 free constructors and `Seq.from_*`; 9 tests pass |
| `README.md` | `docs/contract.md` | markdown link to semantic contract | ✓ WIRED | `verify.key-links` verified (`docs/contract\.md`); `README.md:418` (also `:191,234`); target exists |
| `README.md` | `docs/operators.md` | markdown link to naming contract / C# mapping | ✓ WIRED | `verify.key-links` verified (`docs/operators\.md`); `README.md:412`; target exists |
| `docs/operators.md` | `docs/contract.md` | mapping notes and naming rules cite semantic contract | ✓ WIRED | `verify.key-links` verified (`contract\.md`); `docs/operators.md:13,55,125,587`; target exists |
| `src/pipeline_tests.blood` | `src/lib.blood` | chained `where`/`filter_map`/`select`/`index`/`take`/`skip` calls → `to_vec` | ✓ WIRED | `verify.key-links` verified; tests call chains on `Seq<T>` and assert outputs; 6 tests pass |
| `src/terminal_tests.blood` | `src/lib.blood` | `any_where`/`all_where`/`count_where` calls with capturing predicates | ✓ WIRED | `verify.key-links` verified; tests exercise short-circuit counters and terminal signatures; pass |
| `src/terminal_tests.blood` | `src/lib.blood` | `first`/`last`/`find`/`find_map`/`position`/`min`/`max`/`min_by`/`max_by`/`aggregate` calls | ✓ WIRED | `verify.key-links` verified; 12 terminal tests call these methods; pass |
| `src/edge_tests.blood` | `src/lib.blood` | `std.f64.NAN` min/max/min_by/max_by edge assertions | ✓ WIRED | `verify.key-links` verified; edge test covers NaN first/second/all-NaN; pass |
| `src/terminal_tests.blood` | `src/lib.blood` | `to_map`/`to_set`/`to_lookup`/`each` materializer calls | ✓ WIRED | `verify.key-links` verified; materializer tests assert map/set/lookup/order/duplicate behavior; pass |
| `src/edge_tests.blood` | `src/lib.blood` | NaN-key `to_map`, `Char` from_str, empty-sequence matrix | ✓ WIRED | `verify.key-links` verified; edge tests exercise `to_lookup(`, `from_str(`, NaN-key limitation, empty matrix; pass |

**Wiring:** 12/12 key links verified (`verify.key-links` exit 0 on all 5 plans)

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| `src/lib.blood` constructors (`from_*` / `Seq.from_*`) | `Seq.items: Vec<T>` | caller-provided `Vec`/slice/Map/Set/Option/str/Range/InclusiveRange (`:23-95,100-151`) | Yes — moves/clones/iterates real source elements; no static/hardcoded returns | ✓ FLOWING |
| `src/lib.blood` pipeline operators (`where`, `select`, `filter_map`, `index`, `take`, `skip`) | output `Seq.items` | `move s.items` loop pushing matching/moved/consumed items (`:157-231`) | Yes — every output element originates from the receiver; no mock/static fallback | ✓ FLOWING |
| `src/lib.blood` terminals (`any*`/`all_where`/`count*`/`first*`/`last*`/`find*`/`position`/`min*`/`max*`/`aggregate`/`each`) | scalar/`Option<T>`/`A` result | `move s.items` loops over real elements (`:236-508,568-572`) | Yes — computed from sequence contents; empty rules are documented identities, not static fallbacks | ✓ FLOWING |
| `src/lib.blood` materializers (`to_vec`, `to_map`, `to_set`, `to_lookup`, `each`) | `Vec<T>`/`Map`/`Set`/callback | `s.items` moved, `Set.insert`, `Map.insert`, `Map.push_entry`, callback invocation (`:512-572`) | Yes — inserts/returns actual elements; empty containers only for empty input | ✓ FLOWING |

No rendered UI/data view in this pure in-memory library; tracing source → operator → terminal finds no static return, hardcoded literal, or mock output.

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Type/ownership/effect check | `blood check` | `ok: check`, exit 0 | ✓ PASS |
| Declared test count | `blood test --list` | `ok listed=220 picked=220 ...`; 220 test entries incl. all 34 Phase 1 tests | ✓ PASS |
| Dev test suite | `blood test` | `ok listed=0 picked=220 executed=86 passed=220 failed=0 skipped=0 refused=0 cached=134`, exit 0 | ✓ PASS |
| Release test suite | `blood test --release` | `ok listed=0 picked=220 executed=220 passed=220 failed=0 skipped=0 refused=0`, exit 0 | ✓ PASS |
| Lint (incl. `unmarked_copy`) | `blood lint` | `ok: 0 lint findings`, exit 0 | ✓ PASS |
| Lock resolution | `blood pkg lock --offline` | `pkg: 9 verified dependencies`, exit 0; `package.lock` unchanged | ✓ PASS |
| Key-link verification | `gsd_run query verify.key-links` on 01-01..01-05 | 3/3, 3/3, 2/2, 2/2, 2/2 verified (12/12), exit 0 | ✓ PASS |
| Artifact verification | `gsd_run query verify.artifacts` on 01-01..01-05 | 6/6, 4/4, 3/3, 3/3, 3/3 passed (19/19), exit 0 | ✓ PASS |
| Gate hygiene | `git status --short` before/after | clean (no repo mutations from checks) | ✓ PASS |

### Probe Execution

N/A — no phase-declared probes, no `scripts/*/tests/probe-*.sh` or `probe-*.sh` files exist, and plan verification blocks declare only command/grep checks. Phase 1 is a pure in-memory Blood library (no migration/tooling probe surface). `scripts/doc_audit.py` is a Phase 7 doc gate, not a Phase 1 probe.

### Requirements Coverage

| Requirement | Source Plan(s) | Description | Status | Evidence |
|-------------|----------------|-------------|--------|----------|
| `PKG-01` | 01-01, 01-02 | `linq` package (name/namespace/MIT/toolchain); runtime dep only `pkg/sql`; test-only `pkg/verify`, `pkg/sql.sqlite`, `pkg/sql.pg` (+ grants); no `main()` | ✓ SATISFIED | `package.blood:1-20`; `workspace.blood:1-4` pins 0.0.24 (supersedes 0.0.23); `package.lock` 9 verified deps; `src/lib.blood:2` `namespace linq`; `LICENSE:1-21` MIT; no `fn main` in `src/`; `blood check/test/lint` pass; fresh consumer smoke `07-RELEASE-EVIDENCE.md:122-169` |
| `PKG-02` | 01-01, 01-05 | Library passes `blood check`, `blood test`, `blood lint` with lint config configured (incl. `unmarked_copy`) | ✓ SATISFIED | `blood-lint.json:1-11` `lexicon: true`, `allow: []`; `blood check` → `ok: check`; `blood test` dev + `--release` → 220 passed, `failed=0`; `blood lint` → `ok: 0 lint findings` |
| `PKG-03` | 01-02 | Unified snake_case naming per System.Linq, one canonical operator per operation (no map/filter duplicates), `filter_map` the only documented addition | ✓ SATISFIED | `docs/operators.md:15-62,549-587,769-819` canonical vocabulary/rules; `src/lib.blood` public surface matches no aliases (`filter`/`map`/`fold`/`reduce`/`all()`/`first_or`/`map_ref`/`*_cloned` absent); `filter_map` documented as only addition |
| `PKG-04` | 01-02 | Documented semantic contract: empty sequences, ties, errors, overflow/NaN, order, ownership/move conventions | ✓ SATISFIED | `docs/contract.md:15-388` all required sections present and synced with implementation; extended by later phases; verified by tests |
| `EAGER-01` | 01-01, 01-05 | `linq.from(...)` / constructors accept `Vec<T>`, `[T]`, `Map<K,V>`, `Set<T>`, `Option<T>`, `str`, `Range` and return `Seq<T>` | ✓ SATISFIED | Per locked D-01/D-04, entry is `from_*` family (8 incl. `from_range_inclusive`), free + `Seq.from_*` (`src/lib.blood:23-95,100-151`); `src/source_tests.blood` 9 tests; `src/edge_tests.blood#constructor ownership and order table`; pass |
| `EAGER-02` | 01-01, 01-03 | `where` filters by predicate preserving order | ✓ SATISFIED | `src/lib.blood:157-165` (read-borrow predicate, order preserved; Phase 2 `fails E` compatible); tests `where preserves order and captures`, skeleton pipeline; pass |
| `EAGER-03` | 01-03 | `filter_map` takes `T -> Option<U>` and keeps only `.Some` | ✓ SATISFIED | `src/lib.blood:182-190` (`(move T) -> Option<U>`, skips `.None` per D-07); tests `filter_map keeps Some order`, non-copy `str`, capture; pass |
| `EAGER-04` | 01-01, 01-03 | `select` projects `T -> U` | ✓ SATISFIED | `src/lib.blood:171-177`; tests `select projects owned items`, skeleton, capture; pass |
| `EAGER-05` | 01-03 | `index` gives pairs `(u64, T)` | ✓ SATISFIED | `src/lib.blood:195-203`; test `index yields u64 positions` (0-based), empty matrix; pass |
| `EAGER-21` | 01-03 | `take` and `skip` limit element count | ✓ SATISFIED | `src/lib.blood:208-231` comparison-only counts; test `take and skip edges` (0/len/>len/MAX/empty/compositions); pass |
| `EAGER-24` | 01-03 | `any` and `all` (with/without predicate) short-circuit | ✓ SATISFIED | Per locked D-15/D-16: `any()`/`any_where(pred)`/`all_where(pred)` (no predicate-less `all()`); `src/lib.blood:236-268` `for...else` break; test `any any_where all_where short circuit` counters (1, 2); pass |
| `EAGER-26` | 01-04 | `first`/`first_opt`/`first_or_default`, `last`/`last_opt`; empty `first`/`last` fail `std.NotFound` | ✓ SATISFIED | `src/lib.blood:292-340` `fails { std.NotFound }`; `first_or_default<T: std.Default>`; tests `first and first_opt`, `first_or_default`, `last and last_opt`, empty matrix `try...is_err()`; pass |
| `EAGER-29` | 01-04 | `find`, `find_map`, `position` return `Option` | ✓ SATISFIED | `src/lib.blood:346-381`; test `find find_map position` (match/none/empty, `find_map` skip None, 0-based position); pass |
| `EAGER-31` | 01-03, 01-04 | `min`, `max`, `min_by`, `max_by`, `aggregate`, `count` (→ `u64`, optional predicate) with defined empty/ties semantics | ✓ SATISFIED | `src/lib.blood:272-287` count/count_where → `u64`; `:383-508` min/max/min_by/max_by/aggregate (empty None/seed, first-wins ties, NaN-loses per `std.Ord`); tests `count and count_where`, `min max basic and empty`, `min_by max_by ties pick first`, `aggregate left fold and empty seed`, `src/edge_tests.blood` NaN edge tests; pass |
| `EAGER-33` | 01-01, 01-05 | `to_vec`, `to_map` (duplicate key error), `to_set`, `to_lookup`, `each` | ✓ SATISFIED | `src/lib.blood:512-572`; tests `to_map and duplicate key error` (DuplicateKey before value selector, calls==1), `to_set and to_lookup` (dedup, append order, key order), `each visits in order`, empty matrix, skeleton `to_vec`; pass |

**Coverage:** 15/15 Phase 1 requirements satisfied. Traceability check: the 15 Phase 1 requirement IDs in `.planning/REQUIREMENTS.md` equal the union of PLAN frontmatter `requirements` across 01-01..01-05 (15/15); **orphaned requirements: none**. `PKG-05`, `EAGER-06..20`, `EAGER-22..25`, `EAGER-27..28`, `EAGER-30`, `EAGER-32`, `EAGER-34..35` are mapped to later phases (Phases 2–6) and out of Phase 1 scope.

### Decision Coverage

All trackable CONTEXT.md decisions are honored by shipped artifacts (gate: `check.decision-coverage-verify` → `All trackable CONTEXT.md decisions are honored by shipped artifacts.`).

- `decision_coverage`: `{ "honored": 16, "total": 16, "not_honored": [] }`
- Locked decisions D-01..D-16 reviewed against current code:
  - D-01 no `linq.from(...)`, `from_*` family free + `Seq.from_*` companions (`src/lib.blood:23-151`); D-02 `from_str -> Seq<std.text.Char>` via `s.chars()` (`:67-73`); D-03 `from_map` via `into_entries()` preserving order (`:41-43`); D-04 `from_range`/`from_range_inclusive` only (`:78-95`); D-05 constructor move/clone ownership table matches signatures and `docs/contract.md:34-57,373-388`; D-06 consuming `move s: Seq<T>` receivers, no `*_cloned`; D-07 callback ownership (read-borrow predicates, moving select/filter_map/find_map/each/aggregate, borrowing `min_by`/`max_by` keys, Phase 2 fallible upgrade preserved); D-08 opaque `Seq` + owned terminals + `to_vec` move; D-09 empty sequence rules match all tests/`docs/contract.md:105-150`; D-10 first-wins ties in `min_by`/`max_by`; D-11 `linq.Error.DuplicateKey` unit enum (+ Phase 2 `MultipleMatches` as anticipated) + `to_map fails { Error }`; D-12 NaN/overflow delegated to `std` with documented NaN-key limitation and no `@overflow(wrap)`; D-13 `aggregate` left fold; D-14 key-borrow first / duplicate check before value selector / `Map.push_entry` append; D-15 `_where` suffix (`any_where`/`all_where`/`count_where`); D-16 no predicate-less `all()`.

### Prohibitions (Must-NOT, judgment-tier)

**12 judgment-tier prohibitions, 0 test-tier prohibitions.** All 12 were explicitly human-reviewed as **pass** in `01-UAT.md` tests 2–13 (13/13 pass, 2026-12-26, commit `6e70b0c`); current HEAD re-check remains compliant for every item, so no unresolved `unverified-prohibition` items remain.

| # | Plan/Item | Prohibition (MUST NOT) | Tier | Current HEAD check | Human resolution |
|---|-----------|-------------------------|------|--------------------|------------------|
| 1 | 01-01/P1 | put `sql.pg`, `pg`, `tls` or `tls.io` in runtime deps; add an executable entry point to the library package | judgment | COMPLIANT: `package.blood:6-8` runtime `deps` = only `sql`; `:9-13` test_deps `verify`/`sql.sqlite`/`sql.pg`; `package.lock` marks `sql.pg`/`pg`/`pool`/`tls`/`tls.io`/`verify` `test_only: true`; no `entry`; no `fn main` in `src/` (examples main lives in workspace member `examples/`, not library) | UAT #2 pass |
| 2 | 01-01/P2 | introduce `from(...)`, `map_ref`, `filter`/`map` aliases, or cloned variants in the eager core | judgment | COMPLIANT in eager core (`namespace linq` `Seq`): no `pub fn from(`, no `map_ref`, no `Seq.map`/`Seq.filter`, no `*_cloned`; only canonical `from_*`/`filter_map`/`where`/`select`; `linq.iter.from`/`linq.query.from` are later forms outside the eager core | UAT #3 pass |
| 3 | 01-02/P1 | introduce duplicate or alias operator names (`filter`, `map`, `fold`/`reduce`, `all()`, `first_or`, `map_ref`, `from(...)`, `*_cloned`); `filter_map` is the only documented addition | judgment | COMPLIANT: `docs/operators.md:564-583` freezes one canonical name per operation, `filter_map` only System.Linq addition, no aliases, no predicate-less `all()`, no single `from(...)`; `grep` finds none in eager source; later forms follow their documented naming rules | UAT #4 pass |
| 4 | 01-02/P2 | document an implicit default fallback for empty sequences (no-arg `DefaultIfEmpty()`, no `last_or_default`); `first_or_default` explicit `T: std.Default` only | judgment | COMPLIANT: `docs/contract.md:115,145-150` documents no implicit fallback/no `last_or_default`, explicit `T: std.Default`; `docs/operators.md:780,581-582` lists omission; `src/lib.blood:313` has `T: std.Default` bound only | UAT #5 pass |
| 5 | 01-02/P3 | document APIs not implemented in Phase 1 without marking them as later-phase roadmap items | judgment | COMPLIANT (scope evolved): APIs documented as available are now implemented in Phases 2–6 (v0.1.0); unimplemented/deferred surfaces remain under `docs/operators.md:769-819` **Explicit omissions** (e.g., `order_by_with`, SQLX items, lazy `single*`, no-arg `DefaultIfEmpty()`) | UAT #6 pass |
| 6 | 01-03/P1 | add an `all()` method or alias names (`filter`, `map`) to `Seq<T>`; predicate variants stay `_where`-suffixed | judgment | COMPLIANT: `grep -E 'fn Seq\.all\(' src/lib.blood` absent; no `Seq.filter`/`Seq.map`; predicate variants are `any_where`/`all_where`/`count_where` (`src/lib.blood:247,260,279`) | UAT #7 pass |
| 7 | 01-03/P2 | require `T: Clone` on pipeline operators (`where`, `filter_map`, `select`, `index`, `take`, `skip`); elements move without cloning | judgment | COMPLIANT: signatures `src/lib.blood:157,171,182,195,208,221` carry no `Clone` bound; loops move `s.items`; non-Copy `str` pipeline test passes | UAT #8 pass |
| 8 | 01-04/P1 | replace `std.NotFound` with a linq-specific error for empty `first`/`last`; add implicit default fallbacks (`first_or`, `last_or_default`) | judgment | COMPLIANT: `first`/`last` declare `fails { std.NotFound }` and raise it (`src/lib.blood:292-297,323-329`); no `first_or`/`last_or_default` in eager core; `first_or_default<T: std.Default>` only (`:313`) | UAT #9 pass |
| 9 | 01-04/P2 | implement `min`/`max`/`min_by`/`max_by` with raw `<`/`>` comparison or custom NaN rejection changing `std.Ord` semantics | judgment | COMPLIANT: `min`/`max` call `std.num.min`/`std.num.max` (`:391,406`); `min_by`/`max_by` use `key_better_min`/`key_better_max` with `std.Ord.unordered` + `std.Ord.cmp` (`:416-437`); no raw `<`/`>` ordering comparisons; NaN both-order tests pass | UAT #10 pass |
| 10 | 01-05/P1 | silently overwrite duplicate keys in `to_map` or swallow `DuplicateKey`; duplicate detection happens before value selector | judgment | COMPLIANT: `to_map` computes `k = key(x)`, checks `out.contains(k)`, `fail Error.DuplicateKey` before `val(x)` (`src/lib.blood:523-533`); test `to_map and duplicate key error` asserts error and counter `calls == 1` | UAT #11 pass |
| 11 | 01-05/P2 | add runtime NaN-key validation/coercion to hash materializers; document the `std.Map`/`Set` limitation instead | judgment | COMPLIANT: no NaN checks/coercion in `to_map`/`to_set`/`to_lookup` (`:523-560`); `docs/contract.md:234-245` documents `NaN != NaN`/lookup miss limitation; edge test asserts len 3 and `lookup(NaN)` None | UAT #12 pass |
| 12 | 01-05/P3 | require `T: Clone` for `to_vec`/`to_set`/`to_map`/`to_lookup`/`each` or copy the internal `Vec` in `to_vec` | judgment | COMPLIANT: signatures `:512,523,539,552,568` carry no `Clone` bound; `to_vec` returns `s.items` directly; no `.clone()` in materializers | UAT #13 pass |

**Prohibition summary:** 12 judgment-tier prohibitions, 0 test-tier prohibitions; 12/12 human-resolved pass in `01-UAT.md`, re-verified compliant at current HEAD; 0 unresolved flags.

### Test Quality Audit

| Test File | Linked Req | Active | Skipped | Circular | Assertion Level | Verdict |
|-----------|-----------|--------|---------|----------|-----------------|---------|
| `src/skeleton_tests.blood` | PKG-01, PKG-02, EAGER-02, EAGER-04, EAGER-33 | 1 | 0 | none | Value + error-path (`assert_eq` exact `[30,40]`; `.Err(e) => e == Error.DuplicateKey`) | PASS |
| `src/source_tests.blood` | EAGER-01 | 9 | 0 | none | Value (`assert_eq` exact vectors/bytes/keys/order; compile-time `BareKey` no Eq/Hash) | PASS |
| `src/pipeline_tests.blood` | EAGER-02, EAGER-03, EAGER-04, EAGER-05, EAGER-21 | 6 | 0 | none | Value + boundary matrix (`assert_eq` exact outputs; max/empty/compositions; non-Copy `str`) | PASS |
| `src/terminal_tests.blood` | EAGER-24, EAGER-26, EAGER-29, EAGER-31, EAGER-33 | 12 | 0 | none | Value + behavioral (short-circuit call counters 1/2; `try...is_err()`; duplicate `.Err` match + value-call counter) | PASS |
| `src/edge_tests.blood` | EAGER-01, EAGER-33, EAGER-31, D-02, D-12 | 6 | 0 | none | Behavioral (NaN both orders/all-NaN; empty matrix; NaN-key limitation; capture/non-Copy; ownership/order) | PASS |

**Disabled tests on requirements:** 0 — no `@skip` attributes or framework skip markers; grep hits for `.skip(` are calls to the `Seq.skip` operator under test, not skipped tests.
**Circular patterns detected:** 0 — no file-writing/generation code in tests; expected values are literal/independent (e.g., `10-1-2-3=4`, Unicode scalar codes `97/128512/1073`).
**Insufficient assertions:** 0 — every requirement has value-level or behavioral assertions; no existence/type/status-only tests.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|------|------|---------|----------|--------|
| — | — | None: scan of `package.blood`, `package.lock`, `workspace.blood`, `blood-lint.json`, `src/lib.blood`, the five Phase 1 `src/*_tests.blood` files, `docs/contract.md`, `docs/operators.md`, `README.md`, `LICENSE` found no debt markers (`TBD`/`FIXME`/`XXX`/`TODO`/`HACK`/`PLACEHOLDER`), no placeholder prose (`coming soon`/`not yet implemented`), no empty implementations/static empty returns, no `console.log`, no `fn main`, no `@overflow(wrap)`, no `Seq.all()` alias methods | — | None |

**Anti-patterns:** 0 found (0 blockers, 0 warnings). `docs/operators.md` intentionally names unimplemented/deferred APIs only in roadmap/omission context (required by PKG-03/QUAL-01); debt-marker gate clean.

### Human Verification Required

N/A — Infrastructure/foundation phase with no user-facing elements; all prior human items (1 harvested `<human-check>` prose review + 12 judgment-tier prohibition reviews) are explicitly recorded as pass in `01-UAT.md` (13/13, 2026-12-26). No `⚠️ PRESENT_BEHAVIOR_UNVERIFIED` or `insufficient_spec` truth exists (`behavior_unverified: 0`).

### Gaps Summary

**No gaps found.** On current HEAD (Blood 0.0.24), all 29/29 must-haves are verified (5 roadmap SCs + 24 plan truths), 14/14 artifacts exist and are substantive (13 plan-declared + `workspace.blood`), 12/12 key links wired, 15/15 Phase 1 requirements satisfied (0 orphaned), 16/16 CONTEXT decisions honored, 12/12 judgment-tier prohibitions human-resolved (`01-UAT.md`) and re-checked compliant, 0 anti-patterns, 0 blockers/warnings, 0 behavior-unverified truths. Automated gates are green: `blood check` → `ok: check`; `blood test` dev and `--release` → 220/220 passed, `failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`.

Stale Phase-1 literals (0.0.23 toolchain, caps ceiling, Phase 1 doc skeleton) are intentional later-phase supersessions documented in the table above, not gaps. Status is `passed`.

### Verification Metadata

**Verification approach:** Goal-backward refresh against ROADMAP Phase 1 goal/SC + PLAN must_haves, with later-phase supersession applied.
**Must-haves source:** ROADMAP.md Phase 1 Success Criteria + `01-01..01-05-PLAN.md` frontmatter (24 plan truths).
**Automated checks:** 6/6 gate commands passed (`blood check`, `blood test`, `blood test --release`, `blood lint`, `blood pkg lock --offline`, `blood test --list`); `verify.artifacts` 19/19 passed; `verify.key-links` 12/12 verified; decision coverage 16/16 honored.
**Human checks required:** 0 pending (13/13 resolved in `01-UAT.md`, commit `6e70b0c`; commit `25a0cf2` marked verification passed).
**Total verification time:** ~10 min.

---
*Verified: 2026-12-27T03:36:12Z*
*Verifier: the agent (gsd-verifier)*
