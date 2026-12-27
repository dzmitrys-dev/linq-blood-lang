# Phase 1: Foundation, Semantics Contract & Eager Core - Discussion Log

> **Audit trail only.** Do not use as input to planning, research, or execution agents.
> Decisions are captured in CONTEXT.md — this log preserves the alternatives considered.

**Date:** 2026-12-26
**Phase:** 1-Foundation, Semantics Contract & Eager Core
**Areas discussed:** Вход и источники, Ownership Seq<T>, Пустые/ties/ошибки, Имена с предикатом

---

## Вход и источники

### Публичный вход конструкторов

| Option | Description | Selected |
|--------|-------------|----------|
| linq.from_* + Seq.from_* (Recommended) | Семь свободных функций linq.from_vec / from_slice / from_map / from_set / from_option / from_str / from_range плюс одноимённые associated-функции Seq.from_* поверх одной реализации. Отдельного linq.from(...) нет — EAGER-01 трактует 'linq.from(...)' как это семейство. | ✓ |
| Только Seq.from_* | Конструкторы только на типе: Seq.from_vec(v), Seq.from_slice(xs)… Свободных linq.from_* нет. | |
| linq.from(Vec) + from_* | Одна свободная функция linq.from(move Vec<T>) + linq.from_slice/from_map/from_set/from_option/from_str/from_range; Seq.from_* — тоже. | |

**User's choice:** linq.from_* + Seq.from_* (Recommended)
**Notes:** Отдельного `linq.from(...)` не вводим из-за отсутствия перегрузок в Blood.

### Элементы from_str

| Option | Description | Selected |
|--------|-------------|----------|
| Символы Char (Recommended) | Итерируем s.chars() → Seq<std.text.Char>; UTF-8 скаляры, не байты; байтовая длина документируется отдельно. | ✓ |
| Строки (lines) | Элементы — строки (str) из s.lines(): Seq<str>. | |
| Байты (u8) | Элементы — байты UTF-8 (Seq<u8>). | |

**User's choice:** Символы Char (Recommended)
**Notes:** —

### Элементы from_map

| Option | Description | Selected |
|--------|-------------|----------|
| Пары (K, V) (Recommended) | Map.into_entries() → Seq<(K, V)>; сохраняется порядок обхода Map. | ✓ |
| Только значения V | Seq<V>; ключи теряются. | |
| Только ключи K | Seq<K>; значения теряются. | |

**User's choice:** Пары (K, V) (Recommended)
**Notes:** —

### Конструктор Range

| Option | Description | Selected |
|--------|-------------|----------|
| from_range(Range) + from_range_inclusive (Recommended) | from_range(std.Range) и from_range_inclusive(std.InclusiveRange) → Seq<u64> (и Seq.*). | ✓ |
| Только from_range(Range) | Принимает только std.Range (полуоткрытый). | |
| from_range(start, end) | Два u64-аргумента, end-exclusive; конфликтует по смыслу с будущим range(start, count). | |

**User's choice:** from_range(Range) + from_range_inclusive (Recommended)
**Notes:** —

### Владение при конструировании

| Option | Description | Selected |
|--------|-------------|----------|
| Move где можно, clone где нужно (Recommended) | from_vec/from_map (into_entries)/from_option — move; from_slice/from_set (Set.items(), T: Clone)/from_str — owned-элементы. | ✓ |
| Всё неразрушающе (clone) | Все конструкторы берут источник по view и клонируют элементы. | |
| Отдельные *_cloned варианты | Два варианта на каждый источник. | |

**User's choice:** Move где можно, clone где нужно (Recommended)
**Notes:** Таблица move/clone по источникам фиксируется в семантическом контракте.

---

## Ownership Seq<T>

### Receiver операторов

| Option | Description | Selected |
|--------|-------------|----------|
| Потребляющие move self (Recommended) | Каждое звено принимает move s: Seq<T> и возвращает новый Seq; zero-clone; исходный Seq недоступен. | ✓ |
| Неразрушающие с clone | Операторы берут Seq по view и клонируют элементы (T: Clone). | |
| Move self + *_cloned варианты | Базовые move self + отдельные неразрушающие варианты. | |

**User's choice:** Потребляющие move self (Recommended)
**Notes:** —

### Владение замыкания select / filter_map

| Option | Description | Selected |
|--------|-------------|----------|
| select по move T (Recommended) | select: (move T) -> U; filter_map: (move T) -> Option<U>; предикаты read-borrow T -> bool; map_ref не вводим. | ✓ |
| select по read-borrow T | select: T -> U (read-borrow), единообразно с where; нужно clone для не-Copy. | |
| select + map_ref | select по move T + отдельный map_ref с read-borrow. | |

**User's choice:** select по move T (Recommended)
**Notes:** `map_ref` не вводится — `filter_map` единственное документированное дополнение (PKG-03).

### Владение терминалов

| Option | Description | Selected |
|--------|-------------|----------|
| Терминалы move self, owned T (Recommended) | Терминалы принимают move s: Seq<T>, возвращают owned T / Option<T> / скаляры; to_vec() отдаёт Vec без копии. | ✓ |
| Терминалы по view + clone | Терминалы берут view и клонируют; Seq остаётся доступным. | |
| Move + отдельные *_view | Потребляющие + отдельные view-терминалы. | |

**User's choice:** Терминалы move self, owned T (Recommended)
**Notes:** —

### Открытость Seq<T>

| Option | Description | Selected |
|--------|-------------|----------|
| Opaque поле + методы (Recommended) | priv items: Vec<T>, публичная поверхность через from_*/операторы/терминалы. | ✓ |
| Публичное поле items | pub struct Seq<T> { pub items: Vec<T> }. | |

**User's choice:** Opaque поле + методы (Recommended)
**Notes:** —

---

## Пустые, ties, ошибки

### min/max/min_by/max_by на пустой

| Option | Description | Selected |
|--------|-------------|----------|
| Option<T> (Recommended) | min/max/min_by/max_by → Option<T>; пустая → None (без fails). | ✓ |
| fails NotFound + *_opt | fails std.NotFound + отдельные min_opt/max_opt/min_by_opt/max_by_opt. | |
| Только fails NotFound | Только fails std.NotFound, без _opt. | |

**User's choice:** Option<T> (Recommended)
**Notes:** —

### Tie-breaking min_by/max_by

| Option | Description | Selected |
|--------|-------------|----------|
| Первый по порядку (Recommended) | При равных ключах побеждает первый встретившийся (замена только при строго лучшем ключе), как .NET MinBy/MaxBy. | ✓ |
| Последний по порядку | Замена и при равенстве. | |
| Не гарантируется | Порядок при равных ключах не определён. | |

**User's choice:** Первый по порядку (Recommended)
**Notes:** —

### Error-surface to_map/single

| Option | Description | Selected |
|--------|-------------|----------|
| linq.Error enum (Recommended) | Единый enum linq.Error; в Phase 1 DuplicateKey; to_map → fails linq.Error; std.NotFound/std.Overflow переиспользуются. | ✓ |
| Отдельный тип на операцию | linq.DuplicateKeyError, позже MultipleMatchesError. | |
| Ошибка = дублирующийся ключ | to_map(...) fails K. | |

**User's choice:** linq.Error enum (Recommended)
**Notes:** В Phase 2 добавится вариант для single (>1 совпадение).

### NaN / overflow в контракте

| Option | Description | Selected |
|--------|-------------|----------|
| Наследовать std + документировать (Recommended) | ordering/min/max по std.Ord; NaN-ключи в hash-операциях — документированное ограничение; sum checked_add + fails std.Overflow; без runtime-проверок. | ✓ |
| Total order для float | Специализированный total-order для f32/f64. | |
| Только overflow, NaN молча | Только sum → fails std.Overflow, NaN молча. | |

**User's choice:** Наследовать std + документировать (Recommended)
**Notes:** —

### Форма aggregate

| Option | Description | Selected |
|--------|-------------|----------|
| seed + fold (Recommended) | aggregate(move s, init: A, f: (move A, move T) -> A) -> A; пустая → init; без projector. | ✓ |
| seed + fold + projector | Дополнительный вариант с result projector. | |
| aggregate без seed + fold | Два имени для одного оператора. | |

**User's choice:** seed + fold (Recommended)
**Notes:** —

### Сигнатура to_map / to_lookup

| Option | Description | Selected |
|--------|-------------|----------|
| key + value селекторы (Recommended) | to_map(move s, key, val) fails linq.Error; to_lookup(move s, key, val) → Map<K, Vec<V>>; дубликаты дописываются. | ✓ |
| Только key selector | Базовый to_map берёт только key-selector. | |
| Только пары (K, V) | to_map/to_lookup принимают только Seq<(K, V)>. | |

**User's choice:** key + value селекторы (Recommended)
**Notes:** —

### Колбэк each

| Option | Description | Selected |
|--------|-------------|----------|
| (move T) -> () (Recommended) | each(move s, f: (move T) -> ()) -> (); в Phase 2 получает fallible-версию. | ✓ |
| T -> () read-borrow | read-borrow как у предикатов. | |
| each + each_move | Отдельные read-borrow и move варианты. | |

**User's choice:** (move T) -> () (Recommended)
**Notes:** —

### Вариант linq.Error для дубликата

| Option | Description | Selected |
|--------|-------------|----------|
| Unit-вариант DuplicateKey (Recommended) | enum linq.Error { DuplicateKey, ... }, негенеричный, без payload. | ✓ |
| С payload (index/at) | Диагностические данные, например index/at. | |
| Generic DuplicateKey<K> | Генеричный ключ в ошибке. | |

**User's choice:** Unit-вариант DuplicateKey (Recommended)
**Notes:** —

### first_or_default vs Out of Scope

| Option | Description | Selected |
|--------|-------------|----------|
| first_or_default с T: Default (Recommended) | Оставляем по EAGER-26 с явным T: Default; first/last → std.NotFound; first_opt/last_opt → Option; last_or_default и first_or(fallback) не добавляем. | ✓ |
| Заменить на first_or(fallback) | Убрать first_or_default, ввести first_or(fallback). | |
| Оба варианта | first_or_default + first_or. | |

**User's choice:** first_or_default с T: Default (Recommended)
**Notes:** Трактуется как явный opt-in, не скрытый fallback.

### Ownership колбэков find/find_map/position

| Option | Description | Selected |
|--------|-------------|----------|
| find_map по move T (Recommended) | find/position — T -> bool; find_map — (move T) -> Option<U>, zero-clone. | ✓ |
| Все read-borrow | Все три — read-borrow, включая find_map. | |

**User's choice:** find_map по move T (Recommended)
**Notes:** —

---

## Имена с предикатом

### Суффикс предикатных вариантов

| Option | Description | Selected |
|--------|-------------|----------|
| Суффикс _where (Recommended) | any() / any_where(pred), all_where(pred), count() / count_where(pred); совпадает с count_where для [T]-слоя (EAGER-35). | ✓ |
| Суффикс _match | any_match/all_match/count_match. | |
| Предикат обязателен | Без предиката — is_empty() и count(); any(pred)/all(pred)/count(pred) как в std. | |

**User's choice:** Суффикс _where (Recommended)
**Notes:** —

### all() без предиката

| Option | Description | Selected |
|--------|-------------|----------|
| Только all_where (Recommended) | У all только предикатная форма all_where(pred); any() без предиката проверяет непустоту; уточнение EAGER-24. | ✓ |
| all() = непустая | all() без предиката эквивалентен any(). | |
| all() = всегда true | Вакуумная истина. | |

**User's choice:** Только all_where (Recommended)
**Notes:** Зафиксировать уточнение EAGER-24 в CONTEXT.

---

## the agent's Discretion

- Где именно и как разбить документы контракта (`docs/operators.md`, `docs/contract.md`, секции README) и формат C#-таблицы.
- Конкретная раскладка `src/`, разбиение файлов и под-namespace внутри `namespace linq`.
- Детали `blood-lint.json` (какие структуры `@derive(Copy)`, какие в `affine`), derives у `linq.Error`.
- Внутренняя реализация операторов (циклы vs std-хелперы), имена private-хелперов.
- Имена/организация тестовых файлов (`*_tests.blood`) и сообщения в тестах.

## Deferred Ideas

None — scope creep не возник; все обсуждения остались в границах Phase 1.
