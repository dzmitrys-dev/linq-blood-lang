---
phase: 01-foundation-semantics-contract-eager-core
reviewed: 2026-12-26T14:46:29Z
depth: deep
files_reviewed: 13
files_reviewed_list:
  - package.blood
  - package.lock
  - blood-lint.json
  - src/lib.blood
  - src/skeleton_tests.blood
  - src/source_tests.blood
  - src/pipeline_tests.blood
  - src/terminal_tests.blood
  - src/edge_tests.blood
  - docs/contract.md
  - docs/operators.md
  - README.md
  - LICENSE
findings:
  critical: 0
  warning: 3
  info: 3
  total: 6
  necessity: 0
status: issues_found
---

# Phase 01: Code Review Report

**Reviewed:** 2026-12-26T14:46:29Z
**Depth:** deep
**Files Reviewed:** 13
**Status:** issues_found

## Summary

Проверены 13 source/doc-файлов Phase 01: manifest и lock (`package.blood`, `package.lock`, `blood-lint.json`), eager-ядро `src/lib.blood` (8 конструкторов + `Seq.from_*`, pipeline-операторы, terminals, materializers, `linq.Error`), тесты `src/*_tests.blood`, `docs/contract.md`, `docs/operators.md`, `README.md`, `LICENSE`.

Подтверждено на Blood 0.0.23:
- `blood check` → `ok: check`; `blood test` → 33/33 passed в dev и `--release`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`, `package.lock` не изменяется.
- `package.blood` соответствует PKG-01: runtime-зависимость только `sql` (`caps: [.Clock]`), `verify`/`sql.sqlite`/`sql.pg` — только `test_deps` (`test_only: true` в lock), непустой `caps` ceiling, grants только для test deps, нет `main`/`entry`, нет `ffi`/`std.Unsafe`/`dbg`/`@overflow(wrap)` в `src/`.
- Семантика D-01..D-16 в `src/lib.blood` совпадает с контрактом: `move`-receiver, callback ownership (включая D-14 key-borrow/value-move и проверку дубликата до `val(x)`), `std.NotFound` для пустых `first`/`last`, `Option` для `min*`/`max*`/`find*`/`position`, `std.Ord.unordered`/`std.Ord.cmp` и `std.num.min/max` для ties/NaN, `all()`/`from(...)`/алиасов нет.
- Дополнительные изолированные probes подтвердили корректность граничных case, которых нет в committed tests: `range_inclusive(u64::MAX - 1, u64::MAX)` и `range_inclusive(u64::MAX, u64::MAX)`, reversed ranges, `+0.0`/`-0.0` hash-compat, NaN с обеих сторон для `min`/`max`/`min_by`/`max_by`, non-Copy element flow через все операторы, tuple `to_map` (`p.0`/`p.1`) с Copy и non-Copy ключами, consumer workspace с `Dep { name: "linq", caps: [.Clock] }` и README-примером.

Критических дефектов/security-проблем не выявлено. Найдены 3 warning и 3 info: избыточные generic-ограничения в `from_map`/`from_set`, утечка test fixtures/helpers в публичный namespace `linq`, неполное покрытие симметрии NaN, а также документационные/test-неточности.

## Warnings

### WR-01: Избыточные generic-ограничения в `from_map` и `from_set`

**File:** `src/lib.blood:31,36,88,93` (также `docs/contract.md:34,44-45,174-175`)
**Issue:** `from_map` объявляет `K: std.Eq + std.Hash`, а `from_set` — `T: std.Clone + std.Eq + std.Hash`, и те же ограничения продублированы в `Seq.from_map` / `Seq.from_set`. Это сильнее, чем требуют стандартные сигнатуры и locked decisions:
- `std.Map.into_entries<K, V>(move m: Map<K, V>) -> Vec<(K, V)>` не имеет никаких generic-ограничений (`std.sig`), сам `Map<K, V>` тоже не ограничен;
- `std.Set.items<T: std.Clone>(s: Set<T>) -> Vec<T>` требует только `T: std.Clone`; сам `Set<T>` не ограничен;
- D-05 фиксирует для `from_set` только `T: Clone` (D-03 для `from_map` дополнительных bounds не вводит).

В результате валидные типы, у которых есть лишь `Clone` (для `Set`) или вообще нет `Eq + Hash` (например, пустые `Map<NoHash, V>`/`Set<NoEq>`, созданные через `Map.new()`/`Set.new()`), не могут использовать конструкторы. В изолированной копии пакета с сигнатурами `from_map<K, V>` и `from_set<T: std.Clone>` `blood check` и все 33 теста проходят; значит, текущие ограничения избыточны и contract-doc фиксирует более узкий API, чем нужно (D-05 drift).

**Fix:**
```blood
pub fn from_map<K, V>(move m: Map<K, V>) -> Seq<(K, V)> {
    Seq { items: m.into_entries() }
}

pub fn Seq.from_map<K, V>(move m: Map<K, V>) -> Seq<(K, V)> {
    from_map(move m)
}

pub fn from_set<T: std.Clone>(move s: Set<T>) -> Seq<T> {
    Seq { items: s.items() }
}

pub fn Seq.from_set<T: std.Clone>(move s: Set<T>) -> Seq<T> {
    from_set(move s)
}
```
Обновить `docs/contract.md:34,44-45,175` (`from_set`: только `T: std.Clone`) и `:174` (`from_map`: bounds `none`); при желании добавить компиляционный тест с типом, реализующим только `Clone`/без `Eq + Hash`.

### WR-02: Test fixtures и helpers экспортируются в публичный namespace `linq`

**File:** `src/source_tests.blood:3-21`
**Issue:** В `src/source_tests.blood` объявлены `pub struct Entry` (строка 4), `pub struct FKey` (строка 10), а также `fn sorted_u64` (строка 15) и `fn char_texts` (строка 19) без `priv`. В Blood 0.0.23 (см. `blood guide language`: "With neither, it's public for now") и `pub`, и отсутствие маркера делают элементы публичными для потребителей пакета. Это подтверждено внешним consumer-пакетом: `blood check` разрешает `linq.Entry`, `linq.FKey`, `linq.sorted_u64`, `linq.char_texts` из consumer-кода, а `blood show --sig linq.Entry` показывает их как часть пакета. Это загрязняет замороженную публичную поверхность `linq`, не описано в `docs/operators.md` и может конфликтовать с будущими публичными типами (`Entry`/`FKey`), а удаление из API позже будет breaking change. D-08/D-01 задают публичную поверхность только через `from_*`, операторы и терминалы.

**Fix:** Пометить тестовые фикстуры и helpers как `priv` — они по-прежнему видны по bare имени другим файлам того же namespace/пакета (`blood guide language`), но не экспортируются потребителям:
```blood
@derive(Copy, Eq, Show, std.Default)
priv struct Entry {
    pub id: u64,
    pub score: u64
}

@derive(Copy, Show)
priv struct FKey {
    pub id: u64,
    pub key: f64
}

priv fn sorted_u64(xs: [u64]) -> Vec<u64> {
    std.slice.to_vec(xs)
}

priv fn char_texts(xs: [str]) -> Vec<str> {
    std.slice.to_vec(xs)
}
```
Проверено в изолированном workspace: sibling-тесты продолжают видеть `priv`-фикстуры (33/33 passed, `blood lint` 0 findings), а consumer больше не может сослаться на `linq.Entry` (`unbound_name`).

### WR-03: Не проверена симметрия NaN в `min`/`max`/`min_by`/`max_by` (ordered-then-NaN)

**File:** `src/edge_tests.blood:3-45`
**Issue:** D-12 и `docs/contract.md:102-107` фиксируют, что NaN проигрывает ordered-операнду/ключу в любом положении, а all-NaN сохраняет первый элемент. В committed-тестах `min max min_by max_by skip NaN` проверяются только `[NaN, 1.0]` (NaN первым) и `[NaN, NaN]`; ни один тест не проверяет второй элемент NaN (`[1.0, NaN]`) для `min`/`max` и ordered-key-первым/NaN-key-вторым для `min_by`/`max_by`. В результате ветка `std.Ord.unordered(candidate) == true` в `key_better_min`/`key_better_max` (`src/lib.blood:344-345`, `:357-358`) не исполняется тестами, как и обработка NaN во втором аргументе `std.num.min/max`. Изолированный probe подтвердил, что текущая реализация ведёт себя правильно на `[1.0, NaN]`, но регрессия в этой симметрии не будет поймана suite.

**Fix:** Добавить в `src/edge_tests.blood` проверки обратного порядка:
```blood
let ordered_nan_vals = std.slice.to_vec([1.0f64, nan])
if from_vec(ordered_nan_vals.clone()).min() is .Some(x) {
    std.test.assert_eq("min ordered before nan", x, 1.0)
} else { assert false }
if from_vec(ordered_nan_vals).max() is .Some(x) {
    std.test.assert_eq("max ordered before nan", x, 1.0)
} else { assert false }

let ordered_nan_keys = std.slice.to_vec([
    FKey { id: 1, key: 1.0 },
    FKey { id: 2, key: nan }
])
let min_by_ordered = from_vec(ordered_nan_keys.clone()).min_by { e => e.key }
if min_by_ordered is .Some(x) {
    std.test.assert_eq("min_by ordered before nan", x.id, 1)
} else { assert false }
let max_by_ordered = from_vec(ordered_nan_keys).max_by { e => e.key }
if max_by_ordered is .Some(x) {
    std.test.assert_eq("max_by ordered before nan", x.id, 1)
} else { assert false }
```

## Info

### IN-01: `docs/operators.md` неточно описывает C# result-projector для `Aggregate`

**File:** `docs/operators.md:81`
**Issue:** В строке mapping-таблицы написано: "the C# result-projector role is `.select(...)` after `aggregate`". Это вводит в заблуждение: `Seq.aggregate<T, A>` возвращает скаляр `A`, а `select` — метод на `Seq<U>` (`src/lib.blood:129`), поэтому `.select(...)` нельзя вызвать после `aggregate` (например, `from_vec([1]).aggregate(0u64, ...).select(...)` не компилируется, т.к. у `u64` нет `select`). В Phase 1 нет перегрузки с result-projector; трансформация результата — обычная функция/closure над возвращённым `A` либо она включается в `f`.

**Fix:** Переписать Notes для `Aggregate`: "left fold `(move A, move T) -> A`; no result-projector overload in v1 — apply the result transformation to the returned `A` as a plain function/closure (or fold it into `f`); `aggregate` returns a scalar, not a `Seq`."

### IN-02: Документированный порядок `from_set`/`to_set`/`to_map` не закреплён assertions

**File:** `src/source_tests.blood:69-78`, `src/terminal_tests.blood:134-163`
**Issue:** `docs/contract.md:34,122-123` и doc-комментарии (`src/lib.blood:436-437`, `:451-452`) гарантируют Set/Map entry/insertion order для `from_set`, `to_map`, `to_set`, но committed-тесты проверяют порядок только для `from_map` (`source_tests.blood:57-67`) и `to_lookup` (`edge_tests.blood:81-83`). `from_set yields unique items` и `constructor ownership and order table` проверяют лишь длину/`contains`, а `to_map and duplicate key error` — длину и значение по ключу; `to_set` — длину/`contains`. Изолированный probe подтвердил фактический порядок (`from_set` inserts 3,1,3 → `[3, 1]`), но контрактная гарантия не защищена от регрессии.

**Fix:** Добавить assertions порядка, например:
```blood
std.test.assert_eq("from_set order", from_set(move st).to_vec(), sorted_u64([3, 1]))

let ordered_map = from_vec(sorted_u64([2, 1])).to_map({ x => x }, { move x => x })?
std.test.assert_eq("to_map key order", ordered_map.keys(), sorted_u64([2, 1]))

let ordered_set = from_vec(sorted_u64([3, 1, 3])).to_set()
std.test.assert_eq("to_set order", ordered_set.items(), sorted_u64([3, 1]))
```
Также можно закрепить `from_range_inclusive(std.iter.range_inclusive(std.u64.MAX - 1, std.u64.MAX))` и reuse исходной `str` после `from_str` (оба сейчас корректны по probe, но не в suite).

### IN-03: Тавтологическая проверка `Error.DuplicateKey == Error.DuplicateKey`

**File:** `src/skeleton_tests.blood:9`
**Issue:** `assert Error.DuplicateKey == Error.DuplicateKey` тривиально истинно для любого значения (reflexivity) и не проверяет ничего, кроме того, что выражение компилируется; при единственном варианте enum это не даёт защиты от регрессии. Реальное поведение `DuplicateKey` уже проверяется в `src/terminal_tests.blood:138-142` (`match .Err(e) => assert e == Error.DuplicateKey`).

**Fix:** Удалить тавтологический assertion из skeleton-теста или заменить его проверкой варианта/паттерна (`match Error.DuplicateKey { .DuplicateKey => {} }`) и оставить поведенческую проверку в `to_map and duplicate key error`; расширить её при появлении второго варианта `Error` в Phase 2.

---

_Reviewed: 2026-12-26T14:46:29Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: deep_
