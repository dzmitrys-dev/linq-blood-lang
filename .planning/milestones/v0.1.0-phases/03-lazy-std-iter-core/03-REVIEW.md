---
phase: 03-lazy-std-iter-core
reviewed: 2026-12-26T18:55:54Z
depth: deep
files_reviewed: 19
files_reviewed_list:
  - src/lazy_core.blood
  - src/lazy_policy.blood
  - src/lazy_sources.blood
  - src/lazy_terms.blood
  - src/lazy_result.blood
  - src/lazy_buffer.blood
  - src/lazy_traits.blood
  - src/lazy_tests.blood
  - src/lazy_budget_tests.blood
  - src/lazy_terminal_tests.blood
  - src/lazy_result_tests.blood
  - src/lazy_sources_tests.blood
  - src/lazy_policy_tests.blood
  - src/lazy_consumer_tests.blood
  - src/lazy_buffer_tests.blood
  - blood-lint.json
  - docs/contract.md
  - docs/operators.md
  - README.md
findings:
  critical: 0
  warning: 5
  info: 6
  total: 11
  necessity: 1
status: issues_found
---

# Phase 03: Code Review Report

**Reviewed:** 2026-12-26T18:55:54Z
**Depth:** deep
**Files Reviewed:** 19
**Status:** issues_found

## Summary

Проверен весь Phase 3 scope (`eef8bae..HEAD` плюс новые файлы Phase 03): lazy-ядро, policy-адаптеры, источники/конвертеры, терминалы, Result-item core, буферизующие адаптеры, тесты, `blood-lint.json` affine-список и обновлённые `docs/contract.md`, `docs/operators.md`, `README.md`. Сверка с D-01..D-10 и семантикой Phase 1/2 выполнена на уровне cross-file: `linq.iter` корректно квалифицирует `linq.Pred`/`linq.MapFn`/`linq.FilterMapper`/`linq.Num`/`linq.Error`, сигнатуры и bounds соответствуют планам, один-в-один повторены eager-правила пустоты/ties/NaN/overflow/`DuplicateKey`. `blood check`, `blood test` (dev и `--release`: 100/100), `blood lint` (`0 findings`) и `blood pkg lock --offline` (`9 verified dependencies`) проходят; `package.blood`/`package.lock` не изменены, новый deps/caps/`main`/`dbg`/`ffi`/`Unsafe`/`@overflow` отсутствуют, security-блокеров нет.

Реальных функциональных дефектов найдено немного; ключевой — потеря остатка счётчика в `SkipIt` при transient `.None` от non-fused источника. Основная масса замечаний — пробелы доказательств (`@budget`, no-pull/short-circuit, измерение буферизующей аллокации), которые маскируют возможные регрессии, и расхождения контрактной документации с реализацией. Дополнительно в изолированной копии `/tmp/opencode/linq-review-probe` проверены edge-кейсы (non-Copy элементы, zero-alloc для `ok_values`/`err_values`/`take_while_with`/`skip_while_with`, nan/ties, `take(0)`/`chunk(0)` no-pull через trap-источник, multibyte `char_indices`) — реализация в этих точках ведёт себя корректно. Critical/Blocker-находок нет.

## Narrative Findings (AI reviewer)

Находки ниже получены прямым чтением исходников и тестов; structural findings не предоставлялись.

## Warnings

### WR-01: `Lazy.skip` теряет остаток счётчика при `.None` от non-fused источника

**File:** `src/lazy_core.blood:181-193`
**Issue:** В ветке `.None` `SkipIt::next` сбрасывает `s.left = 0` (строки 186-189). Для non-fused источника, который после `.None` снова выдаёт элементы (контракт `docs/contract.md:412-420` прямо описывает такое поведение и говорит, что sticky-исчерпание делает только `.fuse()`), это молча превращает `skip(n)` в «пропустить один элемент и перестать считать»: `linq.iter.from(LazyRevive { at: 0 }).skip(2)` на последовательных `std.Iter.next` возвращает `None`, `Some(2)`, `None`, `Some(4)`, … — элемент `2` выдан, хотя должен быть пропущен вторым. `TakeIt` в том же файле сохраняет остаток `left` через transient `.None` (`src/lazy_core.blood:158-165`), `SkipWhileIt` также сохраняет своё состояние (`src/lazy_core.blood:249-262`), так что `SkipIt` нарушает и собственный контракт «Drop the first `n` elements» (`src/lazy_core.blood:196-197`), и поведение соседних адаптеров.
**Fix:** Не обнулять счётчик при `.None`; просто вернуть `.None`, сохранив `left` для следующего вызова:
```blood
match std.Iter.next(mut s.inner) {
    .Some(_x) => { s.left -= 1 }
    .None => { return .None }
}
```
Тест на non-fused источнике (`LazyRevive` + ручные `std.Iter.next` вызовы) должен ожидать пропуск ровно `n` выданных элементов (для `LazyRevive` — `Some(4)` первым после transient `None` при `skip(2)`).

### WR-02: Zero-allocation proof не покрывает `take_while_with`/`skip_while_with`/`ok_values`/`err_values`, но контракт заявляет покрытие «every streaming adapter group»

**File:** `docs/contract.md:424-428`, `docs/contract.md:623-625`, `docs/operators.md:148-151`, `docs/operators.md:210-211`, `src/lazy_budget_tests.blood:1-102`
**Issue:** `lazy_budget_tests.blood` покрывает `where`/`select`/`filter_map`/`select_many`/`take`/`skip`/`take_while`/`skip_while`/`chain`/`zip`/`index`/`fuse` и policy-цепочку `where_with`/`select_with`/`filter_map_with`/`take`, но не содержит `@budget(max_heap_allocs: 0)` проверок для `take_while_with`, `skip_while_with`, `ok_values` и `err_values`. При этом `docs/contract.md:424-428` утверждает, что zero-allocation «proven by private `@budget` wrappers … covering every streaming adapter group», а `docs/contract.md:623-625` и `docs/operators.md:210-211` называют `ok_values`/`err_values` streaming zero-allocation адаптерами. В probe эти четыре адаптера действительно проходят `@budget(max_heap_allocs: 0)`, поэтому дефект — в неполном доказательстве/overclaim (LAZY-09, D-08), а не в реализации.
**Fix:** Добавить в `src/lazy_budget_tests.blood` private-обёртки под `@budget(max_heap_allocs: 0)` и тесты:
```blood
@budget(max_heap_allocs: 0)
priv fn lazy_budget_take_skip_while_policies(n: u64) -> u64 {
    let it = linq.iter.from(0..n)
        .take_while_with(LazyBelow { limit: 50u64 })
        .skip_while_with(LazyBelow { limit: 10u64 })
    ...
}

@budget(max_heap_allocs: 0)
priv fn lazy_budget_result_adapters(n: u64) -> u64 {
    // zero-alloc source Result items via select, no Vec
    let it = linq.iter.from(0..n)
        .select({ move x => Result<u64, u64>.Ok(x) })
        .ok_values()
    ...
}
```
Затем либо покрыть оба `Result`-адаптера отдельными обёртками, либо сузить формулировку «every streaming adapter group» до фактически покрытых групп.

### WR-03: Тест «буферизующие адаптеры аллоцируют» не изолирует аллокацию адаптера и не проверяет documented timing

**File:** `src/lazy_buffer_tests.blood:109-115`, `docs/contract.md:445-467`, `docs/contract.md:475-476`
**Issue:** `lazy buffering allocates` делает `linq.iter.from(0..100).reverse().to_vec()` и проверяет `after > before`. `to_vec` сам по себе всегда аллоцирует выходной `Vec<u64>` на 100 элементов, поэтому тест пройдёт даже если `reverse` вообще ничего не буферизует; он не доказывает ни аллокацию буфера `reverse`, ни заявленное в контракте различие «deferred drains on first `next`» vs «eager-at-call drains and buffers immediately». Другие буферизующие адаптеры (`chunk`, `distinct`, `order_by`, `group_by`, `distinct_by`) на аллокацию и timing вообще не проверяются, хотя контракт и D-04/D-08 требуют явного разделения timing и allocation.
**Fix:** Измерять аллокацию без аллоцирующего терминала и проверять timing через `heap_allocs()` до/после вызова и до/после первого `next`:
```blood
let before = std.perf.heap_allocs()
let it = linq.iter.from(0..100).reverse()
let at_call = std.perf.heap_allocs()
assert at_call == before // reverse deferred: no buffer allocated at call
let it2 = move it
let sum = 0u64
while std.Iter.next(mut it2) is .Some(x) { sum += x }
let after = std.perf.heap_allocs()
assert after > at_call // reverse allocates its buffer on first next
assert sum == 4950

let before2 = std.perf.heap_allocs()
let sorted = linq.iter.from(0..100).order_by({ x => x })
let after2 = std.perf.heap_allocs()
assert after2 > before2 // order_by drains/buffers eagerly at call
```
Также добавить проверку хотя бы по одному представителю `chunk`/`distinct` и eager-семейства (`order_by`/`group_by`/`distinct_by`), не используя `to_vec` внутри измеряемого участка.

### WR-04: Документация ложно утверждает, что lazy `take`/`skip` «compare counts without subtraction»

**File:** `docs/contract.md:437`, `docs/contract.md:614`, `docs/operators.md:163-164`, `docs/operators.md:398`
**Issue:** Контракт и словарь операторов в нескольких местах описывают lazy `take`/`skip` как «compares without subtraction, so `skip(std.u64.MAX)` is empty without underflow» / «compare counts without subtraction (safe at `std.u64.MAX`)». Фактическая реализация в `src/lazy_core.blood` использует декрементируемые счётчики: `TakeIt` делает `s.left -= 1` после проверки `s.left == 0` (`src/lazy_core.blood:158-165`), `SkipIt` — `s.left -= 1` внутри `while s.left > 0` (`src/lazy_core.blood:182-192`). Поведение на `std.u64.MAX` действительно безопасно (underflow невозможен), но описанный механизм неверен и противоречит соседнему eager-разделу (`docs/contract.md:300-301`), где `out.len() < n`/`i >= n` — правда для eager.
**Fix:** Обновить lazy-формулировки на «guarded countdown (`left == 0` early return / `while left > 0`), never decremented at zero — safe at `std.u64.MAX`» (или переписать адаптеры на `seen < n`/`seen >= n` без декремента). Заодно согласовать это с исправлением WR-01.

### WR-05: Гарантии no-pull и short-circuit в тестах не проверяются (тест проходит и для реализации, которая лишний раз тянет источник)

**File:** `src/lazy_tests.blood:42`, `src/lazy_buffer_tests.blood:10-13`, `src/lazy_terminal_tests.blood:56-76`, `src/lazy_terminal_tests.blood:104-112`, `src/lazy_result_tests.blood:11-23`, `docs/contract.md:436-437`, `docs/contract.md:453-454`, `docs/contract.md:600-603`, `docs/contract.md:619-621`
**Issue:** Тесты проверяют только итоговые значения, но не количество вытянутых элементов/вызовов источника:
- `take(0)` (`src/lazy_tests.blood:42`) и `chunk(0)` (`src/lazy_buffer_tests.blood:10-13`) проверяют пустой результат; реализация, которая сначала дернет `next` источника и выбросит элемент, пройдёт их. При этом контракт явно обещает «returns `.None` without pulling» (`docs/contract.md:436`, `docs/contract.md:453-454`).
- `any()` (`src/lazy_terminal_tests.blood:57-58`) проверяет только bool, хотя контракт обещает «pulls at most one element» (`docs/contract.md:600-601`); `find`/`find_map`/`position` (`src/lazy_terminal_tests.blood:104-112`) проверяют только результат, хотя заявлен short-circuit (`docs/contract.md:602-603`).
- `collect_result` (`src/lazy_result_tests.blood:11-23`) проверяет, что победила первая ошибка по значению, но не то, что последующие элементы не вытягивались; аналогично `to_map` duplicate test (`src/lazy_terminal_tests.blood:40-49`) считает вызовы value-selector, но не проверяет отсутствие лишних pull после `DuplicateKey`.
- `ok_values`/`err_values` не тестируются на all-dropped/empty входе (хотя циклы выглядят корректно), `sum` overflow не проверяет остановку обхода.
**Fix:** Добавить в тестовый файл trap-источники (детерминированно падающие при неожиданном `next`, например `next` возвращает `Some(1u64 / s.d)` при `d == 0`) и `OneThenBomb`:
```blood
@derive(Copy, Show)
pub struct LazyBomb { pub d: u64 }
impl std.Iter<u64> for LazyBomb {
    fn next(mut s: LazyBomb) -> Option<u64> { .Some(1u64 / s.d) }
}
```
Проверить: `from(LazyBomb { d: 0 }).take(0).to_vec()`, `.chunk(0).to_vec()`, `any()`/`first()`/`find`/`find_map`/`position`/`element_at_opt` на `OneThenBomb`, `collect_result` на `Err`-first-then-bomb, `to_map` duplicate-then-bomb, `ok_values`/`err_values` на полностью отбрасываемом входе.

## Info

### IN-01: Impossible-state guard — избыточный флаг `done` в `OptionIter`

**File:** `src/lazy_sources.blood:60-73`
**Category:** necessity
**Issue:** `OptionIter<T>` хранит `done: bool` и проверяет его перед `std.Option.take(mut s.o)`, но `std.Option.take` документирован как «Replace `o` with `None` and return its previous value»; единственный конструктор `from_option` (`src/lazy_sources.blood:78-80`) создаёт `done: false`. После первого `next` поле `s.o` уже `None`, поэтому повторный `take` вернёт `None` и без флага; состояние `o != None && done == true` или `o == None` с последующим `Some` невозможно. Проверено в probe структурой без `done`: три вызова `next` после `Some(5)` дают `Some(5)`, `None`, `None`; на `None` — `None`, `None`. Флаг дублирует инвариант `Option::None` и добавляет лишнюю ветку/поле в горячий путь.
**Fix:** Упростить `next` до `std.Option.take(mut s.o)` и убрать поле `done` (либо оставить его только с комментарием, что это micro-optimization, не несущая семантическая защита).

### IN-02: Формулировка «Inline closures, including capturing ones, are allowed only in terminals» противоречит API адаптеров и примерам

**File:** `docs/contract.md:510-513`
**Issue:** Фраза читается как запрет любых inline-замыканий в адаптерах, тогда как адаптеры принимают capture-free литералы, которые коэрцируются в `fn`-указатели: это видно в таблице выше (`docs/contract.md:480-490`), в примере политики (`docs/contract.md:553-557`), README (`README.md:72-76`) и тестах (`src/lazy_tests.blood:4-6`). Правило должно ограничивать только *capturing* замыкания терминалами.
**Fix:** Заменить на: «Capturing inline closures are allowed only in terminals (`aggregate`, `each`, …) where they execute immediately; adapters accept only capture-free closure literals that coerce to stored `fn` pointers (or policy structs).»

### IN-03: Требование finite input распространено на `chunk`, который ограничен размером чанка

**File:** `docs/contract.md:445-450`, `docs/operators.md:169`, `src/lazy_buffer.blood:6-8`
**Issue:** Текст говорит, что все buffering-адаптеры «rely on finite inputs (caller responsible for supplying a finite source)». Это верно для полнобуферных `distinct`/`reverse`/`order_by`/`group_by`/`distinct_by`, но не для `chunk(size > 0)`: он держит максимум один чанк и корректно работает на бесконечном источнике, выдавая чанки по мере заполнения (`src/lazy_buffer.blood:24-44`); бесконечный цикл/рост памяти возможен только при `size` больше доступного или если потребитель никогда не останавливается.
**Fix:** Сузить предупреждение до full-buffer адаптеров и явно указать, что `chunk(size > 0)` ограничен размером чанка; отдельно оставить предупреждение про `chunk(std.u64.MAX)`/большие размеры.

### IN-04: Комментарий `IndexIt` обещает wrapping, хотя арифметика Blood checked и трапает overflow

**File:** `src/lazy_core.blood:354-356`
**Issue:** Doc-комментарий утверждает, что счётчик `u64` «wraps only after 2^64 elements». По контракту Blood 0.0.23 (`docs/contract.md:296-301`) обычная арифметика checked и трапает `integer_overflow`; `s.at += 1` (`src/lazy_core.blood:349`) на `u64::MAX` не обернётся, а упадёт. Практически недостижимо, но комментарий противоречит numeric policy.
**Fix:** Написать «overflows/traps after 2^64 elements (practically unreachable)» либо явно использовать безопасную арифметику, если wrapping является намерением.

### IN-05: `from_str` дублирует реализацию `from_chars`

**File:** `src/lazy_sources.blood:87-109`
**Issue:** `from_str` и `from_chars` содержат одинаковый цикл `for c in ... { out.push(c) }`, затем `out.reverse()` и обёртку в `Lazy { inner: VecIter { v: out } }`. Это дублирование фрагмента, который должен вести себя одинаково для UTF-8 scalar copy.
**Fix:** Реализовать `from_str(s: str)` через уже проверенный владеющий конвертер:
```blood
pub fn from_str(s: str) -> Lazy<VecIter<std.text.Char>, std.text.Char> {
    from_chars(s.chars())
}
```
(поведение и сигнатура сохраняются, ветка копирования остаётся одна).

### IN-06: Пробелы в edge-case тестах конвертеров/терминалов/буферизующих адаптеров

**File:** `src/lazy_sources_tests.blood:62-66`, `src/lazy_terminal_tests.blood:154-159`, `src/lazy_buffer_tests.blood:25-39`, `src/lazy_result_tests.blood:25-30`
**Issue:** `from_chars` проверяется только по `to_vec().len()` (значения скаляров не проверяются); `from_char_indices` проверяет только ASCII-offsets `0`/`1`, не multibyte (в probe для `"a😀б"` offsets корректны `0,1,5`); `from_chars`/`from_char_indices` content не сверяется с `char_texts`. Для терминалов NaN проверен только `min` (`src/lazy_terminal_tests.blood:154-159`), но не `max`/`min_by`/`max_by` (включая all-NaN first-wins). Для буферизующих адаптеров отсутствуют empty/single тесты (`distinct`, `reverse`, `order_by`, `group_by`, `distinct_by`, `chunk` на пустом входе), а для `ok_values`/`err_values` — empty/all-dropped.
**Fix:** Добавить точечные кейсы: проверку converted значений `from_chars`/`from_char_indices` через `std.text.from_scalar` и multibyte offsets; `max` с NaN, `min_by`/`max_by` с NaN/all-NaN; empty/single для каждого buffering-адаптера; empty и all-dropped для `ok_values`/`err_values`.

---

_Reviewed: 2026-12-26T18:55:54Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: deep_
