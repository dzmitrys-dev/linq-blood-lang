# Phase 4: Method-Chain Query DSL - Research

**Researched:** 2026-12-26
**Domain:** Blood 0.0.23 first-party package `linq` — Form Q: eager method-chain query DSL (`linq.query.from` / `from_*`), `Query<T>` и `OrderedQuery<T>` поверх root `Seq<T>` / `Ordered<T>`, clauses, continuations, terminals, parity-тесты
**Confidence:** HIGH — полный прототип `/tmp/opencode/linq4probe` (копия repo `src/` + `src/query.blood` + `src/query_tests.blood`) проходит `blood check` ok, **114/114 tests** dev и `--release` (102 baseline + 12 новых), `blood lint` → `ok: 0 lint findings` с **неизменённым** `blood-lint.json`, `blood pkg lock --offline` → `pkg: 9 verified dependencies` на установленном Blood 0.0.23. Дополнительно: `/tmp/opencode/l4split` (split по sibling-файлам same `namespace linq.query`) — `blood check` ok, 114/114 tests; `/tmp/opencode/linq4neg` — отрицательные диагностики (`unhandled_failure` для failing clause внутри `into`, `use_after_move` для повторного использования `Query`); `/tmp/opencode/l4nb` — unqualified root names (`Seq`/`Ordered`/`from_vec`/`Error`) в `namespace linq.query` дают `unbound_name`. MEDIUM только для нескольких API-shape рекомендаций, не зафиксированных дословно в CONTEXT (см. Assumptions Log / Open Questions): выбор формы `group_by_into` (три компилируемые альтернативы), имя `OrderedQuery<T>`, тип `inner` у `join`/`group_join` (`Query<I>`), infallible `into`. Каждая сигнатура/пример ниже — та, что реально скомпилировалась и прошла тесты в probe, если не указано иное.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
[VERIFIED: .planning/phases/04-method-chain-query-dsl/04-CONTEXT.md:15-24 — скопировано дословно]

- **D-01:** Entry: `linq.query.from(move s: Seq<T>) -> Query<T>` plus source-building conveniences `linq.query.from_vec`, `from_slice`, `from_map`, `from_set`, `from_option`, `from_str`, `from_range`, `from_range_inclusive` delegating to the eager `linq.from_*` constructors. `Query<T>` is a thin newtype wrapper holding an owned `Seq<T>` (eager value, not a deferred plan); every clause executes immediately and returns a new `Query`/ordered-query wrapper. Namespace `linq.query`; no separate lazy plan layer. `— Reversibility: costly — public entry type/name.`
- **D-02:** `where(pred)`, `select(f)`, `select_many(f)` clauses delegate directly to `Seq.where`/`Seq.select`/`Seq.select_many` with the same callback conventions (`T -> bool` read-borrow; `(move T) -> U`; `(move T) -> Vec<U>`), preserving order and Phase 1/2 semantics. `— Reversibility: costly — clause signatures.`
- **D-03:** `join(inner, outer_key, inner_key, result)` and `group_join(inner, outer_key, inner_key, result)` clauses mirror eager D-03 semantics (outer-then-inner order, cartesian duplicate-key matches, owned selectors/Clone bounds, `None == None` documented), delegating to the eager operators; no duplicate join logic. `— Reversibility: costly — clause signatures.`
- **D-04:** Grouping/continuations: `group_by(key)` returns groups matching eager `group_by` (`Map<K, Vec<T>>`, first-appearance key order / encounter order) surfaced through the query builder; `group_by_into(key, f)` applies an inline continuation over the grouped entries; `into(f)` applies an inline continuation `Query<T> -> Query<U>` (immediate, no stored capturing closure). Exact continuation wrapper shapes probe-verified in RESEARCH; all must yield results identical to equivalent eager composition. `— Reversibility: costly — clause API.`
- **D-05:** Ordering clauses: `order_by(key)`, `order_by_descending(key)` return an ordered-query wrapper exposing `then_by(key)`/`then_by_descending(key)` and delegating terminals; stable multi-key ordering delegates to eager `Ordered<T>` (ties preserve encounter order; NaN ordering per Phase 2 D-01/std.Ord). `— Reversibility: costly — ordered query API.`
- **D-06:** `let_(f)` computes an intermediate value while preserving the original element, yielding `Query<(T, U)>` (tuple projection `(original, computed)`, because Blood has no query-range variable binding); canonical name `let_` (`let` is a keyword), C# query `let` maps to it; no `with` alias. `distinct()`/`distinct_by(key)` delegate to eager set operators (first-occurrence order). `— Reversibility: costly — clause shape/name.`
- **D-07:** Terminals: `to_vec()`, `count()`/`count_where(pred)`, `any()`/`any_where(pred)`, `all_where(pred)`, `first()`/`first_opt()`/`first_or_default()`, `each(f)`, `aggregate(init, f)` delegate to the eager terminals (same empty/error/overflow/ties semantics; `_where` predicate naming per D-15 Phase 1). `— Reversibility: costly — terminal surface.`
- **D-08:** Parity & semantics: for every clause family, tests construct the equivalent eager `Seq` pipeline and the DSL query over the same data and assert identical results, ordering, duplicates, and failure behavior. Documentation (`DSL-04`) states evaluation is eager/immediate over `Seq<T>` (no deferred in-memory plan), that clauses delegate to shared operators without reimplementation, and lists clause ↔ System.Linq query-syntax mappings. `— Reversibility: reversible — tests/docs.`
- **D-09:** Docs & gates: extend `docs/contract.md`, `docs/operators.md` (Form Q vocabulary, C# query-syntax mapping, omissions), README (Form Q example); keep all 102 existing tests green plus new DSL tests; `blood check`, `blood test` dev/release, `blood lint`, `blood pkg lock --offline` green; no new deps; single-digit/namespace visibility as probe-verified. `— Reversibility: reversible — docs/tests.`

### Carried-forward locked decisions
[VERIFIED: .planning/phases/04-method-chain-query-dsl/04-CONTEXT.md:26-30 — скопировано дословно]

- Phase 1: consuming `move self` `Seq`, opaque items, one canonical snake_case name per op, `_where` suffix, `filter_map` sole addition, `linq.Error` non-generic (`DuplicateKey`, `MultipleMatches`), `std.NotFound`/`std.Overflow`, no `all()`/`from(...)` eager aliases, `first_or_default` explicit `T: Default`.
- Phase 2: `Ordered<T>` stable ordered-builder, `linq.Num` + `sum` checked_add/std.Overflow + `average -> f64` empty std.NotFound, fallible callbacks with implicit `fails E`, `[T]` helpers + scalar `CountExt`, group_by/join/set-op semantics, `chunk(0)` empty, `range` count semantics.
- Phase 3: lazy core is independent Form L; DSL is eager and does not reuse/store lazy callbacks; no deferred plan.
- Blood 0.0.23: no dyn/macros/overloads/imports/stored capturing closures/generic trait methods; no `main()`; no `caps: []`.

### the agent's Discretion
[VERIFIED: .planning/phases/04-method-chain-query-dsl/04-CONTEXT.md:54-58 и 04-DISCUSSION-LOG.md:15-16]

04-CONTEXT.md не содержит отдельного раздела Discretion (auto mode, single-pass). `<specifics>` фиксирует: "Auto mode selected recommended defaults; exact Query/ordered-query/group/continuation wrapper shapes and compile-feasible `into`/`group_by_into`/`let_` signatures probe-verified in `04-RESEARCH.md` and fixed by planner." Discussion Log: "Exact wrapper/continuation type shapes and compile-feasible `let_`/`into`/`group_by_into` signatures: probe in 04-RESEARCH/planner." Внутренняя раскладка файлов (`query.blood` / same-namespace split), имена private helper'ов, организация тестов и формулировки docs — в discretion планировщика в рамках locked decisions и `docs/contract.md`.

### Deferred Ideas (OUT OF SCOPE)
[VERIFIED: .planning/phases/04-method-chain-query-dsl/04-CONTEXT.md:60-63 — скопировано дословно]

- Compiler query syntax/macros (out of scope forever); lazy adapters/DSL deferred object (not in v1 — DSL is eager); SQL translation from DSL (never); full C# mapping table/benchmarks (Phase 7). None added to Phase 4.
</user_constraints>

## Project Constraints (from AGENTS.md)

- **Технологический стек:** Blood **0.0.23** (`blood 0.0.23 (#304e45c1, store vintage #ce5d0f30)`, проверено `blood --version` в этой сессии); без форка/патча компилятора; никаких `npx`/npm/pip/cargo. [`AGENTS.md:13`; VERIFIED: `blood --version`]
- **Package identity/manifest:** `package.blood` не меняется. Quote [`package.blood:1-22`]:
  ```
  Package {
      name: "linq"
      version: "0.1.0"
      src: "src"
      toolchain: "0.0.23"
      caps: [.Clock, .Fs, .Stdio, .Net, .Random]
      deps: [
          Dep { name: "sql", source: .Blood, caps: [.Clock] }
      ]
      test_deps: [
          Dep { name: "verify", source: .Blood }
          Dep { name: "sql.sqlite", source: .Blood, caps: [.Clock, .Fs, .Stdio] }
          Dep { name: "sql.pg", source: .Blood, caps: [.Clock, .Fs, .Net, .Random] }
      ]
      grants: [
          Grant { via: ["sql.sqlite", "bsqlite"], caps: [.Clock, .Fs, .Stdio] }
          Grant { via: ["sql.pg", "pg"], caps: [.Clock, .Fs, .Net, .Random] }
          Grant { via: ["sql.pg", "tls"], caps: [.Fs] }
          Grant { via: ["sql.pg", "pg", "tls.io"], caps: [.Fs, .Net] }
      ]
  }
  ```
  [VERIFIED: package.blood:1-22]
- **Нет новых зависимостей:** runtime — только `pkg/sql`; `sql.pg`/`pg`/`tls`/`tls.io` — test-only (unaudited crypto/TLS caveat); Phase 4 **не** устанавливает пакетов и не трогает `package.blood`/`package.lock`; `blood pkg lock --offline` должен остаться `pkg: 9 verified dependencies`. [`AGENTS.md:16,29-30`; VERIFIED: `/tmp/opencode/linq4probe` gate: `pkg: 9 verified dependencies`]
- **Naming (frozen):** Blood `snake_case`; один канонический System.Linq-derived оператор на операцию (без `filter`/`map`/`fold`/`reduce`/алиасов); `_where` суффикс для predicate-вариантов; `_by` для key-селекторов; `let_` — каноническое имя (D-06), `with`-алиаса нет; C#-имена — только в docs mapping. Quote [`docs/operators.md:310-311`]: "No aliases: no `filter`, `map`, `fold` / `reduce`, `all()`, `first_or`, `map_ref`,\n  `from(...)`, or `*_cloned` variants." Quote [`docs/operators.md:323-325`]: "`all()` without a predicate is intentionally absent — for an arbitrary `T` it has no\n  meaningful generic semantics; use `any()` / `any_where(pred)` and `all_where(pred)`\n  (D-16)." Quote [`docs/operators.md:328-329`]: "There is no single `from(...)` entry: the `from_*` constructor family is the entry\n  (D-01)." [VERIFIED: docs/operators.md:310-311,323-325,328-329]
- **Existing error surface:** quote [`src/lib.blood:4-11`]:
  ```blood
  @derive(Copy, Eq, Show)
  pub enum Error {
      /// A duplicate key reached a key-unique materializer such as `to_map`.
      DuplicateKey,
      /// More than one element reached a single-element terminal such as `single`.
      MultipleMatches
  }
  ```
  [VERIFIED: src/lib.blood:4-11]
- **Opaque eager wrappers:** quote [`src/lib.blood:13-16`]: `/// Owned eager query over an in-memory sequence.` `pub struct Seq<T> {` `priv items: Vec<T>` `}`; quote [`src/order.blood:7-10`]: `pub struct Ordered<T> {` `priv seq: Seq<T>,` `priv groups: Vec<u64>` `}`. `linq.query` **не может** читать `Seq.items` / `Ordered.seq` / `Ordered.groups` (root `linq` priv); делегирование только через pub-методы. [VERIFIED: src/lib.blood:13-16; src/order.blood:7-10]
- **Eager consuming receiver и callbacks:** quote [`docs/contract.md:18-22`]: "Every `Seq<T>` operator and terminal consumes its receiver: the method signature takes\n`move s: Seq<T>` and produces either a new `Seq<U>` / `Seq<T>` or an owned terminal\nvalue. The source `Seq` is gone after the call, and a second use is a `use_after_move`\ncompile error. This is the eager core's zero-clone convention (D-06):". Quote [`docs/contract.md:86-93`]: "**Fallible callbacks (D-10, D-13).** `where` (`T -> bool fails E`), `select`\n(`(move T) -> U fails E`), `aggregate` (`(move A, move T) -> A fails E`) and `each`\n(`(move T) -> () fails E`) accept fallible and infallible callbacks under the same\ncanonical names. The failure variable `E` is implicit: it appears only in the callback\ntype and the operator's return row, never in `<...>`. The first failure propagates via\n`?` and stops the traversal (later elements are not visited). An infallible callback\nunifies with no failure row, so infallible callers need neither `?` nor a `fails` row.\nThere are no try-suffixed aliases." [VERIFIED: docs/contract.md:18-22,86-93]
- **Lint policy:** `blood-lint.json` не меняется. Quote [`blood-lint.json:1`]: `{"lexicon": true, "allow": [], "affine": [` … `"linq.iter.ErrValuesIt"` `]}` (25 `linq.iter.*` записей из Phase 3). `Query<T>`/`OrderedQuery<T>` содержат `linq.Seq<T>`/`linq.Ordered<T>` (внутри `Vec`), поэтому `unmarked_copy` не срабатывает и **`"affine"` записи для них не нужны** — probe `blood lint` с неизменённым конфигом даёт `ok: 0 lint findings`. [VERIFIED: blood-lint.json:1-11; /tmp/opencode/linq4probe lint output]
- **Blood 0.0.23 language limits:** no `dyn`/trait objects, no stored capturing/effectful closures, no generators/`yield`, no macros/syntax extension, no blanket impls, no generic trait methods, no associated types, no operator overloading, no imports (qualify `std.`/`linq.`; prelude `Vec`/`Option`/`Result`/`Map`/`Set`/`Ordering`/`NotFound`/`Eq` bare), no `;`, `let` is mutable (no `let mut`), no `as` casts, legacy `recur`/`region`/`|x|` refused; closures в headers `if`/`while`/`for`/`match` — в скобках; `?Discard` linear pipelines не заявлены. [`AGENTS.md:33`; prior phases verified]
- **Test/doc conventions:** sibling `*_tests.blood`; `assert`/`std.test.assert_eq`; test titles уникальны по всему пакету; `@derive(Copy)` на copy-only fixtures; `priv fn` helper виден в sibling-файлах того же package+namespace; `priv` из `namespace linq` не виден в `namespace consumer`; потоки/ошибки обрабатывать полностью (`?`/`try`/`match`/`??`), `try expr` возвращает `Result` (не значение); `blood test` exit 2 на zero matches → gates используют unfiltered `blood test`; `///` doc comment на каждом `pub` item. [VERIFIED: prior phases + `/tmp/opencode/linq4probe`]

<phase_requirements>
## Phase Requirements

Описания скопированы из REQUIREMENTS.md (DSL-01..DSL-04) [VERIFIED: .planning/REQUIREMENTS.md:71-74]; колонка Research Support указывает проверенные сигнатуры/паттерны/тесты.

| ID | Description | Research Support |
|----|-------------|------------------|
| DSL-01 | `linq.query.from(...)` и клаузы `from`, `where`, `select`, `select_many` поверх общего eager-ядра, без изменения синтаксиса Blood | `linq.query.from/from_vec/from_slice/from_map/from_set/from_option/from_str/from_range/from_range_inclusive` компилируются и проходят тесты из `namespace consumer`; `Query.where/select/select_many` делегируют `q.seq.where/select/select_many` (`?` на fallible); capturing closures работают (счётчик вызовов = 4 сразу после `.where(...)`, до терминала); parity-тест с eager. `from` в REQUIREMENTS — это entry-функция, не chain-клауза (D-01). |
| DSL-02 | Клаузы `join`, `group_join`, `group_by` + `into`/`group_by_into`, `order_by`/`order_by_descending`/`then_by`/`then_by_descending`, `let_`/`with`, `distinct`/`distinct_by`, `into` | `Query.join/group_join(inner: Query<I>, ...)` с точными Clone/Eq+Hash bounds и порядком outer-then-inner/cartesian; `Query.group_by -> Map<K, Vec<T>>`; `group_by_into` (рекомендуемая форма C: continuation над `Query<(K, Vec<T>)>`), `into` (`Query<T> -> Query<U>`); `let_ -> Query<(T, U)>`; `distinct`/`distinct_by`; `Query.order_by/order_by_descending -> OrderedQuery<T>`, `OrderedQuery.then_by/then_by_descending/order_by/order_by_descending -> OrderedQuery<T>`, остальные клаузы → `Query`; всё проверено parity-тестами. `with`-алиаса нет (D-06). |
| DSL-03 | Терминалы `to_vec`, `count`, `any`, `all`, `first`, `each`, `aggregate`; parity-тесты с eager-результатами | Реализованы и проверены `to_vec`, `count`/`count_where`, `any`/`any_where`, `all_where` (без `all()` — D-07/Phase1 D-16), `first`/`first_opt`/`first_or_default`, `each`, `aggregate` на `Query` и `OrderedQuery`; fallible `where/select/aggregate/each` пробрасывают ошибки через `?`; пустые кейсы/короткое замыкание/`std.NotFound`/short-circuit counters проверены parity-тестами. REQUIREMENTS-строка `all` = `all_where` по locked D-07. |
| DSL-04 | Документировано, что DSL вычисляется eagerly/immediate поверх `Seq<T>` (без отложенного плана) и не дублирует реализацию операторов | Probe-тест: capturing-замыкание `where` увеличивает счётчик 4 раза **до** вызова `to_vec()`; все clauses/terminals — однострочные делегаты `q.seq.*` / `o.ordered.*`; `Query`/`OrderedQuery` не хранят closures/key selectors; docs-цели: `docs/contract.md` (Form Q section), `docs/operators.md` (Form Q vocabulary/C# query-syntax mapping/omissions), `README.md` (Form Q example). |
</phase_requirements>

## Summary

Phase 4 — новый greenfield-модуль `namespace linq.query` поверх уже замороженного eager-контракта Phase 1/2 и независимо от Form L. Манифест, lock-файл, lint-конфиг и 102 существующих теста не меняются. Полный API-прототип всех DSL-01..DSL-04 построен и прогнан в `/tmp/opencode/linq4probe`: `blood check` ok, **114/114 тестов** (`blood test` и `blood test --release`; 102 baseline + 12 новых `query_tests.blood`), `blood lint` → `ok: 0 lint findings`, `blood pkg lock --offline` → `pkg: 9 verified dependencies`. Все сигнатуры/паттерны ниже — из этого probe.

Ключевые находки Blood 0.0.23, определяющие форму Form Q:

1. **Namespace visibility:** файлы в `namespace linq.query` **не видят** unqualified root-имена: `Seq`, `Ordered`, `from_vec`, `Error` → `unbound_name: ... is not bound` (проверено `/tmp/opencode/l4nb`; `Error` советует `bsqlite.Error`/`pg.Error`, `from_vec` — `std.*.from_vec`). Обязательна квалификация `linq.Seq`, `linq.Ordered`, `linq.from_*`, `linq.Error`, `linq.Num`; prelude-имена (`Vec`, `Map`, `Set`, `Option`, `Result`, `Ordering`, `NotFound`) — bare. Cross-namespace вызовы `q.seq.where(keep)?` / `o.ordered.then_by(key)` работают без явного UFCS.
2. **Тонкие newtype-обёртки компилируются и линтуются чисто:** `pub struct Query<T> { priv seq: linq.Seq<T> }` и `pub struct OrderedQuery<T> { priv ordered: linq.Ordered<T> }` с generic inherent-методами на `move`-receiver (`pub fn Query.where<T>(move q: Query<T>, ...)`). `blood-lint.json` менять **не нужно** (0 findings, `unaffine`/`unmarked_copy` advice отсутствует); `Query`/`OrderedQuery` — affine/move-only (повторное использование → `use_after_move`, проверено `/tmp/opencode/linq4neg`). Same-namespace split (`src/query.blood` + `src/query_terms.blood`) работает: sibling-файлы видят `priv seq`/`priv ordered` (`/tmp/opencode/l4split`, 114/114).
3. **Immediate/eager семантика:** `Query` держит owned `linq.Seq<T>` (не план). Каждая клауза сразу вызывает eager-оператор и возвращает новый `Query`/`OrderedQuery`. Capturing inline closures разрешены и **проходят через wrapper**: тест `where` со счетчиком `calls += 1` показал `calls == 4` сразу после `.where(...)`, до `to_vec()`; capturing closures в `select`/`each`/`aggregate`/`let_`/`into`/`group_by_into` тоже компилируются и работают. Никаких stored closures/полей с ключами нет.
4. **Fallible callbacks:** `Query.where/select/aggregate/each` повторяют implicit `fails E` формы eager и делегируют с `?`; ошибка первого failing callback пробрасывается через wrapper и останавливает обход (проверено `QBang` helpers и тесты `query fallible callbacks propagate`). `join`/`group_join` result-selector остаются infallible (`(move T, move I) -> R`, `(move T, move Vec<I>) -> R`) — точный parity с eager.
5. **`let_`:** `pub fn Query.let_<T, U>(move q: Query<T>, f: T -> U) -> Query<(T, U)>` реализуется как `q.seq.select({ move x => let u = f(x); (x, u) })`: `T` сохраняется в кортеже, `f` read-borrows, `T: Clone` не нужен. Имя `let_` принимается lexer/линтером (`lexicon: true` → 0 findings); `(T, U)` доступен как `p.0`/`p.1` и destructuring `let (orig, computed) = p`; capturing `f` внешних локальных работает.
6. **Ordering:** `Query.order_by/order_by_descending` → `OrderedQuery<T>`; `OrderedQuery.then_by/then_by_descending` (и re-sort `order_by/order_by_descending`) → `OrderedQuery<T>`; все не-ordering клаузы (`where`/`select`/`select_many`/`join`/`group_join`/`distinct*`/`let_`) возвращают `Query` и **теряют tie-metadata**, как eager `Ordered`; `group_by` → `Map<K, Vec<T>>`; терминалы делегируют `o.ordered.*`. Цепочка `.order_by(...).then_by(...).select(...).to_vec()`, `where` после ordered, `order_by_descending(...).then_by_descending(...)`, NaN-last/NaN-first и пустой ordered проверены parity-тестами.
7. **Grouping/continuations (рекомендация):** `Query.group_by(key) -> Map<K, Vec<T>>` — точный eager parity (first-appearance keys, encounter-order buckets). Для продолжения: рекомендуемая форма **C** `group_by_into(key, f: (move Query<(K, Vec<T>)>) -> Query<U>) -> Query<U>`; альтернативы **A** (`f: (K, Vec<T>) -> R -> Query<R>`) и **B** (`f: (move K, move Vec<T>) -> R -> Query<R>`) тоже скомпилированы и протестированы — planner фиксирует одну (overloads в Blood нет). `into(f: (move Query<T>) -> Query<U>) -> Query<U>` — infallible, immediate, capturing closures (включая вложенные) работают. Failing clause внутри `into`-continuation отклоняется `unhandled_failure`; `into_try` не добавлять.
8. **Gates:** `blood check` ok; `blood test` и `--release` 114/114; `blood lint` 0 findings; `blood pkg lock --offline` 9 verified dependencies; docs остаются обновить (`docs/contract.md`, `docs/operators.md`, `README.md`).

**Primary recommendation:** Plan Phase 4 как `src/query.blood` (`namespace linq.query`: `Query<T>`, `OrderedQuery<T>`, `from`/`from_*`, clauses, continuations, terminals) + `src/query_tests.blood` (`namespace linq`, parity/edge/terminal/error tests) + `src/query_consumer_tests.blood` (`namespace consumer`, qualified external usage/types) + doc updates (`docs/contract.md`, `docs/operators.md`, `README.md`); использовать точные сигнатуры из этого документа, `group_by_into` — форма C; не менять `package.blood`/`package.lock`/`blood-lint.json`; gate `blood check && blood test && blood test --release && blood lint && blood pkg lock --offline`.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|--------------|----------------|-----------|
| Entry / source staging (`linq.query.from`, `from_vec`, `from_slice`, `from_map`, `from_set`, `from_option`, `from_str`, `from_range`, `from_range_inclusive`) | Form Q wrapper — `namespace linq.query` (`src/query.blood`) | Eager core constructors `linq.from_*` (`Seq<T>`) | `from` просто оборачивает owned `linq.Seq<T>`; `from_*` делегируют `linq.from_*` — нормализация источников/ownership/клоны остаются в eager-ядре. |
| Query clauses (`where`, `select`, `select_many`, `join`, `group_join`, `distinct`, `distinct_by`, `let_`) | Form Q wrapper — generic inherent methods на `Query<T>` | Eager `Seq<T>` methods (`src/lib.blood`, `src/group.blood`, `src/set_ops.blood`, `src/ops_more.blood`) | Immediate вызов `q.seq.<op>(...)?` / wrap в `Query`; семантика (ordering, ties, NaN, errors, Clone bounds) не дублируется. |
| Ordering & tie refinement (`order_by`, `order_by_descending`, `then_by`, `then_by_descending`) | `OrderedQuery<T>` wrapper над `linq.Ordered<T>` | Eager `Ordered<T>` (`src/order.blood`) | Tie-group ids хранятся в `Ordered<T>`; `OrderedQuery` только делегирует. Не-ordering клаузы на `OrderedQuery` возвращают `Query` (metadata сбрасывается, как в eager `Ordered`). |
| Terminals (`to_vec`, `count*`, `any*`, `all_where`, `first*`, `each`, `aggregate`) | Form Q wrappers на `Query<T>` и `OrderedQuery<T>` | Eager `Seq<T>` / `Ordered<T>` terminals; `fails E`, `std.NotFound`, `std.Default` | Прямое делегирование с `?` и сохранением failure rows; пустые/ошибочные/overflow/ties semantics наследуются. |
| Continuations (`group_by`, `group_by_into`, `into`) | Form Q wrapper (`group_by` → `Map`; `group_by_into`/`into` → `Query<U>`) | Eager `Seq.group_by`, `Map.into_entries()`, `linq.from_vec`, `Query` clauses внутри inline closure | `group_by` — точный eager parity; `group_by_into`/`into` — inline immediate continuations (closures вызываются сразу, не хранятся). |
| Parity/contract docs & tests | Tests/docs tier (`src/query*_tests.blood`, `docs/contract.md`, `docs/operators.md`, `README.md`) | Blood 0.0.23 `blood check`/`test`/`lint`/`pkg lock --offline` | D-08/D-09: parity-тесты eager↔DSL, документирование eager/immediate/no-deferred-plan/no-duplication, C# query-syntax mappings и omissions. |

## Standard Stack

### Core
| Library / Type | Version | Purpose | Why Standard |
|---|---|---|---|
| Blood toolchain (`blood`) | 0.0.23 (`#304e45c1, store vintage #ce5d0f30`) | Compiler, type/ownership/effect checker, test runner, linter, package manager | Единственный установленный toolchain; pinned `toolchain: "0.0.23"` в `package.blood` (не меняется). [VERIFIED: `blood --version`; package.blood:6] |
| `linq.query.Query<T>` / `linq.query.OrderedQuery<T>` (new) | Phase 4 API | Тонкие newtype-обёртки над `linq.Seq<T>` / `linq.Ordered<T>`; eager, move-only | D-01/D-05: удерживают owned eager-значение (не deferred plan), дают namespace для методов-клауз без конфликтов и без blanket impl/extension traits (Blood 0.0.23). [VERIFIED: /tmp/opencode/linq4probe/src/query.blood:4-12] |
| `linq.Seq<T>` / `linq.Ordered<T>` (existing) | 0.1.0 package | Общее eager-ядро и ordered builder | Единственная реализация семантики операторов/терминалов Phase 1/2; Form Q только делегирует. Quote [`src/lib.blood:14-16`]: `pub struct Seq<T> { priv items: Vec<T> }`; [`src/order.blood:7-10`]: `pub struct Ordered<T> { priv seq: Seq<T>, priv groups: Vec<u64> }`. [VERIFIED: src/lib.blood:14-16; src/order.blood:7-10] |
| `std.Eq`, `std.Hash`, `std.Ord`, `std.Clone`, `std.Default`, `std.NotFound`, `std.text.Char`, `Map<K,V>`, `Set<T>` | std 0.0.23 | Bounds/типы, точно совпадающие с eager-операторами | Parity-bound'ы: `K: std.Eq + std.Hash` (group_by/join/distinct_by), `T: std.Eq + std.Hash` (distinct), `K: std.Ord` (order_by/then_by), `T: std.Clone` (from_slice/from_set/join outer), `I: std.Clone` (join/group_join inner), `T: std.Default` (first_or_default). |

### Supporting
| Library / API | Version | Purpose | When to Use |
|---|---|---|---|
| `blood check` / `blood test` / `blood lint` / `blood pkg lock --offline` | 0.0.23 built-in | Compile/test/lint/dependency gates | Каждый task commit: `blood check && blood test`; gate: dev + `--release` + `blood lint` + `pkg lock --offline`. [VERIFIED: probe gates] |
| `std.test.assert_eq`, `assert`, `try`, `?`, `match` | std 0.0.23 | Assertions/error assertions в тестах | `std.test.assert_eq` для скаляров/строк/кортежей; `try` для `fails`-проверок (`first`/terminal errors); tuple-элементы и Map-содержимое сравниваются по частям (см. Pitfalls). |
| `std.slice.to_vec`, `std.iter.range`, `std.iter.range_inclusive` | std 0.0.23 | Построение fixtures/источников в тестах | Fixture helpers в `src/query_tests.blood` (например, `q_rows()`, локальные для consumer-теста). |
| `blood-lint.json` | unchanged (`{"lexicon": true, "allow": [], "affine": [25 linq.iter.* names]}`) | Naming + `unmarked_copy` policy | **Не менять**: `Query`/`OrderedQuery` не требуют `affine`/`allow`. [VERIFIED: blood-lint.json:1-11; probe lint 0 findings] |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|---|---|---|
| `Query<T>`/`OrderedQuery<T>` wrappers + inherent methods | Extension methods/blanket impls на `Seq`/`Map` | Запрещены в Blood 0.0.23 (blanket impl/foreign methods); wrapper — единственный способ; также namespace `linq.query` даёт Form Q имена без конфликтов с eager/lazy. |
| `group_by_into` форма C (`Query<(K, Vec<T>)> -> Query<U>`) | Форма A `(K, Vec<T>) -> R -> Query<R>` / B `(move K, move Vec<T>) -> R -> Query<R>` | Все три компилируются и проверены; A/B короче для `(k, bucket.len())`, C универсальнее (любые query-клаузы над группами: order/filter/select/into, C# `group ... into g`) и консистентна с `into`; Blood не перегружает — выбрать одну. |
| `into` infallible | `into` с `fails E` (`into_try`) | `into_try` компилируется, но failing clause внутри continuation даёт `unhandled_failure`; D-04 фиксирует `Query<T> -> Query<U>` без fails; ошибки — вне continuation или обрабатываются в closure. |
| `join`/`group_join` inner `Query<I>` | inner `linq.Seq<I>` | `Query<I>` единообразен в DSL; `Seq<I>` требует обёртки/доступа к `.to_vec()`; `Query<I>` рекомендован и проверен. |
| One-level `Query` + `OrderedQuery` | Единый `Query<T>` с optional tie metadata | Тип-безопасность: `then_by` доступен только на `OrderedQuery`, как eager `Ordered`; метаданные не теряются случайно. |
| `let_` tuple projection `(T, U)` | Range-variable binding в query syntax | В Blood нет query-range variables/макросов; tuple `(T, U)` — единственный способ сохранить original + computed без Clone. |
| `group_by` → `Map<K, Vec<T>>` | `group_by` → `Query<(K, Vec<T>)>` | D-04 требует exact eager parity `Map<K, Vec<T>>`; continuation обеспечивает `group_by_into`. |

**Installation:**
```
# Никаких новых пакетов. Манифест, lock и lint-конфиг не меняются.
# Проверка окружения (выполнено в probe):
blood check && blood test && blood test --release && blood lint && blood pkg lock --offline
```

## Package Legitimacy Audit

> Phase 4 **не устанавливает внешних пакетов**: нет `blood pkg add`, нет изменений `package.blood`/`package.lock`, нет новых runtime/test-зависимостей; Package Legitimacy Gate не срабатывает.

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---|---|---|---|---|---|---|
| *(none added — Phase 4 code-only)* | — | — | — | — | — | Not applicable |

**Packages removed due to [SLOP] verdict:** none
**Packages flagged as suspicious [SUS]:** none

Существующий manifest/lock остаётся тем же (`package.blood:1-22` выше): runtime `Dep { name: "sql", source: .Blood, caps: [.Clock] }`; test-only `verify`, `sql.sqlite`, `sql.pg` (+ grants); `blood pkg lock --offline` в probe → `pkg: 9 verified dependencies`. [VERIFIED: package.blood:1-22; /tmp/opencode/linq4probe lock output]

## Architecture Patterns

### System Architecture Diagram

```text
  Entry (free functions, namespace linq.query)
  linq.query.from(move s: linq.Seq<T>) ───────────────┐
  linq.query.from_vec / from_slice / from_map /      │  delegates to linq.from_* (eager)
  from_set / from_option / from_str / from_range /   │  then wraps owned Seq<T>
  from_range_inclusive ──────────────────────────────┤
                                                     ▼
                                  Query<T> { priv seq: linq.Seq<T> }
                                          │
        ┌─────────────────────────────────┼──────────────────────────────────────┐
        │ Query clauses (move q -> immediate delegate)                             │
        │  where(pred)?       -> q.seq.where(keep)?            -> Query<T>          │
        │  select(f)?         -> q.seq.select(f)?              -> Query<U>          │
        │  select_many(f)     -> q.seq.select_many(f)          -> Query<U>          │
        │  join(inner: Query<I>, ...) -> q.seq.join(inner.seq,...) -> Query<R>     │
        │  group_join(inner: Query<I>, ...) -> q.seq.group_join(...) -> Query<R>   │
        │  distinct/distinct_by -> q.seq.distinct()/distinct_by(key) -> Query<T>   │
        │  let_(f)            -> q.seq.select({ move x => let u=f(x); (x,u) })      │
        │                        -> Query<(T, U)>                                  │
        │  group_by(key)      -> q.seq.group_by(key)          -> Map<K, Vec<T>>     │
        │  group_by_into(key, f) -> f(Query<(K, Vec<T>)>)      -> Query<U>          │
        │  into(f)            -> f(move q)                     -> Query<U>          │
        │  order_by*          -> q.seq.order_by*(key)          -> OrderedQuery<T>   │
        └─────────────────────────────────┬──────────────────────────────────────┘
                                          ▼
                          OrderedQuery<T> { priv ordered: linq.Ordered<T> }
                            │ then_by / then_by_descending ──> OrderedQuery<T>
                            │ order_by / order_by_descending ─> OrderedQuery<T>
                            │ where/select/select_many/join/group_join/distinct*/
                            │ let_ + group_by -> Query<T>/(...) | Map (metadata dropped,
                            │                    mirrors eager Ordered)
                            │ terminals -> delegate o.ordered.* (with ? on fails)
                            ▼
   Terminals on Query<T> / OrderedQuery<T> (consume move receiver)
     to_vec, count, count_where, any, any_where, all_where,
     first (?) std.NotFound, first_opt, first_or_default (T: std.Default),
     each (?), aggregate (?) -> owned values / Vec / Option / Map
                            │
                            ▼
                 Shared eager core linq.Seq<T> / linq.Ordered<T>
      (single semantics implementation: order, ties, NaN, errors, overflow, Clone bounds)
```

Immediate evaluation: каждое ребро `Query`/`OrderedQuery` → `Seq`/`Ordered` выполняется **при вызове метода**; нет отложенного плана, нет сохранённых closures; capturing inline closures вызываются сразу внутри eager-оператора (наблюдаемо побочным счётчиком до терминала).

### Recommended Project Structure
```
src/
├── query.blood                  # namespace linq.query: Query<T>, OrderedQuery<T>, from/from_*,
│                                #   clauses, group_by/group_by_into/into, ordered clauses, terminals
│                                #   (может быть разбит на query.blood + query_terms.blood / query_ordered.blood
│                                #    в том же namespace linq.query — split проверен)
├── query_tests.blood            # namespace linq: parity/edge/terminal/error/ordered tests
│                                #   (переиспользует Entry / ORow / sorted_u64 / char_texts или свои Q* fixtures)
└── query_consumer_tests.blood   # namespace consumer: qualified linq.query.from/from_* / Query<T> /
                                 #   OrderedQuery<T> / error annotations (внешний consumer call shape)
docs/
├── contract.md                  # Form Q section: eager/immediate, ownership, callbacks, let_,
│                                #   group_by/continuations, ordered metadata drop, parity/empty/errors
└── operators.md                 # Form Q vocabulary, naming/omissions, C# query-syntax mapping rows
README.md                        # Form Q status + пример (linq.query.from_vec(...).where(...).select(...).to_vec())
```
Sibling-файлы одного `namespace linq.query` видят priv-поля `Query.seq`/`OrderedQuery.ordered` (проверено `/tmp/opencode/l4split`: `blood check` ok, 114/114); внешние consumer'ы — нет (opaque). Тест-файлы с уникальными test titles; fixtures в `namespace consumer` не видят `priv` `linq`-хелперы (`Entry`, `sorted_u64`, `char_texts`) — в consumer-тестах свои локальные хелперы (как `q_rows()`/`q_orows()` в probe).

### Pattern 1: `Query<T>` + `OrderedQuery<T>` newtype wrappers and `linq.query.from*` entry (D-01)

**What:** `pub struct Query<T> { priv seq: linq.Seq<T> }` и `pub struct OrderedQuery<T> { priv ordered: linq.Ordered<T> }` в `namespace linq.query`. `from<T>(move s: linq.Seq<T>) -> Query<T>` — единственная точка обёртки; `from_*` делегируют `linq.from_*` и оборачивают результат. `Query`/`OrderedQuery` не `@derive(Copy)` и не в `blood-lint.json` affine. [VERIFIED: /tmp/opencode/linq4probe/src/query.blood:4-57]

**When to use:** всегда для Form Q; внешние вызовы `linq.query.from_vec(...)`, `linq.query.from(linq.from_vec(...))`; тип-аннотации у consumer'а `linq.query.Query<u64>` / `linq.query.OrderedQuery<QOrd>` (проверено `namespace consumer`).

**Example:**
```blood
// /tmp/opencode/linq4probe/src/query.blood:4-57 [VERIFIED]
namespace linq.query

pub struct Query<T> {
    priv seq: linq.Seq<T>
}

pub struct OrderedQuery<T> {
    priv ordered: linq.Ordered<T>
}

pub fn from<T>(move s: linq.Seq<T>) -> Query<T> {
    Query { seq: s }
}

pub fn from_vec<T>(move items: Vec<T>) -> Query<T> {
    from(linq.from_vec(move items))
}

pub fn from_slice<T: std.Clone>(xs: [T]) -> Query<T> {
    from(linq.from_slice(xs))
}

pub fn from_map<K, V>(move m: Map<K, V>) -> Query<(K, V)> {
    from(linq.from_map(move m))
}

pub fn from_set<T: std.Clone>(move s: Set<T>) -> Query<T> {
    from(linq.from_set(move s))
}

pub fn from_option<T>(move o: Option<T>) -> Query<T> {
    from(linq.from_option(move o))
}

pub fn from_str(s: str) -> Query<std.text.Char> {
    from(linq.from_str(s))
}

pub fn from_range(move r: std.Range) -> Query<u64> {
    from(linq.from_range(move r))
}

pub fn from_range_inclusive(move r: std.InclusiveRange) -> Query<u64> {
    from(linq.from_range_inclusive(move r))
}
```

### Pattern 2: Query clauses delegate to `Seq<T>` with `?` and immediate callbacks (D-02, D-03, D-06)

**What:** Каждая клауза — generic inherent-метод на `Query<T>` с `move q` receiver; тело — один вызов соответствующего pub-метода `q.seq.*` (без доступа к `Seq.items`) и обёртка результата. Fallible клаузы (`where`, `select`) объявляют implicit `fails E` и вызывают delegate с `?`. Capturing inline closures допустимы, потому что вызов происходит сразу. `let_` строится на `q.seq.select` с closure, вызывающим `f(x)` и возвращающим пару `(x, u)`; `T: Clone` не требуется. [VERIFIED: /tmp/opencode/linq4probe/src/query.blood:59-122; tests: query clauses parity and capturing, query let distinct parity]

**When to use:** все clause-семейства D-02/D-03/D-06; `distinct`/`distinct_by` делегируют `q.seq.distinct()`/`q.seq.distinct_by(key)`.

**Example:**
```blood
// /tmp/opencode/linq4probe/src/query.blood:59-122 [VERIFIED]
pub fn Query.where<T>(move q: Query<T>, keep: T -> bool fails E) -> Query<T> fails E {
    Query { seq: q.seq.where(keep)? }
}

pub fn Query.select<T, U>(move q: Query<T>, f: (move T) -> U fails E) -> Query<U> fails E {
    Query { seq: q.seq.select(f)? }
}

pub fn Query.select_many<T, U>(move q: Query<T>, f: (move T) -> Vec<U>) -> Query<U> {
    Query { seq: q.seq.select_many(f) }
}

pub fn Query.join<T: std.Clone, I: std.Clone, K: std.Eq + std.Hash, R>(
    move q: Query<T>,
    move inner: Query<I>,
    outer_key: T -> K,
    inner_key: I -> K,
    result: (move T, move I) -> R,
) -> Query<R> {
    Query { seq: q.seq.join(inner.seq, outer_key, inner_key, result) }
}

pub fn Query.group_join<T, I: std.Clone, K: std.Eq + std.Hash, R>(
    move q: Query<T>,
    move inner: Query<I>,
    outer_key: T -> K,
    inner_key: I -> K,
    result: (move T, move Vec<I>) -> R,
) -> Query<R> {
    Query { seq: q.seq.group_join(inner.seq, outer_key, inner_key, result) }
}

pub fn Query.distinct<T: std.Eq + std.Hash>(move q: Query<T>) -> Query<T> {
    Query { seq: q.seq.distinct() }
}

pub fn Query.distinct_by<T, K: std.Eq + std.Hash>(move q: Query<T>, key: T -> K) -> Query<T> {
    Query { seq: q.seq.distinct_by(key) }
}

pub fn Query.let_<T, U>(move q: Query<T>, f: T -> U) -> Query<(T, U)> {
    Query { seq: q.seq.select({ move x =>
        let u = f(x)
        (x, u)
    }) }
}
```

### Pattern 3: `OrderedQuery<T>` over `Ordered<T>` — refinement vs metadata drop (D-05)

**What:** `Query.order_by`/`order_by_descending` возвращают `OrderedQuery<T>`; `OrderedQuery.then_by`/`then_by_descending` (и re-sort `order_by`/`order_by_descending`) возвращают `OrderedQuery<T>`; все остальные клаузы на `OrderedQuery` делегируют `o.ordered.*`, который возвращает `Seq`/`Map`, и оборачивают результат в `Query`/`Map` — tie-metadata сбрасывается точно как в eager `Ordered`. Терминалы делегируют `o.ordered.*` с `?` для failible. [VERIFIED: /tmp/opencode/linq4probe/src/query.blood:106-114,234-366; tests: query ordered clauses and terminals, query ordered extra delegates]

**When to use:** multi-key ordering и любые цепочки после `order_by*`; `then_by*` доступен только на `OrderedQuery` (на `Query` после `where`/`select` его нет — compile-time).

**Example:**
```blood
// /tmp/opencode/linq4probe/src/query.blood:106-114,234-366 [VERIFIED]
pub fn Query.order_by<T, K: std.Ord>(move q: Query<T>, key: T -> K) -> OrderedQuery<T> {
    OrderedQuery { ordered: q.seq.order_by(key) }
}

pub fn Query.order_by_descending<T, K: std.Ord>(move q: Query<T>, key: T -> K) -> OrderedQuery<T> {
    OrderedQuery { ordered: q.seq.order_by_descending(key) }
}

pub fn OrderedQuery.then_by<T, K: std.Ord>(move o: OrderedQuery<T>, key: T -> K) -> OrderedQuery<T> {
    OrderedQuery { ordered: o.ordered.then_by(key) }
}

pub fn OrderedQuery.then_by_descending<T, K: std.Ord>(move o: OrderedQuery<T>, key: T -> K) -> OrderedQuery<T> {
    OrderedQuery { ordered: o.ordered.then_by_descending(key) }
}

pub fn OrderedQuery.order_by<T, K: std.Ord>(move o: OrderedQuery<T>, key: T -> K) -> OrderedQuery<T> {
    OrderedQuery { ordered: o.ordered.order_by(key) }
}

pub fn OrderedQuery.where<T>(move o: OrderedQuery<T>, keep: T -> bool fails E) -> Query<T> fails E {
    Query { seq: o.ordered.where(keep)? }
}

pub fn OrderedQuery.select<T, U>(move o: OrderedQuery<T>, f: (move T) -> U fails E) -> Query<U> fails E {
    Query { seq: o.ordered.select(f)? }
}

pub fn OrderedQuery.to_vec<T>(move o: OrderedQuery<T>) -> Vec<T> {
    o.ordered.to_vec()
}

pub fn OrderedQuery.first<T>(move o: OrderedQuery<T>) -> T fails { std.NotFound } {
    o.ordered.first()?
}
```
Полный делегируемый набор на `OrderedQuery`: `then_by`, `then_by_descending`, `order_by`, `order_by_descending`, `where`, `select`, `select_many`, `join`, `group_join`, `distinct`, `distinct_by`, `let_`, `group_by`, `to_vec`, `count`, `count_where`, `any`, `any_where`, `all_where`, `first`, `first_opt`, `first_or_default`, `each`, `aggregate` (см. probe `query.blood:234-366`). `into`/`group_by_into` на `OrderedQuery` не включены (см. Open Questions).

### Pattern 4: Grouping and continuations — `group_by`, `group_by_into`, `into` (D-04)

**What (рекомендация):**
- `Query.group_by(key) -> Map<K, Vec<T>>` — terminal-like, exact eager parity: `q.seq.group_by(key)` (first-appearance keys, encounter-order buckets, NaN limitation inherited). [VERIFIED: `query.blood:124-127`; test `query group_by parity and continuations`]
- `Query.group_by_into(key, f: (move Query<(K, Vec<T>)>) -> Query<U>) -> Query<U>` — форма **C**: группирует, материализует `Map.into_entries()`, оборачивает entries в `Query<(K, Vec<T>)>` и сразу передаёт в `f`; результат `f` возвращается как `Query<U>` (можно продолжать любые query-клаузы). [VERIFIED: `query.blood:159-167`; tests `query group_by parity and continuations`, `query continuation captures` (capturing `bias` внутри вложенного select), ordered groups через `order_by_descending` внутри continuation]
- `Query.into(f: (move Query<T>) -> Query<U>) -> Query<U>` — immediate continuation `f(q)`; capturing closures (включая вложенные captured locals в inner clauses) работают; chaining нескольких `into` и `order_by` внутри `into` проверены. [VERIFIED: `query.blood:169-172`; test `query into continuation`]

**Alternative verified shapes for `group_by_into` (выбрать одну — overloads запрещены):**
- **A** `f: (K, Vec<T>) -> R` → `Query<R>`: callback read-borrows key и bucket; реализация через explicit `for e in move entries { let (k, b) = e; out.push(f(k, b)) }` + `linq.from_vec(move out)`. [VERIFIED: `query.blood:129-142`; `entries_map_a` probe]
- **B** `f: (move K, move Vec<T>) -> R` → `Query<R>`: callback owns key/bucket; loop `out.push(f(move k, move b))`. [VERIFIED: `query.blood:144-157`; `entries_map_b` probe]
- Важно: реализация A/B через `linq.from_vec(entries).select({ move e => let (k, b) = e; f(k, b) })` в probe падала `cannot_mutate_immutable_borrow` (`/tmp/opencode/linq4probe/src/qprobe3.blood`/`qprobe4.blood` early failures); **loop-форма компилируется и проходит тесты**. Форма C реализуется без closure-конверсии (просто `f(Query { ... })`).

**Example (C + into):**
```blood
// /tmp/opencode/linq4probe/src/query.blood:124-127,159-172 [VERIFIED, group_by_into_c renamed group_by_into]
pub fn Query.group_by<T, K: std.Eq + std.Hash>(move q: Query<T>, key: T -> K) -> Map<K, Vec<T>> {
    q.seq.group_by(key)
}

pub fn Query.group_by_into<T, K: std.Eq + std.Hash, U>(
    move q: Query<T>,
    key: T -> K,
    f: (move Query<(K, Vec<T>)>) -> Query<U>,
) -> Query<U> {
    let entries = q.seq.group_by(key).into_entries()
    f(Query { seq: linq.from_vec(move entries) })
}

pub fn Query.into<T, U>(move q: Query<T>, f: (move Query<T>) -> Query<U>) -> Query<U> {
    f(q)
}
```
```blood
// Consumer example [VERIFIED: query_tests.blood:226-299]
let counts = linq.query.from_vec(q_rows())
    .group_by_into({ r => r.k }, { move g => g.select({ move e => (e.0, e.1.len()) }) })
    .to_vec()
// ordered groups: g.order_by_descending({ e => e.0 }).select({ move e => (e.0, e.1.len()) })

let out = linq.query.from_vec(std.slice.to_vec([1u64, 2, 3, 4]))
    .into({ move q => q.where({ x => x > cutoff }).select({ move x => x * 10 }) })
    .to_vec()
```

### Pattern 5: Terminals delegate with exact failure rows and bounds (D-07)

**What:** Терминалы на `Query<T>` и `OrderedQuery<T>` вызывают одноимённые eager-терминалы; `first`/`first_opt`/`first_or_default` сохраняют `std.NotFound` / `Option` / `T: std.Default`; `each`/`aggregate` пробрасывают implicit `fails E` через `?`; `count_where`/`any_where`/`all_where` принимают read-borrow predicate `T -> bool` (short-circuit semantics в eager). `all()` отсутствует (D-07/Phase 1 D-16). [VERIFIED: /tmp/opencode/linq4probe/src/query.blood:179-232,314-366; tests: query empty edges and terminals, query fallible callbacks propagate]

**Example:**
```blood
// /tmp/opencode/linq4probe/src/query.blood:179-232 [VERIFIED]
pub fn Query.to_vec<T>(move q: Query<T>) -> Vec<T> { q.seq.to_vec() }
pub fn Query.count<T>(move q: Query<T>) -> u64 { q.seq.count() }
pub fn Query.count_where<T>(move q: Query<T>, keep: T -> bool) -> u64 { q.seq.count_where(keep) }
pub fn Query.any<T>(move q: Query<T>) -> bool { q.seq.any() }
pub fn Query.any_where<T>(move q: Query<T>, keep: T -> bool) -> bool { q.seq.any_where(keep) }
pub fn Query.all_where<T>(move q: Query<T>, keep: T -> bool) -> bool { q.seq.all_where(keep) }
pub fn Query.first<T>(move q: Query<T>) -> T fails { std.NotFound } { q.seq.first()? }
pub fn Query.first_opt<T>(move q: Query<T>) -> Option<T> { q.seq.first_opt() }
pub fn Query.first_or_default<T: std.Default>(move q: Query<T>) -> T { q.seq.first_or_default() }
pub fn Query.each<T>(move q: Query<T>, f: (move T) -> () fails E) fails E { q.seq.each(f)? }
pub fn Query.aggregate<T, A>(move q: Query<T>, move init: A, f: (move A, move T) -> A fails E) -> A fails E {
    q.seq.aggregate(move init, f)?
}
```
(Полные тела в probe; на `OrderedQuery` те же 11 методов с `o.ordered.*`.)

### Pattern 6: Parity tests + immediate-evaluation observation (D-08)

**What:** Для каждого семейства — тест, который строит **два независимых** входа: eager `linq.from_vec(...)...` и DSL `linq.query.from_vec(...)...` над одинаковыми fixture-данными (свежие копии, т.к. входы consuming), и сравнивает результаты/порядок/дубликаты/ошибки. Для доказательства immediate-семантики — счётчик внутри capturing closure, проверяемый **до** терминала. Для внешнего consumer shape — тесты в `namespace consumer` с qualified `linq.query.*` и type annotations. [VERIFIED: `/tmp/opencode/linq4probe/src/query_tests.blood` (12 тестов, все passed dev+release)]

**Example:**
```blood
// /tmp/opencode/linq4probe/src/query_tests.blood:131-155 [VERIFIED]
let xs = std.slice.to_vec([1u64, 2, 3, 4])
let eager = linq.from_vec(xs.clone())
    .where({ x => x % 2 == 0 })
    .select({ move x => x * 10 })
    .select_many({ move x => std.slice.to_vec([x, x + 1]) })
let dsl = linq.query.from_vec(xs.clone())
    .where({ x => x % 2 == 0 })
    .select({ move x => x * 10 })
    .select_many({ move x => std.slice.to_vec([x, x + 1]) })
std.test.assert_eq("query clauses parity", dsl.to_vec(), eager.to_vec())

let calls: u64 = 0
let limit: u64 = 2
let filtered = linq.query.from_vec(xs.clone()).where({ x =>
    calls += 1
    x > limit
})
std.test.assert_eq("query where eager calls", calls, 4) // observed BEFORE terminal
std.test.assert_eq("query where result", filtered.to_vec(), std.slice.to_vec([3u64, 4]))
```

### Anti-Patterns to Avoid

- **Deferred in-memory query object / stored closures:** нельзя строить «план» из closures/operation list (PITFALLS/ARCHITECTURE Anti-Pattern 5; Phase 3 carried decision: DSL eager, no deferred plan). Blood запрещает хранить capturing/effectful closures; `Query` держит готовый `Seq<T>` и исполняет каждую клаузу сразу.
- **Дублирование реализации операторов:** не переписывать `where`/`sort`/`group_by`/`join`/`distinct`/терминалы внутри `linq.query`; все они однострочно делегируют `Seq`/`Ordered`.
- **Возврат `Query<(K, Vec<T>)>` из `group_by`:** нарушает D-04/eager parity (`Map<K, Vec<T>>`); для продолжения есть `group_by_into`.
- **Потеря `?` на fallible delegation:** любая клауза/терминал с `fails E` обязана объявлять `fails` row и пробрасывать `?`, иначе ошибки проглатываются/не компилируются.
- **Доступ к `Seq.items`/`Ordered.seq`/`groups` из `linq.query`:** priv root-namespace поля; компилятор откажет. Только pub-методы.
- **Bare root names в `namespace linq.query`:** `Seq`, `Ordered`, `from_vec`, `Error` не bound → всегда `linq.*`.
- **`with`-алиас для `let_`, `all()` без предиката, `from(...)`-алиас, overloading:** запрещены frozen naming (D-06, D-07, D-01 Phase 1; docs/operators.md:310-311,323-325,328-329); Blood всё равно не поддерживает overloads.
- **Добавление Form L lazy-адаптеров/`Lazy` в DSL:** Form Q независимая eager-форма; lazy callbacks/policies (`_with`, `fn` pointers) не используются в `Query`.
- **Расширение API сверх D-01..D-07 без решения planner:** `filter_map`, `index`, `take`, `skip`, `zip`, `concat`, `reverse`, set-ops и `sum`/`average`/`to_map` не входят в зафиксированный DSL vocabulary.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---|---|---|---|
| Filter/project/flatten/join/group/sort/dedup semantics | Собственные циклы/структуры данных внутри `Query` | `q.seq.where/select/select_many/join/group_join/distinct*/group_by/order_by*` | Единая реализация Phase 1/2: ties/NaN, порядок, Clone/Eq+Hash bounds, ошибки, overflow уже зафиксированы и покрыты 102 тестами. |
| Multi-key ordering / tie refinement | Свои comparator/key-lists/closure-поля в `Query` | `Ordered<T>` через `order_by*`/`then_by*` | Tie-group metadata, стабильность, NaN last/first по `std.Ord` уже реализованы (`src/order.blood`). |
| `let_` preserving original + computed | Доступ к `Seq.items`/свой цикл по Vec | `q.seq.select({ move x => let u = f(x); (x, u) })` | Делегирует `Seq.select`; сохраняет `T` без Clone; не трогает priv-поля. |
| `group_by_into` entries recovery | Свой обход `Map` или хранение группы в closure | `q.seq.group_by(key).into_entries()` + `linq.from_vec` / `Query` continuation | `into_entries()` — pub-API Map; порядок ключей/encounter order и NaN limitation наследуются; форма C переиспользует `Query` и его клаузы. |
| `into` continuation | Собственный pipeline-объект / список операций | `f(move q)` inline | D-04: immediate inline closure; capturing разрешён, хранить не нужно. |
| Terminal failure/empty semantics | Свои проверки `NotFound`/empty/`Option` | Делегирование eager-терминалам + `?` | `std.NotFound`, `std.Overflow`, `linq.Error.*`, `Option` контракт уже заморожены в `docs/contract.md`. |
| Test harness/oracles | Новый test runner или ручные сравнения | `blood test` + `std.test.assert_eq` + eager-vs-DSL parity fixtures | Встроенный runner 0.0.23; parity-тесты — прямой oracle по D-08. |

## Common Pitfalls

### Pitfall 1: Unqualified root names в `namespace linq.query`
**What goes wrong:** `Seq`, `Ordered`, `from_vec`, `Error`, `Num` без `linq.` дают `unbound_name` на этапе load/check (например, `unbound_name: Seq is not bound; did you mean linq.Seq?`; `from_vec` советует `std.BinaryHeap.from_vec`/`std.ReadMap.from_vec`; `Ordered` — просто unbound). [VERIFIED: `/tmp/opencode/l4nb` probe]
**Why it happens:** Sub-namespace не наследует root `namespace linq` имена; qualifier нужен для всех не-prelude имён.
**How to avoid:** В `src/query.blood` писать `linq.Seq<T>`, `linq.Ordered<T>`, `linq.from_vec`, `linq.from_slice`, `linq.from_map`, `linq.from_set`, `linq.from_option`, `linq.from_str`, `linq.from_range`, `linq.from_range_inclusive`, `linq.Error`, `linq.Num` (если понадобится). Bare: `Vec`, `Map`, `Set`, `Option`, `Result`, `Ordering`, `NotFound`, `Eq` etc.
**Warning signs:** `unbound_name`/`did you mean ...` на этапе load/check.

### Pitfall 2: Попытка читать priv-поля `Seq`/`Ordered` из `linq.query`
**What goes wrong:** `q.seq.items`, `o.ordered.seq`, `o.ordered.groups` — `priv` в `namespace linq`; из `namespace linq.query` недоступны (`unbound/priv` ошибки).
**Why it happens:** `Seq`/`Ordered` opaque по контракту (`docs/contract.md:26-28`); доступ только в home namespace/sibling files.
**How to avoid:** Только pub-методы (`q.seq.where(...)`, `q.seq.to_vec()`, `q.seq.group_by(key)`, `o.ordered.then_by(key)` и т.п.). `Query.seq`/`OrderedQuery.ordered` — свои priv-поля, доступны в sibling-файлах same `namespace linq.query` (проверено split), но не внешним consumer'ам.
**Warning signs:** diagnostics о private/unbound поле; попытка `move q.seq.items` в `linq.query`.

### Pitfall 3: `move` на локальном `Vec` при передаче в `linq.from_vec` / closure-пути
**What goes wrong:** В `group_by_into`-реализации через `linq.from_vec(entries).select({ move e => let (k,b)=e; f(k,b) })` без `move entries` (и даже с ним в некоторых вариантах) компилятор выдавал `cannot_mutate_immutable_borrow: this writes through a read borrow...` — probe `qprobe3/gbi_plain`, `qprobe4/v4`, ранний `query.blood`. Loop-версия `for e in move entries` компилируется. [VERIFIED: probe errors]
**Why it happens:** Локальные `Vec`/destructured bindings в closure-контексте после `group_by`/`into_entries` имеют borrow-нюансы в 0.0.23; `move`-параметры и loop-destructuring работают надёжно.
**How to avoid:** Для формы C `group_by_into`: `f(Query { seq: linq.from_vec(move entries) })` (проверено). Для форм A/B: explicit loop `for e in move entries { let (k, b) = e; out.push(f(k, b)) }`, затем `linq.from_vec(move out)` (проверено). В `let_` внутренний closure получает `move x` и возвращает `(x, u)` (проверено).
**Warning signs:** `cannot_mutate_immutable_borrow` при `.select`/`from_vec` в glue-коде.

### Pitfall 4: Capturing closures — разрешены только immediate; не хранить
**What goes wrong:** Попытка хранить capturing closure/policy в поле `Query`/adapter или построить deferred plan → `unsupported closure`/`view_escapes`/`second_class_closure`.
**Why it happens:** Blood хранит только capture-free `fn` pointers; Phase 3 D-02/D-03. Form Q eager, поэтому closures вызываются сразу.
**How to avoid:** Держать `Query` как `priv seq: linq.Seq<T>` (никаких closures/ключей); передавать capturing inline closures прямо в клаузы/терминалы/continuations — wrapper-форвардинг их поддерживает (проверено `where`/`select`/`each`/`aggregate`/`let_`/`into`/`group_by_into_*`, включая вложенные захваты). Immediate-семантика тестируется счётчиком до терминала.
**Warning signs:** попытка добавить поле-функцию/список операций; `unsupported closure`; заявленный «план» в docs.

### Pitfall 5: Fallible delegation без `?`/fails row
**What goes wrong:** `Query.where`/`select`/`aggregate`/`each` без `fails E`/`?` не компилируются или теряют ошибки; closures с `fail E` внутри не пробрасываются; infallible callers должны видеть отсутствие failure row (implicit `E` unification).
**Why it happens:** Eager `Seq` требует implicit `fails E` на callback + `?` на вызове (`docs/contract.md:86-93`); `fails E` не пишется в `<...>`.
**How to avoid:** Сигнатуры ровно как в Patterns 2/5: `-> Query<T> fails E`, тело `Query { seq: q.seq.where(keep)? }`; `aggregate` возвращает `A fails E`; `each` возвращает `() fails E`; `first` — `T fails { std.NotFound }` с `?`. Result-selectors `join`/`group_join` остаются без `fails` (parity).
**Warning signs:** `unhandled_failure`, `fails` mismatch, swallowed errors; тесты fallible propagation не проходят.

### Pitfall 6: `join`/`group_join` bounds и ownership
**What goes wrong:** Неверные bounds (`join` требует `T: std.Clone` + `I: std.Clone`; `group_join` — только `I: std.Clone`, без `T: Clone`), либо `K` без `std.Eq + std.Hash`; попытка передать `Seq<I>`/`Vec<I>` вместо `Query<I>`; попытка вернуть `fails E` из result-селектора.
**Why it happens:** Точные сигнатуры eager-операторов (`src/group.blood:28-34,57-63`); DSL должен делегировать без изменения семантики (D-03).
**How to avoid:** Копировать bounds/типы 1:1 из Pattern 2; `inner: Query<I>` (рекомендация; доступ `inner.seq`); result closures `(move T, move I) -> R` / `(move T, move Vec<I>) -> R`; тесты на duplicate keys (cartesian), outer-then-inner order, empty inner, `None == None` inherit.
**Warning signs:** missing `std.Clone`/`Eq + Hash` diagnostics; `type_mismatch` на `inner`; неверный порядок в parity-тесте.

### Pitfall 7: `OrderedQuery` metadata drop и доступность `then_by`
**What goes wrong:** Ожидание `.order_by(...).where(...).then_by(...)`; или возврат `OrderedQuery` из `where`/`select` без tie metadata.
**Why it happens:** Eager `Ordered.where/select/...` возвращают `Seq` (metadata сбрасывается); `then_by` есть только на `Ordered<T>`/`OrderedQuery<T>`.
**How to avoid:** Не-ordering клаузы на `OrderedQuery` возвращают `Query` (делегируют `o.ordered.where(keep)?` и т.д.); `then_by*`/`order_by*` возвращают `OrderedQuery`; `group_by` возвращает `Map`. Документировать: после `where`/`select`/`join`/... `then_by` недоступен (compile-time).
**Warning signs:** попытка вызвать `then_by` на `Query`; желание «сохранить» metadata через non-ordering op.

### Pitfall 8: Continuation shapes, `into` infallibility и отсутствие overloads
**What goes wrong:** Добавление вариантов `group_by_into` с одинаковым именем (Blood rejects duplicate definition/overload); попытка вызывать `.into(...)` на результате `group_by(key)` (это `Map`, не `Query`); failing clause внутри `into`/`group_by_into` closure → `unhandled_failure`; попытка `into_try` с open `fails E`.
**Why it happens:** `group_by` возвращает `Map` по D-04; `into`/`group_by_into` — infallible continuation closures; Blood 0.0.23 не перегружает функции/методы; open failure row в continuation нельзя корректно обработать при вложенном failing callback.
**How to avoid:** Зафиксировать **одну** форму `group_by_into` (рекомендация C); `group_by(key)` использовать как terminal-like Map, для продолжения — `group_by_into`; `into` только `(move Query<T>) -> Query<U>`; ошибки в continuation обрабатывать внутри closure (`match`/`try` + fallback) или вне continuation; `into_try` не добавлять.
**Warning signs:** `duplicate_definition`; `unhandled_failure`; попытки `.into`/`.then_by` на `Map`.

### Pitfall 9: `let_` naming/ownership
**What goes wrong:** Метод `let` — keyword (`syntax_error`/`move` keyword warning; `r#let` не нужен); использование `(move T) -> U` для `f` уничтожит original `T`; требование `T: Clone` без нужды.
**Why it happens:** D-06 фиксирует `let_` и tuple `(T, U)`; Blood не имеет query-range variables.
**How to avoid:** `let_<T, U>(move q: Query<T>, f: T -> U) -> Query<(T, U)>`; внутри `q.seq.select({ move x => let u = f(x); (x, u) })`; доступ к результату `p.0`/`p.1`, destructuring `let (orig, computed) = p`; capturing `f` работает; `T: Clone` не требуется. Никакого `with`-алиаса.
**Warning signs:** `syntax_error` на `let`; лишний `Clone` bound; `use_after_move` при попытке сохранить `x`.

### Pitfall 10: Scope/omissions drift (`all`, `with`, `filter_map`, extras)
**What goes wrong:** REQUIREMENTS shorthand упоминает `with` (DSL-02) и `all` (DSL-03); реализация добавляет `with`/`all()`/`filter_map`/`index`/`take`/`zip`/`concat`/`to_map`/`sum` и т.п. вопреки locked decisions и frozen vocabulary.
**Why it happens:** REQUIREMENTS DSL-02/03 перечисляют C#-ориентиры кратко; CONTEXT D-06/D-07 и Phase 1 D-16 фиксируют `let_` без `with` и `all_where` без `all()`; D-02/D-07 перечисляют точный DSL vocabulary.
**How to avoid:** Реализовать ровно D-01..D-07: `where`/`select`/`select_many`/`join`/`group_join`/`group_by`/`group_by_into`/`into`/`order_by`/`order_by_descending`/`then_by`/`then_by_descending`/`let_`/`distinct`/`distinct_by` + terminals `to_vec`/`count`/`count_where`/`any`/`any_where`/`all_where`/`first`/`first_opt`/`first_or_default`/`each`/`aggregate` (+ ordered delegates). Document omissions в `docs/operators.md`: `with` alias, `all()`, `filter_map` (not in DSL), `from(...)` alias, deferred plan, C# query syntax, etc.
**Warning signs:** лишние публичные методы; docs обещают `all()`/`with`; lexicon/lint или ревью ловят несоответствие.

### Pitfall 11: Lint/fixtures/titles/assertions
**What goes wrong:** `unmarked_copy` на copy-only test fixtures; `unused_closure_param` на `each({ move x => counter += 1 })` без использования `x`; duplicate test titles/fixtures; попытка `assert_eq` на `Map`/`Vec<tuple>` (не проверено/может не иметь Show+Eq).
**Why it happens:** Blood lint policy (`lexicon: true`, `unmarked_copy`, `unused_closure_param`); test titles глобальны; `std.test.assert_eq` требует `Eq + Show`.
**How to avoid:** `@derive(Copy, Eq, Show, std.Default)` на copy-only fixtures (как `QRow`/`QOrd` в probe); неиспользуемые параметры `_x`; уникальные имена тестов/фикстур (`QRow`, `QIn`, `QOrd`, `QBang` в `namespace consumer`); Map сравнивать через `len()`/`keys_view()`/`get_view(...)`, tuple-вектора — поэлементно или через отдельные `assert_eq` на кортеж; `@derive(Copy)` на policy/fixtures; `blood lint` в конце каждого task. **`Query`/`OrderedQuery` в `"affine"` не добавлять** (не нужны; lint 0 без изменений).
**Warning signs:** `advice lint[unmarked_copy]`, `unused_closure_param`, `duplicate_definition`; `trait_impl` `no impl of std.Eq/Show`.

### Pitfall 12: Move-only reuse `Query` / `OrderedQuery`
**What goes wrong:** `let a = q.count(); let b = q.count()` → `use_after_move` (`/tmp/opencode/linq4neg`); случайное `.clone()`/`Copy` ожидание; передача named `Vec` без `move` в `from_vec`/`from_slice` etc.
**Why it happens:** Wrapper'ы не `Copy` (содержат `Seq`/`Ordered` с owned `Vec`); все методы consuming `move` receiver, как eager core. `linq.query.from_vec(move v)` требует `move` на named local.
**How to avoid:** Считать `Query`/`OrderedQuery` одноразовыми значениями (как `Seq`); строить свежий источник для второго прогона; в тестах `xs.clone()` перед каждой цепочкой; в docs показать ownership/single-use.
**Warning signs:** `use_after_move`; `moved_read_param`/`convention_mismatch` при передаче named `Vec`.

## Code Examples

Все примеры ниже — из `/tmp/opencode/linq4probe` (компилировались и проходили тесты на Blood 0.0.23).

### Consumer Form Q usage (qualified, external namespace)
```blood
// namespace consumer [VERIFIED: query_tests.blood:93-102,104-129]
let out = linq.query.from_vec(std.slice.to_vec([1u64, 2, 3]))
    .where({ x => x > 1 })
    .select({ move x => x * 10 })
    .to_vec() // [20, 30]

let typed: linq.query.Query<u64> = linq.query.from(linq.from_vec(std.slice.to_vec([7u64])))
std.test.assert_eq("query typed count", typed.count(), 1)

// all source conveniences
linq.query.from_vec(std.slice.to_vec([1u64, 2]))
linq.query.from_slice([4u64, 5, 6])
linq.query.from_map(move m)          // Query<(K, V)>
linq.query.from_set(move st)
linq.query.from_option(Option<u64>.Some(9))
linq.query.from_str("ab")            // Query<std.text.Char>
linq.query.from_range(std.iter.range(2, 5))
linq.query.from_range_inclusive(std.iter.range_inclusive(2, 4))
```

### `let_` tuple projection + projection/destructuring
```blood
// [VERIFIED: query_tests.blood:157-187,453-472]
let xs = std.slice.to_vec([1u64, 2, 3, 3, 1])
let pairs = linq.query.from_vec(xs.clone()).let_({ x => x * 10 }).to_vec()
// [(1,10), (2,20), (3,30), (3,30), (1,10)]
let projections = linq.query.from_vec(xs.clone())
    .let_({ x => x * 2 })
    .select({ move p => p.0 + p.1 })
    .to_vec() // [3, 6, 9, 9, 3]
let total: u64 = 0
linq.query.from_vec(xs.clone()).let_({ x => x + 1 }).each({ move p =>
    let (orig, computed) = p
    total += orig + computed
}) // 25
```

### Grouping + continuations (recommended C)
```blood
// [VERIFIED: query_tests.blood:226-279]
let groups = linq.query.from_vec(q_rows()).group_by({ r => r.k }) // Map<K, Vec<QRow>>
let counts = linq.query.from_vec(q_rows())
    .group_by_into({ r => r.k }, { move g =>
        g.select({ move e => (e.0, e.1.len()) })
    })
    .to_vec() // first-appearance key order: [(2,2), (1,1), (3,1)]
let ordered_groups = linq.query.from_vec(q_rows())
    .group_by_into({ r => r.k }, { move g =>
        g.order_by_descending({ e => e.0 }).select({ move e => (e.0, e.1.len()) })
    })
    .to_vec() // [(3,1), (2,2), (1,1)]
```

### `into` continuation with captured local
```blood
// [VERIFIED: query_tests.blood:281-299]
let cutoff: u64 = 2
let out = linq.query.from_vec(std.slice.to_vec([1u64, 2, 3, 4]))
    .into({ move q => q.where({ x => x > cutoff }).select({ move x => x * 10 }) })
    .to_vec() // [30, 40]
let chained = linq.query.from_vec(std.slice.to_vec([1u64, 2, 3, 4]))
    .into({ move q => q.where({ x => x > 1 }) })
    .into({ move q => q.select({ move x => x + 100 }) })
    .to_vec() // [102, 103, 104]
```

### Joins
```blood
// [VERIFIED: query_tests.blood:189-224]
let joined = linq.query.from_vec(q_rows())
    .join(
        linq.query.from_vec(q_inner()),
        { r => r.k }, { i => i.k },
        { move r, move i => (r.id, i.id) },
    )
    .to_vec() // outer order then inner match order; duplicate keys cartesian
let gj = linq.query.from_vec(q_rows())
    .group_join(
        linq.query.from_vec(q_inner()),
        { r => r.k }, { i => i.k },
        { move r, move b => (r.id, b.len()) },
    )
    .to_vec() // one per outer in order; empty Vec when unmatched
```

### Ordered query chain + metadata drop
```blood
// [VERIFIED: query_tests.blood:300-346]
let ids = linq.query.from_vec(q_orows())
    .order_by({ r => r.a })
    .then_by({ r => r.b })
    .select({ move r => r.id })
    .to_vec() // matches eager order_by(...).then_by(...).select(...)
let desc = linq.query.from_vec(q_orows())
    .order_by_descending({ r => r.a })
    .then_by_descending({ r => r.b })
    .select({ move r => r.id })
    .to_vec()
let after = linq.query.from_vec(q_orows())
    .order_by({ r => r.a })
    .then_by({ r => r.b })
    .where({ r => r.id > 2 })   // OrderedQuery.where -> Query (metadata dropped)
    .select({ move r => r.id })
    .to_vec()
```

### Fallible callbacks + error propagation
```blood
// [VERIFIED: query_tests.blood:348-398]
priv fn q_fail_select(move q: linq.query.Query<u64>) -> Vec<u64> fails { QBang } {
    let mapped = q.select({ move x =>
        if x == 3 { fail QBang { at: 3 } }
        x * 2
    })?
    mapped.to_vec()
}
priv fn q_ordered_fail_where(move o: linq.query.OrderedQuery<QOrd>) -> u64 fails { QBang } {
    let kept = o.where({ r =>
        if r.id == 3 { fail QBang { at: 3 } }
        true
    })?
    kept.count()
}
```

### Parity test pattern (eager vs DSL over fresh fixtures)
```blood
// [VERIFIED: query_tests.blood:300-315,400-451]
let ids = linq.query.from_vec(xs.clone()).order_by({ r => r.a }).then_by({ r => r.b })
    .select({ move r => r.id }).to_vec()
let eager_ids = linq.from_vec(xs.clone()).order_by({ r => r.a }).then_by({ r => r.b })
    .select({ move r => r.id }).to_vec()
std.test.assert_eq("query ordered parity", ids, eager_ids)

let e7: Vec<u64> = []
let first_err = try linq.query.from_vec(move e7).first()
assert first_err.is_err()
let e10: Vec<u64> = []
let each_calls: u64 = 0
linq.query.from_vec(move e10).each({ move _x => each_calls += 1 })
std.test.assert_eq("query empty each", each_calls, 0)
```

### Negative diagnostics observed (document in pitfalls/docs)
```text
# /tmp/opencode/l4nb (namespace linq.query):
unbound_name: Seq is not bound; did you mean linq.Seq?
unbound_name: Ordered is not bound
unbound_name: from_vec is not bound; did you mean std.BinaryHeap.from_vec or std.ReadMap.from_vec ...
unbound_name: Error is not bound; did you mean bsqlite.Error or pg.Error or pool.Error?

# /tmp/opencode/linq4neg:
check rejected unhandled_failure: the callee forwards its caller's failures, so `?` lets them escape:
  handle them with try/catch (qneg.bad_into)          # failing select inside into continuation
access rejected use_after_move: use of moved value `q` (moved at expr 2)
  at src/qneg.blood:14:13 (reuse_query: q.count() twice)
```

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|---|---|---|---|
| «Deferred» in-memory query object / stored operation list (C# IQueryable-style imitation) | Eager `Query<T>` thin wrapper over `Seq<T>`; каждый метод сразу делегирует eager-оператор; никаких stored closures | Phase 1/3 decisions + Phase 4 D-01; PITFALLS/ARCHITECTURE Anti-Pattern 5 | Semantics/ошибки/порядок 1:1 с eager core; capturing closures работают; нет иммутабельного/устаревшего плана; single-use move semantics. |
| C# query syntax / `from ... where ... select` (compiler sugar) | Method-chain DSL `linq.query.from(...).where(...).select(...)` без изменений syntax/compiler | Phase 4 D-01 (Blood has no macros/syntax extension) | Доступно в одном пакете; C# query-синтаксис документируется mapping-таблицей в docs. |
| Range variable `let x = ...` | `let_(f) -> Query<(T, U)>` tuple projection; C# `let` maps to `let_` | Phase 4 D-06 (`let` — keyword; no query-range vars) | Original сохраняется; доступ через `.0`/`.1`/destructuring; без `Clone` и без `with`-алиаса. |
| `group_by` only (Map, no continuation) | `group_by(key) -> Map<K, Vec<T>>` + `group_by_into(key, f)` + `into(f)` immediate continuations | Phase 4 D-04 | C# `group ... by ... into g` выразим: `group_by_into(key, { move g => g.select(...) })`; parity с eager Map. |
| Ordered query as plain pipeline losing `then_by` (C# LINQ-to-objects uses separate IOrderedEnumerable) | `OrderedQuery<T>` wrapper over `Ordered<T>` with `then_by*`/`order_by*` returning `OrderedQuery`, non-ordering clauses returning `Query` (metadata dropped) | Phase 4 D-05 + Phase 2 Ordered design | Multi-key stable ordering с точным `std.Ord`/NaN поведением; компилятор запрещает `then_by` после metadata-dropping ops. |
| Blanket extension traits/overloads for API forms | Wrapper types in separate namespaces (`linq`, `linq.iter`, `linq.query`, `linq.sql`) | Phase 1 research / 0.0.23 limits | Нет конфликтов имён операторов; C#-имена — только docs mapping; no dyn/overloads. |

**Deprecated/outdated:**
- Deferred in-memory query plan / fake lazy Form Q (out of scope, never v1; Phase 3 carried decision).
- `with` as alias of `let_`; `all()` без предиката; `from(...)` единый alias; `filter`/`map` aliases (frozen naming, docs/operators.md:310-311,323-325,328-329).
- `let` as method name (keyword; `let_` canonical).
- `group_by` returning `Query<(K, Vec<T>)>` (violates D-04 Map parity; continuation is `group_by_into`).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|---|---|---|
| A1 | `join`/`group_join` `inner` parameter type — `Query<I>` (не `linq.Seq<I>`) | Pattern 2, D-03 | Если планировщик/пользователь захочет `Seq<I>`, меняется сигнатура и вызовы (тривиальная делегация `inner` вместо `inner.seq`); без overloads выбрать один тип. `Query<I>` выбран для единообразия DSL и проверен. |
| A2 | `group_by_into` canonical форма — **C** (`f: (move Query<(K, Vec<T>)>) -> Query<U>`), а не A/B | Pattern 4, D-04 | Три формы компилируются/проходят тесты (A/B/C); выбор влияет на сигнатуру и тесты; C даёт полный query-continuation и C# `into g`-семантику, A/B — короткий per-entry callback. Planner фиксирует одну (overloads запрещены). |
| A3 | `group_by(key)` — terminal-like `Map<K, Vec<T>>`, продолжение только через `group_by_into` | Pattern 4, D-04 | D-04 прямо требует `Map` parity; если бы выбрали `Query<(K, Vec<T>)>`, нарушился бы parity/требование. |
| A4 | `into` остаётся infallible `(move Query<T>) -> Query<U> -> Query<U>`; `into_try` не добавляется | Pattern 4, D-04 | Failing clause внутри `into`-closure даёт `unhandled_failure` (проверено); если planner попробует `fails E`-вариант, столкнётся с ограничением компилятора; D-04 текст фиксирует infallible форму. |
| A5 | Имя типа ordered wrapper — `OrderedQuery<T>` (D-05 называет его «ordered-query wrapper», точное имя не зафиксировано) | Pattern 1/3, D-05 | Если планировщик выберет другое имя (`OrderedQuery` — естественное продолжение `Query`/`Ordered`), обновить docs/tests; API поведение то же. |
| A6 | `OrderedQuery` делегирует полный clause + terminal набор `Query` (non-ordering → `Query`, metadata dropped) + `order_by*`/`then_by*`; `into`/`group_by_into` на `OrderedQuery` не входят | Pattern 3, D-05 | D-05 требует `then_by*` + terminals; clauses нужны для композиции (`.order_by().select().to_vec()`); если planner захочет `into`/`group_by_into` на ordered — добавить через `to_vec`/`from_vec` (metadata dropped) или оставить Query-only. |
| A7 | Scope Form Q = ровно D-01..D-07 clauses/terminals; никаких дополнительных делегатов (`filter_map`, `index`, `take`, `skip`, `zip`, `concat`, `reverse`, union/intersect/except, `sum`, `average`, `to_map`, `to_lookup`, `single*`) | Summary, Pitfall 10 | REQUIREMENTS DSL-01..03 перечисляют только этот набор; расширение — scope creep и ломает docs omissions; если planner решит добавить, это дешёвые делегаты, но требует docs/tests и согласования с D-09. |
| A8 | `Query`/`OrderedQuery` — opaque (`priv` поля), без accessor'ов; entry только free `linq.query.from*` (без `Query.from*` associated functions) | Pattern 1 | D-01 задаёт free functions; скрытые поля удерживают инвариант. Добавление accessor/associated расширит API вне CONTRACT. |
| A9 | `blood-lint.json` не меняется: `Query`/`OrderedQuery` не в `affine`, `allow` остаётся `[]` | Standard Stack, Pitfall 11 | Проверено `blood lint` 0 findings в probe; если planner добавит новые helper-структуры или `@derive(Copy)`, перепроверить lint (возможен `unmarked_copy`). |

## Open Questions

1. **Какую форму `group_by_into` зафиксировать: C (рекомендация) или A/B?**
   - What we know: все три компилируются и проходят тесты; C — `f: (move Query<(K, Vec<T>)>) -> Query<U>`, A — `(K, Vec<T>) -> R`, B — `(move K, move Vec<T>) -> R`; A/B требуют loop-реализации (select-closure вариант ловит `cannot_mutate_immutable_borrow`).
   - What's unclear: нет пользовательского выбора формы (auto mode; D-04 делегировал probe-верификацию).
   - Recommendation: **C** — консистентна с `into` (`Query -> Query`), поддерживает любые query-клаузы над группами (order/filter/select/into/multi-key), выражает C# `group ... by ... into g`; A/B оставить задокументированными альтернативами (не реализовывать).

2. **Тип `inner` у `join`/`group_join`: `Query<I>` или `linq.Seq<I>`?**
   - What we know: `Query<I>` проверен и единообразен в DSL; `Seq<I>` — eager-тип, потребовал бы `linq.query.from(seq)` обёртку или прямой доступ к `Seq`.
   - What's unclear: D-03 не фиксирует тип `inner` явно.
   - Recommendation: **`Query<I>`**; в docs примерах показывать `linq.query.from_vec(...)` как inner; raw `Seq` оборачивается `linq.query.from(seq)`.

3. **Имя ordered-wrapper типа (`OrderedQuery<T>`) и его поверхность.**
   - What we know: D-05 требует wrapper с `then_by*` и terminals; `OrderedQuery<T>` проверен; non-ordering clauses возвращают `Query`.
   - What's unclear: точное имя типа и включать ли `into`/`group_by_into` на `OrderedQuery`.
   - Recommendation: имя **`OrderedQuery<T>`**; поверхность — как в Pattern 3 (`order_by*`/`then_by*` → `OrderedQuery`, остальные clauses → `Query`, 11 terminals); `into`/`group_by_into` оставить только на `Query` (ordered-пользователь может применить любую clause → `Query` или документировать `to_vec` + `from_vec` при необходимости).

4. **Нужны ли `with` (DSL-02) и `all` (DSL-03) из REQUIREMENTS-шпаргалки?**
   - What we know: CONTEXT D-06 явно говорит «no `with` alias»; D-07 перечисляет `all_where(pred)` и Phase 1 D-16 — «no `all()`»; `docs/operators.md` фиксирует omissions.
   - What's unclear: только формулировка REQUIREMENTS DSL-02/03, которая перечисляет C#-ориентиры.
   - Recommendation: следовать locked decisions CONTEXT: `let_` без `with`, `all_where` без `all()`; отразить это в `docs/operators.md` (Form Q omissions) и, при желании, в комментарии/тесте.

5. **Добавлять ли дополнительные делегаты вроде `filter_map`/`take`/`skip`/`zip`/`concat`/`reverse`/`to_map`/`sum`/`average`?**
   - What we know: D-02/D-07 перечисляют точный набор; Form Q — method-chain query DSL с ограниченным clause-словарём; `filter_map` не входит в D-02/D-07.
   - What's unclear: planner может счесть полезным расширение, но это scope creep и меняет locked clause surface.
   - Recommendation: **не добавлять** в Phase 4; зафиксировать omissions в `docs/operators.md`; при необходимости — отдельная фаза/решение.

6. **Falling clauses внутри `into`/`group_by_into` continuation.**
   - What we know: `into` infallible; failing callback внутри `q.select` внутри `into`-closure → `unhandled_failure` (проверено `/tmp/opencode/linq4neg`); `into_try` с open `fails E` не решает проблему (тот же diagnostic при вложенном failing callback).
   - What's unclear: нужна ли пользователям fallible continuation (например, `select` с `fail E` внутри `into`).
   - Recommendation: оставить `into`/`group_by_into` infallible per D-04; документировать, что fallible-операции внутри continuation должны обрабатываться внутри closure (`match try ...`) или выполняться вне continuation.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|---|---|---|---|---|
| `blood` toolchain | Все задачи/гейты | ✓ | `blood 0.0.23 (#304e45c1, store vintage #ce5d0f30)` | — (блокирующая зависимость) |
| Clang | Native codegen/link для `blood test`/`build` | ✓ | `Ubuntu clang version 21.1.8 (6ubuntu1)` | — |
| `pkg/sql`, `pkg/verify`, `pkg/sql.sqlite`, `pkg/sql.pg` (locked test deps) | Existing baseline tests / manifest | ✓ | `pkg: 9 verified dependencies` (`blood pkg lock --offline`) | — (не меняются в Phase 4) |
| PostgreSQL server | Form S integration (Phase 6) | ✗ | — | Phase 4 не требует: Form Q — in-memory; baseline `blood test` проходит без сервера |
| Docker/Node/Python/Rust | — | not needed | — | — |

**Missing dependencies with no fallback:** none for Phase 4.
**Missing dependencies with fallback:** PostgreSQL server missing — не нужен для Phase 4 (SQL-фаза позже; `sql.pg` SQL-тесты через `build(.Postgres)`/`sql.Recorder(.Postgres)`).

## Validation Architecture

> `workflow.nyquist_validation: true` в `.planning/config.json:27`; `security_enforcement: true` (`:52`), `security_asvs_level: 1` (`:53`), `tdd_mode: true` (`:55`). Секция включена.

### Test Framework
| Property | Value |
|---|---|
| Framework | Blood 0.0.23 built-in `blood test` (runner ships with pinned toolchain) |
| Config file | None required — sibling `*_tests.blood` discovery + `package.blood` + `blood-lint.json` (unchanged) |
| Quick run command | `blood check && blood test` |
| Full suite command | `blood check && blood test && blood test --release && blood lint && blood pkg lock --offline` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|---|---|---|---|---|
| DSL-01 | `linq.query.from` + `from_*` entry; `where`/`select`/`select_many` delegate; capturing closures immediate; parity с eager | Unit + compile | `blood test` (`src/query_tests.blood` + `src/query_consumer_tests.blood`) | ❌ Wave 0 |
| DSL-02 | `join`/`group_join`, `group_by` + `group_by_into`/`into`, `order_by*`/`then_by*` (`OrderedQuery`), `let_`, `distinct*`; metadata drop; parity | Unit + compile | `blood test` (`src/query_tests.blood`) | ❌ Wave 0 |
| DSL-03 | Terminals `to_vec`/`count*`/`any*`/`all_where`/`first*`/`each`/`aggregate`; empty/error/`std.NotFound`/short-circuit/fallible `?`; parity | Unit | `blood test` (`src/query_tests.blood`) | ❌ Wave 0 |
| DSL-04 | Docs: eager/immediate (no deferred plan), delegation/no duplicate impl, C# query-syntax mapping, omissions; side-effect immediate test | Doc grep + Unit | `blood test` + docs anchor checks (`grep` по `docs/contract.md`/`docs/operators.md`/`README.md`) | ❌ Wave 0 |
| Consumer / namespace | `namespace consumer`: `linq.query.*` qualified calls, `linq.query.Query<u64>`/`OrderedQuery<...>` annotations, `linq.Error`/`std.NotFound` | Unit + compile | `blood test` (`src/query_consumer_tests.blood`) | ❌ Wave 0 |

### Sampling Rate
- **Per task commit:** `blood check && blood test`; после правок source/tests — `blood lint` (ловит `unmarked_copy`, `unused_closure_param`, lexicon).
- **Per wave merge:** `blood check && blood test && blood test --release && blood lint`.
- **Phase gate:** Full suite green (`blood check && blood test && blood test --release && blood lint && blood pkg lock --offline`) + docs updated (`docs/contract.md`, `docs/operators.md`, `README.md`) before `/gsd-verify-work`.

### Wave 0 Gaps
- [ ] `src/query.blood` — `namespace linq.query`: `Query<T>`, `OrderedQuery<T>`, `from`/`from_*`, clauses, `group_by`/`group_by_into` (C), `into`, ordered clauses, terminals. Optional same-namespace split (`query_terms.blood` и т.п.) — split verified.
- [ ] `src/query_tests.blood` (`namespace linq`) — parity-тесты eager vs DSL (sources, where/select/select_many, let_/distinct*, join/group_join, group_by/continuations, into, ordering/ties/NaN/desc, terminals, empty/errors/fallible, short-circuit counters, capturing closures, immediate evaluation); переиспользовать `Entry`/`ORow`/`sorted_u64`/`char_texts` или завести уникальные fixtures.
- [ ] `src/query_consumer_tests.blood` (`namespace consumer`) — внешний consumer: `linq.query.from`/`from_*`, `linq.query.Query<u64>`/`OrderedQuery<QOrd>` type annotations, `linq.query` methods, собственные локальные fixtures (priv `linq` helpers не видны).
- [ ] `blood-lint.json` — **не менять** (verified 0 findings без новых affine entries); перепроверить `blood lint` после финальных имён.
- [ ] `docs/contract.md` — Form Q section (eager/immediate/no deferred plan, ownership/move, callbacks/captures, `let_`, group/continuations, ordered metadata drop, parity/empty/error rules).
- [ ] `docs/operators.md` — Form Q vocabulary (entry/from_*, clauses, ordered, continuations, terminals), naming rules (`let_`, no `with`, `all_where` not `all()`, no aliases), C# System.Linq query-syntax mapping rows, explicit omissions (`with`, `all()`, `from(...)`, deferred plan, `filter_map` not in DSL, etc.).
- [ ] `README.md` — Phase 4 status + runnable Form Q example (e.g., `linq.query.from_vec(...).where(...).select(...).to_vec()`, ordered/group_by_into snippet).
- Framework install: none — `blood test` ships with toolchain; existing 102 tests must remain green.

## Security Domain

> `security_enforcement: true` (`.planning/config.json:52`), `security_asvs_level: 1` (`:53`).

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---|---|---|
| V2 Authentication | no | Form Q — in-memory query DSL; no auth surface. |
| V3 Session Management | no | No sessions/state; wrappers are single-use values. |
| V4 Access Control | no | No unauthorized access surface; opaque priv fields prevent external mutation/construction. |
| V5 Input Validation | yes | Blood static type system + ownership/effect checker (`blood check`); no parsing/untrusted strings; no SQL/string interpolation in Form Q; absence via `Option`/`fails`; invalid inputs rejected at compile time. |
| V6 Cryptography | no | No crypto/hash beyond inherited `std.Map`/`Set` hashing for keys (documented limitation); no new crypto. |

### Known Threat Patterns for the Form Q Stack
| Pattern | STRIDE | Standard Mitigation |
|---|---|---|
| Untrusted keys in `group_by`/`join`/`group_join`/`distinct*` → HashDoS via unseeded `std.Map`/`Set` | Tampering / Denial of Service | Inherited from eager core (`docs/contract.md` "Untrusted keys"); no new hashing surface; document limitation; future untrusted-key path `std.SecureMap` / sort-based grouping; Phase 4 adds no untrusted boundary. |
| SQL/command injection via query DSL | Tampering | Form Q generates no SQL/strings; in-memory only. SQL builder (Phase 5) uses bound params/validated idents; not reachable from `linq.query`. |
| Stored/deferred closure tampering or delayed side effects | Tampering / Repudiation | No stored closures in `Query`/`OrderedQuery`; inline closures execute immediately; side effects observable at call (tests); docs state immediate/eager; no deferred plan to poison or replay. |
| Double-use / stale state of query values | Tampering | `Query`/`OrderedQuery` affine move-only; all methods consume `move` receiver; `use_after_move` compile error; no caching/reset/re-enumeration (verified `/tmp/opencode/linq4neg`). |
| Resource exhaustion / huge allocations (cartesian joins, large inputs, NaN keys) | Denial of Service | Eager in-memory semantics inherited from `Seq`: join matches caller-sized; huge inputs caller responsibility; no hidden unbounded buffering (unlike lazy infinite sources); NaN limitation documented; `join`/`group_by` bounds checked at compile time; no panic added by DSL (`first` typed `std.NotFound`, empty rules documented). |
| Input validation bypass via `unsafe`/FFI/SQL raw | Tampering / Elevation of Privilege | Phase 4 adds no `ffi`/`std.Unsafe`/`sql.frag`/`sql.unsafe_raw`; no manifest/caps change; no `main()`; no new deps. |
| Ownership/borrow misuse (use-after-move, borrow mutation) | Tampering / DoS | Blood ownership checker; wrappers don't expose mutable internals; closures forwarded inline; `blood check` gate. |
| Naming/lexicon drift or missing docs | Repudiation (contract drift) | `blood lint` with `lexicon: true`; docs mapping/omissions + parity tests; gate `blood lint`/`blood test`. |

## Sources

### Primary (HIGH confidence)
- Локальный Blood toolchain 0.0.23: `blood --version` → `blood 0.0.23 (#304e45c1, store vintage #ce5d0f30)`; `clang --version` → `Ubuntu clang version 21.1.8 (6ubuntu1)`.
- Полный прототип `/tmp/opencode/linq4probe`:
  - `src/query.blood` (367 строк; `namespace linq.query`: `Query<T>`, `OrderedQuery<T>`, `from`/`from_*`, clauses, `group_by`/`group_by_into_a/b/c`, `into`/`into_try`, terminals и ordered delegates) — все сигнатуры в этом документе из него (line refs в тексте).
  - `src/query_tests.blood` (502 строки, 12 тестов, `namespace consumer`): `query minimal consumer`, `query sources conveniences`, `query clauses parity and capturing`, `query let distinct parity`, `query join and group_join parity`, `query group_by parity and continuations`, `query into continuation`, `query ordered clauses and terminals`, `query fallible callbacks propagate`, `query empty edges and terminals`, `query continuation captures`, `query ordered extra delegates`.
  - Gate outputs: `blood check` → `ok: check`; `blood test` → `picked=114 executed=3 passed=114 failed=0` (dev); `blood test --release` → `picked=114 executed=114 passed=114 failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies` (baseline до Phase 4: 102 tests; 102 + 12 = 114).
- Split probe `/tmp/opencode/l4split`: `src/query.blood` + `src/query_terms.blood` в одном `namespace linq.query` → `blood check` ok, 114/114 tests (sibling priv access подтверждён).
- Negative probes `/tmp/opencode/linq4neg`: `unhandled_failure` для failing select внутри `into` continuation; `use_after_move` для повторного `q.count()`; `/tmp/opencode/l4nb`: `unbound_name` для bare `Seq`/`Ordered`/`from_vec`/`Error` в `namespace linq.query`.
- Repo files read this session: `.planning/phases/04-method-chain-query-dsl/04-CONTEXT.md`, `04-DISCUSSION-LOG.md`, `.planning/REQUIREMENTS.md`, `.planning/ROADMAP.md`, `.planning/STATE.md`, `.planning/config.json`, `AGENTS.md`, `package.blood`, `blood-lint.json`, `src/lib.blood`, `src/order.blood`, `src/group.blood`, `src/set_ops.blood`, `src/ops_more.blood`, `src/access.blood`, `src/num.blood`, `src/fallible.blood`, `src/slice.blood`, `src/generate.blood`, `docs/contract.md`, `docs/operators.md`, `README.md`, `src/source_tests.blood`, `src/fallible_tests.blood`, `src/order_tests.blood`, `src/group_join_tests.blood`, `src/lazy_consumer_tests.blood`, `src/lazy_tests.blood`.
- Prior research (для carried constraints/patterns): `.planning/phases/01-foundation-semantics-contract-eager-core/01-RESEARCH.md`, `02-*RESEARCH.md`, `03-lazy-std-iter-core/03-RESEARCH.md` (namespace/visibility/lint/`unmarked_copy`/`affine` findings переиспользованы и перепроверены в probe); `.planning/research/{FEATURES,ARCHITECTURE,PITFALLS,STACK}.md` (Form Q vocabulary, anti-pattern 5 deferred query objects).

### Secondary (MEDIUM confidence)
- Prior-phase research выводы о поведении 0.0.23 (closure conventions, `?`/`fails E`, `Map.into_entries` order) — подтверждены в текущем probe; `docs/contract.md`/`docs/operators.md` — in-repo замороженный контракт.
- 04-DISCUSSION-LOG.md (audit trail; decisions in 04-CONTEXT.md).

### Tertiary (LOW confidence)
- Внешние web/Context7 источники не использовались: домен полностью определяется pinned локальным toolchain 0.0.23 и репозиторием; все claims проверены локальным probe/линтером/компилятором.

## Metadata

**Confidence breakdown:**
- Standard stack: HIGH — все сигнатуры/типы скомпилированы и прогнаны в `/tmp/opencode/linq4probe` на Blood 0.0.23 (114/114 dev+release, lint 0, lock 9 deps); manifest/lint config unchanged verified.
- Architecture: HIGH — wrapper newtypes, cross-namespace delegation, ordered wrapper/metadata drop, continuations (`group_by_into` C + A/B, `into`), `let_`, terminals, same-namespace split, consumer qualification — всё компилировалось и тестировалось; negative diagnostics воспроизведены.
- Pitfalls: HIGH — `unbound_name`, `use_after_move`, `unhandled_failure`, `cannot_mutate_immutable_borrow` (group_by_into select-closure quirk), `unused_closure_param`, Map/tuple assertion caveats — наблюдались напрямую в probe.
- Continuation/API shape choices (A1-A6): MEDIUM — несколько компилируемых вариантов; рекомендации даны, planner фиксирует окончательно (см. Assumptions Log / Open Questions).

**Research date:** 2026-12-26
**Valid until:** 2027-01-25 (~30 дней; pinned Blood 0.0.23; перепроверить при смене toolchain/обновлении `std`/`pkg` сигнатур).
