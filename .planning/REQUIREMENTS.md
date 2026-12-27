# Requirements: linq

**Defined:** 2026-12-26
**Core Value:** Give Blood developers one idiomatic, typed LINQ interface for data — from in-memory collections to SQL — so `linq` becomes the standard query library of the Blood ecosystem.

## v1 Requirements

Requirements for initial release. Each maps to roadmap phases.

### Package & Contracts

- [x] **PKG-01**: Пакет `linq` (`package.blood`, name `linq`, namespace `linq`, MIT, `toolchain: "0.0.23"`) собирается для Blood 0.0.23; runtime-зависимость только `pkg/sql`; test-only зависимости `pkg/verify`, `pkg/sql.sqlite`, `pkg/sql.pg` (+ нужные grants); без `main()` в библиотечном пакете
- [x] **PKG-02**: Библиотека проходит `blood check`, `blood test`, `blood lint` без ошибок; lint-конфиг настроен (в т.ч. `unmarked_copy`)
- [x] **PKG-03**: Единый словарь имён: операторы в `snake_case` по System.Linq, один канонический оператор на операцию (без дублей `map`/`filter`), `filter_map` — единственное документированное дополнение
- [x] **PKG-04**: Документированный семантический контракт: пустые последовательности, ties, ошибки, overflow/NaN, порядок, ownership/move-конвенции
- [x] **PKG-05**: Все четыре формы API доступны из одного пакета в модулях `linq`, `linq.iter`, `linq.query`, `linq.sql`

### Eager / Fluent Pipeline (`linq.from`)

- [x] **EAGER-01**: `linq.from(...)` / конструкторы `from_vec`, `from_slice`, `from_map`, `from_set`, `from_option`, `from_str`, `from_range` принимают источники `Vec<T>`, `[T]`, `Map<K,V>`, `Set<T>`, `Option<T>`, `str`, `Range` и возвращают `Seq<T>`
- [x] **EAGER-02**: `where` фильтрует элементы по предикату с сохранением порядка
- [x] **EAGER-03**: `filter_map` принимает `T -> Option<U>` и оставляет только `.Some`
- [x] **EAGER-04**: `select` проектирует `T -> U`
- [x] **EAGER-05**: `index` даёт пары `(u64, T)`
- [x] **EAGER-06**: `select_many` разворачивает `T -> iterable<U>` в плоскую последовательность
- [x] **EAGER-07**: `order_by` и `order_by_descending` стабильно сортируют по ключу `T -> K` (`K: std.Ord`)
- [x] **EAGER-08**: `then_by` и `then_by_descending` уточняют порядок через ordered-builder тип
- [x] **EAGER-09**: `reverse` меняет порядок элементов
- [x] **EAGER-10**: `group_by` возвращает `Map<K, Vec<V>>` в порядке первого появления групп
- [x] **EAGER-11**: `to_lookup` возвращает multimap `Map<K, Vec<V>>`; дубликаты ключей дописываются
- [x] **EAGER-12**: `join` (inner join) сопоставляет outer/inner по ключам (`K: Eq + Hash`) с result selector
- [x] **EAGER-13**: `group_join` отдаёт для каждого outer-элемента `Vec<Inner>` совпадений
- [x] **EAGER-14**: `zip` объединяет элементы попарно до длины короткой последовательности
- [x] **EAGER-15**: `default_if_empty(fallback)` подставляет явный fallback, если последовательность пуста
- [x] **EAGER-16**: `concat`, `append`, `prepend` конкатенируют последовательности/элементы
- [x] **EAGER-17**: `distinct` и `distinct_by` сохраняют первое вхождение (через `Eq + Hash`)
- [x] **EAGER-18**: `union` и `union_by` объединяют последовательности без дублей
- [x] **EAGER-19**: `intersect` и `intersect_by` оставляют пересечение без дублей
- [x] **EAGER-20**: `except` и `except_by` оставляют разницу без дублей
- [x] **EAGER-21**: `take` и `skip` ограничивают количество элементов
- [x] **EAGER-22**: `take_while` и `skip_while` ограничивают по предикату
- [x] **EAGER-23**: `chunk(size)` разбивает последовательность на `Vec<T>`-чанки
- [x] **EAGER-24**: `any` и `all` (с предикатом и без) работают с коротким замыканием
- [x] **EAGER-25**: `contains` проверяет наличие элемента; `sequence_equal` сравнивает последовательности
- [x] **EAGER-26**: `first`/`first_opt`/`first_or_default` и `last`/`last_opt`; `first`/`last` при пустой последовательности падают `std.NotFound`
- [x] **EAGER-27**: `single`/`single_opt`: `single` падает при 0 или >1 совпадении; ошибка типизирована
- [x] **EAGER-28**: `element_at` и `element_at_opt` возвращают элемент по `u64`-индексу
- [x] **EAGER-29**: `find`, `find_map`, `position` возвращают `Option`
- [x] **EAGER-30**: Трейт `linq.Num` (zero/add/division/conversion) реализован для `u8..u64`, `i8..i64`, `f32`, `f64`; `sum` использует `checked_add` и падает `std.Overflow`; `average` возвращает `f64`
- [x] **EAGER-31**: `min`, `max`, `min_by`, `max_by`, `aggregate`, `count` (→ `u64`, опциональный предикат) работают с определённой семантикой пустых/ties
- [x] **EAGER-32**: `range(start, count)` (семантика C# — count, не end), `repeat(value, count)`, `empty<T>()`
- [x] **EAGER-33**: `to_vec`, `to_map` (дубликат ключа — ошибка), `to_set`, `to_lookup`, `each`
- [x] **EAGER-34**: Fallible eager callbacks (`fails E`) для `select`/`where`/`aggregate`/`each` с пробросом через `?`; базовый `collect_result` для Result-элементов
- [x] **EAGER-35**: Free-функции над `[T]` и scalar-only extension trait для неконсьюмящих операций (например `count_where`) без коллизий со std inherent-именами

### Lazy Pipeline (`linq.iter.from`)

- [x] **LAZY-01**: `linq.iter.from(it)` принимает любой `I: std.Iter<T>` и возвращает `Lazy<I,T>` с chain-методами на `move self`
- [x] **LAZY-02**: Streaming-адаптеры: `where`, `select`, `filter_map`, `select_many`, `take`, `skip`, `take_while`, `skip_while` — ленивые, без промежуточных аллокаций
- [x] **LAZY-03**: Streaming-адаптеры: `chain`/`concat`, `zip`, `index`, `fuse`
- [x] **LAZY-04**: Стратегия колбэков: capture-free `fn(T) -> R` поля + policy-трейты/структуры (`Pred<T>`, `MapFn<T,U>`, `FilterMapper<T,U>`) с документацией и примерами
- [x] **LAZY-05**: Буферизующие адаптеры `chunk`, `distinct`, `distinct_by`, `order_by`, `group_by`, `reverse` реализованы и явно документированы как буферизующие/аллоцирующие
- [x] **LAZY-06**: Терминалы: `fold`/`aggregate`, `count`, `each`, `to_vec`, `to_map`, `to_set`, `any`, `all` (inline-замыкания, включая захватывающие)
- [x] **LAZY-07**: Терминалы: `find`, `find_map`, `position`, `min`, `max`, `min_by`, `max_by`, `sum`, `average`, `first`/`first_opt`, `last`/`last_opt`, `element_at`
- [x] **LAZY-08**: Источники: std-итераторы (`Range`, `InclusiveRange`, `Chars`, `CharIndices`), кастомные `I: std.Iter<T>`, конвертеры `Vec`/`[T]`/`Map`/`Set`/`Option`/`str` (owning staging; клоны/borrow документированы)
- [x] **LAZY-09**: Zero-allocation доказательство: тесты с `@budget(max_heap_allocs: 0)` на streaming-цепочки; one-shot семантика документирована
- [x] **LAZY-10**: Базовый Result-item core: адаптеры/терминалы для `Result<T,E>`-элементов, включая `collect_result`

### Query DSL (`linq.query.from`)

- [x] **DSL-01**: `linq.query.from(...)` и клаузы `from`, `where`, `select`, `select_many` поверх общего eager-ядра, без изменения синтаксиса Blood
- [x] **DSL-02**: Клаузы `join`, `group_join`, `group_by` + `into`/`group_by_into`, `order_by`/`order_by_descending`/`then_by`/`then_by_descending`, `let_`/`with`, `distinct`/`distinct_by`, `into`
- [x] **DSL-03**: Терминалы `to_vec`, `count`, `any`, `all`, `first`, `each`, `aggregate`; parity-тесты с eager-результатами
- [x] **DSL-04**: Документировано, что DSL вычисляется eagerly/immediate поверх `Seq<T>` (без отложенного плана) и не дублирует реализацию операторов

### Typed SQL Builder (`linq.sql`)

- [x] **SQL-01**: Typed-модель таблиц/колонок на `@derive(sql.Table)`/`sql.Col<T>` с алиасами и валидацией идентификаторов; без собственной schema/migration системы
- [x] **SQL-02**: Typed-предикаты `eq`, `ne`, `lt`, `le`, `gt`, `ge`, `like`, `not_like`, `in_list`, `not_in_list`, `is_null`, `is_not_null`, `between`, `and`, `or`, `not`, column-to-column, `opt`/`where_if`; тип операнда привязан к `Col<T>`; все значения — bind-параметры
- [x] **SQL-03**: SELECT builder: typed projections/алиасы, `from`, `distinct`, `where`, `order_by` (asc/desc + nulls placement), `limit`/`offset`, `first()` (auto `LIMIT 1`), `count()`
- [x] **SQL-04**: Joins: inner/left с typed `on`-предикатом и алиасами таблиц
- [x] **SQL-05**: Grouping/агрегаты: `group_by`, `having`, `count`/`sum`/`avg`/`min`/`max`-выражения, типизированные по колонке/выражению
- [x] **SQL-06**: INSERT: typed row insert, multi-row insert, default-колонки, `returning*` (capability-gated)
- [x] **SQL-07**: UPDATE: typed `set`, `set_null`/`set_default`, `set_if_some`, patch через `sql.Patch`/`sql.FieldPatch`, unbounded guard, `returning*`
- [x] **SQL-08**: DELETE с обязательным WHERE guard (если не разрешён явный unbounded) и `returning*`
- [x] **SQL-09**: Upsert `on_conflict` (`do nothing` / `do update`) с проверкой `DialectCaps`
- [x] **SQL-10**: Render/bind: `build(dialect) -> (str, Vec<Val>)`, `to_sql(dialect)`, `?`/`$1` через `pkg/sql`, `DialectCaps`-проверки, IN-list bind-limit chunking, identifier quoting, инвариант «все значения — параметры»
- [x] **SQL-11**: Execution: `exec`, `query_as<T: sql.Row>`, `query_one`, `query_opt`, `scalar`, `scalar_opt`; `needs { sql.Db } fails { sql.Error }`; работает внутри `sql.tx`/`sql.tx_write`/`sql.tx_with`
- [x] **SQL-12**: Диалекты SQLite + PostgreSQL: runtime `sql.Dialect`/`DialectCaps` для обоих; `sql.sqlite` исполнение в `sql.sqlite.Memory`; `sql.pg` — поддерживаемый backend + test-зависимость с golden SQL для PostgreSQL и live-интеграцией, когда сервер/CI доступен
- [x] **SQL-13**: Расширенный SQL в v1: subqueries (`EXISTS`, `IN (SELECT)`), CTEs (`WITH`), set operations (`UNION`/`INTERSECT`/`EXCEPT`), scalar expressions (арифметика, `lower`/`upper`, `coalesce`, `CASE`)
- [x] **SQL-14**: SQL-тесты: `sql.Recorder(dialect)` для проверки SQL text/params, golden SQL для `.Sqlite` и `.Postgres`, roundtrip-интеграция в `sql.sqlite.Memory`, dialect capability-тесты
- [x] **SQL-15**: Совместимость с `pkg/sql`: `sql.Row` decode, `sql.Patch`/`FieldPatch`, `sql.Recorder`, `sql.Tx`; coexistence и границы с `sql.migrate`/`@derive(sql.Table)` документированы

### Quality Deliverables

- [x] **QUAL-01**: Таблица соответствия C# System.Linq → `linq` в документации, включая отличия перегрузок, семантические заметки и omissions (`Cast`, `OfType`, `LongCount`, `AsEnumerable`/`AsQueryable`, `ToArray`, `Index`/`Range`)
- [x] **QUAL-02**: `///`-документация на каждый публичный оператор (C#-аналог, формы, laziness/buffering, failures, пример)
- [x] **QUAL-03**: Четыре запускаемых примера (E/L/Q/S), компилируются и проходят; живут вне библиотечного пакета (tests/workspace)
- [x] **QUAL-04**: Тесты: `blood test` проходит по всем формам, parity-тесты (eager vs lazy/DSL), edge-cases (empty/one/many/ties/NaN/overflow/ordering), `blood lint` чистый
- [x] **QUAL-05**: Бенчмарки с замерами аллокаций: eager vs lazy vs прямые циклы; streaming-операции подтверждены `@budget`, буферизующие измеряются отдельно; воспроизводимо через `blood bench`/`profile`
- [x] **QUAL-06**: Готовность к публикации: README (установка, manifest `Dep`/`Grant`, оба диалекта, ограничения), `blood-resource.json`, MIT `LICENSE`, версионный тег, обновление HOL/awesome-blood, smoke-тест `blood pkg add` у свежего потребителя

## v2 Requirements

Deferred to future release. Tracked but not in current roadmap.

### Modern .NET Operators

- **NETM-01**: `count_by` и `aggregate_by`
- **NETM-02**: `order`, `order_descending`, `take_last`, `skip_last`, `shuffle`
- **NETM-03**: In-memory `left_join`/`right_join`/`full_join`, indexed overloads (`where_indexed`, `select_indexed`, `select_many_indexed`), 3-way `zip`

### Conveniences

- **CONV-01**: Rust/F#-удобства: `scan`, `partition`, `unzip`, `intersperse`, `step_by`, `pairwise`, `window`, `chunk_by`, `unfold`/`iterate`, `cycle`, `peekable`, `order_by_with(cmp)`

### Effects

- **EFF-01**: Полный набор fallible/effect-aware lazy-операторов (`Result`-item адаптеры, `try_fold`, расширения `collect_result`, fallible policy traits)

### Advanced SQL

- **SQLX-01**: `distinct_on`, `ilike`, `for_update`, JSON-операции, right/full join там, где позволяет диалект
- **SQLX-02**: Typed projection structs, compile-time dialect markers, интеграция `sql.Batch`/`sql.Template`

### Future

- **FUT-01**: ORM-adjacent возможности (identity map, change tracking, lazy relations) — только по запросу
- **FUT-02**: Дополнительные SQL-бэкенды (MySQL, DuckDB), если `pkg/sql` добавит адаптеры
- **FUT-03**: PLINQ-like параллельные пайплайны и async-стриминг
- **FUT-04**: Экзотические itertools-комбинаторы (`combinations`, `permutations`, `cartesian_product`, `kmerge`, `merge_join_by`, `diff_with`)
- **FUT-05**: `Seq.cache`/повторно перечисляемые lazy-пайплайны, EXPLAIN/query-plan диагностика, zero-copy lazy `Map`/`Set` источники

## Out of Scope

Explicitly excluded. Documented to prevent scope creep.

| Feature | Reason |
|---------|--------|
| Compiler query syntax (`from ... where ... select`), macros, language changes | `linq` — чистый пакет; в Blood нет макросов/расширения синтаксиса; потребовало бы форка компилятора |
| Expression trees / lambda-to-SQL (`IQueryable`, EF-style) | В Blood нет expression trees/рефлексии; замыкания нельзя хранить; SQL-семантика расходится с in-memory |
| Trait objects (`dyn`) / динамические query-провайдеры | `dyn` не поддерживается; boxing аллоцирует на каждый адаптер и убивает zero-alloc |
| Хранение захватывающих/эффектных замыканий в lazy-адаптерах | Язык запрещает хранить замыкания с захватом, `needs` или `fails` |
| Blanket extension traits на `std.Iter<T>` и extension methods на `Vec`/`Map`/`Set`/`str` | Blanket impl и orphan-правила запрещены; используются wrapper-типы |
| `Cast<T>` / `OfType<T>` | В Blood нет subtyping/`object`/runtime type identity |
| `IEqualityComparer` / `IComparer` trait-object перегрузки | Нет trait objects; вместо них `*_by` и comparator-closures |
| ORM-фичи: identity map, change tracking, lazy relations, вложенный relational API | Противоречит явному SQL builder; скрытые запросы/N+1 |
| Schema migrations, diffing, кодогенерация из живой БД | Уже принадлежит `pkg/sql` (`sql.migrate`, `@derive(sql.Table)`); второй schema-мир даст drift |
| SQL-бэкенды помимо SQLite + PostgreSQL в v1 (MySQL, DuckDB) | У `pkg/sql` нет адаптеров, нельзя интеграционно тестировать |
| Raw SQL-интерполяция как основной API | SQL injection; `sql.frag`/`unsafe_raw` — только явный escape hatch для фиксированных фрагментов |
| Literal .NET plumbing (`LongCount`, `AsEnumerable`, `AsQueryable`, `System.Index`/`Range`, `ToArray`, `TryGetNonEnumeratedCount`) | Нет `IEnumerable`/`IQueryable`-иерархии; omissions документируются в C# mapping |
| Параллельные/async-пайплайны в v1 (PLINQ) | `std.Iter` синхронный; нет async iterator trait |
| Полный зоопарк itertools-комбинаторов | Scope creep; не table stakes System.Linq |
| Дублирующие алиасы (`filter`+`where`, `map`+`select`, `fold`/`reduce`/`aggregate`) | Дублируют docs/tests/API; один канонический оператор на операцию |
| Implicit `default(T)` fallback (`DefaultIfEmpty()` без аргумента, `OrDefault` с нулями) | Скрывает отсутствие данных; используются явный fallback или `_opt`-варианты |
| Linear types (`T: ?Discard`) в пайплайнах v1 | Не заявлено в v1; документируется как ограничение |

## Traceability

Which phases cover which requirements. Updated during roadmap creation.

| Requirement | Phase | Status |
|-------------|-------|--------|
| PKG-01 | Phase 1 | Complete |
| PKG-02 | Phase 1 | Complete |
| PKG-03 | Phase 1 | Complete |
| PKG-04 | Phase 1 | Complete |
| PKG-05 | Phase 6 | Complete |
| EAGER-01 | Phase 1 | Complete |
| EAGER-02 | Phase 1 | Complete |
| EAGER-03 | Phase 1 | Complete |
| EAGER-04 | Phase 1 | Complete |
| EAGER-05 | Phase 1 | Complete |
| EAGER-06 | Phase 2 | Complete |
| EAGER-07 | Phase 2 | Complete |
| EAGER-08 | Phase 2 | Complete |
| EAGER-09 | Phase 2 | Complete |
| EAGER-10 | Phase 2 | Complete |
| EAGER-11 | Phase 2 | Complete |
| EAGER-12 | Phase 2 | Complete |
| EAGER-13 | Phase 2 | Complete |
| EAGER-14 | Phase 2 | Complete |
| EAGER-15 | Phase 2 | Complete |
| EAGER-16 | Phase 2 | Complete |
| EAGER-17 | Phase 2 | Complete |
| EAGER-18 | Phase 2 | Complete |
| EAGER-19 | Phase 2 | Complete |
| EAGER-20 | Phase 2 | Complete |
| EAGER-21 | Phase 1 | Complete |
| EAGER-22 | Phase 2 | Complete |
| EAGER-23 | Phase 2 | Complete |
| EAGER-24 | Phase 1 | Complete |
| EAGER-25 | Phase 2 | Complete |
| EAGER-26 | Phase 1 | Complete |
| EAGER-27 | Phase 2 | Complete |
| EAGER-28 | Phase 2 | Complete |
| EAGER-29 | Phase 1 | Complete |
| EAGER-30 | Phase 2 | Complete |
| EAGER-31 | Phase 1 | Complete |
| EAGER-32 | Phase 2 | Complete |
| EAGER-33 | Phase 1 | Complete |
| EAGER-34 | Phase 2 | Complete |
| EAGER-35 | Phase 2 | Complete |
| LAZY-01 | Phase 3 | Complete |
| LAZY-02 | Phase 3 | Complete |
| LAZY-03 | Phase 3 | Complete |
| LAZY-04 | Phase 3 | Complete |
| LAZY-05 | Phase 3 | Complete |
| LAZY-06 | Phase 3 | Complete |
| LAZY-07 | Phase 3 | Complete |
| LAZY-08 | Phase 3 | Complete |
| LAZY-09 | Phase 3 | Complete |
| LAZY-10 | Phase 3 | Complete |
| DSL-01 | Phase 4 | Complete |
| DSL-02 | Phase 4 | Complete |
| DSL-03 | Phase 4 | Complete |
| DSL-04 | Phase 4 | Complete |
| SQL-01 | Phase 5 | Complete |
| SQL-02 | Phase 5 | Complete |
| SQL-03 | Phase 5 | Complete |
| SQL-04 | Phase 5 | Complete |
| SQL-05 | Phase 5 | Complete |
| SQL-06 | Phase 6 | Complete |
| SQL-07 | Phase 6 | Complete |
| SQL-08 | Phase 6 | Complete |
| SQL-09 | Phase 6 | Complete |
| SQL-10 | Phase 5 | Complete |
| SQL-11 | Phase 6 | Complete |
| SQL-12 | Phase 6 | Complete |
| SQL-13 | Phase 5 | Complete |
| SQL-14 | Phase 6 | Complete |
| SQL-15 | Phase 6 | Complete |
| QUAL-01 | Phase 7 | Complete |
| QUAL-02 | Phase 7 | Complete |
| QUAL-03 | Phase 7 | Complete |
| QUAL-04 | Phase 7 | Complete |
| QUAL-05 | Phase 7 | Complete |
| QUAL-06 | Phase 7 | Complete |

**Coverage:**
- v1 requirements: 75 total
- Mapped to phases: 75
- Unmapped: 0 ✓

---
*Requirements defined: 2026-12-26*
*Last updated: 2026-12-26 after roadmap creation*
