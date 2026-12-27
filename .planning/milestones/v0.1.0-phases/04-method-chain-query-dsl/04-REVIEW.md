---
phase: 04-method-chain-query-dsl
reviewed: 2026-12-26T20:12:51Z
depth: deep
files_reviewed: 6
files_reviewed_list:
  - src/query.blood
  - src/query_tests.blood
  - src/query_consumer_tests.blood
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

# Phase 04: Code Review Report

**Reviewed:** 2026-12-26T20:12:51Z
**Depth:** deep
**Files Reviewed:** 6
**Status:** issues_found

## Summary

Проверен Phase 04 scope (`a7eb190..HEAD`): `src/query.blood`, `src/query_tests.blood`, `src/query_consumer_tests.blood`, обновлённые `docs/contract.md`, `docs/operators.md` и `README.md`; решения сверены с `04-CONTEXT.md` D-01..D-09, планами `04-01`..`04-03`, RESEARCH и семантикой Phase 1–3 (`Seq`, `Ordered`, `group_by`/joins, set ops, fallible callbacks).

Подтверждено по исходникам:

- `Query<T>` и `OrderedQuery<T>` — тонкие newtype-обёртки (`priv seq: linq.Seq<T>` / `priv ordered: linq.Ordered<T>`), без полей с operators/closures/plan; все clauses и terminals — однострочная immediate-делегация на `q.seq.*` / `o.ordered.*`, с `?` на fallible (`where`/`select`/`first`/`each`/`aggregate`) и без дублирования реализации eager-операторов.
- Namespace qualification полная: внутри `namespace linq.query` используются `linq.Seq`, `linq.Ordered`, `linq.from_*`, `std.*`; bare root-имён нет. `Query.from`/`from_*` делегируют восьми eager-конструкторам, ownership/Clone bounds совпадают с `linq.from_*`.
- Набор API соответствует D-01..D-07: `join`/`group_join` принимают `inner: Query<I>` с точными `T: Clone + I: Clone` / `I: Clone` и `K: Eq + Hash`; `group_by` → `Map<K, Vec<T>>`; `group_by_into` — form C; `into` — infallible inline continuation; `let_` → `Query<(T, U)>` без `T: Clone`; `distinct*`/`where`/`select`/`select_many` делегируют eager; лишних API (`with`, predicate-less `all()`, `filter_map`/`take`/`zip`/`sum`/...) нет.
- `OrderedQuery` корректно разделяет ordering refinements (`then_by*`/`order_by*` → `OrderedQuery<T>`) и metadata-dropping clauses (`where`/`select`/`select_many`/`join`/`group_join`/`distinct`/`distinct_by`/`let_` → `Query`, `group_by` → `Map`); `into`/`group_by_into` на `OrderedQuery` отсутствуют согласно плану. Все 11 terminals делегируют `o.ordered.*` с сохранением `fails`/`NotFound`/empty semantics.
- Документация (DSL-04) соответствует реализации: eager/immediate, `no deferred in-memory plan`, `no duplicated operator implementations`, form C, `let_` с `no with alias`, отсутствие predicate-less `all()`, C# query-syntax mapping и omissions; README сохраняет `Dep { name: "linq", caps: [.Clock] }`, `pkg/sql` note и test-only `unaudited` caveat.

Гейты подтверждены на Blood 0.0.23: `blood check` → `ok: check`; `blood test` → `listed=0 picked=115 executed=1 passed=115 failed=0`; `blood test --release` → `listed=0 picked=115 executed=115 passed=115 failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`. `package.blood`, `package.lock`, `blood-lint.json` и `AGENTS.md` не изменены; новых deps/caps/`fn main`/`dbg`/`ffi`/`std.Unsafe`/`@overflow` нет.

Дополнительно в изолированной копии `/tmp/opencode/p4review` (без изменения репозитория) проверены не покрытые committed-тестами ветки: non-Copy `str` в `join`/`group_join`/`group_by_into`/`OrderedQuery.let_`, обработка failure внутри `into`-continuation через `try`/`match` (подтверждает формулировку `docs/contract.md`), статические типы `Query`/`Map` для всех metadata-drop clauses, mixed-direction `then_by_descending` и ascending re-sort `OrderedQuery.order_by`, capturing `outer_key` в `join`, empty outer `join` — всё компилируется и проходит. Реализация в этих точках корректна.

Критических дефектов и уязвимостей не найдено; найдены 1 warning и 3 info — пробелы в тестовых доказательствах контрактных инвариантов (metadata-drop, edge ordering/join, non-Copy monomorphization, immediate/fallible-stop). Функциональных багов и docs drift относительно D-01..D-09 не выявлено.

## Narrative Findings (AI reviewer)

Structural findings не предоставлялись; находки ниже получены прямым чтением исходников, тестов и документации.

## Warnings

### WR-01: Metadata-drop инвариант `OrderedQuery` статически проверен тестом только для `where`

**File:** `src/query_tests.blood:619-624` (остальные clauses: `626-714`; реализация: `src/query.blood:292-361`)
**Issue:** Тест `query ordered clauses and metadata drop` проверяет тип результата `linq.query.Query<u64>` только после `where` (`let dropped: linq.query.Query<u64> = ...order_by(...).where(...).select(...)`, строки `619-624`). Для остальных non-ordering clauses (`select`, `select_many`, `join`, `group_join`, `distinct`, `distinct_by`, `let_`) результат сразу передаётся в `.to_vec()`/`.select()`/`.len()` без type annotation, а `group_by` — без `Map` annotation. Поскольку все эти методы существуют и на `Query<T>`, и на `OrderedQuery<T>` (а `to_vec`/`select`/`count` есть на обоих типах), регрессия return type любого из этих методов (например, `OrderedQuery.select` или `OrderedQuery.distinct`, возвращающий `OrderedQuery` с сохранением/пересборкой метаданных) скомпилируется и пройдёт все runtime-ассерты. При этом locked D-05 и `docs/contract.md:746-750` / `docs/operators.md:339-343` прямо требуют, чтобы каждая non-ordering clause возвращала plain `Query` (а `group_by` — `Map`), и название теста заявляет это покрытие. Сейчас исходники (`src/query.blood:292-361`) корректны — подтверждено probe с явными аннотациями для всех clauses, — но committed-набор не защищает инвариант от регрессии.
**Fix:** Добавить явные type annotation bindings для каждого metadata-drop clause (и, по возможности, negative compile-check, что `.then_by` после такого clause отвергается компилятором):
```blood
let dropped_select: linq.query.Query<u64> = linq.query.from_vec(xs.clone())
    .order_by({ r => r.a })
    .select({ move r => r.id })
let dropped_sm: linq.query.Query<u64> = linq.query.from_vec(xs.clone())
    .order_by({ r => r.a })
    .select_many({ move r => std.slice.to_vec([r.id]) })
let dropped_join: linq.query.Query<(u64, u64)> = linq.query.from_vec(xs.clone())
    .order_by({ r => r.a })
    .join(linq.query.from_vec(q_inner()), { r => r.a }, { i => i.k }, { move r, move i => (r.id, i.id) })
let dropped_gj: linq.query.Query<(u64, u64)> = linq.query.from_vec(xs.clone())
    .order_by({ r => r.a })
    .group_join(linq.query.from_vec(q_inner()), { r => r.a }, { i => i.k }, { move r, move b => (r.id, b.len()) })
let dropped_distinct: linq.query.Query<QOrd> = linq.query.from_vec(xs.clone())
    .order_by({ r => r.a })
    .distinct()
let dropped_distinct_by: linq.query.Query<QOrd> = linq.query.from_vec(xs.clone())
    .order_by({ r => r.a })
    .distinct_by({ r => r.a })
let dropped_let: linq.query.Query<(QOrd, u64)> = linq.query.from_vec(xs.clone())
    .order_by({ r => r.a })
    .let_({ r => r.b })
let dropped_group_by: Map<u64, Vec<QOrd>> = linq.query.from_vec(xs.clone())
    .order_by({ r => r.a })
    .group_by({ r => r.b })
```

## Info

### IN-01: Edge/parity покрытие ordering и join неполное: `OrderedQuery.order_by` не вызывается, mixed-direction `then_by`, empty outer join и полные parity-сравнения отсутствуют

**File:** `src/query_tests.blood:307-309`, `332-336`, `350-351`, `362-363`, `583-610`, `675-702`
**Issue:** Несколько edge/parity веток остаются незащищёнными тестами:
- `OrderedQuery.order_by` (ascending re-sort, `src/query.blood:277-279`) не вызывается ни в одном committed-тесте: re-sort проверяется только через `order_by_descending` (`src/query_tests.blood:597-610`); consumer test вызывает только `Query.order_by` (`src/query_consumer_tests.blood:78`).
- Mixed-direction ordering не покрыт: тесты проверяют только `order_by().then_by()` (`583-586`) и `order_by_descending().then_by_descending()` (`592-595`), но не `order_by().then_by_descending()` / `order_by_descending().then_by()` (probe подтвердил корректность mixed-направления).
- Для `Query.join` проверен только empty inner (`332-336`), но не empty outer; для `OrderedQuery.join`/`group_join` empty-входы не проверяются.
- Eager-vs-DSL parity для `join`/`group_join` выборочная: сравниваются только индексы `0,2,4` (`307-309`), `0,3` (`350-351`), `0,2` (`362-363`), `0,7` (`687-688`), `0,4` (`701-702`); `OrderedQuery.join`/`group_join` дополнительно не сверяют фактические значения элементов, а только длину/индексы, а `OrderedQuery.group_join` — только длины бакетов, не содержимое/порядок бакета.
**Fix:** Добавить тесты на `order_by(...).then_by(...).order_by(...)` (ascending re-sort) с parity к eager; на mixed `order_by().then_by_descending()` и `order_by_descending().then_by()`; на empty outer `Query.join` и empty outer/inner у `OrderedQuery.join`/`group_join`; заменить выборочные parity-ассерты на полное поэлементное сравнение (цикл с `assert_eq` по индексам или projection в скалярный `Vec<u64>`, где сравнимы целиком) и добавить проверку содержимого бакетов `OrderedQuery.group_join` через `q_bucket_code`-подобный helper.

### IN-02: Non-Copy fixtures отсутствуют для join/grouping/set/order/ordered clauses — ownership/Clone-пути не защищены committed-тестами

**File:** `src/query_tests.blood:243-262`, `425-456` (str-случаи только `27-35`, `417-422`; consumer: `src/query_consumer_tests.blood:37-43`)
**Issue:** Все row-фикстуры `QRow`, `QIn`, `QOrd`, `QF` derive `Copy` (`243-262`, `425-456`), поэтому `join` (клонирование outer/bucket, `T: Clone + I: Clone`), `group_join` (owned `Vec<I>`), `group_by`/`group_by_into` (перемещение элементов в `Vec`-бакеты), `distinct`/`distinct_by` (zero-clone восстановление из `Map`), `order_by*`/`then_by*` (keyed `Vec<(T, K)>`) и `OrderedQuery.let_` в committed-тестах работают только на Copy-элементах. Non-Copy `str` встречается лишь в `from_map` values (`27-35`, consumer `37-43`) и `Query.let_` (`417-422`). Probe `/tmp/opencode/p4review` подтвердил, что non-Copy `str`-версии `join`/`group_join`/`group_by_into`/`OrderedQuery.let_` компилируются и проходят parity, поэтому дефект — в отсутствии регрессионной защиты ownership/Clone-путей, а не в реализации.
**Fix:** Добавить non-Copy кейсы (например, на `char_texts(["aa", "b", "cc"])` / `std.slice.to_vec(["aa", "b", "cc"])`) в `src/query_tests.blood`: `join`/`group_join` с ключом `s.len()`, `group_by`/`group_by_into`, `distinct`/`distinct_by`, `order_by` и `OrderedQuery.let_({ s => s.len() })` с проверкой результатов/порядка; достаточно 1–2 компактных тестов, покрывающих все non-Copy ветки.

### IN-03: Доказательства immediate evaluation, short-circuit и остановки обхода на failure покрывают не все заявленные clauses/терминалы

**File:** `src/query_tests.blood:56-65`, `158-186`, `189-241`, `723-725`, `754-803`
**Issue:** Документация (`docs/contract.md:684-698`, `docs/operators.md:295-354`) заявляет immediate evaluation всех clauses, short-circuit `any_where`/`all_where` и остановку обхода на первой failure. Committed-тесты доказывают:
- immediate side effect только для `where` (`56-65`), но не для `select`/`select_many`/`join`/`group_by`/`order_by`;
- short-circuit counts только для `Query.any_where`/`all_where` (`158-186`), но не для `OrderedQuery.any_where`/`all_where` (проверяется только bool, `723-725`);
- остановку обхода только для `each`/`select` (`210-240`, `774-803`), но не для `where`/`aggregate`: failure-тесты `where` (`198-202`, `754-758`) и `aggregate` (`204-208`, `790-803`) не считают вызовы после падающего элемента (например, `q_fail_where` падает на `x == 3`, но счётчик не подтверждает, что `x == 4` не посещён).
Поскольку все методы — однострочные делегаты на eager-ядро, вероятность реального дефекта мала, но тесты не зафиксировали эти свойства контракта.
**Fix:** Добавить точечные проверки: capturing-счётчик до терминала для `select`/`order_by`/`group_by` (по примеру `query tracer immediate evaluation`); счётчики вызовов для `OrderedQuery.any_where`/`all_where` (значения 2 и 3); счётчик/список посещённых элементов для `where`/`aggregate` (и ordered-версий) с фатальным элементом в середине входа, подтверждающий отсутствие вызовов после failure.

---

_Reviewed: 2026-12-26T20:12:51Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: deep_
