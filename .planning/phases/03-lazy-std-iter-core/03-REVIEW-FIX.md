---
phase: 03-lazy-std-iter-core
fixed_at: 2026-12-26T19:08:35Z
review_path: .planning/phases/03-lazy-std-iter-core/03-REVIEW.md
iteration: 1
findings_in_scope: 11
fixed: 11
skipped: 0
status: all_fixed
---

# Phase 03: Code Review Fix Report

**Fixed at:** 2026-12-26T19:08:35Z
**Source review:** .planning/phases/03-lazy-std-iter-core/03-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 11 (WR-01..WR-05, IN-01..IN-06)
- Fixed: 11
- Skipped: 0

## Fixed Issues

### WR-01: `Lazy.skip` теряет остаток счётчика при `.None` от non-fused источника

**Files modified:** `src/lazy_core.blood`, `src/lazy_tests.blood`
**Commit:** `11c4d73`
**Status:** fixed: requires human verification
**Applied fix:** `SkipIt::next` больше не обнуляет `left` при transient `.None` — просто возвращает `.None`, сохраняя остаток счётчика для следующего вызова. Добавлен regression-тест на `LazyRevive`: `skip(2)` даёт `.None`, `.None`, `.Some(4)`, `.None`, пропуская ровно два выданных элемента.

### WR-02: Zero-allocation proof не покрывает `take_while_with`/`skip_while_with`/`ok_values`/`err_values`

**Files modified:** `src/lazy_budget_tests.blood`
**Commit:** `c013073`
**Status:** fixed
**Applied fix:** Добавлены private `@budget(max_heap_allocs: 0)` wrappers `lazy_budget_while_policies`, `lazy_budget_ok_values`, `lazy_budget_err_values` и тест `"lazy zero allocation while policies and result adapters"`; проверено в dev и `--release`.

### WR-03: Тест буферизующих адаптеров не изолирует аллокацию и timing

**Files modified:** `src/lazy_buffer_tests.blood`, `docs/contract.md`
**Commit:** `4625ea1`
**Status:** fixed
**Applied fix:** Тест `"lazy buffering allocates"` переписан без `to_vec()` внутри измеряемых участков: deferred `reverse`/`chunk`/`distinct` проверяют нулевую дельту `heap_allocs()` при вызове адаптера и положительную после первого `next`; eager `order_by`/`group_by`/`distinct_by` проверяют положительную дельту сразу при вызове. Формулировка контракта о методе измерения синхронизирована.

### WR-04: Документация неверно описывает механизм lazy `take`/`skip`

**Files modified:** `docs/contract.md`, `docs/operators.md`
**Commit:** `acad51a`
**Status:** fixed
**Applied fix:** Lazy-формулировки заменены на guarded countdown (`take` проверяет `left == 0` до декремента, `skip` декрементит только внутри `while left > 0`, счётчик сохраняется через transient `.None`); безопасность на `std.u64.MAX` сохранена, eager-раздел не затронут.

### WR-05: No-pull и short-circuit гарантии не проверялись в тестах

**Files modified:** `src/lazy_tests.blood`, `src/lazy_buffer_tests.blood`, `src/lazy_terminal_tests.blood`, `src/lazy_result_tests.blood`
**Commit:** `68010b8`
**Status:** fixed
**Applied fix:** Добавлен `LazyPullGuard` (считает собственные pull-вызовы и детерминированно трапает делением на ноль при лишнем pull) и проверки: `take(0)`/`chunk(0)` без pull; `any()` и `any()` на пустом источнике ровно один pull; `find`/`find_map`/`position` останавливаются на 3-м элементе; `collect_result` — на первом `.Err`; `to_map` duplicate — до 4-го pull; `sum` overflow — после 2-го pull; `first_opt` — один pull.

### IN-02: Формулировка о capturing closures противоречит API адаптеров

**Files modified:** `docs/contract.md`
**Commit:** `36bd948`
**Status:** fixed
**Applied fix:** Уточнено: capturing inline closures разрешены только в терминалах; адаптеры принимают только capture-free closure literals, коэрцируемые в stored `fn` pointers, либо policy-структуры (`_with`).

### IN-03: Требование finite input распространено на `chunk`

**Files modified:** `docs/contract.md`, `docs/operators.md`, `src/lazy_buffer.blood`, `src/lazy_buffer_tests.blood`
**Commit:** `9114a03`
**Status:** fixed
**Applied fix:** Предупреждение о finite inputs сужено до full-buffer адаптеров (`distinct`, `reverse`, `order_by*`, `group_by*`, `distinct_by*`); `chunk(size > 0)` явно описан как поточный с памятью, ограниченной размером чанка, и проверен тестом на unbounded-источнике (`take(2)` → ровно 4 pull).

### IN-04: Комментарий `IndexIt` обещал wrapping

**Files modified:** `src/lazy_core.blood`, `docs/contract.md`
**Commit:** `0338f7c`
**Status:** fixed
**Applied fix:** Комментарий и numeric policy исправлены на checked-арифметику: `at += 1` трапает `integer_overflow` только после 2^64 элементов (практически недостижимо).

### IN-05: `from_str` дублирует `from_chars`

**Files modified:** `src/lazy_sources.blood`
**Commit:** `31e2651`
**Status:** fixed
**Applied fix:** `from_str(s)` реализован как `from_chars(s.chars())`; сигнатура и поведение сохранены, цикл копирования остался один.

### IN-06: Пробелы в edge-case тестах

**Files modified:** `src/lazy_sources_tests.blood`, `src/lazy_terminal_tests.blood`, `src/lazy_buffer_tests.blood`, `src/lazy_result_tests.blood`
**Commit:** `d1ea7f0`
**Status:** fixed
**Applied fix:** Добавлены проверки значений `from_chars` через `std.text.from_scalar`; multibyte offsets/values `from_char_indices` (`"a😀б"` → `0,1,5`); `max` с NaN, `min_by`/`max_by` с NaN и all-NaN first-wins; empty/single кейсы `chunk`/`distinct`/`reverse`/`order_by`/`group_by`/`distinct_by`; empty и all-dropped для `ok_values`/`err_values`.

### IN-01: Избыточный флаг `done` в `OptionIter`

**Files modified:** `src/lazy_sources.blood`, `src/lazy_sources_tests.blood`
**Commit:** `b3d3c18`
**Status:** fixed: requires human verification
**Applied fix:** Необходимость-находка (`Category: necessity`): удалено поле `done` и ветка проверки; `next` просто вызывает `std.Option.take(mut s.o)`, поскольку после первого вызова `o` уже `.None`. Добавлен тест repeated `next` для `Some`/`None`.

## Verification

Verification performed in the isolated review-fix worktree before fast-forward, and re-run in the main checkout after fast-forward (`main` at `b3d3c18`):

- `blood check`: ok
- `blood test` (dev): 102 picked, 102 passed, 0 failed, 0 refused
- `blood test --release`: 102 picked, 102 passed, 0 failed, 0 refused
- `blood lint`: ok, 0 lint findings
- `blood pkg lock --offline`: 9 verified dependencies

`package.blood`/`package.lock` unchanged; `03-REVIEW-FIX.md` left untracked for the orchestrator.

---

_Fixed: 2026-12-26T19:08:35Z_
_Fixer: the agent (gsd-code-fixer)_
_Iteration: 1_
