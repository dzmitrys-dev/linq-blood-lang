---
phase: "03"
slug: "lazy-std-iter-core"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-26"
---

# Phase 03 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Caller iterator/I: std.Iter<T> → Lazy adapters/terminals | Caller-owned elements and callbacks flow through lazy single-pass pipelines; no network/FS/untrusted input boundary in Phase 3 | Caller-owned items |
| Policy traits/structs → lazy adapters | Inline capturing closures only in terminals; stored callbacks are capture-free fn pointers or policy structs | Caller state values |
| Blood package manager → package.blood/package.lock | No manifest/lock changes; 9 first-party .Blood deps pinned v0.0.23 | Manifest/lock hashes |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-03-01 | Denial of Service / Tampering | `Lazy.take`, `Lazy.skip`, `Lazy.index` counters | high | mitigate | `take` returns `.None` before pulling when `left == 0` and decrements only after a pull; `skip` loops `while left > 0` and clears `left = 0` on source end without subtracting below zero; `index` increments a `u64` (wraps only after 2^64 elements); tests cover `take(0)`, `take(std.u64.MAX)`, `skip(std.u64.MAX)` in `lazy take skip take_while skip_while`. | closed |
| T-03-02 | Tampering | stored callback fields in `WhereIt`/`SelectIt`/`FilterMapIt`/`SelectManyIt`/`TakeWhileIt`/`SkipWhileIt` | high | mitigate | Struct fields are capture-free `fn` pointers only (no `dyn`, no closure storage, no `@derive(Copy)` on cursors); Blood rejects capturing/effectful closures with `unsupported closure`/`convention_mismatch` (documented in 03-RESEARCH Pitfall 2/4); adapters are affine and `move self` prevents duplicated cursors. | closed |
| T-03-03 | Tampering / Repudiation | `.None` revival on non-fused custom iterators and double consumption | medium | mitigate | `fuse` makes `.None` sticky; `Lazy` and adapters are move-only affine values (no `Copy`); tests `lazy chain zip index fuse` (LazyRevive raw vs fused) and `lazy one shot cursor` prove the cursor contract; docs sync follows in Plan 03-06 (D-07). | closed |
| T-03-04 | Resource exhaustion / misleading perf | streaming adapters promising zero allocation | medium | mitigate | All streaming adapters hold only scalar/`fn`/`Option<J>` fields (no `Vec`/`Map`); six private `@budget(max_heap_allocs: 0)` wrappers cover the streaming chains in dev and release (`lazy_budget_tests.blood`); `blood-lint.json` `affine` list keeps lint clean without disabling checks (`allow` stays empty). | closed |
| T-03-05 | Tampering | supply chain / capabilities | high | mitigate | No package additions or edits: `package.blood`/`package.lock` untouched, no `ffi`/`std.Unsafe`/`main()`, `blood pkg lock --offline` still reports `pkg: 9 verified dependencies`; all code uses pinned Blood 0.0.23 std. | closed |
| T-03-SC | Tampering | pkg dependency installs (Blood `.Blood` packages) | high | mitigate | Package-legitimacy gate: no manifest/lock change and no `blood pkg add`; `blood pkg lock --offline` verifies the 9 existing first-party `.Blood` dependencies pinned to v0.0.23; no `[ASSUMED]`/`[SUS]`/`[SLOP]` packages. | closed |
| T-03-06 | Tampering | trait method result/state contract (`Pred.check`, `MapFn.apply`, `FilterMapper.apply`) | high | mitigate | Trait methods are declared read-borrowing `p: Self`/`m: Self` and returning owned `bool`/`U`/`Option<U>` with `from {}`; state mutation is a compile error; no stored closures/effects; tests cover Copy and non-Copy Vec state; wrong-form calls fail at compile time (`type_mismatch`/`convention_mismatch` documented in 03-RESEARCH Pitfalls 1/9). | closed |
| T-03-07 | Resource exhaustion / misleading perf | non-Copy policy state cloned or allocated per item | medium | mitigate | `P` is moved into the adapter once and read-borrowed on each `next`; `lazy_budget_policies` (copy policies) passes `@budget(max_heap_allocs: 0)` in dev + release; `LazyKeepBelow`/`LazyAddAny` Vec state tests prove non-Copy state works without per-item copies. | closed |
| T-03-08 | Repudiation / UX | policy vs fn-pointer ambiguity and namespace drift | medium | mitigate | `_with` is the single documented policy suffix (no `_p`/`_policy`/base-name overloads); `src/lazy_consumer_tests.blood` proves qualified `impl linq.Pred<u64>` and `linq.iter.Lazy<std.Range, u64>` compile; `docs/operators.md` documents both forms and examples in Plan 03-06; `blood lint` lexicon stays clean. | closed |
| T-03-09 | Tampering | supply chain / capabilities | high | mitigate | No package/lock edits; `blood pkg lock --offline` still reports `pkg: 9 verified dependencies`; no `ffi`/`std.Unsafe`/`main()`. | closed |
| T-03-10 | Tampering / corruption | UTF-8 text decoding in `from_str`, `from_chars`, `from_char_indices` | high | mitigate | All text converters iterate `s.chars()` / `chars()` / `char_indices()` scalar APIs (no byte indexing, no `str` slicing); `from_str` owns copied scalars and leaves the `str` usable; `Char` is not hashable in 0.0.23 (documented); test verifies `"a😀б"` yields 3 scalars and converts back to `["a", "😀", "б"]`. | closed |
| T-03-11 | Tampering | generic container extraction (`VecIter`/`OptionIter` and owner converters) | high | mitigate | `T: std.Storable` bounds on `VecIter`/`OptionIter` and owning converters; `Vec.reverse()` + `try_pop()` for Vec order, `std.Option.take` for OptionIter; `Chars`/`CharIndices` are never held across generic terminals (owned copies via `from_chars`/`from_char_indices`; direct `from(chars)` concrete `for` tested and limitation documented in 03-RESEARCH Pitfall 5 and docs in 03-06); no `@derive(Copy)`. | closed |
| T-03-12 | Repudiation / ownership surprise | move versus clone semantics of converters | medium | mitigate | `from_vec`/`from_map`/`from_option` move with no clone; `from_slice`/`from_set` clone under explicit `T: Clone` bounds; tests assert the source slice stays readable and converter order is preserved; `///` docs per converter and the contract source table in Plan 03-06. | closed |
| T-03-13 | Resource exhaustion | owning staging allocation | medium | mitigate | Each converter allocates exactly one `Vec` sized by the finite caller input (plus no extra clone in `from_vec`/`from_map`); `from_vec` reverses in place; `from_str` copies scalars once; no hidden double buffers; large/infinite inputs remain caller responsibility and are documented. | closed |
| T-03-14 | Tampering / Denial of Service | `Lazy.sum`, `Lazy.average`, `Lazy.element_at*` bounds and arithmetic | high | mitigate | `sum` uses `linq.Num.checked_add` (`std.Overflow`); `average` accumulates `f64` with `u64` count and fails `std.NotFound` on empty (no integer sum overflow inherited); `element_at*` scan with a `u64` equality counter, no Vec indexing and no subtraction, so empty and `std.u64.MAX` never trap; tests cover overflow, empty, out-of-range and `std.u64.MAX`. | closed |
| T-03-15 | Repudiation | failure swallowing or wrong typed error in terminals | high | mitigate | `to_map` computes the key first and fails `linq.Error.DuplicateKey` before the value selector; `first`/`last`/`element_at`/`average` fail `std.NotFound`; `sum` fails `std.Overflow`; `aggregate`/`each` propagate `?` and stop at the first failure; `collect_result` returns the first `.Err` and stops; tests assert exact errors with exhaustive `match`/`try` arms (no catch-all). | closed |
| T-03-16 | Denial of Service | hash collections and NaN keys in `to_map`/`to_set` | medium | accept | Inherits unseeded `std.Map`/`std.Set` HashDoS and the `NaN != NaN` limitation documented in `docs/contract.md` (03-06); no untrusted network boundary in Phase 3 and no runtime guard per D-12; `docs/contract.md` documents `std.SecureMap`/sort-based future path. | closed |
| T-03-17 | Tampering | semantic divergence from the Phase 1/2 eager contract (empty/ties/NaN/duplicate key) | medium | mitigate | Reuses `std.num.min`/`max`, `std.Ord.unordered`/`cmp` via duplicated `lazy_key_better_min`/`max` helpers matching `src/lib.blood`, `linq.Num.checked_add`/`to_f64`, and the D-14 to_map ordering; tests cover empty, ties-first, NaN-loses, overflow and duplicate-key; contract docs updated in 03-06. | closed |
| T-03-18 | Denial of Service | unbounded source combined with full-buffer adapters (`distinct`, `reverse`, `order_by`, `group_by`, `distinct_by`) | high | mitigate | `chunk` holds at most one chunk buffer and returns `.None` without pulling for `chunk(0)`; full-buffer adapters are explicitly documented as buffering (eager at call for key adapters, first-`next` for `distinct`/`reverse`) in `///` docs and `docs/contract.md` (03-06); streaming alternatives (`where`, `take`, `take_while`, `fuse`) remain O(1) memory; finite-input callers are documented as responsible; no runtime cap is added per D-12. | closed |
| T-03-19 | Tampering / correctness | NaN and unseeded hash keys in `distinct`, `group_by`, `distinct_by` | medium | accept | Inherited `std.Map` `NaN != NaN` limitation (repeated NaN keys insert separately) and unseeded HashDoS attack surface are documented in `docs/contract.md` (03-06); tests assert the NaN `distinct` length-3 behavior; no runtime guard per D-12 and no network boundary in Phase 3. | closed |
| T-03-20 | Tampering / state-machine bug | `ChunkIt` field moves, `ReverseIt` double-reverse, stable sort ties, `fn(T) -> K` stored in `impl next` (`view_escapes`) | high | mitigate | `ChunkIt` uses `std.mem.take(mut s.cur)` to restore the field; `collect_reversed` stores encounter order and `try_pop` yields reversed once; `sort_keyed_pairs` uses stable `Vec.sort_by` + `std.Ord.cmp` in a free helper (no closures in `impl next`); key adapters drain eagerly in free method bodies (no `fn(T) -> K` field in `impl next`); tests cover chunk(0)/trailing, reverse over Range/str, stable ties and tuple keys; `T: std.Storable`/`K: Storable` bounds enforced at compile time. | closed |
| T-03-21 | Resource exhaustion / misleading perf | hidden or mislabeled allocation cost of buffering adapters | medium | mitigate | No `@budget(max_heap_allocs: 0)` on buffering adapters or `src/lazy_buffer_tests.blood`; a dedicated test measures `std.perf.heap_allocs()` delta > 0 for `reverse` over `0..100`; docs state timing and allocation explicitly in Plan 03-06; affine entries (no `@derive(Copy)`) keep one-shot semantics. | closed |
| T-03-22 | Tampering | documentation drift from implemented Form L semantics | high | mitigate | `docs/contract.md` and `docs/operators.md` updated from verified 03-RESEARCH/03-01..03-05 behavior (one-shot cursor + fuse, streaming vs buffering timing, Storable bounds, policy `_with`, Chars limitation, Result core, NaN/hash inheritance); grep anchors assert `Form L`, `one-shot`, `buffering`, `where_with`, `from_chars`, `ok_values`, `Storable`, `fuse`, `linq.iter.from`; prose review recorded in the plan verification. | closed |
| T-03-23 | Tampering | README/manifest mismatch (dependency/grants, caveat, main entry) | medium | mitigate | README keeps the exact `Dep { name: "linq", caps: [.Clock] }` line, the transitive `pkg/sql` explanation and the `sql.pg`/`pg`/`tls`/`tls.io` test-only unaudited crypto/TLS caveat; `blood pkg lock --offline` still prints `pkg: 9 verified dependencies`; guard command checks no top-level `fn main` in `src/`. | closed |
| T-03-24 | Repudiation / misleading claims | performance and security over-claims in docs (buffering zero-alloc, HashDoS-safe hashing, re-enumerable pipelines) | medium | mitigate | Contract explicitly separates streaming (zero allocation, `@budget` proven) from buffering (deferred/eager-at-call, measured with `heap_allocs`), documents one-shot cursor semantics and the unseeded `std.Map`/`std.Set` hash/NaN limitation with no runtime guard; operators omissions list lazy `single*`/`contains`/`sequence_equal`/`to_lookup`/`then_by`/`order_by_descending`/`concat` alias; anchors include `buffering`, `Storable`, `fuse`. | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| R-01 | T-03-16 | Accepted per Phase 3 threat model; documented limitation/caller responsibility | autonomous-agent (user autonomous directive) | 2026-12-26 |
| R-02 | T-03-19 | Accepted per Phase 3 threat model; documented limitation/caller responsibility | autonomous-agent (user autonomous directive) | 2026-12-26 |

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-26 | 25 | 25 | 0 | autonomous orchestrator / gsd-verifier evidence |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-26
