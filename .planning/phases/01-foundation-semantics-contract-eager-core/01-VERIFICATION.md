---
phase: 01-foundation-semantics-contract-eager-core
verified: 2026-12-26T15:01:01Z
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
covered_digest: "v4:sha256:0181d3e583b1714e0882c01e5ee9fba20e12271a4550cdcc82c09573abddb3ba"
behavior_unverified: 0
overrides_applied: 0
human_verification:
  - test: "Read docs/contract.md and docs/operators.md end-to-end and compare with 01-CONTEXT.md decisions D-01..D-16."
    expected: "Every Phase 1 operator name and semantic rule matches the implemented surface and the locked decisions; the C# mapping frame is coherent; nothing documents a non-Phase-1 API as available."
    why_human: "Prose completeness and mapping-table quality cannot be fully asserted by grep; only presence anchors are automated."
  - test: "Review judgment-tier prohibition 01-01/P1: MUST NOT put sql.pg, pg, tls or tls.io in runtime deps and MUST NOT add an executable entry point to the linq library package"
    expected: "Runtime deps hold only pkg/sql (sql, source .Blood, caps [.Clock]); sql.pg/pg/tls/tls.io are test_deps/test_only; no entry field and no fn main in src/."
    why_human: "Judgment-tier prohibition (verification: judgment) has no wired enforcement check; LLM-judge assessment is non-authoritative — unverified-prohibition — human review recommended (ADR-550 D4)."
  - test: "Review judgment-tier prohibition 01-01/P2: MUST NOT introduce from(...), map_ref, filter/map aliases, or cloned variants in the eager core"
    expected: "No from(...) entry, no map_ref, no filter/map aliases and no *_cloned variants exist; only canonical from_*/filter_map/where/select names."
    why_human: "Judgment-tier prohibition (verification: judgment) has no wired enforcement check; LLM-judge assessment is non-authoritative — unverified-prohibition — human review recommended (ADR-550 D4)."
  - test: "Review judgment-tier prohibition 01-02/P1: MUST NOT introduce duplicate or alias operator names (filter, map, fold/reduce, all(), first_or, map_ref, from(...), *_cloned); filter_map is the only documented addition to System.Linq"
    expected: "No duplicate/alias operator names in Seq<T> or docs; filter_map is the only System.Linq addition; aliases absent from source and public surface."
    why_human: "Judgment-tier prohibition (verification: judgment) has no wired enforcement check; LLM-judge assessment is non-authoritative — unverified-prohibition — human review recommended (ADR-550 D4)."
  - test: "Review judgment-tier prohibition 01-02/P2: MUST NOT document an implicit default fallback for empty sequences (no DefaultIfEmpty() without argument, no last_or_default); first_or_default is explicit T: std.Default opt-in only"
    expected: "docs/contract.md and docs/operators.md document no implicit DefaultIfEmpty()/last_or_default fallback; first_or_default has the explicit T: std.Default bound only."
    why_human: "Judgment-tier prohibition (verification: judgment) has no wired enforcement check; LLM-judge assessment is non-authoritative — unverified-prohibition — human review recommended (ADR-550 D4)."
  - test: "Review judgment-tier prohibition 01-02/P3: MUST NOT document APIs that are not implemented in Phase 1 without marking them as later-phase roadmap items"
    expected: "All broader families, lazy/DSL/SQL forms and element_at/sum/average are marked as later-phase roadmap items or explicit omissions; no non-Phase-1 API is documented as available."
    why_human: "Judgment-tier prohibition (verification: judgment) has no wired enforcement check; LLM-judge assessment is non-authoritative — unverified-prohibition — human review recommended (ADR-550 D4)."
  - test: "Review judgment-tier prohibition 01-03/P1: MUST NOT add an all() method or alias names (filter, map) to Seq<T>; predicate variants stay _where-suffixed (D-15, D-16)"
    expected: "No all() method exists (grep fn Seq.all( absent and blood map --sig has no all); predicate variants are any_where/all_where/count_where."
    why_human: "Judgment-tier prohibition (verification: judgment) has no wired enforcement check; LLM-judge assessment is non-authoritative — unverified-prohibition — human review recommended (ADR-550 D4)."
  - test: "Review judgment-tier prohibition 01-03/P2: MUST NOT require T: Clone on pipeline operators (where, filter_map, select, index, take, skip); elements move through without cloning (D-06)"
    expected: "where/filter_map/select/index/take/skip signatures carry no T: std.Clone bound and move elements via move s.items; non-Copy str tests pass."
    why_human: "Judgment-tier prohibition (verification: judgment) has no wired enforcement check; LLM-judge assessment is non-authoritative — unverified-prohibition — human review recommended (ADR-550 D4)."
  - test: "Review judgment-tier prohibition 01-04/P1: MUST NOT replace std.NotFound with a linq-specific error for empty first/last, and MUST NOT add implicit default fallbacks (first_or, last_or_default) (D-09, D-11)"
    expected: "first and last declare fails { std.NotFound }; no first_or or last_or_default exist; first_or_default requires T: std.Default."
    why_human: "Judgment-tier prohibition (verification: judgment) has no wired enforcement check; LLM-judge assessment is non-authoritative — unverified-prohibition — human review recommended (ADR-550 D4)."
  - test: "Review judgment-tier prohibition 01-04/P2: MUST NOT implement min/max/min_by/max_by with raw < or > operator comparison or custom NaN rejection that changes std.Ord semantics (D-10, D-12)"
    expected: "min/max call std.num.min/std.num.max; min_by/max_by compare via std.Ord.unordered and std.Ord.cmp; no raw < or > ordering comparisons in src/lib.blood."
    why_human: "Judgment-tier prohibition (verification: judgment) has no wired enforcement check; LLM-judge assessment is non-authoritative — unverified-prohibition — human review recommended (ADR-550 D4)."
  - test: "Review judgment-tier prohibition 01-05/P1: MUST NOT silently overwrite duplicate keys in to_map or swallow the DuplicateKey failure; duplicate detection happens before the value selector runs (D-11, D-14)"
    expected: "to_map computes key(x), checks out.contains(k) and fails Error.DuplicateKey before val(x); test with captured counter shows calls == 1 on [1,2] duplicate."
    why_human: "Judgment-tier prohibition (verification: judgment) has no wired enforcement check; LLM-judge assessment is non-authoritative — unverified-prohibition — human review recommended (ADR-550 D4)."
  - test: "Review judgment-tier prohibition 01-05/P2: MUST NOT add runtime NaN-key validation or coercion to hash materializers; document the std.Map/Set limitation instead (D-12)"
    expected: "No NaN checks or coercion in to_map/to_set/to_lookup; docs/contract.md documents the NaN != NaN std.Map/Set limitation and edge test asserts len 3 and lookup(NaN) None."
    why_human: "Judgment-tier prohibition (verification: judgment) has no wired enforcement check; LLM-judge assessment is non-authoritative — unverified-prohibition — human review recommended (ADR-550 D4)."
  - test: "Review judgment-tier prohibition 01-05/P3: MUST NOT require T: Clone for to_vec/to_set/to_map/to_lookup/each or copy the internal Vec in to_vec (D-06, D-08)"
    expected: "Signatures of to_vec/to_set/to_map/to_lookup/each carry no T: std.Clone bound; to_vec returns s.items directly; no .clone() calls in materializers."
    why_human: "Judgment-tier prohibition (verification: judgment) has no wired enforcement check; LLM-judge assessment is non-authoritative — unverified-prohibition — human review recommended (ADR-550 D4)."
---

# Phase 1: Foundation, Semantics Contract & Eager Core Verification Report

**Phase Goal:** A Blood 0.0.23 developer can install the `linq` package and run an eager `Seq<T>` pipeline over any native Blood source, with a frozen naming/semantics contract and clean check/test/lint gates.
**Verified:** 2026-12-26T15:01:01Z
**Status:** human_needed
**Re-verification:** No — initial verification

## User Flow Coverage

User story (plan objectives, derived from the ROADMAP Phase 1 goal): «As a Blood 0.0.23 developer, I want to install the `linq` package and run an eager `Seq<T>` pipeline over any native Blood source with a frozen naming/semantics contract and clean check/test/lint gates, so that I can query in-memory data through one idiomatic, typed interface that the later lazy, DSL, and SQL forms build on.»

| Step | Expected | Evidence | Status |
|------|----------|----------|--------|
| Install package | Consumer can depend on `linq` for Blood 0.0.23; runtime dep only `pkg/sql`; no entry point | `package.blood:1-22` (name/version/src/toolchain/caps/deps/test_deps/4 grants, no entry); `package.lock:1-99` (`sql` runtime, 8 `test_only: true` deps); `blood pkg lock --offline` → `pkg: 9 verified dependencies`; `blood check` → `ok: check`; no `fn main` in `src/` | ✓ |
| Construct source | All native Blood sources normalize to owned `Seq<T>` | `src/lib.blood:17-115` (8 free `from_*` + 8 `Seq.from_*`: vec, slice, map, set, option, str, range, range_inclusive); `src/source_tests.blood` 9 passing tests | ✓ |
| Run eager pipeline | `where`/`filter_map`/`select`/`index`/`take`/`skip` preserve documented order and move elements | `src/lib.blood:118-181`; `src/pipeline_tests.blood` 6 passing tests; `src/skeleton_tests.blood:3-8` yields `[30, 40]` from `[1, 2, 3, 4]` | ✓ |
| Consume results | Terminals/materializers follow empty/ties/NaN/error contract | `src/lib.blood:185-482`; `src/terminal_tests.blood` 12 tests; `src/edge_tests.blood` 6 tests; `blood test` 34/34 passed in dev and release | ✓ |
| Trust contract docs | Naming + semantic contract frozen in repo | `docs/operators.md:1-104`; `docs/contract.md:1-179`; `README.md:14-62`; `LICENSE:1-21`; human prose review pending (item 1 below) | ✓ (human review pending) |
| Outcome | Developer can query in-memory data through one typed interface | All constructors/operators/terminals implemented and wired; `blood check` ok, `blood test` (dev + release) 34 passed / failed=0, `blood lint` `ok: 0 lint findings` (0 findings, including `unmarked_copy`) | ✓ |

## Goal Achievement

### Observable Truths

Roadmap Success Criteria rows 1-5 keep the ROADMAP contract wording; rows 6-29 are the PLAN frontmatter `must_haves.truths` (all 24). Where a plan truth restates a SC, both are listed so every contract truth is accounted for explicitly.

| # | Truth | Status | Evidence |
|---|-------|--------|----------|
| 1 | Fresh consumer can depend on `linq` built for Blood 0.0.23 (runtime dependency only `pkg/sql`; test-only `pkg/verify`, `pkg/sql.sqlite`, `pkg/sql.pg` with grants; no `main()` in the library package), and `blood check`, `blood test`, and `blood lint` pass with the lint config (including `unmarked_copy`). | ✓ VERIFIED | `package.blood:3-21`: `name: "linq"`, `version: "0.1.0"`, `src: "src"`, `toolchain: "0.0.23"`, `caps: [.Clock, .Fs, .Stdio, .Net, .Random]`, `deps` only `sql` (`caps: [.Clock]`), `test_deps` `verify`/`sql.sqlite`/`sql.pg`, four `Grant` rows, no `entry`; `package.lock` has 9 deps (`sql` runtime, 8 `test_only: true`); `blood check` → `ok: check`; `blood test` → `passed=34 failed=0`; `blood test --release` → `passed=34 failed=0`; `blood lint` → `ok: 0 lint findings`; `blood-lint.json` = `{"lexicon": true, "allow": []}`; no `fn main` in `src/` |
| 2 | `linq.from(...)` and all seven constructors (`from_vec`, `from_slice`, `from_map`, `from_set`, `from_option`, `from_str`, `from_range`) accept their native Blood sources and return a `Seq<T>`. | ✓ VERIFIED | Per locked D-01 there is no single `linq.from(...)`: the entry is the `from_*` family; D-04 adds `from_range_inclusive`. `src/lib.blood:17-115` implements all 8 free functions and `Seq.from_*` companions returning `Seq<T>`; `src/source_tests.blood` covers `from_vec`, `from_slice`, `from_map`, `from_set`, `from_option`, `from_str`, `from_range`, `from_range_inclusive` and empty inputs (9 passing tests) |
| 3 | A `Seq<T>` pipeline of `where`, `filter_map`, `select`, `index`, and `take`/`skip` produces the expected elements in documented order, and `any`/`all` short-circuit. | ✓ VERIFIED | `src/lib.blood:118-232`; `src/pipeline_tests.blood` 6 tests (`where preserves order and captures`, `filter_map keeps Some order`, `select projects owned items`, `index yields u64 positions`, `take and skip edges`, `pipeline operators work on non copy str`); `src/terminal_tests.blood#any any_where all_where short circuit` asserts captured call counts 1 (`any_where`) and 2 (`all_where`); per D-16 there is no predicate-less `all()`, only `any`/`any_where`/`all_where`; all 34 tests pass |
| 4 | Element access and scalar terminals behave per the contract: `first*`/`last*` fail `std.NotFound` on empty, `find`/`find_map`/`position` return `Option`, `min`/`max`/`min_by`/`max_by`/`aggregate`/`count` follow documented empty/ties rules, and `to_vec`/`to_map`/`to_set`/`to_lookup`/`each` materialize results. | ✓ VERIFIED | `src/lib.blood:235-427` (terminals) and `:430-482` (materializers); `src/terminal_tests.blood` 12 tests incl. `first and first_opt`, `first_or_default`, `last and last_opt`, `find find_map position`, `min max basic and empty`, `min_by max_by ties pick first`, `aggregate left fold and empty seed`, `to_map and duplicate key error`, `to_set and to_lookup`, `each visits in order`; `src/edge_tests.blood#empty sequence matrix` asserts every empty rule incl. `try ... is_err()` for `first`/`last`; all pass |
| 5 | The naming and semantic contract is documented in the repo: canonical `snake_case` operator vocabulary (one canonical operator per operation, `filter_map` the only addition), the C# mapping table frame, and rules for empty sequences, ties, errors, overflow/NaN, ordering, and ownership/move conventions. | ✓ VERIFIED | `docs/operators.md:8-104`: 8 constructors, 6 pipeline operators, 23 terminals, naming rules (`_where` suffix, `filter_map` only addition, no aliases, no `all()`, no `from(...)`), mapping table frame `\| C# System.Linq \| linq (Blood 0.0.23) \| Notes \|` with rows and explicit omissions; `docs/contract.md:1-179`: Ownership (incl. constructor/callback tables + D-14 refinement), Empty sequences, Ties/ordering/NaN, Errors, Overflow/numeric policy, Untrusted keys, Constructors move/clone table; human prose review pending (item 1 below) |
| 6 | `package.blood` declares `name: linq`, version 0.1.0, `src: src`, `toolchain: 0.0.23`, a non-empty caps ceiling `[.Clock, .Fs, .Stdio, .Net, .Random]`, runtime dep only `sql`, test-only deps `verify`/`sql.sqlite`/`sql.pg` with the four `Grant` rows, and no entry point in the library package (PKG-01). | ✓ VERIFIED | `package.blood:1-22` matches verbatim; no `entry` key; no `fn main` in `src/`; test-deps and grants present; `blood check` ok |
| 7 | `blood pkg lock --offline` prints `pkg: 9 verified dependencies`; `blood check` prints `ok: check`; `blood test` reports `failed=0`; `blood lint` prints `ok: 0 lint findings` (PKG-01, PKG-02). | ✓ VERIFIED | Commands run at HEAD: `blood pkg lock --offline` → `pkg: 9 verified dependencies`; `blood check` → `ok: check`; `blood test` → `ok ... picked=34 ... passed=34 failed=0 ...`; `blood test --release` → `ok ... picked=34 ... passed=34 failed=0 ...`; `blood lint` → `ok: 0 lint findings`; `git status --short` clean after runs |
| 8 | All eight constructors exist as `linq.from_*` free functions and `Seq.from_*` companions: `from_vec` (move), `from_slice` (clone, `T: std.Clone`), `from_map` (`into_entries` order), `from_set` (move Set + `Set.items` clone), `from_option` (move), `from_str` (Unicode scalars), `from_range` and `from_range_inclusive` (`u64`) (EAGER-01, D-01..D-05). | ✓ VERIFIED | `src/lib.blood:17-115`: all 8 free functions + all 8 `Seq.from_*` delegates; ownership per signatures: `from_vec` moves `Vec`, `from_slice<T: std.Clone>` clones, `from_map<K, V>(move m: Map<K, V>)` uses `m.into_entries()`, `from_set<T: std.Clone>(move s: Set<T>)` uses `s.items()`, `from_option(move o)` moves payload, `from_str` pushes `s.chars()`, `from_range`/`from_range_inclusive` yield `u64`; tests in `src/source_tests.blood` + `src/edge_tests.blood#constructor ownership and order table`; post-review bounds verified (`from_map`/`from_set` no Eq/Hash; `from_map and from_set require no Eq Hash bounds` passes) |
| 9 | A minimal eager pipeline `from_vec -> where -> select -> to_vec` yields `[30, 40]` from `[1, 2, 3, 4]` and consumes the `Seq` without cloning (D-06, D-07, D-08). | ✓ VERIFIED | `src/skeleton_tests.blood:3-8` asserts exact output `[30, 40]`; pipeline signatures `move s: Seq<T>` (`src/lib.blood:118,129,430`); loops move `s.items`; no `.clone()` in operators; `to_vec` returns `s.items`; test passes |
| 10 | `from_str("a😀б")` yields 3 elements while `str.len()` is 7 bytes; `from_map` preserves Map insertion order; `from_set` dedupes duplicates; empty inputs construct empty `Seq` values (D-02, D-03, D-05). | ✓ VERIFIED | `src/source_tests.blood#from_str yields unicode scalars` (len 7 bytes, 3 chars, `["a", "😀", "б"]`); `#from_map preserves entry order` (keys 2 then 1); `#from_set yields unique items` (len 2, order `[3, 1]`); `#empty sources construct empty seqs` (8 empty sources len 0); all pass; `from_str` source `src/lib.blood:51-57` iterates `s.chars()` |
| 11 | `docs/operators.md` documents the frozen canonical snake_case vocabulary (8 constructors, 6 pipeline operators, all Phase 1 terminals), the naming rules (one canonical operator per operation, `_where` predicate suffix, `filter_map` the only documented addition, no aliases) and the explicit absences `all()`, `from(...)`, both-move `to_map` (PKG-03, D-01, D-14, D-15, D-16). | ✓ VERIFIED | `docs/operators.md:8-62`: Constructors (8), Pipeline operators (6), Terminals (23); `## Naming rules` lines 44-62 states one canonical operator per operation, `_where` suffix, `filter_map` only addition, no aliases (`filter`, `map`, `fold`/`reduce`, `all()`, `first_or`, `map_ref`, `from(...)`, `*_cloned`), no single `from(...)`, no `last_or_default`, `to_map`/`to_lookup` key-borrow/value-move; grep anchors pass |
| 12 | `docs/operators.md` contains the C# System.Linq mapping table frame with columns `C# System.Linq \| linq (Blood 0.0.23) \| Notes`, the core operator rows, and explicit omissions `Cast`, `OfType`, `LongCount`, `AsEnumerable`/`AsQueryable`, `ToArray`, `System.Index`/`Range` (PKG-03). | ✓ VERIFIED | `docs/operators.md:64-104`: mapping table header line 70 and 20 rows (`Where`, `Select`, `Take`/`Skip`, `First`/`FirstOrDefault`, `Last`/`LastOrDefault`, `Any`/`All`, `Count`, `Min`/`Max`, `MinBy`/`MaxBy`, `Aggregate` (accurate note per IN-01), `ToList`, `ToDictionary`, `ToHashSet`, `ToLookup`, `ForEach`, `Index`, `ElementAt` future); `## Explicit omissions` lines 90-104 covers all named omissions plus no-argument `DefaultIfEmpty()`, `all()`, `from(...)`, both-move `to_map` |
| 13 | `docs/contract.md` documents the semantic contract: ownership/move rules for the 8 constructors and every callback shape, empty-sequence rules, ties/ordering/NaN rules, errors (`linq.Error.DuplicateKey`, `std.NotFound`), overflow/numeric policy, and the untrusted-key limitation (PKG-04, D-05..D-14). | ✓ VERIFIED | `docs/contract.md:1-179` read end-to-end: Ownership (consuming receivers, constructor table all 8, callback table all shapes incl. D-14 key-borrow/value-move and duplicate-before-value), Empty sequences table, Ties/ordering/NaN (`std.num.min/max`, `std.Ord.unordered`/`cmp`, NaN hash-key limitation, Char hash limitation, ordering guarantees), Errors (`linq.Error` with unit `DuplicateKey`, `std.NotFound`, `std.Overflow` reserved Phase 2), Overflow and numeric policy, Untrusted keys (`std.SecureMap`/sort path), Constructors move/clone table; revision 79f0f84 synced bounds (`from_map` none, `from_set` `T: std.Clone`) |
| 14 | `README.md` documents the consumer `Dep { name: "linq", caps: [.Clock] }`, the test-only unaudited crypto/TLS caveat for `sql.pg`, the verified quick eager example, and links to `docs/contract.md` and `docs/operators.md`; `LICENSE` contains the MIT License text (PKG-01). | ✓ VERIFIED | `README.md:14-28` exact `Dep { name: "linq", caps: [.Clock] }` + transitive `pkg/sql` `.Clock` note + test-only `sql.pg`/`pg`/`tls`/`tls.io` unaudited crypto/TLS caveat; `README.md:30-37` quick example with `linq.from_vec(...).where{...}.select{...}.count()` (all methods implemented); `README.md:39-44` links to `docs/contract.md` and `docs/operators.md`; `LICENSE:1-21` MIT License `Copyright (c) 2026 Dzmitry Sukhau` |
| 15 | `where` filters with a read-borrow predicate `T -> bool`, preserves encounter order, skips non-matching elements and supports capturing locals (EAGER-02, D-06, D-07). | ✓ VERIFIED | `src/lib.blood:118-126` signature `keep: T -> bool`, moves items, pushes only `if keep(x)`; `src/pipeline_tests.blood#where preserves order and captures` with captured `threshold` → `[5, 4, 2, 3]`; `#where str` in non-copy test; passes |
| 16 | `filter_map` takes `(move T) -> Option<U>`, keeps only `.Some` values in encounter order, drops `.None`, and works for non-Copy elements (`str`) and capturing closures (EAGER-03, D-07). | ✓ VERIFIED | `src/lib.blood:138-146` signature `f: (move T) -> Option<U>`, `if f(x) is .Some(v) { out.push(v) }`; tests `filter_map keeps Some order`, `pipeline operators work on non copy str`, `callbacks capture locals and non copy elements flow` (`filter_map capture`), and empty matrix; all pass |
| 17 | `select` projects with `(move T) -> U` without cloning and supports capturing locals (EAGER-04). | ✓ VERIFIED | `src/lib.blood:129-135` signature `f: (move T) -> U`, loop `out.push(f(x))`, no `Clone` bound; tests `select projects owned items` (incl. captured `bias`), `callbacks capture locals...`, `pipeline operators work on non copy str`; all pass |
| 18 | `index` yields `(u64, T)` pairs with 0-based positions in encounter order (EAGER-05). | ✓ VERIFIED | `src/lib.blood:149-157` `let i: u64 = 0`, push `(i, x)`, `i += 1`; test `index yields u64 positions` asserts `(0, 10)` and `(1, 20)`; empty matrix `index` count 0; passes |
| 19 | `take` and `skip` handle 0, len, greater-than-len, `std.u64.MAX`, empty input and `skip.take` / `take.skip` compositions without underflow or wrap (EAGER-21, D-12). | ✓ VERIFIED | `src/lib.blood:160-181`: `take` compares `out.len() < n`, `skip` compares `i >= n` (no subtraction); `src/pipeline_tests.blood#take and skip edges` exercises 0, 1, len, beyond, `std.u64.MAX`, skip 0/1/len/beyond/max, `skip(1).take(2)`, `take(3).skip(1)`, empty input; passes; empty matrix also checks counts |
| 20 | `any()` short-circuits on the first element, `any_where(pred)` stops at the first match, `all_where(pred)` returns true vacuously on empty and stops at the first false; no `all()` method exists; `count()`/`count_where(pred)` return `u64` (EAGER-24, EAGER-31, D-09, D-15, D-16). | ✓ VERIFIED | `src/lib.blood:185-232` uses `for ... else { break ... }` short-circuit; `src/terminal_tests.blood#any any_where all_where short circuit` asserts empty rules and captured counters `calls == 1` (`any_where` stops at first match) and `calls2 == 2` (`all_where` stops at first false); `#count and count_where` asserts `3`, `0`, `2`, `0`; `rg 'fn Seq\.all\(' src/lib.blood` absent; `blood map --sig` shows no `all` method; all pass |
| 21 | `first` and `last` return the first/last owned element and fail `std.NotFound` on empty; `first_opt`/`last_opt` return `Option`; `first_or_default` requires `T: std.Default` and returns `T.default()` on empty; no `first_or` or `last_or_default` exists (EAGER-26, D-09, D-11). | ✓ VERIFIED | `src/lib.blood:235-275`: `first`/`last` declare `fails { std.NotFound }`; `first_or_default<T: std.Default>` calls `T.default()`; tests `first and first_opt` (`first()?` 9, str `"a"`, `first_opt` Some/None, `try ... is_err()` on empty), `first_or_default` (empty `u64`→0, non-empty→7, `Entry`→id/score 0), `last and last_opt` (`last()?` 8, Some/None, `try ... is_err()`); grep confirms no `first_or\b`/`last_or_default`; empty matrix checks `try` errors; passes |
| 22 | `find`, `find_map` and `position` return `Option`: first match, first `Some` (`None` values skipped, `T` consumed), 0-based `u64` index; all return `None` on empty or no match (EAGER-29, D-07, D-09). | ✓ VERIFIED | `src/lib.blood:279-310`: `find` read-borrow predicate, `find_map` `(move T) -> Option<U>` returns first `Some`, `position` increments `u64` counter and returns `.Some(i)`; `src/terminal_tests.blood#find find_map position` covers match, none, empty, `find_map` skipping `None` (`[1,4,5]` → `Some(10)`), `position` 0-based (`Some(1)` and `Some(0)`), none/empty; empty matrix also passes |
| 23 | `min` and `max` return `Option<T>` (`None` on empty, no `fails`) and follow `std.num.min`/`std.num.max`: equal keeps the first argument, NaN loses to the ordered operand, two NaNs stay NaN (EAGER-31, D-09, D-12). | ✓ VERIFIED | `src/lib.blood:315-338` delegates to `std.num.min(best, x)`/`std.num.max(best, x)`, `Option<T>` return, no `fails`; tests `min max basic and empty` (Some 1/3, empty None, i64 negatives) and `src/edge_tests.blood#min max min_by max_by skip NaN` (NaN first → ordered 1.0; all NaN stays NaN; ordered first → ordered 1.0, symmetric both directions); all pass |
| 24 | `min_by` and `max_by` return `Option<T>` with a borrowing key selector `T -> K`; equal keys keep the first encountered element (replace only on a strictly better key); unordered NaN keys lose to ordered keys and an all-unordered input keeps the first element (EAGER-31, D-07, D-10, D-12). | ✓ VERIFIED | `src/lib.blood:343-416`: `key_better_min`/`key_better_max` use `std.Ord.unordered` + `std.Ord.cmp` and replace only on `.Less`/`.Greater`; `min_by`/`max_by` signatures take `key: T -> K` (borrow); tests `min_by max_by ties pick first` (min tie → id 2, max tie → id 1, empty `Entry` → None) and `min max min_by max_by skip NaN` (NaN-key loses to ordered in both orders; all-NaN keeps first); passes |
| 25 | `aggregate(init, f)` is a left fold in encounter order with `f: (move A, move T) -> A`; empty input returns `init` (EAGER-31, D-13). | ✓ VERIFIED | `src/lib.blood:421-427`: `let acc = move init`; loops `for x in move s.items { acc = f(acc, x) }`; test `aggregate left fold and empty seed` (`10i64` with `acc - x` over `[1,2,3]` → `4`; empty with `7u64` → `7`); empty matrix checks seed `7`; passes |
| 26 | `to_map(move s, key: T -> K, val: (move T) -> V)` fails `{ linq.Error }`; a duplicate key raises `linq.Error.DuplicateKey` before the value selector is evaluated; the key selector borrows and is evaluated first; key insertion order is preserved; empty input gives an empty `Map` (EAGER-33, D-11, D-14). | ✓ VERIFIED | `src/lib.blood:439-449`: computes `k = key(x)` first, `if out.contains(k) { fail Error.DuplicateKey }` before `out.insert(k, val(x))`; test `to_map and duplicate key error` asserts success via `?`, len 3, value at key 2 = 20, key order `[2, 1]`, duplicate match `.Err(e) => assert e == Error.DuplicateKey`, and captured `calls` counter stays `1` on duplicate `[1, 2]` (value selector not called for duplicate); empty matrix to_map len 0; passes |
| 27 | `to_vec` returns the internal `Vec<T>` by move with no copy; `to_set` collapses duplicates (`T: std.Eq + std.Hash`); `to_lookup` returns `Map<K, Vec<V>>` appending duplicate-key values in encounter order; `each` visits every element in order with `(move T) -> ()` and empty input performs zero calls (EAGER-33, D-07, D-08, D-14). | ✓ VERIFIED | `src/lib.blood:430-432` `to_vec` returns `s.items`; `:454-460` `to_set` `Set.new()`+`insert`; `:466-474` `to_lookup` `Map.push_entry(k, v)`; `:478-482` `each` loops `for x in move s.items { f(x) }`; tests `to_set and to_lookup` (len 3 contains 3; to_set order `[3, 1]`; lookup len 2, evens `[20, 40]`, odds `[10, 30]`; empty 0), `each visits in order` (`[3,1,2]`, empty zero calls), `edge_tests#to_lookup key order and NaN key limitation` (keys `[1, 0]`), skeleton `to_vec` output; passes |
| 28 | Edge coverage: NaN keys in `to_map` insert separately and lookup misses (documented std limitation, no runtime guard); `from_str(Char)` filter/conversion works; non-Copy `str` flows through `first`/`min`/`find`/`min_by`; the empty-sequence matrix matches `docs/contract.md` (D-02, D-12). | ✓ VERIFIED | `src/edge_tests.blood`: `min max min_by max_by skip NaN`, `callbacks capture locals and non copy elements flow` (str through `first`, `min`, `find`, `min_by` tie first `"b"`), `from_str chars filter and convert` (`Char(97)`, codes `[97, 128512, 1073]`), `to_lookup key order and NaN key limitation` (`m.len() == 3`, `m.lookup(nan).is_none()`), `empty sequence matrix` (all empty rules), `constructor ownership and order table`; all pass |
| 29 | Full phase gate: `blood check` prints `ok: check`, `blood test` and `blood test --release` report `failed=0`, `blood lint` prints `ok: 0 lint findings`, and `blood pkg lock --offline` still prints `pkg: 9 verified dependencies` (PKG-02). | ✓ VERIFIED | Commands executed at HEAD: `blood check` → `ok: check` (exit 0); `blood test` → `ok listed=0 picked=34 executed=0 passed=34 failed=0 skipped=0 refused=0 cached=34` (exit 0); `blood test --release` → `ok listed=0 picked=34 executed=34 passed=34 failed=0 skipped=0 refused=0` (exit 0); `blood lint` → `ok: 0 lint findings` (exit 0); `blood pkg lock --offline` → `pkg: 9 verified dependencies` (exit 0); `git status --short` clean before/after |

**Score:** 29/29 truths verified (5 roadmap SC + 24 plan truths; 0 present, behavior-unverified)

### Required Artifacts

| Artifact | Expected | Status | Details |
|----------|----------|--------|---------|
| `package.blood` | linq 0.0.23 manifest: name/version/src/toolchain/caps/deps/test_deps/grants, no entry | ✓ EXISTS + SUBSTANTIVE | 22 lines; `name: "linq"`, `version: "0.1.0"`, `src: "src"`, `toolchain: "0.0.23"`, non-empty caps ceiling, runtime dep only `sql`, test-only `verify`/`sql.sqlite`/`sql.pg`, four `Grant` rows; no `entry` |
| `package.lock` | generated lockfile with 9 verified dependencies | ✓ EXISTS + SUBSTANTIVE | 99 lines; `Lock {` with 9 `LockedDep` entries: `sql` runtime, `verify`/`sql.sqlite`/`bsqlite`/`sql.pg`/`pg`/`pool`/`tls`/`tls.io` `test_only: true`; generated by `blood pkg lock --offline` (`pkg: 9 verified dependencies`), unchanged by re-run |
| `blood-lint.json` | lint config with lexicon and no allow list | ✓ EXISTS + SUBSTANTIVE | 1 line: `{"lexicon": true, "allow": []}`; `blood lint` → `ok: 0 lint findings` (no `unmarked_copy` findings) |
| `src/lib.blood` | namespace linq: Error, opaque Seq, 8 constructors, pipeline ops, terminals, materializers | ✓ EXISTS + SUBSTANTIVE | 482 lines; `namespace linq`; `pub enum Error { DuplicateKey }`; `pub struct Seq<T> { priv items: Vec<T> }`; 8 free constructors + 8 `Seq.from_*`; 6 pipeline methods; 23 terminals/materializers; every `pub` item has `///` doc; no `TBD/FIXME/XXX/TODO`; no `main`; public surface matches `docs/operators.md` |
| `src/skeleton_tests.blood` | walking-skeleton end-to-end pipeline test | ✓ EXISTS + SUBSTANTIVE | 14 lines; test `walking skeleton eager pipeline` asserts `[30, 40]` output and `to_map` duplicate `.Err(e) => e == Error.DuplicateKey`; `blood test --list` lists it; passes |
| `src/source_tests.blood` | EAGER-01 constructor tests + shared private fixtures | ✓ EXISTS + SUBSTANTIVE | 130 lines; `priv struct Entry`, `priv struct FKey`, `priv fn sorted_u64`, `priv fn char_texts` declared once (private per WR-02 fix), `priv struct BareKey`; 9 tests covering 8 constructors, map order, set dedup/order, Option, Unicode scalars, ranges incl. `u64.MAX`, empty sources, no Eq/Hash bounds; all pass |
| `src/pipeline_tests.blood` | EAGER-02/03/04/05/21 pipeline tests | ✓ EXISTS + SUBSTANTIVE | 64 lines; 6 uniquely titled tests covering `where` capture/order, `filter_map`, `select`, `index`, `take`/`skip` boundary matrix (0/len/beyond/MAX/compositions/empty), non-Copy `str` flow; all pass |
| `src/terminal_tests.blood` | EAGER-24/31/26/29/33 terminal tests | ✓ EXISTS + SUBSTANTIVE | 180 lines; 12 uniquely titled tests covering short-circuit call counters, count/count_where, first*/last*, find/find_map/position, min/max/ties, aggregate left fold/empty, to_map duplicate-before-value (calls==1) & key order, to_set order, to_lookup values, each order/empty; all pass |
| `src/edge_tests.blood` | NaN/tie, callback capture/non-Copy, Char, NaN-key limitation, empty matrix, ownership tests | ✓ EXISTS + SUBSTANTIVE | 191 lines; 6 uniquely titled tests incl. reverse-order NaN symmetry (WR-03 fix), tuple/tie checks, `[97, 128512, 1073]` Unicode scalar codes, NaN map len 3 + lookup None, full empty matrix, `from_slice` source-readable and set/map order assertions (IN-02 fix); all pass |
| `docs/contract.md` | PKG-04 semantic contract | ✓ EXISTS + SUBSTANTIVE | 179 lines; headings `## Ownership`, `## Empty sequences`, `## Ties, ordering, and NaN`, `## Errors`, `## Overflow and numeric policy`, `## Untrusted keys`, `## Constructors: move or clone`; identifiers `DuplicateKey`, `std.NotFound`, `std.Overflow`, `std.Default`, `std.Ord.unordered`, `std.Ord.cmp`, `std.num.min`, `std.num.max`, `into_entries`, `Set.items`, `std.text.Char`, `std.SecureMap`, `@overflow(wrap)`; constructor bounds synced post-review (`from_map` none, `from_set` `T: std.Clone`) |
| `docs/operators.md` | PKG-03 naming contract + C# mapping frame | ✓ EXISTS + SUBSTANTIVE | 104 lines; `## Canonical vocabulary (Phase 1)` (8 constructors, 6 pipeline, 23 terminals), `## Naming rules`, `## C# System.Linq mapping` table with `C# System.Linq \| linq (Blood 0.0.23) \| Notes`, `## Explicit omissions` (`Cast`, `OfType`, `LongCount`, `AsEnumerable`, `AsQueryable`, `ToArray`, `System.Index`/`Range`, `DefaultIfEmpty()`, `all()`, `from(...)`, both-move `to_map`); `Aggregate` note corrected per IN-01; links `docs/contract.md` |
| `README.md` | package skeleton: status, install/dep/grant, caveat, quick example, links | ✓ EXISTS + SUBSTANTIVE | 62 lines; pre-alpha Phase 1 status; `Dep { name: "linq", caps: [.Clock] }`; `sql.pg`/`pg`/`tls`/`tls.io` test-only unaudited crypto/TLS caveat; quick example using `linq.from_vec(...).where(...).select(...).count()`; links `docs/contract.md` and `docs/operators.md`; roadmap marks later phases |
| `LICENSE` | MIT license text | ✓ EXISTS + SUBSTANTIVE | 21 lines; `MIT License`, `Copyright (c) 2026 Dzmitry Sukhau`, full permission/condition/disclaimer text |

**Artifacts:** 13/13 unique artifacts verified (19/19 plan-declared artifact entries pass `verify.artifacts`, exit 0)

### Key Link Verification

| From | To | Via | Status | Details |
|------|----|-----|--------|---------|
| `package.blood` | `package.lock` | `blood pkg lock --offline` generates lock from manifest | ✓ WIRED | `verify.key-links` = verified (`Pattern found in target`, pattern `Lock \{`); re-run prints `pkg: 9 verified dependencies`, lock unchanged |
| `src/skeleton_tests.blood` | `src/lib.blood` | `from_vec -> where -> select -> to_vec` public pipeline | ✓ WIRED | `verify.key-links` = verified; `src/skeleton_tests.blood:4-7` calls the public pipeline; test passes `[30, 40]` |
| `src/source_tests.blood` | `src/lib.blood` | constructor calls `from_*` and `Seq.from_*` | ✓ WIRED | `verify.key-links` = verified; tests call all 8 free constructors and `Seq.from_*` companions; 9 tests pass |
| `README.md` | `docs/contract.md` | markdown link to semantic contract | ✓ WIRED | `verify.key-links` = verified (`docs/contract\.md`); `README.md:41`; target exists |
| `README.md` | `docs/operators.md` | markdown link to naming contract / C# mapping | ✓ WIRED | `verify.key-links` = verified (`docs/operators\.md`); `README.md:43`; target exists |
| `docs/operators.md` | `docs/contract.md` | mapping notes and naming rules cite semantic contract | ✓ WIRED | `verify.key-links` = verified (`contract\.md`); `docs/operators.md:5-6,61-62,68` links; target exists |
| `src/pipeline_tests.blood` | `src/lib.blood` | chained `where`/`filter_map`/`select`/`index`/`take`/`skip` calls -> `to_vec` | ✓ WIRED | `verify.key-links` = verified; test calls chain on `Seq<T>` and assert outputs; 6 tests pass |
| `src/terminal_tests.blood` | `src/lib.blood` | `any_where`/`all_where`/`count_where` calls with capturing predicates | ✓ WIRED | `verify.key-links` = verified; terminal tests exercise short-circuit counters and terminal signatures; pass |
| `src/terminal_tests.blood` | `src/lib.blood` | `first`/`last`/`find`/`find_map`/`position`/`min`/`max`/`min_by`/`max_by`/`aggregate` calls | ✓ WIRED | `verify.key-links` = verified; 12 terminal tests call these methods; pass |
| `src/edge_tests.blood` | `src/lib.blood` | `std.f64.NAN` min/max/min_by/max_by edge assertions | ✓ WIRED | `verify.key-links` = verified; edge test covers NaN first/second/all-NaN; pass |
| `src/terminal_tests.blood` | `src/lib.blood` | `to_map`/`to_set`/`to_lookup`/`each` materializer calls | ✓ WIRED | `verify.key-links` = verified; materializer tests assert map/set/lookup/order/duplicate behavior; pass |
| `src/edge_tests.blood` | `src/lib.blood` | NaN-key `to_map`, `Char` from_str, empty-sequence matrix | ✓ WIRED | `verify.key-links` = verified; edge tests exercise `to_lookup(`, `from_str(`, NaN-key limitation, empty matrix; pass |

**Wiring:** 12/12 key links verified (`verify.key-links` exit 0 on all 5 plans)

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|----------|---------------|--------|--------------------|--------|
| `src/lib.blood` constructors (`from_*` / `Seq.from_*`) | `Seq.items: Vec<T>` | caller-provided `Vec`/slice/Map/Set/Option/str/Range/InclusiveRange (`:17-115`) | Yes — moves/clones/iterates real source elements; no static/hardcoded returns | ✓ FLOWING |
| `src/lib.blood` pipeline operators (`where`, `select`, `filter_map`, `index`, `take`, `skip`) | output `Seq.items` | `move s.items` loop pushing matching/moved/consumed items (`:118-181`) | Yes — every output element originates from the receiver; no mock/static fallback | ✓ FLOWING |
| `src/lib.blood` terminals (`any*`/`all_where`/`count*`/`first*`/`last*`/`find*`/`position`/`min*`/`max*`/`aggregate`/`each`) | scalar/`Option<T>`/`A` result | `move s.items` loops over real elements (`:185-427`) | Yes — computed from sequence contents; empty rules are documented identities, not static fallbacks | ✓ FLOWING |
| `src/lib.blood` materializers (`to_vec`, `to_map`, `to_set`, `to_lookup`, `each`) | `Vec<T>`/`Map`/`Set`/callback | `s.items` moved, `Set.insert`, `Map.insert`, `Map.push_entry`, callback invocation (`:430-482`) | Yes — inserts/returns actual elements; empty containers only for empty input | ✓ FLOWING |

No rendered UI/data view in this pure in-memory library; tracing source → operator → terminal finds no static return, hardcoded literal, or mock output.

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|----------|---------|--------|--------|
| Type/ownership/effect check | `blood check` | `ok: check`, exit 0 | ✓ PASS |
| Declared test count & names | `blood test --list` | 34 listed uniquely titled tests (`walking skeleton...` ... `where preserves order and captures`), exit 0 | ✓ PASS |
| Dev test suite | `blood test` | `ok listed=0 picked=34 executed=0 passed=34 failed=0 skipped=0 refused=0 cached=34`, exit 0 | ✓ PASS |
| Release test suite | `blood test --release` | `ok listed=0 picked=34 executed=34 passed=34 failed=0 skipped=0 refused=0`, exit 0 | ✓ PASS |
| Lint (incl. `unmarked_copy`) | `blood lint` | `ok: 0 lint findings`, exit 0 | ✓ PASS |
| Lock resolution | `blood pkg lock --offline` | `pkg: 9 verified dependencies`, exit 0; `package.lock` unchanged | ✓ PASS |
| Public surface | `blood map --sig` | `src/lib.blood` public symbols = `Error`, `Seq<T>`, 8 free `from_*`, 8 `Seq.from_*`, 6 pipeline methods, 23 terminals; no `all`, no aliases, no test fixtures (`Entry`/`FKey`/`sorted_u64`/`char_texts` are `priv` per `blood show --sig`) | ✓ PASS |
| Gate hygiene | `git status --short` before/after | clean (no repo mutations from checks) | ✓ PASS |

### Probe Execution

N/A — no phase-declared probes, no `scripts/*/tests/probe-*.sh` files exist, and plan verification blocks declare only command/grep checks. Phase 1 is a pure in-memory Blood library (no migration/tooling probe surface).

### Requirements Coverage

| Requirement | Source Plan(s) | Description | Status | Evidence |
|-------------|----------------|-------------|--------|----------|
| `PKG-01` | 01-01, 01-02 | `linq` package (name/namespace/MIT/toolchain 0.0.23); runtime dep only `pkg/sql`; test-only `pkg/verify`, `pkg/sql.sqlite`, `pkg/sql.pg` (+ grants); no `main()` | ✓ SATISFIED | `package.blood:1-22`; `package.lock` 9 verified deps; `src/lib.blood:2` `namespace linq`; `LICENSE:1-21` MIT; `blood --version` = `blood 0.0.23 (#304e45c1...)`; no `fn main` in `src/`; `blood check/test/lint` pass |
| `PKG-02` | 01-01, 01-05 | Library passes `blood check`, `blood test`, `blood lint` with lint config configured (incl. `unmarked_copy`) | ✓ SATISFIED | `blood-lint.json` `{"lexicon": true, "allow": []}`; `blood check` → `ok: check`; `blood test` dev + `--release` → 34 passed, `failed=0`; `blood lint` → `ok: 0 lint findings` |
| `PKG-03` | 01-02 | Unified snake_case naming per System.Linq, one canonical operator per operation (no map/filter duplicates), `filter_map` the only documented addition | ✓ SATISFIED | `docs/operators.md:8-62` canonical vocabulary (8/6/23), rules, no aliases; public surface `blood map --sig` matches exactly; no `map`/`filter`/`fold`/`reduce` aliases in `src/`; `filter_map` documented as only addition |
| `PKG-04` | 01-02 | Documented semantic contract: empty sequences, ties, errors, overflow/NaN, order, ownership/move conventions | ✓ SATISFIED | `docs/contract.md:1-179` all required sections (Ownership, Empty sequences, Ties/ordering/NaN, Errors, Overflow/numeric policy, Untrusted keys, Constructors move/clone); matches implementation semantics verified by tests |
| `EAGER-01` | 01-01, 01-05 | `linq.from(...)` / constructors accept `Vec<T>`, `[T]`, `Map<K,V>`, `Set<T>`, `Option<T>`, `str`, `Range` and return `Seq<T>` | ✓ SATISFIED | Per locked D-01/D-04: entry is `from_*` family (8 incl. `from_range_inclusive`), free + `Seq.from_*` (`src/lib.blood:17-115`); `src/source_tests.blood` 9 tests incl. ownership bounds; `src/edge_tests.blood#constructor ownership and order table`; all pass |
| `EAGER-02` | 01-01, 01-03 | `where` filters by predicate preserving order | ✓ SATISFIED | `src/lib.blood:118-126` (`T -> bool`, order preserved); tests `where preserves order and captures` and skeleton pipeline; pass |
| `EAGER-03` | 01-03 | `filter_map` takes `T -> Option<U>` and keeps only `.Some` | ✓ SATISFIED | `src/lib.blood:138-146` (`(move T) -> Option<U>`, skips `.None` per D-07); tests `filter_map keeps Some order`, non-copy `str`, capture; pass |
| `EAGER-04` | 01-01, 01-03 | `select` projects `T -> U` | ✓ SATISFIED | `src/lib.blood:129-135`; tests `select projects owned items`, skeleton, capture; pass |
| `EAGER-05` | 01-03 | `index` gives pairs `(u64, T)` | ✓ SATISFIED | `src/lib.blood:149-157`; test `index yields u64 positions` (0-based), empty matrix; pass |
| `EAGER-21` | 01-03 | `take` and `skip` limit element count | ✓ SATISFIED | `src/lib.blood:160-181` comparison-only counts; test `take and skip edges` (0/len/>len/MAX/empty/compositions); pass |
| `EAGER-24` | 01-03 | `any` and `all` (with/without predicate) short-circuit | ✓ SATISFIED | Per locked D-15/D-16: `any()`/`any_where(pred)`/`all_where(pred)` (no predicate-less `all()`); `src/lib.blood:185-215` `for...else` break; test `any any_where all_where short circuit` counters (1, 2); pass |
| `EAGER-26` | 01-04 | `first`/`first_opt`/`first_or_default`, `last`/`last_opt`; empty `first`/`last` fail `std.NotFound` | ✓ SATISFIED | `src/lib.blood:235-275` `fails { std.NotFound }`; `first_or_default<T: std.Default>`; tests `first and first_opt`, `first_or_default`, `last and last_opt`, empty matrix `try...is_err()`; pass |
| `EAGER-29` | 01-04 | `find`, `find_map`, `position` return `Option` | ✓ SATISFIED | `src/lib.blood:279-310`; test `find find_map position` (match/none/empty, `find_map` skip None, 0-based position); pass |
| `EAGER-31` | 01-03, 01-04 | `min`, `max`, `min_by`, `max_by`, `aggregate`, `count` (→ `u64`, optional predicate) with defined empty/ties semantics | ✓ SATISFIED | `src/lib.blood:218-232` count/count_where → `u64`; `:315-427` min/max/min_by/max_by/aggregate (empty None/seed, first-wins ties, NaN-loses per `std.Ord`); tests `count and count_where`, `min max basic and empty`, `min_by max_by ties pick first`, `aggregate left fold and empty seed`, `src/edge_tests.blood` NaN edge tests; pass |
| `EAGER-33` | 01-01, 01-05 | `to_vec`, `to_map` (duplicate key error), `to_set`, `to_lookup`, `each` | ✓ SATISFIED | `src/lib.blood:430-482`; tests `to_map and duplicate key error` (DuplicateKey before value selector, calls==1), `to_set and to_lookup` (dedup, append order, key order), `each visits in order`, empty matrix, skeleton `to_vec`; pass |

**Coverage:** 15/15 Phase 1 requirements satisfied. Traceability check: the 15 Phase 1 requirement IDs in `.planning/REQUIREMENTS.md` equal the union of PLAN frontmatter `requirements` across 01-01..01-05 (15/15); **orphaned requirements: none**. `PKG-05`, `EAGER-06..20`, `EAGER-22..25`, `EAGER-27..28`, `EAGER-30`, `EAGER-32`, `EAGER-34..35` are mapped to later phases (Phases 2–6) and out of Phase 1 scope.

### Decision Coverage

All trackable CONTEXT.md decisions are honored by shipped artifacts.

- `decision_coverage`: `{ "honored": 16, "total": 16, "not_honored": [] }`
- Locked decisions D-01..D-16 reviewed against code:
  - D-01 no `linq.from(...)`, `from_*` family free + `Seq.from_*` companions; D-02 `from_str -> Seq<std.text.Char>` via `s.chars()`; D-03 `from_map` via `into_entries()` preserving order; D-04 `from_range`/`from_range_inclusive` only; D-05 constructor move/clone ownership table matches signatures and `docs/contract.md`; D-06 consuming `move s: Seq<T>` receivers, no `*_cloned`; D-07 callback ownership (read-borrow predicates, moving select/filter_map/find_map/each/aggregate, borrowing `min_by`/`max_by` keys); D-08 opaque `Seq` + owned terminals + `to_vec` move; D-09 empty sequence rules match all tests; D-10 first-wins ties in `min_by`/`max_by`; D-11 `linq.Error.DuplicateKey` unit enum + `to_map fails { Error }`; D-12 NaN/overflow delegated to `std` with documented NaN-key limitation and no `@overflow(wrap)`; D-13 `aggregate` left fold; D-14 key-borrow first / duplicate check before value selector / `Map.push_entry` append; D-15 `_where` suffix (`any_where`/`all_where`/`count_where`); D-16 no predicate-less `all()`.

### Prohibitions (Must-NOT, judgment-tier)

**12 judgment-tier prohibitions flagged — `unverified-prohibition — human review recommended` (non-authoritative LLM-judge verdicts recorded; no wired mechanical enforcement exists; per ADR-550 D4 they must not be silently absorbed into `passed`).**

| # | Plan/Item | Prohibition (MUST NOT) | Tier | Non-authoritative LLM-judge assessment | Flag |
|---|-----------|-------------------------|------|----------------------------------------|------|
| 1 | 01-01/P1 | put `sql.pg`, `pg`, `tls` or `tls.io` in runtime deps; add an executable entry point to the library package | judgment | COMPLIANT: `package.blood:8-10` runtime `deps` = only `sql`; `sql.pg`/`pg`/`tls`/`tls.io` are test-only (`package.blood:11-21`, `package.lock` `test_only: true`); no `entry`, no `fn main` | ⚠️ unverified-prohibition — human review recommended |
| 2 | 01-01/P2 | introduce `from(...)`, `map_ref`, `filter`/`map` aliases, or cloned variants in the eager core | judgment | COMPLIANT: no `pub fn from(`, no `map_ref`, no `filter`/`map` methods, no `*_cloned` in `src/lib.blood`; only canonical `from_*`/`filter_map`/`where`/`select` | ⚠️ unverified-prohibition — human review recommended |
| 3 | 01-02/P1 | introduce duplicate or alias operator names (`filter`, `map`, `fold`/`reduce`, `all()`, `first_or`, `map_ref`, `from(...)`, `*_cloned`); `filter_map` is the only documented addition | judgment | COMPLIANT: grep checks absent names; public surface (`blood map --sig`) shows canonical names only; `docs/operators.md` documents `filter_map` as the only addition | ⚠️ unverified-prohibition — human review recommended |
| 4 | 01-02/P2 | document an implicit default fallback for empty sequences (no-arg `DefaultIfEmpty()`, no `last_or_default`); `first_or_default` explicit `T: std.Default` only | judgment | COMPLIANT: `docs/contract.md:94-96` explicitly states no implicit fallback/no `last_or_default`; `docs/operators.md:101-102` lists omissions; `first_or_default<T: std.Default>` only | ⚠️ unverified-prohibition — human review recommended |
| 5 | 01-02/P3 | document APIs not implemented in Phase 1 without marking them as later-phase roadmap items | judgment | COMPLIANT: `docs/operators.md:38-42` scope note marks ordering/grouping/joins/set ops/fallible/Num/lazy/DSL/SQL as later phases; `ElementAt` marked future Phase 2; README roadmap + status; docs/contract mentions Phase 2 `sum`/`average` with phase labels | ⚠️ unverified-prohibition — human review recommended |
| 6 | 01-03/P1 | add an `all()` method or alias names (`filter`, `map`) to `Seq<T>`; predicate variants stay `_where`-suffixed | judgment | COMPLIANT: `rg 'fn Seq\.all\('` absent; `blood map --sig` shows `any`/`any_where`/`all_where`/`count`/`count_where`; no `filter`/`map` methods | ⚠️ unverified-prohibition — human review recommended |
| 7 | 01-03/P2 | require `T: Clone` on pipeline operators (`where`, `filter_map`, `select`, `index`, `take`, `skip`); elements move without cloning | judgment | COMPLIANT: signatures `src/lib.blood:118,129,138,149,160,171` have no `Clone` bound; loops move `s.items`; non-Copy `str` pipeline test passes | ⚠️ unverified-prohibition — human review recommended |
| 8 | 01-04/P1 | replace `std.NotFound` with a linq-specific error for empty `first`/`last`; add implicit default fallbacks (`first_or`, `last_or_default`) | judgment | COMPLIANT: `first`/`last` declare `fails { std.NotFound }` and raise it (`src/lib.blood:235,239,260,265`); no `first_or`/`last_or_default` declarations; `first_or_default<T: std.Default>` only | ⚠️ unverified-prohibition — human review recommended |
| 9 | 01-04/P2 | implement `min`/`max`/`min_by`/`max_by` with raw `<`/`>` comparison or custom NaN rejection changing `std.Ord` semantics | judgment | COMPLIANT: `min`/`max` call `std.num.min`/`std.num.max` (`:319,333`); `min_by`/`max_by` use `key_better_min`/`key_better_max` with `std.Ord.unordered` + `std.Ord.cmp` (`:343-364`); no raw `<`/`>` ordering comparisons; NaN both-order tests pass | ⚠️ unverified-prohibition — human review recommended |
| 10 | 01-05/P1 | silently overwrite duplicate keys in `to_map` or swallow `DuplicateKey`; duplicate detection happens before value selector | judgment | COMPLIANT: `to_map` computes `k = key(x)`, checks `out.contains(k)`, `fail Error.DuplicateKey` before `val(x)` (`:439-448`); test `to_map and duplicate key error` asserts error and captured counter `calls == 1` | ⚠️ unverified-prohibition — human review recommended |
| 11 | 01-05/P2 | add runtime NaN-key validation/coercion to hash materializers; document the `std.Map`/`Set` limitation instead | judgment | COMPLIANT: no NaN checks/coercion in `to_map`/`to_set`/`to_lookup` (`:439-474`); `docs/contract.md:109-114` documents `NaN != NaN`/lookup miss limitation; edge test asserts len 3 and `lookup(NaN)` None | ⚠️ unverified-prohibition — human review recommended |
| 12 | 01-05/P3 | require `T: Clone` for `to_vec`/`to_set`/`to_map`/`to_lookup`/`each` or copy the internal `Vec` in `to_vec` | judgment | COMPLIANT: signatures `:430,439,454,466,478` have no `Clone` bound; `to_vec` returns `s.items` directly; no `.clone()` in materializers | ⚠️ unverified-prohibition — human review recommended |

**Prohibition summary:** 12 judgment-tier prohibitions, 0 test-tier prohibitions; 12 flagged `unverified-prohibition — human review recommended` (LLM-judge verdict: 12/12 compliant, non-authoritative; explicit human resolution required per item).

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
| — | — | None: scan of `package.blood`, `blood-lint.json`, `src/*.blood`, `docs/*.md`, `README.md`, `LICENSE` found no debt markers (`TBD`/`FIXME`/`XXX`/`TODO`/`HACK`/`PLACEHOLDER`), no placeholder prose (`coming soon`/`will be here`/`not yet implemented`), no empty implementations/static empty returns (`return {}`/`[]`), no `console.log`, no `fn main`, no `@overflow(wrap)`, no `all()` or alias methods | — | None |

**Anti-patterns:** 0 found (0 blockers, 0 warnings). Note: `docs/operators.md` intentionally names unimplemented later-phase APIs only in roadmap/omission context (required by PKG-03/QUAL-01).

### Human Verification Required

13 items require explicit human confirmation before `status` can become `passed` (see frontmatter `human_verification` for the structured list):

1. **Read docs/contract.md and docs/operators.md end-to-end and compare with 01-CONTEXT.md decisions D-01..D-16** (planner-deferred `<human-check>` harvested from 01-02 Task 2, `human_verify_mode: end-of-phase`).
   - **Test:** Read `docs/contract.md` and `docs/operators.md` end-to-end and compare with `01-CONTEXT.md` decisions D-01..D-16.
   - **Expected:** Every Phase 1 operator name and semantic rule matches the implemented surface and the locked decisions; the C# mapping frame is coherent; nothing documents a non-Phase-1 API as available.
   - **Why human:** Prose completeness and mapping-table quality cannot be fully asserted by grep; only presence anchors are automated.
2. **Review judgment-tier prohibition 01-01/P1** — `sql.pg`/`pg`/`tls`/`tls.io` not runtime deps; no executable entry point. Expected: runtime deps only `sql`; test-only deps/grants; no `main`. Why human: judgment-tier, no wired enforcement — `unverified-prohibition — human review recommended`.
3. **Review judgment-tier prohibition 01-01/P2** — no `from(...)`, `map_ref`, `filter`/`map` aliases, or cloned variants. Expected: absent; canonical names only. Why human: judgment-tier, no wired enforcement — `unverified-prohibition — human review recommended`.
4. **Review judgment-tier prohibition 01-02/P1** — no duplicate/alias operator names; `filter_map` only addition. Expected: absent aliases; naming rules hold. Why human: judgment-tier, no wired enforcement — `unverified-prohibition — human review recommended`.
5. **Review judgment-tier prohibition 01-02/P2** — no implicit default fallback; `first_or_default` explicit `T: std.Default` only. Expected: docs/implementation match. Why human: judgment-tier, no wired enforcement — `unverified-prohibition — human review recommended`.
6. **Review judgment-tier prohibition 01-02/P3** — no unimplemented APIs documented as available. Expected: later-phase items labeled roadmap/omissions. Why human: judgment-tier, no wired enforcement — `unverified-prohibition — human review recommended`.
7. **Review judgment-tier prohibition 01-03/P1** — no `all()`/`filter`/`map` alias; `_where` variants. Expected: predicate variants `_where`-suffixed; no `all()`. Why human: judgment-tier, no wired enforcement — `unverified-prohibition — human review recommended`.
8. **Review judgment-tier prohibition 01-03/P2** — no `T: Clone` on pipeline operators. Expected: no Clone bound; moves without cloning. Why human: judgment-tier, no wired enforcement — `unverified-prohibition — human review recommended`.
9. **Review judgment-tier prohibition 01-04/P1** — `std.NotFound` for empty `first`/`last`; no implicit fallbacks. Expected: `fails { std.NotFound }`; no `first_or`/`last_or_default`. Why human: judgment-tier, no wired enforcement — `unverified-prohibition — human review recommended`.
10. **Review judgment-tier prohibition 01-04/P2** — `min`/`max`/`min_by`/`max_by` use `std` ordering, not raw comparison/custom NaN rejection. Expected: `std.num.min/max`, `std.Ord.unordered`/`cmp`. Why human: judgment-tier, no wired enforcement — `unverified-prohibition — human review recommended`.
11. **Review judgment-tier prohibition 01-05/P1** — no silent duplicate overwrite/`DuplicateKey` swallow; duplicate check before value selector. Expected: `Error.DuplicateKey` raised before `val(x)`. Why human: judgment-tier, no wired enforcement — `unverified-prohibition — human review recommended`.
12. **Review judgment-tier prohibition 01-05/P2** — no runtime NaN-key validation; document `std.Map`/`Set` limitation. Expected: no NaN checks; limitation documented/tested. Why human: judgment-tier, no wired enforcement — `unverified-prohibition — human review recommended`.
13. **Review judgment-tier prohibition 01-05/P3** — no `T: Clone` on materializers; `to_vec` moves internal Vec. Expected: no Clone bound; `s.items` returned. Why human: judgment-tier, no wired enforcement — `unverified-prohibition — human review recommended`.

### Gaps Summary

**No gaps found.** All 29/29 must-haves verified (5 roadmap SCs + 24 plan truths), 13/13 artifacts exist and substantive, 12/12 key links wired, 15/15 Phase 1 requirements satisfied (0 orphaned), 16/16 CONTEXT decisions honored, 0 anti-patterns, 0 blockers/warnings; automated gates are green in dev and release (`blood check` ok, `blood test` 34/34, `blood test --release` 34/34, `blood lint` 0 findings, `blood pkg lock --offline` 9 verified dependencies) and the 01-REVIEW findings are all confirmed fixed (WR-01..03, IN-01..03).

Status is `human_needed` (not `passed`) only because human-verification items remain: the planner-deferred prose review `<human-check>` from 01-02 Task 2 (`workflow.human_verify_mode = end-of-phase`) and 12 judgment-tier prohibitions flagged `unverified-prohibition — human review recommended` (ADR-550 D4 — never silently absorbed into `passed`).

### Verification Metadata

**Verification approach:** Goal-backward (ROADMAP Phase 1 success criteria + PLAN must_haves)
**Must-haves source:** ROADMAP.md Phase 1 Success Criteria + `01-01..01-05-PLAN.md` frontmatter (24 plan truths)
**Automated checks:** 6/6 gate commands passed (`blood check`, `blood test`, `blood test --release`, `blood lint`, `blood pkg lock --offline`, `blood test --list`); `verify.artifacts` 19/19 passed; `verify.key-links` 12/12 verified; `verify.commits` 22/22 valid; decision coverage 16/16 honored
**Human checks required:** 13 (1 harvested `<human-check>` + 12 judgment-tier prohibitions flagged)
**Total verification time:** ~7 min

---
*Verified: 2026-12-26T15:01:01Z*
*Verifier: the agent (gsd-verifier)*
