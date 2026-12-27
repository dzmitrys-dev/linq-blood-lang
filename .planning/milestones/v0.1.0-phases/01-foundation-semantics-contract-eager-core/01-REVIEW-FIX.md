---
phase: 01-foundation-semantics-contract-eager-core
fixed_at: 2026-12-26T14:53:09Z
review_path: .planning/phases/01-foundation-semantics-contract-eager-core/01-REVIEW.md
iteration: 1
findings_in_scope: 6
fixed: 6
skipped: 0
status: all_fixed
---

# Phase 01: Code Review Fix Report

**Fixed at:** 2026-12-26T14:53:09Z
**Source review:** .planning/phases/01-foundation-semantics-contract-eager-core/01-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 6
- Fixed: 6
- Skipped: 0

REVIEW.md itself is left unchanged (it has a single writer, `gsd-code-reviewer`); the
per-finding disposition ledger is produced by the orchestrator from this report.

## Fixed Issues

### WR-01: Избыточные generic-ограничения в `from_map` и `from_set`

**Files modified:** `src/lib.blood`, `docs/contract.md`, `src/source_tests.blood`
**Commit:** 79f0f84
**Applied fix:** Removed the unnecessary `K: std.Eq + std.Hash` bound from `from_map` and `Seq.from_map` (now `<K, V>`) and the unnecessary `T: std.Eq + std.Hash` bound from `from_set` and `Seq.from_set` (now `<T: std.Clone>`), keeping only what `Map.into_entries()` / `Set.items()` require. Synced the constructor ownership table and bounds summary in `docs/contract.md`. Added a compile-time regression test in `src/source_tests.blood` using a private `BareKey` type with only `@derive(Copy)` (no `Eq`/`Hash`), exercising `from_map`, `Seq.from_map`, `from_set`, and `Seq.from_set`.

### WR-02: Test fixtures и helpers экспортируются в публичный namespace `linq`

**Files modified:** `src/source_tests.blood`
**Commit:** 4e78e38
**Applied fix:** Marked the test fixtures and helpers `priv`: `Entry`, `FKey`, `sorted_u64`, and `char_texts` (the new `BareKey` added by WR-01 was already private). Sibling `*_tests.blood` files in `namespace linq` still compile and pass; `blood map --sig` no longer lists any of these names as public API and `blood show --sig linq.Entry` reports `priv struct linq.Entry`.

### WR-03: Не проверена симметрия NaN в `min`/`max`/`min_by`/`max_by` (ordered-then-NaN)

**Files modified:** `src/edge_tests.blood`
**Commit:** e80db55
**Applied fix:** Added the reverse-order NaN symmetry cases to `min max min_by max_by skip NaN`: `min`/`max` over `[1.0, NaN]` must return ordered `1.0` (not NaN), and `min_by`/`max_by` over keys `[1.0, NaN]` must return the element with ordered key (`id == 1`). The existing NaN-first and all-NaN (keeps first) assertions remain. This exercises the `std.Ord.unordered(candidate)` branch in `key_better_min`/`key_better_max` and the second-argument NaN handling of `std.num.min/max`.

### IN-01: `docs/operators.md` неточно описывает C# result-projector для `Aggregate`

**Files modified:** `docs/operators.md`
**Commit:** d40a94d
**Applied fix:** Rewrote the `Aggregate` Notes row to state the accurate Phase 1 contract (aligned with D-13): left fold `(move A, move T) -> A`; no result-projector overload in v1 — apply the result transformation to the returned `A` as a plain function/closure (or fold it into `f`); `aggregate` returns a scalar, not a `Seq`.

### IN-02: Документированный порядок `from_set`/`to_set`/`to_map` не закреплён assertions

**Files modified:** `src/source_tests.blood`, `src/edge_tests.blood`, `src/terminal_tests.blood`
**Commit:** ac5f1c3
**Applied fix:** Added assertions pinning the documented insertion/encounter order: `from_set` inserts 3, 1, 3 and must yield `[3, 1]` (covered in both `from_set yields unique items` and `constructor ownership and order table`); `to_map` over `[2, 1]` must expose keys `[2, 1]`; `to_set` over `[3, 1, 3]` must expose items `[3, 1]`. Also pinned `from_range_inclusive` at the `u64::MAX` boundary (`[std.u64.MAX - 1, std.u64.MAX]`).

### IN-03: Тавтологическая проверка `Error.DuplicateKey == Error.DuplicateKey`

**Files modified:** `src/skeleton_tests.blood`
**Commit:** 9514717
**Applied fix:** Replaced the tautological `assert Error.DuplicateKey == Error.DuplicateKey` with a real behavioral check: `to_map` over `[1, 1]` is caught with `try` and the `.Err(e)` branch asserts `e == Error.DuplicateKey` (`.Ok(_)` asserts `false`).

## Verification

All gates ran in the isolated review-fix worktree
(`/home/dzmitry/Coding/linq-blood-lang/.claude/worktrees/rf-01-753945-1798296537`,
temporary branch `gsd-reviewfix/01-753945`) before teardown, and were re-run in the main
checkout after fast-forward to confirm the same results.

| Gate | Result (worktree / main re-run) |
|---|---|
| `blood check` | `ok: check` / `ok: check` |
| `blood test` | `ok listed=0 picked=34 passed=34 failed=0` (executed=0 cached=34) / `ok listed=0 picked=34 executed=14 passed=34 failed=0 skipped=0 refused=0 cached=20` |
| `blood test --release` | `ok listed=0 picked=34 executed=34 passed=34 failed=0 skipped=0 refused=0` / `ok listed=0 picked=34 executed=34 passed=34 failed=0 skipped=0 refused=0` |
| `blood lint` | `ok: 0 lint findings` / `ok: 0 lint findings` |
| `blood pkg lock --offline` | `pkg: 9 verified dependencies` (`package.lock` unchanged) / `pkg: 9 verified dependencies` (`package.lock` unchanged) |
| Public fixture check | `blood map --sig` contains no `Entry`, `FKey`, `sorted_u64`, `char_texts`, or `BareKey` in package public symbols; `blood show --sig linq.Entry` reports `priv struct linq.Entry` |

---

_Fixed: 2026-12-26T14:53:09Z_
_Fixer: the agent (gsd-code-fixer)_
_Iteration: 1_
