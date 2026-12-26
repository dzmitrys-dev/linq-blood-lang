---
phase: 02-eager-operator-breadth-native-sources
fixed_at: 2026-12-26T17:05:34Z
review_path: .planning/phases/02-eager-operator-breadth-native-sources/02-REVIEW.md
iteration: 1
findings_in_scope: 4
fixed: 4
skipped: 0
status: all_fixed
---

# Phase 02: Code Review Fix Report

**Fixed at:** 2026-12-26T17:05:34Z
**Source review:** .planning/phases/02-eager-operator-breadth-native-sources/02-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 4
- Fixed: 4
- Skipped: 0

REVIEW.md itself is left unchanged (it has a single writer, `gsd-code-reviewer`); the
per-finding disposition ledger is produced by the orchestrator from this report.

## Fixed Issues

### WR-01: `linq.Num.add` документирован как unchecked, но трапает на integer overflow; trap-политика `Num.add` не отражена в docs

**Files modified:** `src/num.blood`, `docs/contract.md`, `docs/operators.md`
**Commit:** 3542ea8
**Applied fix:** Переписал doc-комментарии trait `Num` и метода `add` в `src/num.blood`: `add` теперь описан как обычное `a + b`, где integer overflow в checked-арифметике Blood трапает `integer_overflow` (не typed failure; для типизированной ошибки — `checked_add` → `std.Overflow`), а floats следуют IEEE 754 (`Infinity`/`NaN` без trap). Синхронизировал `docs/contract.md` (раздел Overflow and numeric policy) и `docs/operators.md` (раздел `linq.Num`), явно указав trap-поверхность integer `Num.add`, IEEE/NaN-семантику float и что `sum`/`average` не вызывают `Num.add`.

### IN-01: Caveat для `CountExt` неполон: typed literal недостаточно для method-call предикатов по non-Copy `T`

**Files modified:** `docs/contract.md`, `docs/operators.md`, `src/slice_tests.blood`
**Commit:** d10e70d
**Applied fix:** Дополнил caveat в `docs/contract.md` и `docs/operators.md` (включая mapping-row для slice layer): для non-Copy `T` с вызовом метода на элементе typed literal сам по себе недостаточен — нужна аннотация параметра closure (`{ w: str => w.len() > 1u64 }`) или сравнение с typed local. Добавил regression test `count ext non copy annotated predicates` в `src/slice_tests.blood`, покрывающий `count_where`/`any_where`/`all_where`/`position` на `Vec<str>` и `[str]` с аннотированным параметром, а также typed-local вариант.

### IN-02: Нет non-Copy regression-тестов для grouping, joins, set ops и access terminals

**Files modified:** `src/group_join_tests.blood`, `src/set_ops_tests.blood`, `src/access_tests.blood`
**Commit:** 7df5f96
**Applied fix:** Добавил non-Copy (`str`) regression-тесты: `group_by`/`join`/`group_join` на `char_texts(...)` с строковыми ключами `w.clone()` (и length-ключами для проверки порядка outer-then-inner) в `src/group_join_tests.blood`; `distinct`/`union`/`intersect`/`except` и все `_by` варианты на строках (clone-key и len-key) в `src/set_ops_tests.blood`; `single`/`single_opt`/`element_at`/`element_at_opt` (включая error/multi-match пути) на `char_texts(...)` в `src/access_tests.blood`.

### IN-03: Дублирование тел `any_where`/`all_where`/`position` в двух `CountExt` impl

**Files modified:** `src/slice.blood`
**Commit:** 2918fa2
**Applied fix:** Вынес приватные helpers `any_where_slice`, `all_where_slice` и `position_slice` по образцу `count_where_slice`; оба impl `CountExt<T>` (`Vec<T>` через `s.view_of()`, `[T]` напрямую) делегируют им, сохраняя short-circuit/индексную семантику и bounds.

## Verification

All gates ran in the isolated review-fix worktree
(`/home/dzmitry/Coding/linq-blood-lang/.claude/worktrees/rf-02-1387820-1798304505`,
temporary branch `gsd-reviewfix/02-1387820`) before teardown, and were re-run in the main
checkout after fast-forward to confirm the same results.

| Gate | Result (worktree / main re-run) |
|---|---|
| `blood check` | `ok: check` / `ok: check` |
| `blood test` | `ok listed=0 picked=73 executed=0 passed=73 failed=0 skipped=0 refused=0 cached=73` (full dev run during fixes: `executed=71 passed=73 failed=0 skipped=0 refused=0 cached=2`) / `ok listed=0 picked=73 executed=8 passed=73 failed=0 skipped=0 refused=0 cached=65` |
| `blood test --release` | `ok listed=0 picked=73 executed=73 passed=73 failed=0 skipped=0 refused=0` / `ok listed=0 picked=73 executed=73 passed=73 failed=0 skipped=0 refused=0` |
| `blood lint` | `ok: 0 lint findings` / `ok: 0 lint findings` |
| `blood pkg lock --offline` | `pkg: 9 verified dependencies` (`package.lock` unchanged) / `pkg: 9 verified dependencies` (`package.lock` unchanged) |

---

_Fixed: 2026-12-26T17:05:34Z_
_Fixer: the agent (gsd-code-fixer)_
_Iteration: 1_
