---
phase: "02"
slug: "eager-operator-breadth-native-sources"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-26"
---

# Phase 02 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| In-memory collections → Seq<T> eager operators | Caller-owned elements/keys flow through grouping, joins, set ops, ordering, slicing; no network/FS/untrusted input boundary in Phase 2 | Caller-owned values/keys |
| Blood package manager → package.blood/package.lock | No manifest/lock changes; 9 first-party .Blood deps pinned v0.0.23 | Manifest/lock hashes |
| Closure callbacks → fallible operators | Inline closures may fail with generic E via implicit failure row; errors propagate via ? | Caller error values |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-02-01 | Tampering / Denial of Service | `Seq.element_at`, `Seq.element_at_opt` index scan | high | mitigate | `u64` equality loop without Vec indexing; no subtraction from the index; out-of-range incl. `std.u64.MAX` and empty fails `std.NotFound` or returns `.None`; tested by `element_at and element_at_opt edges`. | closed |
| T-02-02 | Repudiation | `Seq.single`, `Seq.single_opt` multi-match handling | medium | mitigate | `linq.Error.MultipleMatches` unit variant; empty `single` -> `std.NotFound`, >1 -> `MultipleMatches`; reads at most two elements; test `single and single_opt errors` with exhaustive `catch` arms. | closed |
| T-02-03 | Tampering | `Seq.contains`, `Seq.sequence_equal` equality comparison | low | accept | Pure in-memory `std.Eq` predicates with no untrusted boundary and no panic; tests cover empty, order, length and non-Copy `str` needles. | closed |
| T-02-04 | Tampering | docs drift for `MultipleMatches` and the new mapping rows | medium | mitigate | `docs/contract.md` and `docs/operators.md` updated in the same tasks and asserted by grep anchors (`ElementAtOrDefault`, `SingleOrDefault`, `MultipleMatches`) (D-14). | closed |
| T-02-SC | Tampering | `pkg` dependency installs (Blood `.Blood` packages) | high | mitigate | Package-legitimacy gate: no manifest/lock change; `blood pkg lock --offline` still reports 9 verified first-party `.Blood` dependencies pinned to v0.0.23 with blake3 lock hashes; no `[SLOP]`/`[SUS]` packages. | closed |
| T-02-05 | Denial of Service | `group_by`, `join`, `group_join`, set ops hashing of caller keys | medium | accept | Phase 2 has no network/untrusted-input boundary; `docs/contract.md` records that `std.Map`/`std.Set` are unseeded and future untrusted-key paths need `std.SecureMap` or sort-based grouping (D-12); no runtime guard. | closed |
| T-02-06 | Tampering | NaN keys in `group_by`, `join`, set ops | low | accept | Inherited `std.Map`/`std.Set` `NaN != NaN` limitation documented; explicit tests assert `distinct([NaN, NaN, 1.0])` length 3 and `group_by` NaN length 3; no runtime NaN guard (D-12). | closed |
| T-02-07 | Denial of Service | `join` cartesian match blow-up with duplicate keys | low | accept | Output size is bounded by caller input; no hidden caps (D-12 policy); ordering/duplicates tested with small fixtures and documented as caller responsibility. | closed |
| T-02-08 | Tampering | set-op ordering broken by `Map.remove` or `Set.items()` clones | medium | mitigate | Operators never remove from maps; owned elements recovered with `Map` + `into_entries()` bound to a local; first-occurrence ordering tested for all eight methods (D-05). | closed |
| T-02-09 | Tampering / Denial of Service | `Seq.sum` integer overflow | high | mitigate | `sum` folds with `Num.checked_add` (`std.<T>.checked_add`) and `fails std.Overflow`; empty returns `zero`; tests cover `u8 [200,100]`, `u64 [MAX,1]`, `i8` MAX/MIN overflow; float `checked_add` documented as `+` (Infinity/NaN, never fails). | closed |
| T-02-10 | Tampering / Denial of Service | `range(start, count)` overflow and `count == 0` underflow | high | mitigate | Early return when `count == 0`; `start.checked_add(count - 1)?` fails `std.Overflow` before any `start + i`; tests cover `(MAX,1)`, `(MAX,0)`, `(MAX-1,2)` and overflow `(MAX,2)`, `(MAX-1,3)`. | closed |
| T-02-11 | Denial of Service | `chunk(0)` non-termination / divide-by-zero | high | mitigate | `if size == 0 { return Seq { items: out } }` early return; test `chunk sizes and zero guard` asserts count 0; huge `repeat`/`range` counts documented caller responsibility. | closed |
| T-02-12 | Tampering | `average` `f64` accumulation and `Num.div` plain `/` traps | low | accept | `average` converts via `Num.to_f64`, accumulates in `f64`, empty -> `std.NotFound`; values > 2^53 lose precision (documented); `Num.div` is plain `/` per D-08 / Open Q7 and is never called by `sum`/`average`; traps documented in 02-06. | closed |
| T-02-13 | Tampering | `zip` silently returning the wrong suffix on unequal lengths | medium | mitigate | Reverse both `Vec`s then `try_pop()` in lockstep, breaking when the right side empties; tests cover both shorter-side directions, empty and mixed types. | closed |
| T-02-14 | Repudiation | failure swallowing in fallible `select`/`where`/`aggregate`/`each` and `collect_result` | medium | mitigate | `?` after every callback/result inside the implicit `fails E` row; tests assert short-circuit counters and `try` errors via concrete `fails { Bang }` helpers; `collect_result` returns the first `.Err` and never processes later items. | closed |
| T-02-15 | Tampering | slice helpers colliding with std inherent names or consuming the borrowed slice | medium | mitigate | Scalar-only `CountExt<T>` names `count_where`/`any_where`/`all_where`/`position`; free functions take `xs: [T]` read-borrow; tests assert sources stay readable and `blood lint` reports 0 findings. | closed |
| T-02-16 | Tampering | in-place implicit `fails E` signature change breaking Phase 1 callers | high | mitigate | `E` stays implicit (never in `<...>`), so infallible closures produce no failure row and need no `?`; full `blood test` runs all 34 Phase 1 tests plus the fallible tests; `blood check` validates effect inference. | closed |
| T-02-17 | Denial of Service | slice clone allocations on caller-controlled slices | low | accept | Output size is bounded by input; `T: Copy`/`T: Clone` bounds are explicit in the signatures; slice layer is a non-consuming helper entry documented in 02-06 (D-11). | closed |
| T-02-18 | Tampering | unstable sort or tie-group misalignment in `Ordered<T>` | high | mitigate | `Vec.sort_by` stable comparator + `groups: Vec<u64>` packed from equal-key runs (`std.Ord.cmp == .Equal`); `then_by`/`then_by_descending` re-sort by `(old_group, new_key)` then re-compress; tests assert exact tie orders and the triple chain; `?` on every failing delegation prevents `unhandled_failure`. | closed |
| T-02-19 | Tampering | NaN ordering divergence from C# (`std.Ord.cmp` puts NaN last ascending, first descending) | medium | mitigate | Documented later in `docs/contract.md` + C# mapping notes (02-06); tests assert NaN last ascending, NaN first descending and NaN tie refinement; no custom NaN rejection (D-01, D-12). | closed |
| T-02-20 | Repudiation | delegated fallible terminal failures swallowed by `Ordered` | medium | mitigate | Every failing delegation uses `?` and preserves the failure row (`std.NotFound`, `std.Overflow`, `Error`, implicit `E`); tests exercise `to_map` duplicate, empty `first`, multi `single`, `sum` overflow and fallible `aggregate`/`where`. | closed |
| T-02-21 | Denial of Service | large `Ordered` inputs allocate `Vec<(T, K)>` plus groups per step | low | accept | Working memory is bounded by input length; one stable sort per ordering step; eager buffering documented with the ordered builder (D-01). | closed |
| T-02-22 | Tampering | documentation drift from implemented semantics (C# NaN order, `average` f64 accumulation, `Option` keys in SQL, error variants) | medium | mitigate | Docs updated from verified 02-RESEARCH semantics (NaN last ascending/first descending; average f64 precision > 2^53; Option keys in-memory only; `Error.MultipleMatches`); grep anchors for `MultipleMatches`, `CountExt`, `OrderBy`, `ThenBy`, `GroupBy`, `SelectMany`, `SequenceEqual`, `order_by_with`; human prose review noted in the plan verification. | closed |
| T-02-23 | Tampering | README/manifest mismatch (dependency/grants, test-only caveat, main entry) | medium | mitigate | `blood pkg lock --offline` still reports `pkg: 9 verified dependencies`; manifest/lock untouched; README keeps the exact `Dep { name: "linq", caps: [.Clock] }` line and the `sql.pg`/`pg`/`tls` test-only caveat; no `fn main` gate in `src/`. | closed |
| T-02-24 | Denial of Service | Phase gate regressions in existing 34 tests or lint after docs edits | medium | mitigate | Full gate runs `blood check && blood test && blood test --release && blood lint` and asserts `failed=0` in both modes and `ok: 0 lint findings`; `blood pkg lock --offline` verifies dependency integrity. | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| R-01 | T-02-03 | Accepted per Phase 2 threat model; documented limitation/caller responsibility | autonomous-agent (user autonomous directive) | 2026-12-26 |
| R-02 | T-02-05 | Accepted per Phase 2 threat model; documented limitation/caller responsibility | autonomous-agent (user autonomous directive) | 2026-12-26 |
| R-03 | T-02-06 | Accepted per Phase 2 threat model; documented limitation/caller responsibility | autonomous-agent (user autonomous directive) | 2026-12-26 |
| R-04 | T-02-07 | Accepted per Phase 2 threat model; documented limitation/caller responsibility | autonomous-agent (user autonomous directive) | 2026-12-26 |
| R-05 | T-02-12 | Accepted per Phase 2 threat model; documented limitation/caller responsibility | autonomous-agent (user autonomous directive) | 2026-12-26 |
| R-06 | T-02-17 | Accepted per Phase 2 threat model; documented limitation/caller responsibility | autonomous-agent (user autonomous directive) | 2026-12-26 |
| R-07 | T-02-21 | Accepted per Phase 2 threat model; documented limitation/caller responsibility | autonomous-agent (user autonomous directive) | 2026-12-26 |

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
