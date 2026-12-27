---
phase: 02-eager-operator-breadth-native-sources
reviewed: 2026-12-26T17:00:00Z
depth: deep
files_reviewed: 22
files_reviewed_list:
  - src/lib.blood
  - src/access.blood
  - src/fallible.blood
  - src/slice.blood
  - src/group.blood
  - src/set_ops.blood
  - src/num.blood
  - src/generate.blood
  - src/ops_more.blood
  - src/order.blood
  - src/access_tests.blood
  - src/fallible_tests.blood
  - src/slice_tests.blood
  - src/group_join_tests.blood
  - src/set_ops_tests.blood
  - src/num_tests.blood
  - src/generate_tests.blood
  - src/more_ops_tests.blood
  - src/order_tests.blood
  - docs/contract.md
  - docs/operators.md
  - README.md
findings:
  critical: 0
  warning: 1
  info: 3
  total: 4
  necessity: 0
status: issues_found
---

# Phase 02: Code Review Report

**Reviewed:** 2026-12-26T17:00:00Z
**Depth:** deep
**Files Reviewed:** 22
**Status:** issues_found

## Summary

Проверены 22 изменённых/созданных файла Phase 02: `src/lib.blood` (fallible-сигнатуры `where`/`select`/`aggregate`/`each`, `Error.MultipleMatches`), новые модули `src/access.blood`, `src/group.blood`, `src/set_ops.blood`, `src/num.blood`, `src/generate.blood`, `src/ops_more.blood`, `src/order.blood`, `src/fallible.blood`, `src/slice.blood`, все новые `src/*_tests.blood`, а также `docs/contract.md`, `docs/operators.md`, `README.md`; сверено с Phase 2 D-01..D-14 и Phase 1 D-01..D-16.

Подтверждено на Blood 0.0.23:

- `blood check` → `ok: check`; `blood test --release` → `listed=0 picked=66 executed=66 passed=66 failed=0 skipped=0 refused=0`; `blood test` (dev) вернул кэшированные `passed=66 failed=0 cached=66`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`.
- `package.blood`, `package.lock`, `blood-lint.json` не изменены; новых зависимостей/caps нет; в `src/` нет `main`/`dbg`/`ffi`/`std.Unsafe`/`@overflow(wrap)`; `Error` больше не используется в частичных `catch` (тесты перечисляют оба варианта enum + `std.NotFound`).
- Семантика реализаций соответствует контракту: `Ordered<T>` стабильно сортирует и хранит сжатые `groups: Vec<u64>` без closures, `then_by*` пересортировывает только группы; `group_by`/`join`/`group_join` сохраняют порядок ключей/бакетов и `Clone`/ownership-ограничения (`join`: `T: Clone + I: Clone`, `group_join`: только `I: Clone`); set operations дают first-occurrence порядок zero-clone через `Map`/`Set` + `into_entries` без `Map.remove`; `sum` использует `checked_add` и `std.Overflow`, `average` копит `f64` и падает `std.NotFound` на пустой; `range` считает count-семантику с early-return на `count == 0` и проверкой `start.checked_add(count - 1)?`; `repeat` требует `Clone`; `chunk(0)` возвращает пустой `Seq`; `zip` идёт до короткой стороны; `single`/`single_opt` дают `MultipleMatches` на втором элементе; `element_at*` сканирует `u64`-счётчиком без индексации; fallible callbacks пробрасывают ошибку через `?` и останавливают обход; `collect_result` short-circuit на первом `.Err`; `CountExt`/slice-helpers не потребляют источник и не занимают std inherent-имена; `Ordered` делегирует все 29 pipeline-операторов и 32 terminal (63 метода включая `then_by*`), сохраняя failure-rows через `?`.
- Дополнительные изолированные probes в копии пакета (`/tmp/opencode/linq-review-probe`, без изменения репозитория) подтвердили корректность не покрытых committed-тестами веток: 60-строчные инварианты `order_by`/`then_by`/`then_by` (asc и mixed desc, сохранение id-мультимножества, лексикографический порядок и стабильность), NaN-refinement для asc/desc, non-Copy `str` в `group_by`/`join`/`group_join`/set ops/`_by`/`single`/`element_at`/`CountExt`, float overflow `f64::MAX + f64::MAX` → `Infinity` без failure, пустые edge cases (`group_join` empty outer/inner, `intersect`/`except`/`union` с пустой второй стороной), fallible `Ordered.select`/`Ordered.each`, named-fn callbacks, сохранность source-array в `where_slice_copy`.
- Прицельный probe `Num.add(255u8, 1)` воспроизвёл `blood trap: integer_overflow` на `src/num.blood:24` (см. WR-01). Документированный `Num.div` trap на integer zero/`MIN / -1` остаётся принятым ограничением (T-02-12; `sum`/`average` его не вызывают).

Критических дефектов/security-проблем не выявлено. Найдены 1 warning и 3 info: противоречие документации `linq.Num.add` фактическому trap-поведению, неполный caveat для `CountExt` closures на non-Copy элементах, отсутствие non-Copy regression-тестов для grouping/joins/set ops/access и дублирование тел трёх методов в двух `CountExt` impl.

## Narrative Findings (AI reviewer)

### Warnings

#### WR-01: `linq.Num.add` документирован как unchecked, но трапает на integer overflow; trap-политика `Num.add` не отражена в docs

**File:** `src/num.blood:5-6,12,24` (также `docs/operators.md:69-77`, `docs/contract.md:293,299-312`)

**Issue:** Публичный doc-комментарий trait `Num` утверждает, что `add` — это "plain unchecked addition" (`:5-6`) / "Unchecked addition `a + b`" (`:12`). Реализация для всех целых типов — обычное `a + b` (`:24` и аналоги), а арифметика Blood 0.0.23 checked: в изолированном probe `Num.add(255u8, 1)` завершается `blood trap: integer_overflow` в `src/num.blood:24`. Это прямо противоречит и самому контракту `docs/contract.md:293` ("Normal Blood arithmetic is checked and traps on overflow; the library contains no `@overflow(wrap)` annotations"), и doc-комментарию публичного trait-метода; вызывающий может положиться на "unchecked" и получить процессный trap вместо значения или типизированной ошибки.

Дополнительно `docs/operators.md:69-77` документирует trap только для `Num.div` (integer divide-by-zero и `MIN / -1`), но не упоминает, что integer `Num.add` также трапает на overflow; `docs/contract.md:299-312` описывает trap для `Num.div`, но не для `Num.add`. (Сам `Num.div` trap поверх существующего `div` уже документирован и принят в T-02-12; `sum`/`average` вызывают только `checked_add` и `to_f64`, не `add`/`div`.)

**Fix:**
1. Исправить doc-комментарии в `src/num.blood:5-6,12` на точное описание: например, "`add` is plain addition `a + b` (Blood checked arithmetic: integer overflow traps; it is not a typed failure — use `checked_add` for `std.Overflow`)".
2. Дополнить `docs/contract.md:299-303` и `docs/operators.md:69-77` явной фразой, что integer `Num.add` traps on overflow (по аналогии с уже описанным `Num.div` trap), чтобы документация trait-а и контракт не расходились.
3. Если trap-поверхность `add`/`div` по D-12 ("all new failure modes typed; no new panics") считается неприемлемой, это отдельное решение по замороженному `linq.Num` контракту (typed failure или wrapping-семантика через `wrapping_add`); минимальный согласованный фикс без изменения API — привести docs к фактическому поведению.

### Info

#### IN-01: Caveat для `CountExt` неполон: typed literal недостаточно для method-call предикатов по non-Copy `T`

**File:** `docs/contract.md:356-359` (также `docs/operators.md:90-96`, `src/slice_tests.blood:32-58`)

**Issue:** Документация говорит, что closures для `CountExt` требуют typed literals (`2u64` или typed local), потому что trait-call inference не пробрасывает `T` в тело closure. Для non-Copy типа с вызовом метода на элементе этого недостаточно: `let words = char_texts(["a", "bb", "ccc"]); words.count_where { w => w.len() > 1u64 }` отвергается checker'ом Blood 0.0.23 (`rejected dot_call: .len(..) in a closure settles only after the closure is checked, so the closure cannot capture what it reads: name the receiver's type`), даже несмотря на typed literal `1u64`. Рабочий обход — явная аннотация параметра closure: `words.count_where { w: str => w.len() > 1u64 }` (проверено probe: компилируется и возвращает `2`) либо сравнение с typed local (`let needle: str = "bb"; w == needle`). Committed-тесты покрывают `CountExt` только `u64` и `[u64]`, поэтому этот caveat не проверен.

**Fix:** Дополнить `docs/contract.md:357-359` и `docs/operators.md:94-96` примером явной аннотации `{ w: str => w.len() > 1u64 }` (и/или typed local) для non-Copy `T`; добавить тест в `src/slice_tests.blood` на `Vec<str>`/`[str]`, например `std.test.assert_eq("countext str annotated", words.count_where { w: str => w.len() > 1u64 }, 2)` и `words.position { w: str => w.len() == 2u64 } == Option<u64>.Some(1)`.

#### IN-02: Нет non-Copy regression-тестов для grouping, joins, set ops и access terminals

**File:** `src/group_join_tests.blood:3-149` (также `src/set_ops_tests.blood:13-98`, `src/access_tests.blood:3-51`)

**Issue:** Все фикстуры `group_join_tests.blood` (`Entry`, `OptKeyRow`) и `set_ops_tests.blood` (`Entry`, `u64`) — `Copy`; `access_tests.blood` проверяет `element_at`/`single`/`single_opt` только на `u64` (non-Copy `str` есть только в `contains`/`sequence_equal`). При этом `group_by`/`join`/`group_join` и set operations — именно те места, где критичны ownership/Clone-пути (`join` клонирует outer и bucket, `group_join` отдаёт owned `Vec<I>`, set ops перемещают элементы через `Map` и восстанавливают через `into_entries`), а `single`/`element_at` возвращают owned `T`. Изолированный probe подтвердил, что `str`-версии всех этих операторов работают корректно, но suite не защищает non-Copy мономорфизацию/клонирование от регрессии.

**Fix:** Добавить non-Copy (`str`) кейсы в `group_join_tests.blood` (`group_by`/`join`/`group_join` с `char_texts(...)` и ключами `s.clone()`), в `set_ops_tests.blood` (`distinct`/`union`/`intersect`/`except` и `_by` на строках), а также `single`/`single_opt`/`element_at`/`element_at_opt` на `char_texts(...)` в `access_tests.blood` (например, `from_vec(char_texts(["x"])).single()? == "x"`).

#### IN-03: Дублирование тел `any_where`/`all_where`/`position` в двух `CountExt` impl

**File:** `src/slice.blood:73-99` (и `107-133`)

**Issue:** `impl<T> CountExt<T> for Vec<T>` и `impl<T> CountExt<T> for [T]` содержат одинаковые копии тел `any_where`, `all_where` и `position`; различается только тип `s`. `count_where` уже делегирует общему `count_where_slice` (`:70-72`/`:104-106`), а остальные три метода могут разойтись при изменении short-circuit/индексной семантики.

**Fix:** Вынести приватные helpers `any_where_slice<T>(xs: [T], keep: T -> bool) -> bool`, `all_where_slice<T>(...)` и `position_slice<T>(...)` (по образцу `count_where_slice`) и вызывать их из обоих impl (для `Vec<T>` — через `s.view_of()`, для `[T]` — напрямую); покрытие уже есть в `src/slice_tests.blood`.

---

_Reviewed: 2026-12-26T17:00:00Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: deep_
