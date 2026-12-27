# Phase 3: Lazy `std.Iter` Core - Research

**Researched:** 2026-12-26
**Domain:** Blood 0.0.23 first-party package `linq` — Form L: lazy single-pass `std.Iter` pipeline (`linq.iter.from`), streaming/buffering adapters, policy callbacks, terminals, sources/converters, Result-item core, zero-allocation proofs
**Confidence:** HIGH для stack/mechanics/signatures/semantics — полный Phase-3 прототип `/tmp/opencode/linq3probe` (копия repo `src/` + `src/lazy_traits.blood`, `src/lazy_core.blood`, `src/lazy_terms.blood`, тесты) проходит `blood check` ok, **97/97 tests** в dev и `--release` (73 базовых Phase 1/2 + 24 новых), `blood lint` → `ok: 0 lint findings` (конфиг с `"affine"` списком) на установленном Blood 0.0.23; MEDIUM для нескольких API-shape решений из Assumptions Log (`_with`-суффикс policy-форм, eager-buffering key-адаптеров, owned `from_str` + `from_chars`/`from_char_indices`, `select_many` iterator-callback) — все альтернативы проверены компилятором/тестами в probe. Каждая сигнатура/паттерн ниже — именно та, что скомпилировалась и прошла тесты (если не указано иное).

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
[VERIFIED: .planning/phases/03-lazy-std-iter-core/03-CONTEXT.md:16-32 — скопировано дословно]

- **D-01:** Entry `linq.iter.from<I: std.Iter<T>, T>(move it: I) -> Lazy<I, T>`; `Lazy<I,T>` is a concrete newtype wrapper with inherent generic `move self` chain methods (no blanket impls/extension traits; `std.Iter` foreign impls forbidden). `Lazy` itself implements `std::Iter<T>` so `for x in lazy` works. `— Reversibility: costly — public API shape.`
- **D-02:** Callback strategy: capture-free `fn(T) -> R` pointer stores for stateless callbacks; policy traits/structs `linq.Pred<T>`, `linq.MapFn<T, U>`, `linq.FilterMapper<T, U>` (public traits + concrete policy structs) for stateful/generic transforms; no stored capturing/effectful closures (`needs`/`fails` not storable; lazy pipelines are infallible). Inline capturing closures only in terminals. Policy structs documented with examples. `— Reversibility: costly — public trait/name contract.`
- **D-03:** Adapter naming mirrors eager vocabulary: streaming adapters `where` (fn pointer or `Pred<T>` policy overload naming per probe — one canonical name), `select`, `filter_map`, `select_many`, `take`, `skip`, `take_while`, `skip_while`, `chain`, `zip`, `index`, `fuse`. Use `chain` as the lazy concatenation canonical name (no `concat` alias; C# `Concat` maps to `chain`, as D-04 Phase 2 noted). No `map`/`filter` aliases. `— Reversibility: costly — frozen naming contract.`
- **D-04:** Buffering adapters `chunk`, `distinct`, `distinct_by`, `order_by` (+ then_by if provided; order_by stable), `group_by`, `reverse` are implemented and explicitly documented as buffering/allocating; they may allocate buffers/Vec/VecDeque/Map/Set; no hidden buffering in streaming adapters. `— Reversibility: costly — documented allocation contract.`
- **D-05:** Terminals consume `Lazy`: `fold`/`aggregate`, `count`/`count_where`, `each`, `to_vec`, `to_map`, `to_set`, `any`/`any_where`, `all_where`, `find`, `find_map`, `position`, `min`, `max`, `min_by`, `max_by`, `sum`, `average`, `first`/`first_opt`/`first_or_default`, `last`/`last_opt`, `element_at`/`element_at_opt`. Inline closures (capturing allowed) are parameters; predicate naming keeps `_where` convention (`any_where`/`all_where`/`count_where`); empty/error/ties/NaN/overflow semantics follow Phase 1/2 contract (`std.NotFound`, `linq.Error.DuplicateKey/MultipleMatches`, `std.Overflow`, min/max Option, ties first, average f64 empty NotFound). `— Reversibility: costly — public terminal contract.`
- **D-06:** Sources: `linq.iter.from` accepts any `I: std.Iter<T>` (`std.Range`, `InclusiveRange`, `Chars`, `CharIndices`, custom). Converters: `linq.iter.from_vec` (owning `VecIter<T>`, `T: std.Storable` per probe), `from_slice` (clones into owned storage, `T: Clone` — borrowed-slice iterator impossible in 0.0.23), `from_map` (entries `(K,V)` via `into_entries`), `from_set` (`move Set` + items order), `from_option` (0/1), `from_str` (`Chars` / `std.text.Char`). Document ownership/clone per source. `— Reversibility: costly — source API/ownership.`
- **D-07:** One-shot semantics: `std.Iter::next(mut s: Self)` consumes; pipelines are single-pass cursors, not re-enumerable; no caching/reset in v1; consuming a terminal or `for` exhausts it; document explicitly and test double-consumption behavior. `— Reversibility: costly — documented semantic contract.`
- **D-08:** Zero-allocation proof: streaming chains (`from` Range → where → select/filter_map → take/skip → count/to_vec-free fold etc.) verified with `@budget(max_heap_allocs: 0)` tests on private wrappers; buffering adapters measured/documented separately; no boxing/dyn; generic concrete adapter structs. `— Reversibility: reversible — tests/perf verification.`
- **D-09:** Base `Result`-item core: adapters/terminals operating on `Result<T, E>` items, including `collect_result` (short-circuit on first `Err` -> `Result<Vec<T>, E>`) and lightweight ok/err-aware projection/filtering as probed; lazy stored callbacks remain infallible (`std.Iter::next` cannot fail). `— Reversibility: costly — public API.`
- **D-10:** Documentation & gates: extend `docs/contract.md` (lazy one-shot/buffering/ownership/callback rules), `docs/operators.md` (Form L rows + C# mapping), README (Form L example + sources); tests cover adapters, terminals, sources, callbacks/policies, one-shot, Result items, zero-alloc budgets, edge cases; `blood check`, `blood test` dev/release, `blood lint`, `blood pkg lock --offline` stay green; no new deps. `— Reversibility: reversible — docs/tests.`

### Carried-forward locked decisions
[VERIFIED: .planning/phases/03-lazy-std-iter-core/03-CONTEXT.md:32 — скопировано дословно]

- Blood 0.0.23 constraints: no `dyn`, blanket impls, stored capturing closures, generators/macros/imports, generic trait methods; wrapper types with inherent methods; `Seq` consuming move-self; one canonical snake_case name per op; `linq.Error` non-generic enum; `std.NotFound`/`std.Overflow` for standard cases; no `main()`, no `caps: []`.

### the agent's Discretion

03-CONTEXT.md не содержит отдельного раздела Discretion (auto mode). `<specifics>` фиксирует: "Auto mode selected recommended defaults; exact Blood 0.0.23 adapter/policy signatures, `select_many` inner-iterator strategy, converter bounds (`VecIter<T>` `T: std.Storable` vs alternate), and `Result`-item API set to be probe-verified in `03-RESEARCH.md` and fixed by planner." [VERIFIED: .planning/phases/03-lazy-std-iter-core/03-CONTEXT.md:58]. Внутренняя раскладка файлов, имена private-хелперов/адаптеров, организация тестов и точные policy-examples — в discretion планировщика (в рамках locked decisions и `docs/contract.md`).

### Deferred Ideas (OUT OF SCOPE)
[VERIFIED: .planning/phases/03-lazy-std-iter-core/03-CONTEXT.md:63-64 — скопировано дословно]

- Full fallible/effect-aware lazy operator set (EFF-01), caching/re-enumerable lazy pipelines (FUT-05), `left_join`/`right_join` lazy (NETM-03) — later milestones. None added to Phase 3.
</user_constraints>

## Project Constraints (from AGENTS.md)

- **Language/toolchain:** Blood `0.0.23` only (`blood 0.0.23 (#304e45c1, store vintage #ce5d0f30)`, verified `blood --version` this session); no compiler fork/patch; no `npx`/npm/pip/cargo build stack. `toolchain: "0.0.23"` stays in the single root `package.blood`. [VERIFIED: `blood --version`; package.blood:6]
- **Package identity/manifest:** `package.blood` unchanged — quote [`package.blood:1-22`]: `name: "linq"`, `version: "0.1.0"`, `src: "src"`, `toolchain: "0.0.23"`, `caps: [.Clock, .Fs, .Stdio, .Net, .Random]`, runtime `Dep { name: "sql", source: .Blood, caps: [.Clock] }`, test-only `verify`, `sql.sqlite` + grant `Grant { via: ["sql.sqlite", "bsqlite"], caps: [.Clock, .Fs, .Stdio] }`, `sql.pg` + grants. Phase 3 needs **no manifest/lock change**; namespace `linq`, MIT `LICENSE`, no `main()`/`entry`, no `caps: []`. [VERIFIED: package.blood:1-22]
- **No new dependencies:** runtime — only `pkg/sql`; `sql.pg`/`pg`/`tls`/`tls.io` — test-only (unaudited crypto/TLS caveat); `blood pkg lock --offline` expected `9 verified dependencies`. Phase 3 uses only `std` (no package imports).
- **Naming (frozen):** Blood `snake_case`; UpperCamel types/variants; `from_*`/`to_*`/`as_*`/`into_*`; no stutter; один канонический System.Linq-derived оператор на операцию (без `filter`/`map`/`fold`/`reduce`/алиасов); `_where` для predicate-вариантов, `_by` для key-селекторов; `filter_map` — единственное документированное дополнение eager-словаря; C#-имена — только в docs mapping. `chain` зарезервирован за lazy-формой: quote [`docs/operators.md:130-131`]: "- No eager `chain` alias: `chain` is reserved for the lazy `std.Iter` form (Phase 3);\n  eager concatenation is `concat`." [VERIFIED: docs/operators.md:130-131]
- **Existing error surface:** `linq.Error` — quote [`src/lib.blood:4-11`]:
  ```blood
  @derive(Copy, Eq, Show)
  pub enum Error {
      /// A duplicate key reached a key-unique materializer such as `to_map`.
      DuplicateKey,
      /// More than one element reached a single-element terminal such as `single`.
      MultipleMatches
  }
  ```
  Lazy-терминал `to_map` переиспользует `linq.Error.DuplicateKey`; `std.NotFound`/`std.Overflow` переиспользуются как в Phase 1/2. [VERIFIED: src/lib.blood:4-11]
- **Existing numeric abstraction:** quote [`src/num.blood:12-25`]: `pub trait Num { fn zero() -> Self from {} ... fn add(a: Self, b: Self) -> Self ... fn checked_add(a: Self, b: Self) -> Self fails { std.Overflow } ... fn div(a: Self, b: Self) -> Self ... fn to_f64(x: Self) -> f64 }` — lazy `sum`/`average` используют `linq.Num` (квалифицируется из `namespace linq.iter` как `linq.Num`). [VERIFIED: src/num.blood:12-25; /tmp/opencode/linq3probe/src/lazy_terms.blood:246-266]
- **Fallible eager callbacks contract (для терминалов):** quote [`docs/contract.md:83-86`]: "**Fallible callbacks (D-10, D-13).** `where` (`T -> bool fails E`), `select` (`(move T) -> U fails E`), `aggregate` (`(move A, move T) -> A fails E`) and `each` (`(move T) -> () fails E`) accept fallible and infallible callbacks under the same canonical names." Lazy `aggregate`/`each` используют ту же implicit-`E` форму (проверено в probe). [VERIFIED: docs/contract.md:83-86; /tmp/opencode/linq3probe/src/lazy_terms.blood:7-14,40-45]
- **D-14 refinement (to_map):** quote [`docs/contract.md:92-99`]: key selector `T -> K` вычисляется первым, duplicate-check до value selector; `Error.DuplicateKey` — до `val`. Lazy `to_map` повторяет ту же семантику. [VERIFIED: docs/contract.md:92-99; /tmp/opencode/linq3probe/src/lazy_terms.blood:56-68]
- **Lint policy (PKG-02):** текущий [`blood-lint.json:1`]: `{"lexicon": true, "allow": []}`; Phase 3 добавляет move-only adapter-структуры в `"affine"` (см. Architecture Patterns / Pitfalls); `@derive(Copy)` для copy-only policy/test-фикстур; `allow` остаётся пустым. [VERIFIED: blood-lint.json:1; /tmp/opencode/linq3probe/blood-lint.json]
- **No `duplicate_definition`:** test titles уникальны по всему пакету (глобальный namespace); существующие fixtures `Entry`, `FKey`, `sorted_u64`, `char_texts` в `src/source_tests.blood` переиспользуемы из тестов `namespace linq` — не переобъявлять; новые fixture-имена с префиксом `Lazy*`; `priv fn` free helper виден в sibling-файлах того же package+namespace; `priv` из другого namespace (например `linq.key_better_min` из `linq.iter`) не виден — ошибка `unbound_name ... is priv in src/lib.blood: visible only in its own file or same-namespace sibling files` (проверено `/tmp/opencode/l3ns2`). [VERIFIED: /tmp/opencode/l3ns2 check; 01-PATTERNS.md:624-628]
- **Quality gates:** `blood check`, `blood test` (dev + `--release`), `blood lint` (0 findings, включая advice), docs (`docs/contract.md`, `docs/operators.md`, `README.md`) синхронизированы; `blood test` exits `2` на zero matches → gate использует unfiltered `blood test`; `///` doc comment на каждом `pub` item.
- **Blood 0.0.23 language limits:** no `dyn`/trait objects, no stored capturing/effectful closures, no generators/`yield`, no macros/syntax extension, no blanket impls, no generic trait methods, no associated types, no operator overloading, no imports (qualify `std.`/`linq.`; prelude `Vec`/`Option`/`Result`/`Map`/`Set`/`Ordering`/`NotFound`/`Eq` bare), no `;`, `let` is mutable (no `let mut`), no `as` casts, legacy `recur`/`region`/`|x|` refused; closures в headers `if`/`while`/`for`/`match` — в скобках; `?Discard` linear pipelines не заявлены.
- **Test/doc conventions:** sibling `*_tests.blood`; `assert`/`std.test.assert_eq`; `@budget(...)` только на private test wrapper; `@derive(Copy)` на copy-only fixtures; потоки/ошибки обрабатывать полностью (`?`/`try`/`match`/`??`), `try expr` возвращает `Result` (не значение); `match` не обрабатывает `fails`; unique test titles; `needs { std.test.Asserts }` для helper-функций с assert_eq.

<phase_requirements>
## Phase Requirements

Описания ниже скопированы из REQUIREMENTS.md (LAZY-01..LAZY-10) [VERIFIED: .planning/REQUIREMENTS.md:58-67]; колонка Research Support указывает проверенные сигнатуры/паттерны/тесты.

| ID | Description | Research Support |
|----|-------------|------------------|
| LAZY-01 | `linq.iter.from(it)` принимает любой `I: std.Iter<T>` и возвращает `Lazy<I,T>` с chain-методами на `move self` | `Lazy<I,T>` newtype + `from` + `impl std.Iter<T>` проверены (`lazy_core.blood:8-21`); test `lazy sources std iterators` (Range/InclusiveRange/custom) и `consumer namespace lazy qualified` (`linq.iter.Lazy<Range,u64>`); `for x in move it` работает на concrete Lazy. |
| LAZY-02 | Streaming-адаптеры: `where`, `select`, `filter_map`, `select_many`, `take`, `skip`, `take_while`, `skip_while` — ленивые, без промежуточных аллокаций | Все адаптеры — generic structs с `next`, 0 alloc (budget wrappers `lazy_budget_where_select`/`lazy_budget_filter_map`/`lazy_budget_select_many`); `fn` pointers и policy `_with` формы; тесты `lazy where select filter_map`, `lazy select_many streaming`, `lazy take skip take_while skip_while`, `lazy policies copy and non copy`. |
| LAZY-03 | Streaming-адаптеры: `chain`/`concat`, `zip`, `index`, `fuse` | `chain` (каноническое имя; `concat`-алиаса нет per D-03), `zip`, `index`, `fuse`; `ChainIt`/`ZipIt`/`IndexIt`/`FuseIt`; test `lazy chain zip index fuse` (включая non-fused `LazyRevive` и `fuse`); `lazy_budget_chain_zip`/`lazy_budget_index_fuse`. |
| LAZY-04 | Стратегия колбэков: capture-free `fn(T) -> R` поля + policy-трейты/структуры (`Pred<T>`, `MapFn<T,U>`, `FilterMapper<T,U>`) с документацией и примерами | `fn` pointers: `fn(T)->bool`, `fn(move T)->U`, `fn(move T)->Option<U>` — компилируются generically (probe); `fn(T)->U` не компилируется (`view_escapes`); policy traits в `namespace linq` (+ `_with` методы) с copy/non-copy policy тестами и `consumer namespace` примерами; capturing closure в адаптере отклоняется диагностикой `unsupported closure` (probe l3diag). |
| LAZY-05 | Буферизующие адаптеры `chunk`, `distinct`, `distinct_by`, `order_by`, `group_by`, `reverse` реализованы и явно документированы как буферизующие/аллоцирующие | `chunk`/`distinct`/`reverse` — deferred adapters (drain on first `next`); `order_by`/`group_by`/`distinct_by` (+ `_with`) — eager-buffer at call (constraint `fn(T)->K` cannot be stored in `impl next`); тесты `lazy chunk`, `lazy distinct and distinct_by`, `lazy order_by stable and policy`, `lazy group_by and reverse`; allocation measured via `std.perf.heap_allocs()` test (probe). |
| LAZY-06 | Терминалы: `fold`/`aggregate`, `count`, `each`, `to_vec`, `to_map`, `to_set`, `any`, `all` (inline-замыкания, включая захватывающие) | `aggregate` (каноническое имя; `fold`-алиаса нет per PKG-03/D-13), `count`/`count_where`, `each`, `to_vec`, `to_map`, `to_set`, `any`/`any_where`/`all_where`; capturing closures в тестах; `each`/`aggregate` принимают `fails E` (проверено `LazyBang`); test `lazy aggregate count each`, `lazy to_vec to_map to_set`, `lazy any any_where all_where short circuit`. |
| LAZY-07 | Терминалы: `find`, `find_map`, `position`, `min`, `max`, `min_by`, `max_by`, `sum`, `average`, `first`/`first_opt`, `last`/`last_opt`, `element_at` | Все сигнатуры в `lazy_terms.blood`; тесты `lazy find find_map position`, `lazy min max min_by max_by` (ties/NaN), `lazy sum average first last element_at` (overflow, empty NotFound, out-of-range); `element_at_opt`/`first_or_default`/`count_where`/`any_where`/`all_where` из D-05. |
| LAZY-08 | Источники: std-итераторы (`Range`, `InclusiveRange`, `Chars`, `CharIndices`), кастомные `I: std.Iter<T>`, конвертеры `Vec`/`[T]`/`Map`/`Set`/`Option`/`str` (owning staging; клоны/borrow документированы) | `from(Range/InclusiveRange)` работают; custom `LazyCountdown`; `Chars`/`CharIndices` как `from`-источник НЕ проходят generic-терминалы (`cannot_mutate_immutable_borrow`) → owned `from_str` (`VecIter<Char>`), добавлены `from_chars`/`from_char_indices`; `from_vec` (T: Storable), `from_slice` (Clone+Storable), `from_map` (K,V Storable), `from_set` (Clone+Storable), `from_option` (Storable); test `lazy sources std iterators`, `lazy converters vec slice map set option str`. |
| LAZY-09 | Zero-allocation доказательство: тесты с `@budget(max_heap_allocs: 0)` на streaming-цепочки; one-shot семантика документирована | 6 private `@budget(max_heap_allocs: 0)` wrappers покрывают where/select/filter_map/skip/take/take_while/skip_while/index/fuse/chain/zip/select_many/policies; проходят dev+release; buffering measured via `std.perf.heap_allocs()` delta; one-shot: `for`/терминал двигают `it` → `use_after_move` (probe l3diag), `std.Iter.next` после `.None` для standard sources; `fuse` sticky-tested. |
| LAZY-10 | Базовый Result-item core: адаптеры/терминалы для `Result<T,E>`-элементов, включая `collect_result` | `collect_result` (`Result<Vec<T>,E>`, short-circuit `?`), `ok_values`/`err_values` streaming adapters, `filter_map({ move r => r.ok() })` composition; test `lazy result items ok err collect_result` (Ok/Err/empty); no Clone bound. |
</phase_requirements>

## Summary

Phase 3 — greenfield-модуль поверх уже замороженного Phase 1/2 контракта: новых зависимостей/manifest-изменений нет (`package.blood`/`package.lock` не трогаем), `main()` не добавляется. Полный прототип всех LAZY-01..LAZY-10 построен и прогнан в `/tmp/opencode/linq3probe`: `blood check` ok, **97/97 tests** (`blood test` dev и `--release`; 73 baseline Phase 1/2 + 20 `lazy_tests.blood` + 3 `lazy_consumer_tests.blood` + 1 `lazy_budget_tests.blood`), `blood lint` → `ok: 0 lint findings` с `"affine"`-списком adapter-структур. Каждая сигнатура в RESEARCH — та, что реально скомпилировалась/прошла тесты.

Ключевые находки Blood 0.0.23, определяющие форму API:

1. **Policy-перегрузки без overloading:** Blood не перегружает методы, а `fn`-типы не могут реализовать trait. Поэтому одна и та же операция вынужденно имеет два имени: каноническое `where`/`select`/`filter_map` (и т.д.) для capture-free `fn`-указателя и policy-вариант с суффиксом `_with` (`where_with`, `select_with`, `filter_map_with`, `take_while_with`, `skip_while_with`, `order_by_with`, `group_by_with`, `distinct_by_with`) для `P: linq.Pred<T>` / `linq.MapFn<T, U>` / `linq.FilterMapper<T, U>`. Это единственный способ сохранить one canonical base name и одновременно дать stateful/generic transforms; `blood lint` с `lexicon: true` эти имена принимает (0 findings).
2. **Работающие типы `fn`-указателей:** `fn(T) -> bool` (read-borrow predicate), `fn(move T) -> U` (generic map — **работает generically**, в отличие от `fn(T) -> U`, который падает `view_escapes`), `fn(move T) -> Option<U>` (filter_map), `fn(T) -> K` как **параметр** eager-выполняемой функции (order_by/group_by/distinct_by) — но **не поле**, вызываемое внутри `impl std.Iter::next` для generic `K` (падает `view_escapes`). Следствие: `where`/`select`/`filter_map`/`select_many`/`take_while`/`skip_while` — deferred adapters; `order_by`/`group_by`/`distinct_by` (+ `_with`) буферизуют **сразу при вызове** (inline capture-free closure literal `{ x => x.score }` работает), возвращая `Lazy<VecIter<...>, ...>`.
3. **`T: std.Storable` для владеющих/буферизующих путей:** generic-извлечение `T` из `Vec<T>`/`buf<T>`/`Option<T>`/`VecDeque<T>` в `impl std.Iter::next` без `Storable` даёт `view_escapes`; рабочий паттерн — `T: std.Storable` + `Vec.reverse()` + `Vec.try_pop()` (или `std.mem.take` для чанков, `std.Option.take` для Option). Отсюда bounds: `from_vec<T: Storable>`, `from_slice<T: Clone + Storable>`, `from_map<K: Storable, V: Storable>`, `from_set<T: Clone + Storable>`, `from_option<T: Storable>`; `chunk`/`distinct`/`reverse` требуют `T: Storable`, `order_by`/`distinct_by` — `T: Storable`, `group_by` — `T: Storable, K: Storable`; `VecIter<T>` — `T: Storable`. Streaming adapters/терминалы дополнительных bounds не получают.
4. **`Chars`/`CharIndices` — view `str` holders:** `linq.iter.from(s.chars())` и `from(s.char_indices())` компилируются и работают при конкретном `for x in ...`/`Vec.extend` на временном конкретном типе, но **любой generic-терминал** (`to_vec`, `count`, …) над `Lazy<Chars, Char>` падает `cannot_mutate_immutable_borrow: this writes through a read borrow`. Поэтому `from_str(s: str)` владеет копией `Vec<std.text.Char>` (`Lazy<VecIter<std.text.Char>, std.text.Char>`), а для `Chars`/`CharIndices` добавлены owning-конвертеры `from_chars(chars: std.text.Chars)` и `from_char_indices(ci: std.text.CharIndices)` (оба проверены; `from_str` можно делегировать `from_chars(s.chars())`). Прямой `from(chars)` остаётся type-correct только для concrete `for`/`extend` — документируем ограничение.
5. **`select_many` streaming:** callback `fn(move T) -> J` с `J: std.Iter<U>`; адаптер держит `cur: Option<J>` и выдаёт элементы inner-итератора по одному, без промежуточных `Vec` (budget 0 alloc с `{ move k => 0..k }`; `from_vec` можно передавать и как функцию `linq.iter.from_vec`, и как closure). Вариант `fn(move T) -> Vec<U>` возможен только с `U: Storable` и drain через reverse+try_pop + аллокация внутренних `Vec` от callback — поэтому не выбран.
6. **One-shot семантика — это compile-time move:** `Lazy` и все адаптеры — affine (move-only) структуры; `for x in it` и любой терминал (`move s`) **перемещают** итератор → повторное использование даёт `use_after_move` (проверено l3diag). Курсор после `.None` для стандартных источников остаётся `.None`; для non-fused пользовательских источников `.fuse()` делает `.None` sticky (проверено `LazyRevive`).
7. **Zero-alloc proof:** `@budget(max_heap_allocs: 0)` на `priv fn` wrapper-функциях проходит в dev и `--release` для цепочек `where/select/filter_map/skip/take/take_while/skip_while/index/fuse/chain/zip/select_many` и policy-форм; buffering отдельно измеряется `std.perf.heap_allocs()` (delta > 0 для `reverse`).
8. **Result-item core:** `collect_result` (terminal, `Result<Vec<T>, E>`, short-circuit на первом `.Err`, empty → `.Ok(empty)`), streaming adapters `ok_values`/`err_values` (0 alloc, без callbacks), `filter_map({ move r => r.ok() })` как ok-projection; lazy stored callbacks остаются infallible.

**Primary recommendation:** Plan Phase 3 as `src/lazy_traits.blood` (`namespace linq`: `Pred`/`MapFn`/`FilterMapper`) + `src/lazy_core.blood` + `src/lazy_terms.blood` (`namespace linq.iter`: `Lazy`, adapters, `from`/`from_*`, terminals, Result core), using the exact signatures in this document; add `"affine"` entries for all `linq.iter.*` adapter structs to `blood-lint.json`; add `src/lazy_tests.blood` + `src/lazy_budget_tests.blood`; extend `docs/contract.md`, `docs/operators.md`, `README.md`; gate with `blood check && blood test && blood test --release && blood lint` (+ `blood pkg lock --offline` unchanged).

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|--------------|----------------|-----------|
| `Lazy<I,T>` newtype, `linq.iter.from`, chain methods (`move self`) | Lazy core — `linq.iter` namespace (`src/lazy_core.blood`) | `std.Iter<T>` trait (`std.Iter.next`) | Wrapper нужен вместо blanket impl/extension trait (0.0.23 запрещает `blanket_impl` и foreign methods); `Lazy` сам реализует `std.Iter<T>`, поэтому работает `for`/`Vec.extend`. |
| Policy traits `Pred<T>`, `MapFn<T, U>`, `FilterMapper<T, U>` | Public policy layer — `namespace linq` (`src/lazy_traits.blood`) | Lazy adapters (`linq.iter`) | D-02 фиксирует `linq.Pred<T>` и т.д. как публичные имена; sub-namespace `linq.iter` видит их только квалифицированно (`linq.Pred`), что проверено. |
| Streaming adapters (`where`, `select`, `filter_map`, `select_many`, `take`, `skip`, `take_while`, `skip_while`, `chain`, `zip`, `index`, `fuse`) | Lazy core — generic adapter structs implementing `std.Iter<T>` | `std.Iter` protocol, `Vec.extend` | Stack-only state machines, 0 heap allocations (proven `@budget`); callbacks — capture-free `fn` pointers или policy structs. |
| Buffering adapters (`chunk`, `distinct`, `distinct_by`, `order_by`, `group_by`, `reverse`) | Lazy core — `Vec`/`Map` buffers inside adapters or eager-buffered `VecIter` results | `std.Vec` (`reverse`, `try_pop`, `sort_by`), `std.Map` (`push_entry`, `into_entries`, `contains`), `std.mem.take` | D-04 разрешает/требует явной буферизации; `T: Storable` (и `K: Storable` для `group_by`) — следствие generic drain. |
| Terminals (`aggregate`, `count*`, `each`, `to_vec`, `to_map`, `to_set`, `any*`, `all_where`, `find*`, `position`, `min*`, `max*`, `sum`, `average`, `first*`, `last*`, `element_at*`, `collect_result`) | Lazy core — free generic functions on `Lazy<I,T>` (`src/lazy_terms.blood`) | Inline capturing closures (Blood closure semantics), `linq.Num`, `linq.Error`, `std.NotFound`, `std.Overflow` | Терминалы применяют inline closures сразу (захваты разрешены, D-02); generic-цикл через `while std.Iter.next(mut it) is .Some(x)` (generic `for` не работает — `unsupported trait_call`). |
| Result-item core (`collect_result`, `ok_values`, `err_values`) | Lazy core — terminal + streaming adapters | `Result<T,E>` prelude, `std.Result.ok()` для `filter_map`-композиции | D-09: stored callbacks infallible; ошибки переносятся данными (`Result` items) и собираются `collect_result`/`ok_values`/`err_values`. |
| Sources/converters (`from`, `from_vec`, `from_slice`, `from_map`, `from_set`, `from_option`, `from_str`, `from_chars`, `from_char_indices`, `VecIter`, `OptionIter`) | Lazy core — owning staging (`VecIter`/`OptionIter`) | `Vec`, `Map.into_entries`, `Set.items`, `Option.take`, `s.chars()`, `s.char_indices()` | Borrowed-slice iterator в 0.0.23 невозможен (`LenderKilled`); owning staging с явными `Clone`/`Storable` bounds и документированным ownership. |
| Zero-allocation proof & one-shot semantics | Tests (`lazy_budget_tests.blood`, `lazy_tests.blood`) + docs contract | `@budget(max_heap_allocs: 0)`, `std.perf.heap_allocs`, `use_after_move` | D-08/LAZY-09: budget на private wrappers; one-shot — compile-time move + документированный cursor contract. |
| Docs (`contract.md`, `operators.md`, `README.md`) + lint config | Docs/lint tier | `blood check`/`test`/`lint` | D-10: Form L rules, C# mapping, examples; `blood-lint.json` `"affine"` список; manifest/lock не меняются. |

## Standard Stack

### Core

| Library / Tool | Version | Purpose | Why Standard |
|----------------|---------|---------|--------------|
| Blood toolchain (`blood`) | `0.0.23` (`#304e45c1`, store vintage `#ce5d0f30`) | Compiler/checker/test runner (dev + `--release`)/linter | Единственный установленный toolchain; `package.blood:6` пинит `toolchain: "0.0.23"`. Pre-1.0: сверять `std.sig` при каждом bump. [VERIFIED: `blood --version`; package.blood:6] |
| Blood `std` (0.0.23) | ships with toolchain | `std.Iter<T>`, `std.Range`/`InclusiveRange`, `std.text.{Chars,CharIndices,Char}`, `std.Vec`/`buf`/`Option`/`Map`/`Set`, `std.Storable`/`Discard`, `std.Ord`/`num`, `std.Default`, `std.NotFound`/`Overflow`, `std.perf` | Новых runtime-зависимостей нет; lazy-ядро строится только на `std.Iter` и стандартных контейнерах. [VERIFIED: std.sig:1893-1901, 6728-6733, 6939-7020] |
| `pkg/sql` | `0.1.0` (`source: .Blood`, caps `[.Clock]`) | Существующая runtime-зависимость (Phase 3 её не использует) | Манифест не меняется; consumer `Dep { name: "linq", caps: [.Clock] }` остаётся. [VERIFIED: package.blood:1-22] |
| `pkg/verify`, `pkg/sql.sqlite`, `pkg/sql.pg` (+ `bsqlite`, `pg`, `pool`, `tls`, `tls.io`) | `0.1.0` each | Существующие test-only зависимости (не используются Phase 3) | `blood pkg lock --offline` → 9 verified dependencies; `sql.pg`/TLS остаются test-only. [VERIFIED: package.blood:11-21; Phase 2 gate] |

### Supporting Standard APIs (exact signatures quoted from local 0.0.23 `std.sig`)

| API | Exact signature (quoted) | Purpose in Phase 3 |
|-----|--------------------------|--------------------|
| `std.Iter<T>` | `trait std.Iter<T>`; `fn std.Iter.next(mut s: Self) -> Option<T> from {}` (`std.sig:1893-1894`) | Единственный протокол lazy-итерации; `next` не может `fails`, поэтому lazy adapters infallible. |
| `std.Range` / `std.InclusiveRange` | `struct std.Range { pub cur: u64, pub end: u64 }` (`std.sig:1895`); `impl std.Iter<u64> for std.Range` (`1897`); `impl std.Iter<u64> for std.InclusiveRange` (`1901`) | `linq.iter.from(0..n)` / `from(0..=n)` — zero-alloc источники. |
| `std.text.Chars` / `CharIndices` | `struct std.text.Chars { pub s: view str, pub at: u64 }` (`6728`); `fn std.text.chars(s: view str) -> std.text.Chars` (`6729`); `impl std.Iter<std.text.Char> for std.text.Chars` (`6730`); `struct std.text.CharIndices { pub s: view str, pub at: u64 }` (`6731`); `fn std.text.char_indices(s: str) -> std.text.CharIndices` (`6732`); `impl std.Iter<(u64, std.text.Char)> for std.text.CharIndices` (`6733`) | `from_str`/`from_chars`/`from_char_indices` итерируют `s.chars()`/`char_indices()` **конкретно** внутри конвертеров; как generic `I` в `Lazy` — см. Pitfall 5. |
| `std.Storable` | `pub trait std.Storable` — docs: "A value of `T: std.Storable` owns everything it reaches ... no `view`, slice, closure, bare `fn` or unbounded type parameter meets it." (`blood show --docs std.Storable`) | Требуется для `VecIter`/buffering drain (`try_pop`/`mem.take`/`Option.take`) — иначе `view_escapes`. |
| `std.Discard` | docs: "A scope may drop a value of `T: std.Discard` ... On `fn`, `trait` and `impl` headers, unmarked `<T>` carries the bound implicitly" (`blood show --docs std.Discard`) | Все `impl std.Iter`/`fn` headers с plain `<T>` неявно требуют `Discard`; linear items в lazy-пайплайнах не поддерживаются (v1 limitation). |
| `std.Vec.try_pop` / `reverse` / `extend` | `fn std.Vec.try_pop<T: ?Discard>(mut v: std.Vec<T>) -> std.Option<T>` (`6961`); `fn std.Vec.reverse<T: ?Discard>(mut v: std.Vec<T>)` (`6993`); `fn std.Vec.extend<T, I: std.Iter<T>>(mut v: Vec<T>, move it: I)` (`7020`) | `VecIter`/buffering drain: reversed Vec + `try_pop` (с `T: Storable` — см. Pitfall 4); `to_vec` = `out.extend(move s)`. |
| `std.Vec.pop` / `remove` / `sort_by` | `fn std.Vec.pop<T: ?Discard>(mut v: std.Vec<T>) -> T fails { std.NotFound }` (`6960`); `fn std.Vec.remove<T: ?Discard>(mut v: std.Vec<T>, i: u64) -> T fails { std.NotFound }` (`6974`); `fn std.Vec.sort_by<T>(mut v: std.Vec<T>, cmp: (T, T) -> std.Ordering fails E) fails E` (`6987`) | `pop`/`remove` на generic `T` падают `view_escapes` без `Storable`; stable `sort_by` для `order_by` (`Vec.sort_by` сохраняет порядок равных). |
| `std.Option.take` / `std.mem.take` | `fn std.Option.take<T: std.Storable + ?Discard>(mut o: Option<T>) -> Option<T>` (`3174`); `fn std.mem.take<T: std.Default + std.Storable + ?Discard>(mut place: T) -> T` (`2534`) | `OptionIter.next` → `std.Option.take(mut s.o)`; `ChunkIt.next` → `std.mem.take(mut s.cur)` (оба требуют `T: Storable`). |
| `std.Map.into_entries` / `push_entry` / `contains` | `fn std.Map.into_entries<K, V>(move m: Map<K, V>) -> Vec<(K, V)>` (`2369`); `fn std.Map.push_entry<K: std.Eq + std.Hash, T>(mut m: Map<K, Vec<T>>, move k: K, move item: T)` (`2279`); `fn std.Map.contains<K: std.Eq + std.Hash, V>(m: Map<K, V>, k: K) -> bool` (`2264`) | `distinct` (`Map<T, ()>`), `group_by` (`push_entry`), `distinct_by` (`Map<K,T>` + `contains`/`insert`); insertion order до `remove` (операторы не удаляют). |
| `std.Set.insert` / `items` | `fn std.Set.insert<T: std.Eq + std.Hash>(mut s: Set<T>, move x: T) -> bool` (`2389`); `fn std.Set.items<T: std.Clone>(s: Set<T>) -> Vec<T>` (`2393`) | `to_set`; `from_set` (consume Set, clone items — `Clone` bound). |
| `std.VecDeque` / `std.buf` | `fn std.VecDeque.pop_front<T>(mut d: std.VecDeque<T>) -> Option<T>` (`7009`); `fn std.buf.pop<T: ?Discard>(mut b: buf<T>) -> T` (`6918`) | Проверено: оба падают `view_escapes` generic `T` в `impl next` без `Storable` (l3var `dq`, `b1`/`b2`); `buf_to_vec` как free fn компилируется, но в `next` нужен `Storable` — выбран `Vec` + reverse + `try_pop` (0 extra alloc). |
| `std.Result.ok` | `fn std.Result.ok<T: ?Discard, E>(move r: Result<T, E>) -> Option<T>` (`4064`) | Result core: `.filter_map({ move r => r.ok() })` компилируется/работает (тест). |
| `std.num.min` / `max` | `fn std.num.min<T: std.Ord>(move a: T, move b: T) -> T` (`1085`); `fn std.num.max<T: std.Ord>(move a: T, move b: T) -> T` (`1086`) | Lazy `min`/`max` семантика идентична eager (`std.num.min/max`, NaN проигрывает). |

**Installation:** none — `# no new dependencies; package.blood / package.lock unchanged`.

**Version verification:** `blood --version` → `blood 0.0.23 (#304e45c1, store vintage #ce5d0f30)`; Clang `Ubuntu clang version 21.1.8` (>=16); repo baseline `blood check` ok, `blood test` 73/73, `blood lint` 0 findings на момент research. [VERIFIED: shell this session]

## Package Legitimacy Audit

No external packages are installed or added in Phase 3. `package.blood` runtime dependency remains only `pkg/sql` (`Dep { name: "sql", source: .Blood, caps: [.Clock] }`), test dependencies remain `verify`, `sql.sqlite`, `sql.pg` + grants [`package.blood:8-21`]; `package.lock` untouched (expected `blood pkg lock --offline` → `9 verified dependencies`). Package Legitimacy Gate не применим (нет npm/PyPI/crates install); новых имён пакетов нет, `blood pkg add` не выполняется. [VERIFIED: package.blood:1-22; .planning/config.json; Phase 2 gate]

| Package | Registry | Age | Downloads | Source Repo | Verdict | Disposition |
|---------|----------|-----|-----------|-------------|---------|-------------|
| *(none — no new packages)* | — | — | — | — | n/a | Phase 3 adds no dependencies; existing 9 locked deps unchanged |

## Architecture Patterns

### System Architecture Diagram

```
SOURCES (any I: std.Iter<T>)
  std.Range / std.InclusiveRange           (std.Iter<u64>, zero-alloc)
  custom user I: std.Iter<T>               (e.g. LazyCountdown, LazyRevive)
  linq.iter.from_vec(Vec<T>)               -> Lazy<VecIter<T>, T>        (T: Storable, reverse + try_pop, 0 clone)
  linq.iter.from_slice([T])                -> Lazy<VecIter<T>, T>        (T: Clone + Storable, clones)
  linq.iter.from_map(Map<K,V>)             -> Lazy<VecIter<(K,V)>, ...>  (K,V: Storable; insertion order)
  linq.iter.from_set(Set<T>)               -> Lazy<VecIter<T>, T>        (T: Clone + Storable; Set.items() clones)
  linq.iter.from_option(Option<T>)         -> Lazy<OptionIter<T>, T>     (T: Storable; 0/1)
  linq.iter.from_str(str)                  -> Lazy<VecIter<Char>, Char>  (owned Vec<Char>; Chars cannot cross generic terminals)
  linq.iter.from_chars(Chars) / from_char_indices(CharIndices) -> owned VecIter<...> (explicit Chars/CharIndices converters)
        |
        |  linq.iter.from(it) -> Lazy<I, T>          (impl std.Iter<T> -> `for x in lazy`, `Vec.extend(move it)`)
        v
STREAMING ADAPTERS (deferred, stack-only, zero heap alloc; @budget max_heap_allocs: 0)
  where(fn(T)->bool) / where_with(P: linq.Pred<T>)
  select(fn(move T)->U) / select_with(P: linq.MapFn<T,U>)
  filter_map(fn(move T)->Option<U>) / filter_map_with(P: linq.FilterMapper<T,U>)
  select_many(fn(move T)->J, J: std.Iter<U>)        (per-item inner iterator, cur: Option<J>)
  take(n) skip(n) take_while(fn) / take_while_with(P)
  skip_while(fn) / skip_while_with(P)
  chain(other: J: std.Iter<T>)  zip(other: J: std.Iter<U>) -> (T,U)
  index() -> (u64,T)  fuse()
        |
        v
BUFFERING ADAPTERS (explicit allocation; documented; T: std.Storable / K: Storable)
  deferred (drain on first next):
    chunk(size) -> Vec<T>      (one chunk buffer; chunk(0) -> empty, never pulls)
    distinct() -> T            (Map<T,()> seen -> into_entries -> reversed Vec; no Clone)
    reverse() -> T             (drain into Vec, reverse, try_pop)
  eager-buffered at call (callback cannot be stored in impl next):
    order_by(fn(T)->K) / order_by_with(P: linq.MapFn<T,K>)   stable sort; NaN last (std.Ord)
    group_by(fn(T)->K) / group_by_with(P)                    -> (K, Vec<T>) first-appearance order
    distinct_by(fn(T)->K) / distinct_by_with(P)              first occurrence per key
        |
        v
TERMINALS (consume Lazy by move; inline capturing closures allowed; generic loops via while next)
  aggregate(init, inline closure [fails E])   count() count_where(pred)
  each(inline closure [fails E])              to_vec() to_map(key, val) -> fails linq.Error to_set()
  any() any_where(pred) all_where(pred)       find(pred) find_map(f) position(pred)
  min() max() min_by(key) max_by(key)         sum() -> fails std.Overflow   average() -> f64 fails std.NotFound
  first() first_opt() first_or_default()      last() last_opt() element_at(i) element_at_opt(i)
  Result core: collect_result() -> Result<Vec<T>,E>; ok_values()/err_values() adapters;
               filter_map({ move r => r.ok() }) composition
```

### Recommended Project Structure

```text
src/
├── lazy_traits.blood      # namespace linq: pub trait Pred<T> / MapFn<T,U> / FilterMapper<T,U>
├── lazy_core.blood        # namespace linq.iter: Lazy, from, streaming/buffering adapters, sources/VecIter/OptionIter
├── lazy_terms.blood       # namespace linq.iter: terminals, collect_result, ok_values/err_values
├── lazy_tests.blood       # adapters/terminals/sources/policies/one-shot/Result tests (20 tests in probe)
├── lazy_budget_tests.blood# @budget(max_heap_allocs: 0) private wrappers (6 wrappers, 1 test in probe)
├── lazy_consumer_tests.blood # optional external-namespace usage: qualified linq.Pred/linq.iter.Lazy (3 tests in probe)
blood-lint.json            # {"lexicon": true, "allow": [], "affine": [all linq.iter.* adapter/source structs]}
docs/contract.md           # extend: lazy one-shot/buffering/callback/ownership/source rules
docs/operators.md          # extend: Form L vocabulary + C# mapping rows
README.md                  # Form L example + sources; Phase 3 status
```

- `namespace linq` file(s) may be split only within same namespace or qualified sub-namespace access; `namespace linq.iter` sibling files see each other's `pub`/`priv` items (probe: `lazy_terms.blood` uses `Lazy`/`VecIter` from `lazy_core.blood`; compiled). `priv fn` в `src/lib.blood` (`key_better_min`/`key_better_max`) **не виден** из `linq.iter` (ошибка `unbound_name ... is priv in src/lib.blood: visible only in its own file or same-namespace sibling files` — probe `/tmp/opencode/l3ns2`); lazy-терминалы дублируют 2 крошечных private-хелпера (`lazy_key_better_min`/`lazy_key_better_max`, `lazy_terms.blood:173-193`) либо planner переносит lazy-терминалы в `namespace linq` (не рекомендуется: `linq.iter` self-contained). [VERIFIED: /tmp/opencode/l3ns2 check; /tmp/opencode/linq3probe/src/lazy_terms.blood:173-193]
- `linq.iter` обращается к root-именам только квалифицированно: `linq.Pred`, `linq.MapFn`, `linq.FilterMapper`, `linq.Num`, `linq.Error`, `linq.Lazy` (если тип в root). Проверено в probe. [VERIFIED: /tmp/opencode/linq3probe/src/lazy_core.blood:51,92,135; lazy_terms.blood:56,246,256]
- Consumer-код пишет `linq.iter.from(...).where(...)`, типы — `linq.iter.Lazy<I,T>`, policy impl — `impl linq.Pred<u64> for MyPred`; проверено `namespace consumer` тестами (`lazy_consumer_tests.blood`). [VERIFIED: /tmp/opencode/linq3probe/src/lazy_consumer_tests.blood]

### Pattern 1: `Lazy<I,T>` newtype + `from` + `std.Iter` impl

**What:** concrete generic wrapper, `move self` chain methods defined as inherent generic associated functions; no blanket impl/extension trait (`blanket_impl` refused in 0.0.23).

```blood
namespace linq.iter

pub struct Lazy<I, T> {
    priv inner: I
}

impl<I: std.Iter<T>, T> std.Iter<T> for Lazy<I, T> {
    fn next(mut s: Lazy<I, T>) -> Option<T> {
        std.Iter.next(mut s.inner)
    }
}

pub fn from<I: std.Iter<T>, T>(move it: I) -> Lazy<I, T> {
    Lazy { inner: it }
}
```
Source: `/tmp/opencode/linq3probe/src/lazy_core.blood:8-21` [VERIFIED]. `Lazy` implements `std.Iter<T>`, поэтому `for x in move it` работает на concrete `Lazy<...>`; `Vec.extend(move lazy)` работает. `for x in lazy` над generic `I`/generic `Lazy` внутри своей generic-функции не используется — `for` по generic `I: std.Iter<T>` даёт `unsupported trait_call`; в терминалах — `while std.Iter.next(mut it) is .Some(x)` или `out.extend(move s)` (проверено). [VERIFIED: /tmp/opencode/linq3probe/src/lazy_terms.blood:48-53; FEATURES/PITFALLS]

### Pattern 2: streaming fn-pointer adapters (deferred, zero-alloc)

Verified shapes (все — generic structs с `priv inner: I` + callback field, `impl std.Iter`):
- `WhereIt<I,T> { inner: I, keep: fn(T) -> bool }` — `where`, `lazy_core.blood:28-68`.
- `SelectIt<I,T,U> { inner: I, f: fn(move T) -> U }` — `select`, `lazy_core.blood:73-105`.
- `FilterMapIt<I,T,U> { inner: I, f: fn(move T) -> Option<U> }` — `filter_map`, `lazy_core.blood:110-154`.
- `TakeIt<I,T> { inner: I, left: u64 }`; `SkipIt<I,T> { inner: I, left: u64 }`; `TakeWhileIt<I,T> { inner, keep, done }`; `SkipWhileIt<I,T> { inner, keep, skipping }`; `ChainIt<I,J,T> { first, second, first_done }`; `ZipIt<I,J,T,U> { first, second, done }`; `IndexIt<I,T> { inner, at }`; `FuseIt<I,T> { inner, done }` — `lazy_core.blood:204-481`.

```blood
impl<I: std.Iter<T>, T> std.Iter<T> for WhereIt<I, T> {
    fn next(mut s: WhereIt<I, T>) -> Option<T> {
        loop {
            let x = std.Iter.next(mut s.inner)?
            let f = s.keep
            if f(x) {
                break .Some(x)
            }
        }
    }
}

pub fn Lazy.where<I: std.Iter<T>, T>(move s: Lazy<I, T>, keep: fn(T) -> bool) -> Lazy<WhereIt<I, T>, T> {
    Lazy { inner: WhereIt { inner: s.inner, keep: keep } }
}
```
Source: `/tmp/opencode/linq3probe/src/lazy_core.blood:33-68` [VERIFIED].

```blood
impl<I: std.Iter<T>, T, U> std.Iter<U> for SelectIt<I, T, U> {
    fn next(mut s: SelectIt<I, T, U>) -> Option<U> {
        let x = std.Iter.next(mut s.inner)?
        let f = s.f
        .Some(f(move x))
    }
}
pub fn Lazy.select<I: std.Iter<T>, T, U>(move s: Lazy<I, T>, f: fn(move T) -> U) -> Lazy<SelectIt<I, T, U>, U> {
    Lazy { inner: SelectIt { inner: s.inner, f: f } }
}
```
Source: `/tmp/opencode/linq3probe/src/lazy_core.blood:78-105` [VERIFIED].

**Callback conventions (probe-verified):**
- `where`/`take_while`/`skip_while`/`order_by`/`group_by`/`distinct_by` keys: `fn(T) -> bool` / `fn(T) -> K` — read-borrow; closure literal `{ x => x > 2 }` / `{ x => x.score }` coerces; named read-borrow function works; **capturing** closure отклоняется диагностикой `unsupported closure: a closure or function can be stored or returned only as a fn(T) -> R, and only if it captures nothing...` (probe `/tmp/opencode/l3diag`).
- `select`: `fn(move T) -> U` — closure literal must write `{ move x => ... }`; `{ x => ... }` → `convention_mismatch: closure parameter 1 expects move, but is view; write { move x => ... }`; named function must be declared `pub fn f(move x: T) -> U` (read-param named fn даёт `convention_mismatch`). `fn(T) -> U` (без `move`) как поле/параметр адаптера не компилируется generically: `view_escapes` на `.Some(f(x))` (probe `/tmp/opencode/l3min`). [VERIFIED: /tmp/opencode/l3min/l3min3]
- `filter_map`: `fn(move T) -> Option<U>` — closure `{ move x => if ... { .Some(...) } else { .None } }`; named move fn; loops until `.Some` or source end. [VERIFIED: /tmp/opencode/linq3probe/src/lazy_core.blood:110-154]
- `let f = s.f; f(x)` — вызов поля-`fn` через локальную привязку; `s.f(x)` парсится как method call и падает (правило Phase 1/ARCHITECTURE Pattern 3). [VERIFIED: lazy_core.blood:36,80; PITFALLS]

### Pattern 3: policy traits + `_with` adapters (no overloading)

Blood не поддерживает overloading, а `fn`-типы нельзя `impl`-ить trait; поэтому:
- **traits** (public, `namespace linq`, `src/lazy_traits.blood:7-21`):

```blood
pub trait Pred<T> {
    fn check(p: Self, x: T) -> bool from {}
}
pub trait MapFn<T, U> {
    fn apply(m: Self, x: T) -> U from {}
}
pub trait FilterMapper<T, U> {
    fn apply(m: Self, x: T) -> Option<U> from {}
}
```
- **adapters** `WhereP<I,P,T>`, `MapP<I,P,T,U>`, `FilterMapP<I,P,T,U>`, `TakeWhileP`, `SkipWhileP` — `lazy_core.blood:46-68,87-105,130-154,282-317,345-374`.
- **method names:** base canonical op = fn-pointer form (`where`, `select`, `filter_map`, `take_while`, `skip_while`, `order_by`, `group_by`, `distinct_by`); policy form = same base + `_with`:

```blood
pub fn Lazy.where_with<I: std.Iter<T>, P: linq.Pred<T>, T>(move s: Lazy<I, T>, move p: P) -> Lazy<WhereP<I, P, T>, T> { ... }
pub fn Lazy.select_with<I: std.Iter<T>, P: linq.MapFn<T, U>, T, U>(move s: Lazy<I, T>, move p: P) -> Lazy<MapP<I, P, T, U>, U> { ... }
pub fn Lazy.filter_map_with<I: std.Iter<T>, P: linq.FilterMapper<T, U>, T, U>(move s: Lazy<I, T>, move p: P) -> Lazy<FilterMapP<I, P, T, U>, U> { ... }
```
Source: `/tmp/opencode/linq3probe/src/lazy_core.blood:68,105,154` [VERIFIED]. `_with` также для `take_while_with`, `skip_while_with`, `order_by_with`, `group_by_with`, `distinct_by_with` (все скомпилировались; `blood lint` с `lexicon: true` не жалуется). Рекомендация `_with` — дизайн-выбор `[ASSUMED]` (см. Assumptions Log A1; альтернативы `_p`, `_policy`, policy-only).

**Stateful/non-Copy policy:** `P` перемещается в адаптер (`move p`), в `next` вызывается `Pred.check(s.p, x)` / `MapFn.apply(s.p, x)` — `p: Self` читается по read-borrow, поэтому non-Copy state (например `struct LazyKeepBelow { limit: u64, bounds: Vec<u64> }` / `LazyAddAny { offsets: Vec<u64> }`) работает и переиспользуется на каждом элементе; проверено тестом `lazy policies copy and non copy` (`lazy_tests.blood:198-212`). Copy-policy фикстуры (`@derive(Copy, Show)` `LazyGt`, `LazyAddN`, `LazyHalfEven`, `LazyModKey`, `LazyBelow`) — без аллокаций в budget-wrapper. [VERIFIED: /tmp/opencode/linq3probe/src/lazy_tests.blood:198-212, 54-92; lazy_budget_tests.blood:74-87]

**Policy examples (test fixtures; docs should show equivalents):**
```blood
@derive(Copy, Show)
pub struct LazyGt { pub n: u64 }

impl Pred<u64> for LazyGt {
    fn check(p: LazyGt, x: u64) -> bool { x > p.n }
}

@derive(Copy, Show)
pub struct LazyHalfEven { pub add: u64 }

impl FilterMapper<u64, u64> for LazyHalfEven {
    fn apply(m: LazyHalfEven, x: u64) -> Option<u64> {
        if x % 2 == 0 { .Some(x / 2 + m.add) } else { .None }
    }
}
```
Source: `/tmp/opencode/linq3probe/src/lazy_tests.blood:7-52` [VERIFIED]. Consumer namespace form: `impl linq.Pred<u64> for CEven { ... }` + `.where_with(CEven { ... })` + `linq.iter.Lazy<std.Range, u64>` type annotation — `lazy_consumer_tests.blood` [VERIFIED].

### Pattern 4: `select_many` streaming (`fn(move T) -> J`, `J: std.Iter<U>`)

**What:** per-element inner iterator of a single concrete type `J`; adapter stores `cur: Option<J>` and yields inner items before pulling the next outer item. Move-out/reassign pattern avoids `mut_place_empty`:

```blood
pub struct SelectManyIt<I, J, T, U> {
    priv inner: I,
    priv f: fn(move T) -> J,
    priv cur: Option<J>
}

impl<I: std.Iter<T>, J: std.Iter<U>, T, U> std.Iter<U> for SelectManyIt<I, J, T, U> {
    fn next(mut s: SelectManyIt<I, J, T, U>) -> Option<U> {
        loop {
            let cur_opt = move s.cur
            s.cur = .None
            match move cur_opt {
                .Some(cur_it) => {
                    let r = std.Iter.next(mut cur_it)
                    match move r {
                        .Some(v) => { s.cur = .Some(cur_it); break .Some(v) }
                        .None => {}
                    }
                }
                .None => {
                    match std.Iter.next(mut s.inner) {
                        .Some(x) => { let f = s.f; let j = f(move x); s.cur = .Some(j) }
                        .None => { break .None }
                    }
                }
            }
        }
    }
}

pub fn Lazy.select_many<I: std.Iter<T>, J: std.Iter<U>, T, U>(move s: Lazy<I, T>, f: fn(move T) -> J) -> Lazy<SelectManyIt<I, J, T, U>, U> {
    Lazy { inner: SelectManyIt { inner: s.inner, f: f, cur: .None } }
}
```
Source: `/tmp/opencode/linq3probe/src/lazy_core.blood:159-201` [VERIFIED]. Usage: `.select_many({ move n => 0..n })` (`J = std.Range`, zero-alloc budget passes); flatten `Vec<Vec<U>>` via `.select_many({ move row => linq.iter.from_vec(move row) })` or named fn item `.select_many(linq.iter.from_vec)` (verified in temporary probe test); test `lazy select_many streaming` (`lazy_tests.blood:214-225`). **Constraint:** `J` — один конкретный тип iterator на весь pipeline; `Vec<U>` напрямую не принимается (нет `impl std.Iter for Vec`, orphan); callback обязан быть capture-free (`fn` pointer). **Rejected alternative:** `fn(move T) -> Vec<U>` требовал бы `U: Storable` (drain `Vec` через reverse+`try_pop`), аллоцировал бы внутренние `Vec` от callback и не давал бы zero-alloc Range-expansion; поэтому iterator-callback — recommended design (`[ASSUMED]` A5). [VERIFIED: probe; /tmp/opencode/linq3probe/src/lazy_budget_tests.blood:61-72]

### Pattern 5: buffering adapters — deferred vs eager-buffered

**Deferred (drain on first `next`; `T: std.Storable`):**
- `ChunkIt<I,T> { inner, cur: Vec<T>, size, done }` — `chunk(size)` yields `Vec<T>` chunks; `size == 0` → `.None` без вытягивания source; partial trailing chunk; `std.mem.take(mut s.cur)` (требует `T: Storable`; `move s.cur` без `mem.take` падает `view_escapes`). `lazy_core.blood:489-523` [VERIFIED: y4b vs y4c probe].
- `DistinctIt<I,T> { inner, out: Vec<T>, loaded: bool }` — on first `next`: `Map<T, ()>` seen (contains/insert, zero-clone), `into_entries()` → keys → `out.reverse()`; `next` = `s.out.try_pop()`. First-occurrence order; no `Clone`; NaN limitation inherited from `std.Map` (repeated NaN keys insert separately). `lazy_core.blood:525-568` [VERIFIED].
- `ReverseIt<I,T> { inner, out, loaded }` — on first `next`: drain source in original order into `out`; `try_pop` yields reversed order (no extra reverse needed: stored `[0,1,2,3]` pops `3,2,1,0`); `lazy_core.blood:570-602` [VERIFIED: fixed double-reverse bug in probe; test `lazy group_by and reverse` passes].
- All three states move-out safe? They only mutate fields (`s.out = ...`, `s.loaded = true`) and call `try_pop`; no partial moves; no closure inside `next`. `ChunkIt` uses `std.mem.take(mut s.cur)`.

**Eager-buffered at call (`order_by`, `order_by_with`, `group_by`, `group_by_with`, `distinct_by`, `distinct_by_with`) — probe-forced by `fn(T) -> K`:**
- Причина: `fn(T) -> K` как **поле** внутри `impl std.Iter::next` для generic `K` падает `view_escapes` (результат `f(x)` считается заимствующим `x`; даже `K: std.Storable`/`K: Copy` не помогают — probe `/tmp/opencode/l3var-f`, `f2`, `f3`, `f4`); передача `s.key` в free helper как closure-параметр даёт `type_mismatch`/`view_escapes` (`y5`/`y7`). Вариант с policy `MapFn` (`from {}`) в `next` работает (probe `y3`), но ergonomics `.order_by({ x => x.score })` без policy structs невозможна; поэтому основной fn-форма буферизует **сразу при вызове** (free fn body, где `key: fn(T) -> K` вызывается напрямую — probe `y1`/`y2` компилируются), а `_with` policy-форма использует тот же eager-buffer для единообразия.
- `order_by<I: std.Iter<T>, T: std.Storable, K: std.Ord>(move s, key: fn(T) -> K) -> Lazy<VecIter<T>, T>`:
  ```blood
  priv fn sort_keyed_pairs<T, K: std.Ord>(mut xs: Vec<(T, K)>) {
      xs.sort_by { a, b => std.Ord.cmp(a.1, b.1) }
  }
  pub fn Lazy.order_by<I: std.Iter<T>, T: std.Storable, K: std.Ord>(move s: Lazy<I, T>, key: fn(T) -> K) -> Lazy<VecIter<T>, T> {
      let keyed: Vec<(T, K)> = []
      loop {
          match std.Iter.next(mut s.inner) {
              .Some(x) => { let k = key(x); keyed.push((x, k)) }
              .None => { break }
          }
      }
      sort_keyed_pairs(mut keyed)
      let out: Vec<T> = []
      for pair in move keyed { let (x, _k) = pair; out.push(x) }
      out.reverse()
      Lazy { inner: VecIter { v: out } }
  }
  ```
  Source: `/tmp/opencode/linq3probe/src/lazy_core.blood:604-653` [VERIFIED]. Stable (`Vec.sort_by` stable; ties keep encounter order — test `lazy order_by stable and policy`); NaN follows `std.Ord` (last ascending, same as eager `order_by` — `docs/contract.md:170-174`). `order_by_with<P: linq.MapFn<T,K>>` uses `let k = linq.MapFn.apply(p, x)` and same sort helper (`p2`/`y3` verified).
- `group_by<I: std.Iter<T>, T: Storable, K: Eq + Hash + Storable>(move s, key: fn(T) -> K) -> Lazy<VecIter<(K, Vec<T>)>, (K, Vec<T>)>`: drains into `Map<K, Vec<T>>` via `push_entry(k, x)`, `into_entries()` → `Vec<(K, Vec<T>)>` → reverse → `VecIter`. Keys first-appearance order, buckets encounter order (same as eager `group_by`); item type `(K, Vec<T>)`; extra `K: Storable` needed for `VecIter<(K, Vec<T>)>`; `group_by_with<P: MapFn<T,K>>` same. `lazy_core.blood:655-688` [VERIFIED].
- `distinct_by<I, T: Storable, K: Eq + Hash>(move s, key: fn(T) -> K) -> Lazy<VecIter<T>, T>`: `Map<K, T>` seen (contains/insert; key computed first; no `T: Clone`), values via `into_entries()` in insertion order → reverse → `VecIter`; `distinct_by_with<P: MapFn<T,K>>` same. `lazy_core.blood:690-736` [VERIFIED]. `distinct_by` test uses `{ x => x % 2 }`; `_with` uses `LazyModKey`.
- **Semantics contract для docs:** `order_by`/`group_by`/`distinct_by` (+ `_with`) **вытягивают source и буферизуют немедленно при вызове метода**; `chunk`/`distinct`/`reverse` буферизуют при первом `next`; streaming adapters не аллоцируют и не вытягивают ничего до terminal/`for`. Все buffering adapters требуют `std.Storable` там, где указано (см. Pitfalls 4/7). `then_by`/`order_by_descending` в Phase 3 не реализуются: LAZY-05/D-04 называют только `order_by`; multi-key сортировка — tuple/struct key selector (`order_by({ p => (p.0, p.1) })`, проверено `consumer tuple order key`), т.к. tuple implements `std.Ord`. [VERIFIED: lazy_consumer_tests.blood; D-04 text]

### Pattern 6: sources / converters (`VecIter`, `OptionIter`, owned text)

```blood
pub struct VecIter<T> { priv v: Vec<T> }

impl<T: std.Storable> std.Iter<T> for VecIter<T> {
    fn next(mut s: VecIter<T>) -> Option<T> {
        s.v.try_pop()
    }
}

pub fn from_vec<T: std.Storable>(move v: Vec<T>) -> Lazy<VecIter<T>, T> {
    let xs = move v
    xs.reverse()
    Lazy { inner: VecIter { v: xs } }
}
```
Source: `/tmp/opencode/linq3probe/src/lazy_core.blood:743-759` [VERIFIED]. Конструктор хранит `Vec` уже перевёрнутым, чтобы `try_pop()` (pop с конца) выдавал исходный порядок; стоимость — O(n) in-place reverse, 0 clone, 0 extra alloc; bound `T: std.Storable` (без него `try_pop`/`pop`/`remove(data)` в impl дают `view_escapes`, probed `g`, `h`, `w1`, `w2`; `VecDeque.pop_front` и `buf.pop` — тоже, probed `dq`, `b1`, `b2`). [VERIFIED: probes; `std.Vec.try_pop` std.sig:6961]

| Converter | Signature (verified) | Ownership / bounds / order |
|---|---|---|
| `from_vec` | `pub fn from_vec<T: std.Storable>(move v: Vec<T>) -> Lazy<VecIter<T>, T>` | moves Vec, no clone; reverses in place; original order |
| `from_slice` | `pub fn from_slice<T: std.Clone + std.Storable>(xs: [T]) -> Lazy<VecIter<T>, T>` | clones each element (`T: Clone`), source slice stays readable; `Storable` required by `VecIter` (D-06 says `T: Clone`; probe adds `+ Storable`) |
| `from_map` | `pub fn from_map<K: std.Storable, V: std.Storable>(move m: Map<K, V>) -> Lazy<VecIter<(K, V)>, (K, V)>` | consumes Map via `into_entries()` (no clone); insertion order preserved; no Eq/Hash bounds needed (only Storable on tuple parts) |
| `from_set` | `pub fn from_set<T: std.Clone + std.Storable>(move s: Set<T>) -> Lazy<VecIter<T>, T>` | consumes Set; `Set.items()` clones (`Clone`); Set order; `Storable` |
| `from_option` | `pub fn from_option<T: std.Storable>(move o: Option<T>) -> Lazy<OptionIter<T>, T>` | moves `Some` payload; 0/1; `OptionIter.next` = `std.Option.take(mut s.o)` (requires Storable) |
| `from_str` | `pub fn from_str(s: str) -> Lazy<VecIter<std.text.Char>, std.text.Char>` | **owns** copied scalars (`Vec<Char>` via concrete `for c in s.chars()`); UTF-8 scalar order; `str` reusable; `Char` Storable |
| `from_chars` | `pub fn from_chars(chars: std.text.Chars) -> Lazy<VecIter<std.text.Char>, std.text.Char>` | own copy of a `Chars` value; concrete `for` inside converter; makes `Chars` usable with all terminals/adapters |
| `from_char_indices` | `pub fn from_char_indices(ci: std.text.CharIndices) -> Lazy<VecIter<(u64, std.text.Char)>, (u64, std.text.Char)>` | own copy of `(byte_offset, char)` pairs; concrete `for` inside |

Sources/implementation: `/tmp/opencode/linq3probe/src/lazy_core.blood:743-836`; tests `lazy converters vec slice map set option str` (`lazy_tests.blood:144-179`) и `lazy sources std iterators` (`125-142`) [VERIFIED]. `Chars` limitation probe: `/tmp/opencode/l3chars` — `from("ab".chars()).to_vec()` / `.count()` fail `cannot_mutate_immutable_borrow: this writes through a read borrow`; `for c in from("ab".chars())`, `from("ab".chars()).where(...)` + `for`, direct `out.extend(move from("ab".chars()))` работают; `from_str_owned`/`from_chars`/`from_char_indices` + generic terminals работают. [VERIFIED]

### Pattern 7: terminals without generic trait methods

Все терминалы — generic free functions (`pub fn Lazy.<op><I: std.Iter<T>, T>(move s: Lazy<I, T>, ...)`) в `namespace linq.iter`; `move s` перемещается в локальный `let it = move s`, затем generic-цикл `while std.Iter.next(mut it) is .Some(x) { ... }` (generic `for` не работает — `unsupported trait_call`; `Vec.extend(move s)` работает и использован в `to_vec`). Inline closures — параметры типа `T -> bool` / `T -> K` (read-borrow) или `(move T) -> U` / `(move T) -> Option<U>`; **захват локальных разрешён** (Blood inline closure) и проверен на `count_where`, `aggregate`, `each`, `any_where`, `all_where`, `to_map`.

- `aggregate`: `pub fn Lazy.aggregate<I: std.Iter<T>, T, A>(move s: Lazy<I, T>, move init: A, f: (move A, move T) -> A fails E) -> A fails E` (`lazy_terms.blood:7-15`); `let acc = move init; while ... { acc = f(acc, x)? }` — infallible closures unify без `fails`-row; fallible `LazyBang` propagation и short-circuit проверены (probe temp test; output `seen [0,1]`). **`fold`-алиас не добавляется** (PKG-03/Phase 1 D-13: no `fold`/`reduce` aliases) — `aggregate` единственное каноническое имя `[ASSUMED]` A6.
- `each`: `pub fn Lazy.each<I: std.Iter<T>, T>(move s: Lazy<I, T>, f: (move T) -> () fails E) fails E` (`lazy_terms.blood:40-46`); capturing `seen.push(x)` работает; fallible variant works (same probe).
- `count` / `count_where`: loops; `u64`; empty 0 (`lazy_terms.blood:17-38`).
- `to_vec`: `let out: Vec<T> = []; out.extend(move s); out` (`lazy_terms.blood:48-54`); verify: `Vec.extend` accepts generic `Lazy<I,T>` (works for `Chars`? нет — generic terminal над `Lazy<Chars>` fails at call before body; см. Pitfall 5).
- `to_map`: `fails { linq.Error }`, key borrow `T -> K`, val `(move T) -> V`; `let k = key(x); if out.contains(k) { fail linq.Error.DuplicateKey } out.insert(k, val(x))` (`lazy_terms.blood:56-68`); duplicate check before value selector (D-14 parity; test duplicate error).
- `to_set`: `Set` insert loop (`lazy_terms.blood:70-78`).
- `any`: match one `std.Iter.next` → `true`/`false`; `any_where`/`all_where` loops with early `return true/false` (short-circuit verified capturing call counters: 3 calls each in test `lazy any any_where all_where short circuit`); empty `any=false`, `all_where=true`.
- `find`/`find_map`/`position`: loops; `Option<T>`/`Option<u64>`; `find_map` skips `.None`, consumes `T`; empty `None`.
- `min`/`max`: `std.num.min/max` fold (`lazy_terms.blood:147-171`), Option none empty; NaN loses to ordered (test `min nan`).
- `min_by`/`max_by`: inline `key: T -> K` (borrow); `lazy_key_better_min/max` duplicate priv helpers (`std.Ord.unordered` + `cmp`, ties first, NaN loses); empty none (`lazy_terms.blood:173-244`).
- `sum`: `T: linq.Num`; `linq.Num.zero()`; `linq.Num.checked_add(acc, x)?`; `fails { std.Overflow }` (`lazy_terms.blood:246-254`); overflow test `u64.MAX + 1` errs.
- `average`: `f64` accumulation via `linq.Num.to_f64`, count `u64`, empty `fail std.NotFound {}` (`lazy_terms.blood:256-269`).
- `first`/`first_opt`/`first_or_default`: one `std.Iter.next`; empty `fail std.NotFound {}` / `.None` / `T.default()` with `T: std.Default` (`lazy_terms.blood:271-289`).
- `last`/`last_opt`: drain retaining `Option<T>`; `out ?? fail std.NotFound {}` (`291-310`).
- `element_at`/`element_at_opt`: equality counter (no indexing/subtraction), out-of-range `std.NotFound`/`None`, `u64.MAX` safe (`312-337`).
- `collect_result`: `pub fn Lazy.collect_result<I: std.Iter<Result<T, E>>, T, E>(move s: Lazy<I, Result<T, E>>) -> Result<Vec<T>, E>` (`lazy_terms.blood:339-348`); `while ... { let v = item?; out.push(v) } .Ok(out)`; empty → `.Ok([])`; first `.Err` returns immediately; no `T: Clone`.
- Result adapters: `ok_values` (`OkValuesIt<I,T,E>`, yields only `.Ok(v)`, drops `.Err`), `err_values` (`ErrValuesIt`, yields `.Err(e)`, drops `.Ok`), both streaming zero-alloc (no callback/`Storable`); `filter_map({ move r => r.ok() })` also verified (`lazy_terms.blood:350-391`; test `lazy result items ok err collect_result`, `lazy_tests.blood:472-507`). [VERIFIED]

### Pattern 8: one-shot semantics & `fuse`

- `Lazy` и все адаптеры — affine (не `@derive(Copy)`); `move` method receivers. `let it = ...; it.count(); it.count()` → compile error `[access] rejected use_after_move: use of moved value 'it' (moved at ...)` (probe `/tmp/opencode/l3diag`). `for x in it` также **перемещает** `it` → повторное использование `use_after_move` (probe `/tmp/opencode/linq3probe` `oneshot_probe` removed; l3diag `for then terminal`); `for x in move it` — явный move для named local. [VERIFIED]
- `std.Iter.next(mut it)` на `let it` (mutable binding) продвигает курсор; после исчерпания стандартного `Range`/`where`/`take`/`chain`/`zip`/`fuse` возвращает `.None`; повторный `next` на standard source → `.None` (test `lazy one shot cursor`).
- Non-fused пользовательский источник может "ожить" после `.None`: `LazyRevive` yields `Some(0), None, Some(2), None...`; `from(LazyRevive{at:0})` без `fuse` returns `Some(0)`, `None`, `Some(2)`; с `.fuse()` — `Some(0)`, `.None`, `.None` (test `lazy chain zip index fuse`, `lazy_tests.blood:244-280`). Документировать: built-in adapters не добавляют fuse-флаг (кроме `FuseIt`); для non-fused источников использовать `.fuse()` или `take_while`-подобные; `std.Iter` контракт не гарантирует fused.
- `for x in lazy` работает на concrete `Lazy<...>` (test `lazy for over chained pipeline`, `lazy_tests.blood:525-531`); `Lazy` impl делегирует `std.Iter.next(mut s.inner)`.
- No caching/reset/re-enumeration (D-07/FUT-05 deferred); docs contract must state "single-pass cursor; materialize `to_vec()` to re-iterate".

### Pattern 9: zero-allocation proof (`@budget`), dev + release

`@budget(max_heap_allocs: 0)` ставится на `priv fn` test wrapper; тест вызывает wrappers и проверяет результат. Проверено 6 wrappers в `/tmp/opencode/linq3probe/src/lazy_budget_tests.blood:3-96` [VERIFIED]; все проходят `blood test` и `blood test --release`; отчёт probe: `97/97` в обоих режимах, `blood lint` `0 findings`.

```blood
@budget(max_heap_allocs: 0)
priv fn lazy_budget_where_select(n: u64) -> u64 {
    let it = linq.iter.from(0..n)
        .where({ x => x % 2 == 0 })
        .select({ move x => x * 3 })
        .skip(1)
        .take(10)
        .take_while({ x => x < 1000 })
        .skip_while({ x => x < 10 })
    let total: u64 = 0
    let it2 = move it
    while std.Iter.next(mut it2) is .Some(x) { total += x }
    total
}
```
Coverage wrappers: `lazy_budget_where_select` (where/select/skip/take/take_while/skip_while), `lazy_budget_filter_map` (filter_map/take), `lazy_budget_index_fuse` (where/index/fuse/take), `lazy_budget_chain_zip` (take/skip/chain/zip), `lazy_budget_select_many` (select_many Range/take), `lazy_budget_policies` (where_with/select_with/filter_map_with/take). Buffering measurement pattern (verified in probe temp test; `std.perf.heap_allocs()`): `let before = std.perf.heap_allocs(); let out = linq.iter.from(0..100).reverse().to_vec(); let after = std.perf.heap_allocs(); assert after > before` — documented as buffering-allocates test (не `@budget:0`). [VERIFIED: lazy_budget_tests.blood; temp probe test]

### Pattern 10: policy helper docs/examples & consumer usage

```blood
// consumer namespace (qualified traits/types)
impl linq.Pred<u64> for CEven {
    fn check(p: CEven, x: u64) -> bool { x % 2 == 0 }
}
let out = linq.iter.from(0..8)
    .where_with(CEven { pad: 0u64 })
    .filter_map_with(CAbsorb { values: [1u64] })
    .to_vec()
let typed: linq.iter.Lazy<std.Range, u64> = linq.iter.from(0..3)
```
Source: `/tmp/opencode/linq3probe/src/lazy_consumer_tests.blood` [VERIFIED]. Docs (D-02) должны показать 3 policy примера: `Pred` (`Gt`/`IsEven`), `MapFn` (`AddN`/`Key`), `FilterMapper` (`HalfEven`), с `@derive(Copy)` где возможно, и объяснить read-borrow `p: Self` + `from {}`.

### Anti-Patterns to Avoid

- **Хранить closures в адаптере:** `struct M<I,F> { inner: I, f: F }` — `unsupported:closure`; только `fn` pointers или policy structs.
- **`fn(T) -> U` в generic adapter:** `view_escapes`; только `fn(move T) -> U` (с `f(move x)`), `fn(T)->bool`, `fn(T)->K` только в eager-вызове.
- **`impl std.Iter::next` с inline closure (`sort_by { ... }`):** 0.0.23 даёт `unsupported closure` внутри impl-метода; выносить работу в free `priv fn` helper (`sort_keyed_pairs`) или eager-buffer в free fn (probe `w3`/`y1`).
- **`move s.field` затем использование s без восстановления:** `mut_place_empty`; паттерн `let cur = move s.field; s.field = ...; match move cur` (SelectManyIt/OptionIter).
- **Полагаться на `Chars`/`CharIndices` внутри generic terminal:** `cannot_mutate_immutable_borrow`; владеть `Vec<Char>` (`from_str`) / `from_chars` / `from_char_indices`.
- **`let mut` / `;` / `as` / `|x|` / `match` на `fails`:** `old_syntax`/`syntax_error`/`unhandled_failure`; `let` уже mutable; `try expr` — `Result`.
- **`all()` без предиката / `fold`-алиас / `concat` lazy-алиас / `map`/`filter`:** запрещены naming contract; `any`/`any_where`/`all_where`, `aggregate`, `chain`.
- **`@budget` на публичной/горячей функции:** только private test wrapper (иначе отключает inlining и ловит лишние аллокации).
- **Копировать адаптеры (`@derive(Copy)`):** нарушает one-shot (курсоры можно дублировать); вместо этого `"affine"` список в `blood-lint.json`.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Lazy iteration protocol | Custom trait / iterator duck-typing | `std.Iter<T>` (`fn next(mut s: Self) -> Option<T>`) | Единственный протокол, интегрированный с `for`/`Vec.extend`; `std.sig:1893-1894`. |
| Generic `next` state machines | Generators/`yield`/`dyn` boxes | Конкретные generic structs с `impl std.Iter<T>` | `yield`/`dyn` отсутствуют; structs мономорфизируются, 0 heap alloc. |
| Pointer-based iterators over `[T]`/`str` slices | `struct { xs: [T], at }` | `VecIter` owning (copy once) или `Chars` напрямую | View/slice holder нельзя мутировать (`LenderKilled`/`cannot_mutate_immutable_borrow`); `Chars` не проходит generic fn. |
| Generic container drain | `Vec.pop`/`remove`/`VecDeque.pop_front` over generic `T` | `T: std.Storable` + `Vec.reverse()` + `try_pop()`; `std.mem.take` для Vec-поля; `std.Option.take` | Generic extraction без Storable → `view_escapes` (probe `w1/w2/dq/b1/b2`); `try_pop` — `std.sig:6961`. |
| Dedup/grouping maps | Custom hash table | `std.Map` (`contains`/`insert`/`push_entry`/`into_entries`), `std.Set` | Insertion order until remove; zero-clone recovery of keys/values; same as Phase 2. |
| Sorting/ordering | Hand-rolled quicksort / comparator | `Vec.sort_by` + `std.Ord.cmp` | Stable sort; NaN/ties contract matches eager `order_by` (`docs/contract.md:170-174`). |
| Storable/discard/marker impls | Manual `impl std.Storable`/`Discard`/`Clone` | Structural markers: `@derive(Copy)` for values; `T: std.Storable` bounds | 0.0.23 refuses explicit impls (`unsupported_type`) for structural marker traits (`language.md`). |
| Capturing/stateful callbacks storage | `Box`/closure fields/`dyn Fn` | Capture-free `fn` pointers; policy structs implementing `linq.Pred`/`MapFn`/`FilterMapper` | Language forbids stored captures/effects/`dyn`; policy `from {}` promises owned result. |
| Alloc measurement | Timing hacks/ad-hoc counters | `@budget(max_heap_allocs: 0)` wrapper; `std.perf.heap_allocs()` deltas | Standard perf hooks; budget enforced runtime in test; dev+release. |
| Result-error flow | Panics/sentinels/exceptions | `Result<T,E>` items + `collect_result`/`ok_values`/`err_values`; `fails std.NotFound/Overflow`; `linq.Error.DuplicateKey` | Typed failure rows; `std.Iter::next` has no fails channel. |
| Text scalar decoding | Byte indexing / manual UTF-8 decoder | `s.chars()` / `s.char_indices()` via concrete loop; `std.text.from_scalar` in tests | `str` is UTF-8 bytes; boundary traps; `Chars`/`CharIndices` handle decoding; owned conversion avoids generic view-holder limit. |
| Comparator/predicate obfuscation | String/enum mini-languages | `fn` pointer or policy struct; inline closure for terminals | Type-checked, zero-alloc, no parsing. |

**Key insight:** в 0.0.23 lazy-ядро — это не "перенос C# `IEnumerable`", а набор stack-only generic structs над `std.Iter<T>` с явными границами: capture-free `fn` для deferred adapters, policy structs для stateful/generic, eager-buffer для key-selector buffering adapters, `T: Storable` для владеющих буферов и typed `Result`/`fails` на терминалах.

## Common Pitfalls

### Pitfall 1: Policy overloads без overloading → два имени на операцию
**What goes wrong:** попытка сделать `.where({ x => x > k })` и `.where(IsEven {})` одним методом невозможна: Blood не перегружает методы, а `fn`-типы нельзя `impl`-ить trait (`impl target cannot be a function type`, Phase 1/2 research). Если сделать `where<P: Pred<T>>` policy-only, нельзя передать `fn(T)->bool`/closure literal; если сделать `where(keep: fn(T)->bool)` и пытаться передать policy struct — `type_mismatch`.
**Why:** 0.0.23 не имеет overloads, Fn-trait, trait impl для function types.
**How to avoid:** каноническое имя — fn-форма (`where`, `select`, `filter_map`, `take_while`, `skip_while`, `order_by`, `group_by`, `distinct_by`); policy-форма — `_with` (`where_with`, `select_with`, `filter_map_with`, `take_while_with`, `skip_while_with`, `order_by_with`, `group_by_with`, `distinct_by_with`). Документировать обе в `docs/operators.md` и examples; `blood lint` с `lexicon: true` принимает `_with` (0 findings). `_with` — `[ASSUMED]` A1; альтернативы `_p`/`_policy`/policy-only — обсудить с planner до фиксации имён.
**Warning signs:** `type_mismatch` на аргументе; `duplicate_definition` при попытке объявить два `Lazy.where`; `blood lint` naming advice на суффикс.

### Pitfall 2: `fn(T) -> U` vs `fn(move T) -> U` и конвенции вызова
**What goes wrong:** `SelectFn<I,T,U> { f: fn(T) -> U }` с `f(x)` → `view_escapes: borrowed view ... .Some(f(x))` (probe l3min). Closure literal `{ x => x * 10 }` для `fn(move T) -> U` → `convention_mismatch: closure parameter 1 expects move, but is view; write { move x => ... }`. Named function `pub fn double(x: u64)` даёт `convention_mismatch: takes argument 1 by move, but this argument is view`; нужен `pub fn double(move x: u64)`.
**Why:** результат `fn(T)->U` может заимствовать аргумент; compiler не может доказать owned `U`; `move` в типе `fn`-указателя — часть контракта вызова.
**How to avoid:** predicates/keys — `fn(T) -> bool` / `fn(T) -> K` (read-borrow, closure `{ x => ... }`); owned transforms — `fn(move T) -> U` и `fn(move T) -> Option<U>` (closure `{ move x => ... }`, named fn `move` param); вызывать `let f = s.f; f(move x)`. Tests: `lazy where select filter_map`, `lazy select_many streaming`; диагностика в pitfall.
**Warning signs:** `view_escapes` на `.Some(f(x))`; `convention_mismatch` на closure/named fn.

### Pitfall 3: Generic key selector `fn(T) -> K` нельзя хранить в buffering adapter
**What goes wrong:** `OrderIt { key: fn(T) -> K }` с `keyed.push((x, k))` в `impl std.Iter::next` → `view_escapes: ... s borrows x` (probe `/tmp/opencode/l3var-f`); `K: std.Storable`/`K: std.Copy` не помогают (`f2`/`f3`); передача поля `s.key` в closure-параметр free helper — `type_mismatch`/`view_escapes` (`y5`/`y7`). Policy `MapFn<T,K>` в deferred `next` компилируется (`y3`), но тогда нет ergonomic `{ x => x.score }`.
**Why:** generic `fn(T)->K` read-borrow result considered borrowing `x`; `impl next` возвращает `Option<T>` и borrow checker распространяет `view_escapes`; policy trait method объявляет `from {}` (owned result), поэтому deferred policy работает.
**How to avoid:** `order_by`/`group_by`/`distinct_by` (+ `_with`) вытягивают source и буферизуют **в free fn method body при вызове** (там `key: fn(T)->K` — параметр, не поле; `y1`/`y2` компилируются, стабильный `sort_by` в free helper), возвращают `Lazy<VecIter<...>, ...>`; `T: Storable` (+ `K: Storable` для `group_by`). Deferred `order_by_with` возможен только через `MapFn` (policy), но для единообразия семантики обе формы eager-buffered. Документировать: эти методы аллоцируют сразу при вызове (в отличие от streaming adapters).
**Warning signs:** `view_escapes` в `impl next`; попытка использовать `fn(T)->K` поле у `OrderIt`/`GroupByIt`; `mut_place_empty` при move поля.

### Pitfall 4: Generic extraction из `Vec`/`Option`/`VecDeque`/`buf` требует `T: std.Storable`
**What goes wrong:** `impl<T> std.Iter<T> for VecIter<T> { fn next(...) { s.v.try_pop() } }` → `view_escapes: next borrows param 0`; `s.v.pop()`/`remove`/`VecDeque.pop_front`/`buf.pop` — те же ошибки (probe `g`, `h`, `w1`, `w2`, `dq`, `b1`, `b2`); `match move s.o` без восстановления → `mut_place_empty`; `move s.cur` без `std.mem.take` → `view_escapes` (`y4c` vs `y4b`).
**Why:** без `Storable` compiler не может исключить, что `T` — view/borrow в источник; `next` trait-op не объявляет `from { s }` (и не должен); mutation of a moved-out place prohibited.
**How to avoid:** `T: std.Storable` на `VecIter`/`OptionIter`/buffering adapters/converters; для drain — `Vec.reverse()` + `try_pop()` (порядок: reverse at construction/after buffering), `std.mem.take(mut s.cur)` для целого `Vec`-поля (`ChunkIt`), `std.Option.take(mut s.o)` для `OptionIter`; для `Option<J>`/`Vec`-полей — `let cur = move s.cur; s.cur = .None; match move cur { ... }` (SelectManyIt) и переприсваивание поля на всех путях. Проверено: `g2` (Storable+try_pop), `y4b` (mem.take), `y6` (reverse), `s1` → `Option.take` (нужен Storable), `SelectManyIt` (`lazy_core.blood:165-197`).
**Warning signs:** `view_escapes: next borrows param 0`; `mut_place_empty`; `move s.<field>` без reassign.

### Pitfall 5: `Chars`/`CharIndices` — view `str` holders не проходят generic-терминалы
**What goes wrong:** `linq.iter.from("ab".chars()).to_vec()` / `.count()` / цепочка с terminal → `cannot_mutate_immutable_borrow: this writes through a read borrow` (probe `/tmp/opencode/l3chars`); `from("ab".chars())` компилируется, `for c in ...` (concrete) и `out.extend(move from("ab".chars()))` работают, но любой generic fn с `mut` на `Lazy<Chars>` падает; `where(...)` + `for` (concrete) работает. `from("ab".chars()).where(...).count()` падает.
**Why:** `Chars`/`CharIndices` содержат `view str`; 0.0.23 запрещает мутацию view-holder через generic fn (`cannot_mutate_immutable_borrow`) — то же ограничение, что для slice-holder (`LenderKilled`).
**How to avoid:** `from_str(s: str)` владеет `Vec<std.text.Char>` (`Lazy<VecIter<Char>, Char>`); добавить `from_chars(chars: std.text.Chars)` и `from_char_indices(ci: std.text.CharIndices)` (owning copy через concrete `for`); документировать, что прямой `linq.iter.from(chars)` type-correct только для concrete `for`/`extend`; тесты: `lazy sources std iterators` (concrete for + `from_chars`/`from_char_indices` + Range), `lazy converters` (owned `from_str`). `std.text.Char` remains scalar `u32`; `Char` не generic `Eq`/`Hash` (Phase 1 contract) — не использовать как ключ `Map`/`Set` без конвертации.
**Warning signs:** `cannot_mutate_immutable_borrow` при вызове terminal на `from_str`/`from(chars)`; `trait_impl: no impl of std.Eq for std.text.Char`.

### Pitfall 6: Inline closures внутри `impl std.Iter::next` (`unsupported closure`)
**What goes wrong:** `s.v.sort_by { a, b => std.Ord.cmp(a.1, b.1) }` прямо в `fn next` → `unsupported closure: a closure or function can be stored or returned only as a fn(T) -> R ...` (probe `w3`); при этом тот же `sort_by` в free `priv fn sort_keyed_pairs` компилируется (`w4`, `y1`).
**Why:** 0.0.23 trait-impl body context не принимает inline closures (ограничение lowering); free fn — принимает.
**How to avoid:** держать `impl std.Iter::next` максимально простым (state machine + вызовы free helpers): `collect_distinct`, `collect_reversed`, `sort_keyed_pairs` — free `priv fn`; eager-buffer логика — в free `pub fn Lazy.order_by`/`group_by`/`distinct_by` (не в `impl`). Проверено: `lazy_core.blood:525-546,570-580,604-632`.
**Warning signs:** `unsupported closure` внутри impl-метода; сообщение указывает на `sort_by`/closure в `next`.

### Pitfall 7: One-shot semantics, double-use и non-fused источники
**What goes wrong:** ожидание C#-подобной re-enumeration; попытка вызвать `it.count()` дважды или `for x in it` затем `it.count()` → `use_after_move` (compile-time; probe l3diag); `next()` после `.None` на non-fused пользовательском источнике может вернуть `.Some` (probe `LazyRevive`).
**Why:** `std.Iter::next(mut s: Self)` — value cursor; `for` и terminals принимают/перемещают `it`; `std.Iter` не имеет fused-гарантии.
**How to avoid:** документировать one-shot в `docs/contract.md` и doc-comments; использовать `move it` явно для named local; для повторного прохода — заново построить pipeline или материализовать `to_vec()`; `.fuse()` для non-fused source (sticky `.None`), тест `lazy chain zip index fuse`; не добавлять caching/reset (FUT-05 deferred).
**Warning signs:** `use_after_move` в тестах/примерах; тест, ожидающий одинаковый второй проход; non-fused iterator без `fuse`.

### Pitfall 8: Buffering timing, аллокации и DoS-поверхность
**What goes wrong:** считать `order_by`/`group_by`/`distinct_by` полностью lazy (они буферизуют сразу при вызове) или `chunk`/`distinct`/`reverse` zero-alloc (они аллоцируют на первом `next`); пытаться применить `@budget(max_heap_allocs: 0)` к buffering adapters (провалится); бесконечный источник + `order_by`/`group_by`/`distinct`/`reverse` → бесконечный цикл/память; `group_by`/`distinct`/`to_map`/`to_set` наследуют unseeded `std.Map/Set` HashDoS и NaN-key limitation; `order_by`/`group_by`/`distinct_by` требуют `T: Storable` (+ `K: Storable` в `group_by`) — неожиданный compile error на view-like элементах.
**Why:** `std.Iter` — pull-курсор без size hint; буферизация по определению копит `Vec`/`Map`; callbacks key-selector нельзя хранить deferred для fn-указателя; `std.Map`/`Set` не SipHash.
**How to avoid:** документировать в `docs/contract.md` таблицу «адаптер → timing (call vs first next) → allocations → bounds»; zero-alloc тесты только на streaming chains (`lazy_budget_tests.blood`); buffering мерить `std.perf.heap_allocs()` delta; предупредить о finite inputs и HashDoS/NaN; не добавлять runtime guards (D-12 policy); `chunk(0)` сразу `.None` без вытягивания source; `distinct`/`reverse` deferred, `order_by`/`group_by`/`distinct_by` eager.
**Warning signs:** `@budget` на buffering; memory/latency на large input; doc promises "lazy" без timing; `trait_impl: no impl of std.Storable`.

### Pitfall 9: Policy structs — read-borrow state, не mutating; `from {}`
**What goes wrong:** попытка мутировать состояние policy в `check`/`apply` (`p.count += 1`) — нельзя: `p: Self` read-borrow; `P` non-Copy state всё равно читается по read-borrow на каждом `next` (работает `where_with`/`select_with`/`filter_map_with` с `Vec<u64>` state — проверено), но менять его нельзя; опускание `from {}` в trait method ломает owned-контракт (`view_escapes` на возврате `U`/`K`); попытка `.where(policy)` вместо `.where_with(policy)` — `type_mismatch`.
**Why:** trait method `fn check(p: Self, x: T) -> bool from {}` использует default read-borrow для `p` и `x`; `from {}` — обещание owned result (как `MapFn`/`FilterMapper`).
**How to avoid:** policy structs переносят неизменяемое состояние (порог, веса, offset); мутируемая агрегация — только в terminal inline closure (`each`/`aggregate`/`count_where`); `@derive(Copy)` где поля Copy; non-Copy policy (Vec/str) допустим (move в адаптер, read на каждом шаге); tests `lazy policies copy and non copy`.
**Warning signs:** `cannot_mutate_immutable_borrow` inside policy method; `view_escapes` при возврате из `apply`; `type_mismatch` policy vs fn.

### Pitfall 10: `select_many` — concrete `J`, capture-free callback, state machine
**What goes wrong:** `select_many({ move x => Vec<U> })` не компилируется (`Vec` не `std.Iter`; orphan `impl std.Iter for Vec` невозможен); closure с захватом отклоняется (`unsupported closure`); смешение разных типов inner-итераторов в одной цепочке невозможно (у `SelectManyIt<I,J,T,U>` один `J`); забытый reassign `s.cur` → `mut_place_empty`; повторный вызов `f` после `.None` inner не происходит, но state должен корректно перейти к следующему outer.
**Why:** `std.Iter` — единственный протокол; generic `J` фиксируется в типе адаптера; `Option<J>` move-out требует восстановления поля.
**How to avoid:** callback `fn(move T) -> J` с `J: std.Iter<U>`; для `Vec<U>` — `linq.iter.from_vec(v)` (closure или named fn item); pattern `let cur_opt = move s.cur; s.cur = .None; match move cur_opt { .Some(cur_it) => { ... s.cur = .Some(cur_it); break ... } .None => { pull outer; s.cur = .Some(j) } }`; тесты `lazy select_many streaming` + budget `lazy_budget_select_many`.
**Warning signs:** `trait_impl: no impl of std.Iter for std.Vec<...>` (hint в диагностике); `mut_place_empty`; `unsupported closure`.

### Pitfall 11: Lint, visibility и namespace
**What goes wrong:** `unmarked_copy` на каждом новом adapter/source struct (все держат лишь `Copy`-поля по мнению lint — generic/field fn pointers copy) и на test fixtures; `linq.key_better_min` недоступен из `namespace linq.iter` (`unbound_name ... is priv in src/lib.blood`); `blood lint` с `lexicon: true` может ругаться на неидиоматичные имена; `priv fn Type.method` виден только в своём файле; дубликаты test titles/fixtures (`duplicate_definition`).
**Why:** линтер требует явного решения Copy/affine; `priv` ограничен файлом/namespace; тесты делят один глобальный namespace.
**How to avoid:** добавить все `linq.iter.*` adapter/source structs в `"affine": [...]` в `blood-lint.json` (список из probe — 25 имён; см. `Sources`/probe config); `@derive(Copy)` на copy-only policy/test fixtures; `lazy_key_better_min/max` продублировать private в `lazy_terms.blood` (или перенести терминалы в root namespace); уникальные `test "lazy ..."` заголовки; helper-имена с префиксом `Lazy*`. Проверено: `lazy_consumer_tests.blood` (`impl linq.Pred...`), `blood lint` `ok: 0 lint findings`.
**Warning signs:** `advice lint[unmarked_copy]`; `unbound_name ... is priv`; `duplicate_definition`; `lexicon` advice.

### Pitfall 12: Синтаксис/тест-харнесс 0.0.23
**What goes wrong:** `let mut` → `old_syntax`; `try expr` возвращает `Result`, не значение (`let x = try f()` + `.ok()`/match или `?`); `assert expr is .Some(_c)` → `unsupported_pattern` (нельзя проверять `.Some(_)` в `assert`; используйте `match` или `is .Some(0)`/`is .None`); `for` по generic `I: std.Iter<T>`/generic `Lazy` → `unsupported trait_call`; closures в header `if`/`while`/`for` — в скобках; `match` не обрабатывает `fails` (`unhandled_failure`); `try` на failure set из 2 ошибок (`single` `{ std.NotFound, linq.Error }`) требует `?`/`try {}`/catch, не `try`; `std.test.assert_eq` требует `Eq+Show` (для `Vec<Char>`/f64 NaN не использовать); `blood test -k` exit 2 на zero matches; `@derive(Show)` non-Copy policy fixture без Copy не получает `unmarked_copy` (поля Vec не copy).
**Why:** pre-alpha parser/checker; strict effect/ownership rules; test harness conventions.
**How to avoid:** `let` вместо `let mut`; `while std.Iter.next(mut it) is .Some(x)` вместо generic `for`; `match`/`if ... is .Some(v)` для assert; `try { ... }` или `?` для multi-error; тесты — unique titles, `@derive(Copy)` fixtures; unfiltered `blood test` в gate.
**Warning signs:** `old_syntax`, `unsupported_pattern`, `unsupported trait_call`, `unhandled_failure`, `type_mismatch: try wraps exactly one failure...`.

## Code Examples

Verified patterns (полные тела — в probe `src/lazy_core.blood` / `src/lazy_terms.blood`; примеры скопированы/адаптированы оттуда и из тестов):

### Lazy pipeline, `for`, `Vec.extend` (LAZY-01..03)
```blood
// method chain returns Lazy<...>; terminal consumes the pipeline
let out = linq.iter.from(0..10)
    .where({ x => x % 2 == 0 })
    .select({ move x => x * 10 })
    .take(3)
    .to_vec()
// -> [0, 20, 40]

// concrete Lazy works with for (moves the cursor)
let evens: Vec<u64> = []
for x in linq.iter.from(0..6).where({ x => x % 2 == 0 }) {
    evens.push(x)
}

// Vec.extend also consumes (let is already mutable in 0.0.23)
let buf: Vec<u64> = []
buf.extend(move linq.iter.from(0..3)) // -> [0, 1, 2]
```
Source: `/tmp/opencode/linq3probe/src/lazy_tests.blood:181-196,244-280,525-531` [VERIFIED]. Note: `let` already mutable — не писать `let mut`.

### Policy callbacks (LAZY-04)
```blood
@derive(Copy, Show)
pub struct Gt { pub n: u64 }
impl linq.Pred<u64> for Gt {
    fn check(p: Gt, x: u64) -> bool { x > p.n }
}

@derive(Copy, Show)
pub struct AddN { pub n: u64 }
impl linq.MapFn<u64, u64> for AddN {
    fn apply(m: AddN, x: u64) -> u64 { x + m.n }
}

let out = linq.iter.from(0..10)
    .where_with(Gt { n: 5u64 })
    .select_with(AddN { n: 100u64 })
    .to_vec()
```
Source: `/tmp/opencode/linq3probe/src/lazy_tests.blood:54-105,198-212`; consumer qualified form — `lazy_consumer_tests.blood` [VERIFIED].

### Sources and converters (LAZY-08)
```blood
linq.iter.from(0..4)                       // Range, zero-alloc
linq.iter.from(0..=3)                      // InclusiveRange
linq.iter.from(LazyCountdown { cur: 3 })   // custom I: std.Iter<u64>
linq.iter.from_vec(sorted_u64([1, 2, 3]))  // owning; VecIter; T: Storable
linq.iter.from_slice(words)                // clones; T: Clone + Storable
linq.iter.from_map(move m)                 // (K, V) pairs; K,V: Storable
linq.iter.from_set(move st)                // Set order; T: Clone + Storable
linq.iter.from_option(Option<u64>.Some(9)) // 0/1; T: Storable
linq.iter.from_str("a😀б")                  // owned Vec<Char>; 3 scalars
linq.iter.from_chars("ab".chars())         // own copy of Chars
linq.iter.from_char_indices("ab".char_indices()) // (byte_off, Char)
```
Source: `/tmp/opencode/linq3probe/src/lazy_tests.blood:125-179` [VERIFIED].

### Buffering adapters & tuple multi-key (LAZY-05)
```blood
let chunks = linq.iter.from(0..5).chunk(2).to_vec()        // [[0,1],[2,3],[4]]
let uniq = linq.iter.from_vec(sorted_u64([3,1,3,2])).distinct().to_vec() // [3,1,2]
let by_key = linq.iter.from_vec(sorted_u64([1,2,3,4,5]))
    .distinct_by({ x => x % 2 }).to_vec()                 // [1,2]
let sorted = linq.iter.from_vec(xs).order_by({ x => x.score }).to_vec() // stable
let sorted2 = linq.iter.from_vec(xs).order_by_with(LazyModKey { m: 2u64 }).to_vec()
let groups = linq.iter.from_vec(xs).group_by({ x => x.score }).to_vec() // (K, Vec<T>)
let rev = linq.iter.from(0..4).reverse().to_vec()         // [3,2,1,0]
// multi-key without then_by: tuple implements std.Ord
let multi = linq.iter.from_vec(pairs).order_by({ p => (p.0, p.1) }).to_vec()
```
Source: `/tmp/opencode/linq3probe/src/lazy_tests.blood:282-343`; `lazy_consumer_tests.blood` (`consumer tuple order key`) [VERIFIED].

### Terminals with capturing inline closures (LAZY-06/07)
```blood
let total = linq.iter.from(0..5).aggregate(0u64, { move acc, move x => acc + x }) // 10
let seen: Vec<u64> = []
linq.iter.from(0..3).each({ move x => seen.push(x) }) // [0,1,2]
let threshold: u64 = 2
let above = linq.iter.from(0..6).count_where({ x => x > threshold }) // 3
let m = linq.iter.from(0..3).to_map({ x => x }, { move x => x * 10 })?
let total_u: u64 = linq.iter.from(0..5).sum()?
let first = linq.iter.from(5..8).element_at(1)? // 6
```
Source: `/tmp/opencode/linq3probe/src/lazy_tests.blood:345-470` [VERIFIED].

### Result-item core (LAZY-10)
```blood
let items: Vec<Result<u64, u64>> = [.Ok(1), .Err(7), .Ok(3)]
let ok_vals = linq.iter.from_vec(items).ok_values().to_vec()   // [1, 3]
let collected = linq.iter.from_vec(items2).collect_result()    // .Err(7) short-circuit
let via_filter = linq.iter.from_vec(items3)
    .filter_map({ move r => r.ok() }).to_vec()                 // Ok payloads only
```
Source: `/tmp/opencode/linq3probe/src/lazy_tests.blood:472-507` [VERIFIED].

### Zero-alloc budget test shape (LAZY-09)
```blood
@budget(max_heap_allocs: 0)
priv fn lazy_budget_where_select(n: u64) -> u64 {
    let it = linq.iter.from(0..n)
        .where({ x => x % 2 == 0 })
        .select({ move x => x * 3 })
        .skip(1).take(10)
        .take_while({ x => x < 1000 })
        .skip_while({ x => x < 10 })
    let total: u64 = 0
    let it2 = move it
    while std.Iter.next(mut it2) is .Some(x) { total += x }
    total
}

test "lazy zero allocation streaming wrappers" {
    assert lazy_budget_where_select(1000) > 0
    // ... остальные 5 wrappers
}
```
Source: `/tmp/opencode/linq3probe/src/lazy_budget_tests.blood:3-96` [VERIFIED dev+release].

### One-shot / double-use diagnostics (document + test)
```blood
let it = linq.iter.from(0..3)
let a = it.count()
let b = it.count()   // compile error: use_after_move
```
Source: `/tmp/opencode/l3diag` check output: `[access] rejected use_after_move: use of moved value 'it' ...` [VERIFIED].

## State of the Art

| Old / prior-research assumption | Current verified approach (0.0.23 probe) | When Changed | Impact |
|---|---|---|---|
| ARCHITECTURE Pattern 4: "generic `fn(T) -> U` map adapters fail `view_escapes`; only policy traits work" | `fn(T) -> U` fails (`l3min`), **но `fn(move T) -> U` + `f(move x)` компилируется generically** (`l3min2`, `l3min3`) | Phase 3 probe | `select`/`filter_map` получают ergonomic `fn` fast path; policy `MapFn`/`FilterMapper` остаются для stateful/non-Copy state и `from {}`-гарантии; buffering key `fn(T)->K` всё ещё не хранится deferred. |
| ARCHITECTURE/PITFALLS: "`Chars`, `CharIndices` are lazy sources via `from`" | `from(chars)` type-correct только для concrete `for`/`extend`; generic terminals падают `cannot_mutate_immutable_borrow` (`l3chars`) | Phase 3 probe | `from_str` становится owning `Vec<Char>`; добавлены `from_chars`/`from_char_indices`; docs pitfall. |
| ARCHITECTURE Pattern 5: "`VecIter` via `std.mem.take` + pop helper" | `T: std.Storable` + `Vec.reverse()` + `try_pop()` работает и не требует pop helper; `std.mem.take` нужен для `ChunkIt` (Vec field); `VecDeque`/`buf` не снимают Storable | Phase 3 probe | bounds `T: Storable` во всех owning converters/buffering; `VecIter` проще/безопаснее (порядок проверен). |
| PITFALLS/ARCHITECTURE: "policy structs for all generic lazy transforms / separate adapter types" | `where_with`/`select_with`/`filter_map_with` (+ take/skip/order/group/distinct `_with`) — `_with` суффикс; policy traits root `linq`; adapters `linq.iter` | Phase 3 probe | Имена/namespace зафиксированы для docs/tests; lint чистый. |
| Old research plan: `order_by`/`group_by`/`distinct_by` как deferred adapters | Не deferred для fn-указателя: `fn(T)->K` в `impl next` → `view_escapes`; eager-buffer at call | Phase 3 probe | Семантика timing документируется; `T: Storable`/`K: Storable`; `then_by`/`order_by_descending` вне scope (LAZY-05). |
| `std.Iter` slice/view cursor (`Chars` pattern) | Non-vs generic boundary; `std.buf.pop`/`VecDeque.pop_front` также `view_escapes` без Storable | Phase 3 probe | `Storable` — обязательный публичный bound для owning-staging API. |

**Deprecated/outdated:**
- `fold`/`reduce` aliases и `concat` lazy alias не вводятся (PKG-03/D-03); `aggregate`/`chain` canonical.
- Inline capturing closures in lazy adapters — не использовать (только terminals); policy structs — official stateful path.
- View-based zero-copy `Chars` pipeline — не promise; owned staging.

## Assumptions Log

> Пометки `[ASSUMED]` — дизайн-выборы/рекомендации, которые planner должен подтвердить до фиксации public API/тестов/доков. Все альтернативы, где применимо, проверены компилятором в probe; сами факты компиляции — `[VERIFIED]`.

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Policy-формы называются `<op>_with` (`where_with`, `select_with`, `filter_map_with`, `take_while_with`, `skip_while_with`, `order_by_with`, `group_by_with`, `distinct_by_with`) — recommended; альтернативы `_p`/`_policy`/policy-only single-name | Pattern 3, Pitfall 1 | Переименование затронет сигнатуры, тесты, docs/operators.md; единственный публичный способ stateful callbacks при no-overloading. |
| A2 | `Lazy`, adapters, `from`/`from_*`, terminals — в `namespace linq.iter`; policy traits `Pred`/`MapFn`/`FilterMapper` — в root `namespace linq` (как в D-02); типы потребителю — `linq.iter.Lazy`, policy impl — `impl linq.Pred<...>` | Structure, Pattern 1/3 | Если planner хочет `linq.Lazy`, нужно перенести core в root и оставить `linq.iter.from` в sub-namespace через pub constructor (`linq.Lazy.new`); меняются type annotations/docs. |
| A3 | `order_by`/`group_by`/`distinct_by` (+ `_with`) вытягивают source и буферизуют **сразу при вызове** (eager-buffered), возвращая `Lazy<VecIter<...>, ...>`; deferred-вариант возможен только policy-only (`MapFn` в `next`), fn-указатель deferred невозможен (`view_escapes`) | Pattern 5, Pitfall 3 | Если требуется строго deferred buffering, придётся отказаться от `fn(T)->K` формы или вводить policy-only API; timing/доки/тесты изменятся. |
| A4 | `from_str` владеет `Vec<std.text.Char>` (`Lazy<VecIter<Char>, Char>`); добавлены `from_chars(Chars)` и `from_char_indices(CharIndices)` (D-06 перечисляет Chars/CharIndices, но прямой `from(chars)` не проходит generic-терминалы) | Pattern 6, Pitfall 5 | Если planner настаивает на `from_str` как `Chars`, generic-терминалы на строках не будут работать; нужно явно задокументировать ограничение или принять owned-конвертеры. |
| A5 | `select_many` callback — `fn(move T) -> J` с `J: std.Iter<U>` (iterator-callback, zero-alloc); `Vec<U>`-callback не выбран (нужен `U: Storable` + drain + inner allocations) | Pattern 4, Pitfall 10 | Если нужна eager-подобная `Vec<U>` эргономика, придётся добавить отдельный метод (например `select_many_vec`) или сменить сигнатуру; тесты/docs изменятся. |
| A6 | Канонические терминалы: `aggregate` только (без `fold`/`reduce` алиасов — PKG-03/Phase 1 D-13), `any`/`any_where`, `all_where` (без `all()` — D-16), `count`/`count_where`; lazy `single`/`single_opt`/`contains`/`sequence_equal`/`to_lookup` не входят в D-05 список (MultipleMatches остаётся eager-only, если не добавить `single`) | Phase Requirements, Pattern 7 | Если acceptance ожидает `fold` или `all()` или `single`, добавить тонкие методы (но `fold`/`all()` нарушат naming contract); `single`/`single_opt` проверены в probe и добавляются малым патчем. |
| A7 | `T: std.Storable` bounds: `from_vec<T: Storable>`, `from_slice<T: Clone+Storable>`, `from_set<T: Clone+Storable>`, `from_map<K: Storable,V: Storable>`, `from_option<T: Storable>`, `VecIter/OptionIter<T: Storable>`, buffering `chunk/distinct/reverse/order_by/distinct_by<T: Storable>`, `group_by<T: Storable,K: Storable>` | Pattern 5/6, Pitfall 4 | View-like/не-Storable элементы (например `view str` custom iterator) не пройдут owning/buffering пути; в 0.0.23 это неизбежно для generic drain; документировать ограничение. |
| A8 | Result-item core = `collect_result` + `ok_values` + `err_values` + `filter_map({ move r => r.ok() })`; имена `ok_values`/`err_values` — новые (C# аналога нет) | Pattern 7/8 | Переименование/сокращение до `collect_result`+`filter_map` изменит тесты/docs; `ok_values`/`err_values` полезны и 0-alloc. |
| A9 | Lazy `order_by` только ascending stable; `then_by`/`then_by_descending`/`order_by_descending` не реализуются (LAZY-05/D-04 называют только `order_by`); multi-key — tuple/struct key selector | Pattern 5 | Если нужен descending/then_by, потребуются доп. адаптеры/ordered-builder; tuple key покрывает multi-key без новых API. |
| A10 | Buffering timing/allocations: `chunk` (bounded one-chunk buffer, deferred), `distinct` (full buffer, deferred), `reverse` (full buffer, deferred); key ops eager at call; `chunk(0)` -> `.None` без pull | Pattern 5, Pitfall 8 | Ожидания "всё lazy" или "всё zero-alloc" неверны; документируется в contract; infinite sources — caller responsibility. |
| A11 | Lint policy: все `linq.iter.*` adapter/source structs — в `"affine"` списке `blood-lint.json` (move-only one-shot cursors), test fixtures — `@derive(Copy)` где поля Copy; `allow` пуст | Pitfall 11 | Если предпочесть `@derive(Copy)` на адаптерах — нарушится one-shot (copy cursor); если `linear struct` — возможны ограничения использования в `for`/trait; affine — проверено lint 0. |
| A12 | Документация — English (Phase 1 A3/Phase 2 precedent), при Russian response_language; `///` на public items; Form L rows добавляются в `docs/operators.md` сейчас, полная таблица — Phase 7 QUAL-01 | D-10 | Только язык/охват docs; кода не касается. |
| A13 | `lazy_key_better_min/max` дублируются private в `linq.iter` (root `priv fn key_better_min` не виден из sub-namespace); `key_better_min` (root) — `priv fn key_better_min<K: std.Ord>(candidate: K, incumbent: K) -> bool` [src/lib.blood:349] | Structure, Pitfall 11 | Дублирование 12 строк; альтернатива — перенести терминалы в `namespace linq` или сделать helper `pub` (расширение API не рекомендуется). |
| A14 | `from_map` требует `K: Storable, V: Storable` (не требует `Eq`/`Hash` на границе конвертера); `from_set` требует `Clone + Storable` (Set.items() клонирует; consuming `into_items` в std нет) | Pattern 6 | Публичные bounds; без них `VecIter` не компилируется. |
| A15 | `select_many` принимает named fn item `linq.iter.from_vec` (проверено temp probe) наряду с closure; `order_by`/`group_by`/`distinct_by` принимают closure literal `{ x => ... }` (capture-free) и named fn `fn(T)->K` | Pattern 2/4 | Ergonomics/примеры; оба варианта проверены. |

**If this table were empty:** not applicable — перечисленные выше пункты являются `[ASSUMED]`-рекомендациями, требующими planner confirmation.

## Open Questions

1. **Policy naming (`_with`) и «one canonical name».** Знаем: Blood не перегружает методы; `fn`-типы не реализуют trait; без суффикса одно имя не покрывает `fn` + policy. `_with` скомпилировался, lint-чист; альтернативы `_p`/`_policy`/policy-only `where<P: Pred<T>>` (тогда `.where({ x => ... })` невозможен). Неясно: насколько строго planner трактует «one canonical name» из D-03 для policy-форм. Рекомендация: `_with`; задокументировать в `docs/operators.md` как «policy form of `<op>`», а не отдельный оператор; подтвердить до фиксации docs/tests.
2. **Timing буферизующих key-адаптеров.** Знаем: deferred `fn(T)->K` невозможен в 0.0.23 (`view_escapes`), deferred policy `MapFn` работает; eager-buffer at call работает с `fn`/closure/MapFn. Неясно: готов ли пользователь на eager-buffer при вызове (source вытягивается в момент `.order_by(...)`) или предпочтёт policy-only deferred. Рекомендация: eager-buffer + `_with` policy (ergonomics `.order_by({ x => x.score })`); явно документировать timing в contract.
3. **`Chars`/`CharIndices` converters.** Знаем: прямой `from(chars)` ломает generic-терминалы; `from_str` owned + `from_chars`/`from_char_indices` работают. Неясно: включать ли `from_chars`/`from_char_indices` в публичный список конвертеров D-06 (там только `from_str`) или назвать `from_str_indices(s: str)`. Рекомендация: включить оба owning-конвертера (LAZY-08 называет Chars/CharIndices источниками) + документировать ограничение прямого `from(chars)`; подтвердить имена.
4. **`select_many` callback type.** Знаем: iterator-callback `fn(move T)->J` zero-alloc; `Vec<U>`-callback реализуем только с `U: Storable` и аллокацией внутренних Vec. Неясно: ожидает ли planner `T -> iterable<U>` в смысле `Vec<U>` как в eager EAGER-06. Рекомендация: iterator-callback `J: std.Iter<U>` (zero-alloc, lazy), а flattening `Vec` — через `linq.iter.from_vec` (closure или named fn item); если нужна симметрия, добавить `select_many_vec` отдельным методом (не в этом phase).
5. **`single`/`single_opt`.** D-05 упоминает `linq.Error.MultipleMatches`, но список терминалов их не содержит; LAZY-06/07 тоже. В probe `single`/`single_opt` проверены (сигнатуры: `-> T fails { std.NotFound, linq.Error }` / `-> Option<T> fails linq.Error`, читают максимум 2 элемента). Рекомендация: строго по D-05 списку — не включать в Phase 3 (MultipleMatches остаётся достижим через eager `Seq.single`), либо добавить два метода, если planner хочет parity error surface.
6. **Result-item core set.** Знаем: `collect_result` обязателен; `ok_values`/`err_values` (0-alloc streaming) и `filter_map({ move r => r.ok() })` работают; `std.Result.ok` consumable. Неясно: достаточно ли `collect_result` + docs-рецепта `filter_map`, или нужны именованные адаптеры. Рекомендация: включить `collect_result` + `ok_values` + `err_values` (LAZY-10 говорит «адаптеры/терминалы»), names подтвердить.
7. **`from_str` ownership.** Знаем: `Chars` не проходит generic-терминалы; eager `from_str` в Phase 1 уже копирует скаляры в `Vec<Char>`; lazy `from_str` с owned `VecIter<Char>` работает со всеми терминалами. Неясно: приемлема ли потеря zero-copy для строк (D-06 говорит "`Chars`/`std.text.Char`"). Рекомендация: owned `from_str` (+ `from_chars`/`from_char_indices`); zero-copy `Chars` — только concrete `for`/`extend` и задокументировано.
8. **`then_by`/`order_by_descending` в lazy.** Знаем: LAZY-05/D-04 перечисляют только `order_by`; tuple key работает через `std.Ord`; eager имеет `order_by_descending`/`then_by`. Неясно: нужна ли descending-форма сейчас. Рекомендация: не добавлять (minimal scope); документировать tuple/struct key для multi-key и отложить descending/then_by до следующей фазы; если planner добавит — потребуется решить deferred/eager и стиль ordered-builder.
9. **Namespace типа `Lazy`.** Знаем: `linq.iter.Lazy` работает; `linq.Pred`/`MapFn`/`FilterMapper` в root `linq` (D-02); `linq.iter.from` — вход. Неясно: ожидает ли planner `linq.Lazy` или `linq.iter.Lazy`. Рекомендация: `linq.iter.Lazy` (module-aligned, self-contained); если нужен root `Lazy`, перенести core в `namespace linq` и оставить `linq.iter.from` через `pub fn linq.Lazy.new` (cross-namespace pub constructor проверен в `/tmp/opencode/l3ns`).
10. **Lint config shape.** Знаем: `"affine"` список из 25 имён даёт 0 findings; все adapter structs move-only; `@derive(Copy)` на адаптерах опасен для one-shot. Неясно: предпочтёт ли planner `affine`-список или `linear struct`. Рекомендация: `affine` (проверено); поддерживать список при добавлении/переименовании адаптеров.
11. **`take_while_with`/`skip_while_with`.** D-02/D-03 явно упоминают Pred policy для `where`; мы добавили policy-варианты для `take_while`/`skip_while` для симметрии (работают, тесты проходят). Неясно: не слишком ли это расширяет surface. Рекомендация: оставить (2 метода, reuse `Pred<T>`, zero cost), либо убрать, если planner хочет строгий минимум.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|-------------|-----------|---------|----------|
| Blood toolchain (`blood`) | check/test/lint/pkg | ✓ | `0.0.23` (`#304e45c1`, store vintage `#ce5d0f30`) | None — pinned; blocking |
| Clang (`$BLOOD_CC`/clang) | native codegen/link for tests | ✓ | Ubuntu clang `21.1.8` (needs 16+) | None — blocking |
| Git | commit research/docs/code | ✓ | — | None for commit; repo clean |
| `pkg/sql` (runtime), `pkg/verify`, `pkg/sql.sqlite`, `pkg/sql.pg` (+ `bsqlite`, `pg`, `pool`, `tls`, `tls.io`) | existing manifest/lock | ✓ (unchanged) | `0.1.0` each; Phase 2 gate `blood pkg lock --offline` → `9 verified dependencies` | `blood pkg fetch` if cache absent; Phase 3 не добавляет/не меняет deps |
| Node.js | GSD orchestrator | ✓ | `v24.10.0` (Phase 2) | not needed for Blood build |
| PostgreSQL server | not needed in Phase 3 | ✗ | — | SQL phases (5/6) only |

**Missing dependencies with no fallback:** none — Blood 0.0.23 + Clang 21.1.8 + existing locked packages доступны; baseline repo `blood check` ok, `blood test` 73/73, `blood lint` 0 findings; probe `/tmp/opencode/linq3probe` 97/97 dev+release, lint 0.
**Missing dependencies with fallback:** PostgreSQL server отсутствует и не используется в Phase 3.

## Validation Architecture

> Included because `workflow.nyquist_validation` is `true` in `.planning/config.json` (also `tdd_mode: true`, `security_enforcement: true`, `security_asvs_level: 1`).

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Blood 0.0.23 built-in `blood test` (sibling `*_tests.blood`; `assert`, `std.test.assert_eq`; helper assertions need `needs { std.test.Asserts }`; `std.perf` for `@budget`/`heap_allocs`) |
| Config file | None required (test discovery automatic); package gate config `package.blood` (`toolchain: "0.0.23"`) + `blood-lint.json` (`{"lexicon": true, "allow": [], "affine": [...]}`) |
| Quick run command | `blood check && blood test`; `blood lint` после правок source/tests (probe 97 tests выполняются за секунды) |
| Full suite command | `blood check && blood test && blood test --release && blood lint` (+ `blood pkg lock --offline` — без изменений manifest/lock ожидается 9 verified deps) |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|--------------|
| LAZY-01 | `linq.iter.from` over Range/InclusiveRange/custom `I: std.Iter<T>`; `Lazy<I,T>` implements `std.Iter<T>`; `move self` chain; `for x in move it` | Unit | `blood test` (`src/lazy_tests.blood` — `lazy sources std iterators`, `lazy one shot cursor`, `lazy for over chained pipeline`; `lazy_consumer_tests.blood` — typed `linq.iter.Lazy<Range,u64>`) | ❌ Wave 0 |
| LAZY-02 | Streaming `where`/`select`/`filter_map`/`select_many`/`take`/`skip`/`take_while`/`skip_while` lazy + 0 alloc | Unit + budget | `blood test` (`lazy where select filter_map`, `lazy policies copy and non copy`, `lazy select_many streaming`, `lazy take skip take_while skip_while`; `lazy_budget_tests.blood` — where_select/filter_map/select_many/policies wrappers) | ❌ Wave 0 |
| LAZY-03 | `chain`, `zip`, `index`, `fuse` streaming; `fuse` sticky `.None`; no `concat` alias | Unit + budget | `blood test` (`lazy chain zip index fuse`; budget `lazy_budget_index_fuse`/`lazy_budget_chain_zip`) | ❌ Wave 0 |
| LAZY-04 | Capture-free `fn` fields + `Pred`/`MapFn`/`FilterMapper` policies; `_with` forms; capturing closures only in terminals; consumer-qualified impls | Unit + compile | `blood test` (`lazy policies copy and non copy`, `lazy where select filter_map` capturing count_where, `lazy_consumer_tests.blood`); negative diagnostics documented (probe `l3diag`/`l3min`) | ❌ Wave 0 |
| LAZY-05 | `chunk`, `distinct`, `distinct_by`, `order_by`, `group_by`, `reverse` + policy variants; buffering documented/measured | Unit + measurement | `blood test` (`lazy chunk`, `lazy distinct and distinct_by`, `lazy order_by stable and policy`, `lazy group_by and reverse`; buffering `heap_allocs()` delta test) | ❌ Wave 0 |
| LAZY-06 | `aggregate`, `count`/`count_where`, `each`, `to_vec`, `to_map`, `to_set`, `any`/`any_where`/`all_where` with inline capturing closures; `aggregate`/`each` `fails E` | Unit | `blood test` (`lazy aggregate count each`, `lazy to_vec to_map to_set`, `lazy any any_where all_where short circuit`; fallible `LazyBang` propagation test) | ❌ Wave 0 |
| LAZY-07 | `find`/`find_map`/`position`, `min`/`max`/`min_by`/`max_by` (ties/NaN), `sum`/`average` (overflow/empty), `first*`/`last*`, `element_at*` | Unit | `blood test` (`lazy find find_map position`, `lazy min max min_by max_by`, `lazy sum average first last element_at`) | ❌ Wave 0 |
| LAZY-08 | Sources: `Range`/`InclusiveRange`, custom, `from_vec`/`from_slice`/`from_map`/`from_set`/`from_option`/`from_str` (+ `from_chars`/`from_char_indices`); `Chars` limitation documented/tested | Unit | `blood test` (`lazy sources std iterators`, `lazy converters vec slice map set option str`; concrete `for` over `from(chars)` + owned `from_chars`/`from_char_indices`) | ❌ Wave 0 |
| LAZY-09 | `@budget(max_heap_allocs: 0)` wrappers pass dev+release; one-shot `use_after_move` documented/tested; `fuse`; buffering measured separately | Budget + unit | `blood test` + `blood test --release` (`lazy zero allocation streaming wrappers`; `lazy one shot cursor`; `lazy chain zip index fuse`; buffering `heap_allocs()` delta) | ❌ Wave 0 |
| LAZY-10 | `collect_result` short-circuit (`Result<Vec<T>, E>`), `ok_values`/`err_values`, `filter_map({ move r => r.ok() })`; empty/Ok/Err | Unit | `blood test` (`lazy result items ok err collect_result`) | ❌ Wave 0 |
| D-10/Gate | Docs updated; `blood check`/`test` dev+release/`lint` 0/`blood pkg lock --offline` 9 deps; no `main`; manifest/lock unchanged | Gate + static | `blood check && blood test && blood test --release && blood lint && blood pkg lock --offline`; doc greps (`lazy`, `where_with`, `order_by`, `from_str`, `one-shot`, `buffering`, `C#`); `git diff -- package.blood package.lock` empty | ❌ Wave 0 (docs) |

> Note: `blood test -k <filter>` завершается exit 2 на zero matches; gates используют unfiltered `blood test`. Test titles уникальны глобально по пакету; новые fixtures (`Lazy*` policy structs, `LazyCountdown`, `LazyRevive`) должны иметь уникальные имена; `@budget` wrappers — `priv fn`; buffering/`heap_allocs` тест не должен быть flaky (delta > 0 после реальной аллокации; `reverse` 0..100 гарантирует Vec alloc).
> Compile-error contract (`use_after_move`, `unsupported closure`, `view_escapes`, `cannot_mutate_immutable_borrow`) нельзя выразить как обычный positive test; он проверяется probe-логами/ревью и фиксируется в Pitfalls/docs; положительные тесты покрывают runtime-поведение и корректные формы.

### Sampling Rate

- **Per task commit:** `blood check && blood test`; `blood lint` после правок source/tests (ловит `unmarked_copy`, `manual_for_else`, `lexicon`).
- **Per wave merge:** `blood check && blood test && blood lint`; в конце wave — `blood test --release` (probe: dev+release 97/97).
- **Phase gate:** `blood check && blood test && blood test --release && blood lint && blood pkg lock --offline`; docs (`docs/contract.md`, `docs/operators.md`, `README.md`) обновлены; `package.blood`/`package.lock` без diff; `git status` чистый после commit. Full suite green before `/gsd-verify-work`.

### Wave 0 Gaps

- [ ] `src/lazy_traits.blood` — `Pred<T>`, `MapFn<T, U>`, `FilterMapper<T, U>` (`namespace linq`).
- [ ] `src/lazy_core.blood` — `Lazy`, `from`, streaming adapters, buffering adapters, sources/converters (`namespace linq.iter`).
- [ ] `src/lazy_terms.blood` — terminals D-05 + `collect_result`/`ok_values`/`err_values` (`namespace linq.iter`).
- [ ] `src/lazy_tests.blood` — LAZY-01..08/10: sources/converters, streaming/buffering, policies copy/non-copy, select_many, chain/zip/index/fuse, terminals (empty/ties/NaN/overflow/short-circuit/capturing), Result items, one-shot, concrete-for Chars caveat; fixtures (`LazyGt`, `LazyAddN`, `LazyHalfEven`, `LazyModKey`, `LazyBelow`, `LazyKeepBelow`, `LazyAddAny`, `LazyScore`, `LazyCountdown`, `LazyRevive`, `LazyBang` etc., unique names, `@derive(Copy)` where possible).
- [ ] `src/lazy_budget_tests.blood` — LAZY-09: 6 private `@budget(max_heap_allocs: 0)` wrappers + one test; buffering `std.perf.heap_allocs()` delta test.
- [ ] `src/lazy_consumer_tests.blood` (optional but recommended) — external namespace `linq.Pred<u64>` impl + `linq.iter.Lazy` type annotation + tuple multi-key; verifies qualified names.
- [ ] `blood-lint.json` — add `"affine": ["linq.iter.Lazy", "linq.iter.WhereIt", ...]` для всех adapter/source structs (25 имён из probe; актуализировать при финальных именах); `allow` остаётся `[]`.
- [ ] `docs/contract.md` — новый раздел Form L: one-shot cursor/`use_after_move`, buffering timing/allocations/bounds (`Storable`), callback rules (fn pointers vs policies, capturing only terminals), source ownership table, empty/ties/NaN/overflow/error parity, Result core, `Chars` limitation, `fuse`.
- [ ] `docs/operators.md` — Form L vocabulary (streaming/buffering/terminals/policies), naming (`_with`, no `fold`/`concat`/`all()`), C# mapping rows (`Where→where`, `Select→select`, `SelectMany→select_many`, `Concat→chain`, `Take/Skip`, `Where/Select` policies notes, `Distinct/OrderBy/GroupBy/Reverse/Chunk`, `ToList/ToDictionary/ToHashSet/ForEach`, `Result` additions), omissions (lazy `then_by`/`order_by_descending`/`single*`/`contains`/`sequence_equal`/`to_lookup`, `concat` alias).
- [ ] `README.md` — Form L quick-start + sources/policy example; status Phase 3.
- [ ] Framework install: **none** — Blood 0.0.23 + Clang 21.1.8 installed; `pkg/verify` etc. already locked; no new deps.

## Security Domain

> `security_enforcement: true`, `security_asvs_level: 1`, `security_block_on: high` (`.planning/config.json`). Phase 3 — pure in-memory library без auth/session/network/FS/crypto; security focus — bounded/checked arithmetic, отсутствие traps/panics на edge case, memo/память buffering-адаптеров, унаследованные hash/NaN ограничения, compile-time one-shot safety, supply chain unchanged.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|------------------|
| V1 Architecture / Secure Design | Yes | No new deps/ffi/unsafe/`main`; manifest/lock unchanged; lazy core — stack-only generic structs + явные buffering boundaries; no hidden services. |
| V2 Authentication | No | No identity/auth surface. |
| V3 Session Management | No | No session/persistence; value semantics/one-shot cursors. |
| V4 Access Control | No (application) | No app authorization; capabilities unchanged (consumer `Dep` `.Clock` via existing `sql` only). |
| V5 Validation & Encoding | Yes (bounded) | No parsing/deserialization added; bounds/overflow safety: `element_at*` — equality counter (no `v[i]` bounds trap), `take`/`skip` — comparisons/no subtraction (safe at `u64.MAX`), `chunk(0)` → `.None` without pulling, `sum` `checked_add` → `std.Overflow`, `average` empty `std.NotFound`; `index()` `at += 1` overflows only after `2^64` элемента (practically unreachable; document); UTF-8 scalars via `chars()` (no byte slicing); `from_str` copies scalars; `str.len()` bytes vs `char_count` documented. |
| V6 Cryptography | No | No crypto/random/TLS code; `sql.pg`/`tls` remain test-only. |
| V7 Error Handling & Logging | Yes | Typed failures only: `std.NotFound` (first/last/element_at/average empty), `std.Overflow` (sum), `linq.Error.DuplicateKey` (to_map, checked before value selector); `collect_result` returns `Result` and short-circuits; lazy adapters infallible (`std.Iter::next` has no failure row); no panics on empty/chunk(0)/out-of-range; no `dbg`/logging; `catch` arms exhaustive (only enum variants `DuplicateKey`/`MultipleMatches`). |
| V8 Data Protection | No (in-memory) | No storage/transmission; elements owned/moved; error payloads unit variants; no secrets. |
| V9 Communications | No | No network; `.Net` remains manifest ceiling only (test deps). |
| V10 Malicious Code | No | No macros/FFI/dynamic code; fixed std + locked first-party deps; no `Unsafe`. |
| V14 Configuration | Yes | `package.blood`/`package.lock` unchanged; `blood-lint.json` gets `affine` list (no `allow` suppressions); no secrets/env; `blood pkg lock --offline` 9 verified deps. |

### Known Threat Patterns for the Lazy `std.Iter` Stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Unbounded/infinite source × buffering adapter (`order_by`, `group_by`, `distinct`, `reverse`) | Denial of Service | Документировать buffering/timing (eager call vs first next); streaming adapters (where/select/take/skip/chain/zip/...) остаются O(1) memory и работают с `take`/`take_while`/`fuse`; caller responsibility за finite inputs; `chunk` — bounded one-chunk buffer; `chunk(0)` guard. |
| HashDoS / untrusted keys в `distinct`, `distinct_by`, `group_by`, `to_map`, `to_set` | Denial of Service | Наследуется unseeded `std.Map`/`Set` (same как Phase 2 contract); документированное ограничение в `docs/contract.md`; no runtime guards; будущий untrusted-путь — `std.SecureMap` (`Random`) или sort-based grouping; Phase 3 не имеет network/untrusted boundary. |
| NaN-key inconsistency (`NaN != NaN`) in hash ops | Tampering / correctness | Документированное ограничение (D-12): repeated NaN keys insert separately, lookup misses; no runtime guard; `distinct`/`group_by`/`to_map`/`to_set` наследуют. |
| Integer overflow / bounds traps (`sum`, `index`, `element_at`, `take`/`skip`, `chunk`) | Tampering / DoS | `sum` — `checked_add` → `std.Overflow`; `element_at` — equality counter, no indexing; `take`/`skip` — no subtraction; `chunk(0)` early `.None`; `index` overflow practically unreachable; no `@overflow(wrap)` в library. |
| Double consumption / stale cursor | Tampering / correctness | `Lazy` и adapters — affine (не `@derive(Copy)`); `move self`/`move s` → compile-time `use_after_move`; one-shot contract в docs; `.fuse()` для non-fused source; no caching/reset (FUT-05). |
| Attempted closure capture / effect injection в stored adapters | Tampering / Repudiation | Language rejects stored capturing/`fails`/`needs` closures (`unsupported closure`); only capture-free `fn` pointers or policy structs with `from {}`; lazy `next` infallible; no `dyn`/boxing; no `dbg`. |
| Hidden allocations when "zero-allocation streaming" promised | Resource / misleading perf | `@budget(max_heap_allocs: 0)` private wrappers (dev+release) для streaming; buffering явно помечены и измеряются `heap_allocs()`; никаких `Vec`/`Map` внутри streaming adapters; no `Vec.filter`/`Map.get` hidden clones. |
| Allocation amplification via `select_many` inner `Vec` | DoS / perf | Iterator-callback `J: std.Iter<U>` recommended (zero-alloc Range); `Vec`-flattening через `from_vec` (owning, caller-sized); docs note callback allocations are caller's; no hidden boxing. |
| Untrusted index/count (`take`, `skip`, `chunk`, `element_at`) | Tampering / crash | `take`/`skip` comparisons/no underflow; `element_at*` scans; `chunk(0)` guard; `select_many` inner lengths caller-sized; no user `u64` indexing into internal `Vec`. |
| Error swallowing / lost failure | Repudiation | `collect_result` returns first `.Err` (`?` short-circuit); `to_map` `fails { linq.Error }`; `first`/`last`/`element_at`/`average` `fails { std.NotFound }`; `sum` `fails { std.Overflow }`; tests use `?`/`try`/`match`; no catch-all `_ => ()`. |
| `Chars`/UTF-8 slicing | Tampering / corruption | `from_str`/`from_chars` use scalar `chars()` (no byte slice indexing); byte length vs char count documented; `Char`-keyed maps unsupported (no `Eq`/`Hash`) documented. |
| Supply chain / capability creep | Tampering | No new deps; `package.blood`/`package.lock` unchanged; `sql.pg`/`tls` stay test-only; no `main`, no `caps: []`, no `ffi`/`std.Unsafe`. |
| Docs promise C# semantics that differ | Repudiation / UX | `docs/contract.md`/`docs/operators.md` document: one-shot vs C# re-enumeration, buffering timing, `Storable` bounds, `Chars` limitation, no `all()`/`fold`/`then_by`, policy `_with`, `aggregate` not `fold`, NaN ordering `std.Ord`. |

## Sources

### Primary (HIGH confidence)

- **Installed Blood 0.0.23 toolchain** — `/home/dzmitry/.blood/bin/blood` (`blood 0.0.23 (#304e45c1, store vintage #ce5d0f30)`), Clang `21.1.8`; local skill `/home/dzmitry/.blood/toolchains/v0.0.23/share/skill/`:
  - `std.sig:1893-1901` quoted `trait std.Iter<T>`, `fn std.Iter.next(mut s: Self) -> Option<T> from {}`, `std.Range`/`InclusiveRange` impls.
  - `std.sig:6728-6733` quoted `Chars`/`CharIndices` structs + `chars`/`char_indices` + `impl std.Iter` lines.
  - `std.sig:2254-2279, 2369, 2377-2394` quoted `Map.contains`, `Map.push_entry`, `Map.into_entries`, `Set.insert`, `Set.items`.
  - `std.sig:6939-7020` quoted `Vec.with_capacity/len/push/pop/try_pop/remove/sort_by/reverse/extend`; `std.sig:3174` `Option.take`; `std.sig:2534` `mem.take`; `std.sig:6918` `buf.pop`; `std.sig:7008-7009` `VecDeque.pop_back/pop_front`; `std.sig:1085-1086` `num.min/max`; `std.sig:4064` `Result.ok`.
  - `blood show --docs std.Storable`, `blood show --docs std.Discard` quoted docs (ownership bounds); `references/language.md` (Discard/Storable/derive rules, closures, `from {}`/`fails E`, `let` mutable) read this session.
- **Complete Phase-3 probe `/tmp/opencode/linq3probe`** (copy of repo `src/` + Phase 3 files): `blood check` ok; `blood test` **97/97** dev (`ok listed=0 picked=97 executed=0 passed=97 ... cached=97` after baseline cache; `--release` 97 executed, 97 passed) and `blood test --release` 97/97; `blood lint` `ok: 0 lint findings` with `blood-lint.json` (`{"lexicon": true, "allow": [], "affine": [25 names]}`); `blood test -k "lazy "` 23 matched/23 passed. Files + line refs:
  - `/tmp/opencode/linq3probe/src/lazy_traits.blood:1-22` — `Pred`/`MapFn`/`FilterMapper`.
  - `src/lazy_core.blood` (836 lines): `Lazy` 8-21; `WhereIt` 28-68; `WhereP` 46-68; `SelectIt` 73-105; `MapP` 87-105; `FilterMapIt` 110-154; `FilterMapP` 130-154; `SelectManyIt` 159-201; `TakeIt` 204-222; `SkipIt` 226-248; `TakeWhileIt/P` 252-317; `SkipWhileIt/P` 321-374; `ChainIt` 378-398; `ZipIt` 402-435; `IndexIt` 439-455; `FuseIt` 459-481; `ChunkIt` 489-523; `collect_distinct`/`DistinctIt`/`distinct` 525-568; `collect_reversed`/`ReverseIt`/`reverse` 570-602; `sort_keyed_pairs` 604-607; `order_by`/`order_by_with` 610-653; `group_by`/`group_by_with` 655-688; `distinct_by`/`distinct_by_with` 690-736; `VecIter`/converters 743-836 (`from_str` 808-817, `from_chars` 819-827, `from_char_indices` 829-836).
  - `src/lazy_terms.blood:1-391` — terminals (`aggregate` 7-15, `count` 17-25, `count_where` 27-38, `each` 40-46, `to_vec` 48-54, `to_map` 56-68, `to_set` 70-78, `any` 80-87, `any_where` 89-99, `all_where` 101-110, `find` 112-121, `find_map` 123-132, `position` 134-145, `min` 147-158, `max` 160-171, `lazy_key_better_min/max` 173-193, `min_by` 195-218, `max_by` 220-244, `sum` 246-254, `average` 256-269, `first` 271-276, `first_opt` 278-282, `first_or_default` 284-289, `last` 291-299, `last_opt` 301-310, `element_at` 312-323, `element_at_opt` 325-337, `collect_result` 339-348, `OkValuesIt` 350-365, `ok_values` 367-370, `ErrValuesIt` 372-387, `err_values` 389-391).
  - `src/lazy_tests.blood:1-531` — 20 tests (sources 125-142, converters 144-179, where/select/filter_map 181-196, policies 198-212, select_many 214-225, take/skip 227-242, chain/zip/index/fuse 244-280, chunk 282-288, distinct 290-303, order_by 305-319, group_by/reverse 321-343, terminals 345-470, Result 472-507, one-shot 509-523, for-chain 525-531).
  - `src/lazy_budget_tests.blood:3-96` — 6 `@budget(max_heap_allocs: 0)` wrappers (where_select 3-18, filter_map 20-31, index_fuse 33-46, chain_zip 48-59, select_many 61-72, policies 74-87) + test 89-96.
  - `src/lazy_consumer_tests.blood` — `namespace consumer`: `impl linq.Pred<u64> for CEven`, `linq.FilterMapper`, `linq.iter.Lazy<std.Range,u64>` typed, tuple `order_by`, `reverse` for.
  - `blood-lint.json` — `{"lexicon": true, "allow": [], "affine": ["linq.iter.Lazy", ... 25 names]}`.
- **Negative/constraint probes:**
  - `/tmp/opencode/l3chars` — `cannot_mutate_immutable_borrow` on `from(chars).to_vec()`/`count()`; concrete `for`/`extend` work; owned `from_str_owned`/`from_chars`/`from_char_indices` compile.
  - `/tmp/opencode/l3diag` — `unsupported closure` на capturing closure в `.where`; `use_after_move` на повторном `.count()` и после `for`.
  - `/tmp/opencode/l3min` / `l3min2` / `l3min3` — `fn(T)->U` `view_escapes`; `fn(move T)->U` OK; closure literal `{ x => ... }` → `convention_mismatch`; named move fn OK; named read fn `convention_mismatch`.
  - `/tmp/opencode/l3var-{a..y8, w1..w5, b1..b3, dq, o1, p1..p3, s1..s4}` — `fn(T)->K` buffering `view_escapes` (f/f2/f3/f4, y5/y7), policy `y3`, free fn y1/y2 compile, `Vec`/`VecDeque`/`buf`/`Option` generic extraction fail without Storable (g, h, w1, w2, dq, b1, b2, s1), `mut_place_empty` (o1, y8), closure in impl `w3`, free helper `w4`, `mem.take` `y4b`, `move s.cur` `y4c`, reverse `y6`, drop-chunk order tests.
  - `/tmp/opencode/l3ns2` — cross-namespace `linq.key_better_min` `priv` error (same-namespace only); `linq.from_vec(...).distinct()` works from sub-namespace.
  - Temporary probe tests in `/tmp/opencode/linq3probe` (verified during session, removed before final gate): `single`/`single_opt` lazy (`fails { std.NotFound, linq.Error }` / `fails linq.Error`), `select_many(linq.iter.from_vec)` named fn item, buffering `std.perf.heap_allocs()` delta, fallible `aggregate`/`each` with `LazyBang`.
- **Repo artifacts read this session (in-repo quotes):**
  - `.planning/phases/03-lazy-std-iter-core/03-CONTEXT.md:1-65` (decisions D-01..D-10, carried-forward, deferred copied verbatim).
  - `.planning/REQUIREMENTS.md:58-67` (LAZY-01..LAZY-10), `.planning/ROADMAP.md:73-84` (Phase 3 goal/success criteria), `.planning/STATE.md`, `.planning/config.json` (`nyquist_validation: true`, `security_enforcement: true`, `security_asvs_level: 1`, `commit_docs: true`, `response_language: "Russian"`).
  - `AGENTS.md` (project constraints, stack, Blood 0.0.23 limits), `package.blood:1-22` (quoted manifest), `blood-lint.json:1` (`{"lexicon": true, "allow": []}`), `README.md:1-92` (Phase 2 status, quick start, roadmap), `docs/contract.md:1-381` (`docs/contract.md:83-99` quoted fallible/D-14, empty/ties/NaN/errors sections), `docs/operators.md:1-223` (`docs/operators.md:103-110` scope note, `:130-131` chain reserved), `src/lib.blood:1-492` (`Error` 4-11 quoted, `Seq` 13-16, `key_better_min` 349, `key_better_max` 362), `src/num.blood:12-25` (Num trait quoted), `src/fallible.blood:1-14` (`collect_result` `Result<Vec<T>,E>` pattern), `src/group.blood:1-76`, `src/set_ops.blood:1-178`, `src/order.blood:1-518`, `src/ops_more.blood:1-155`, `src/access.blood:1-94`, `src/generate.blood:1-39`, `src/slice.blood`, `src/*_tests.blood` (terminal/fallible/source/pipeline patterns).
  - Phase 1/2 research: `.planning/phases/01-foundation-semantics-contract-eager-core/{01-CONTEXT.md,01-RESEARCH.md,01-PATTERNS.md}`, `.planning/phases/02-eager-operator-breadth-native-sources/{02-CONTEXT.md,02-RESEARCH.md}` — verified patterns reused (consuming move-self, `for ... else`, `std.num.min/max`, `priv` visibility, `unmarked_copy`/`affine`, `blood-lint.json`, `@budget` wrapper).
  - Baseline repo checks: `blood check` ok, `blood test` 73/73, `blood lint` 0 findings; `git status` clean (no code edits in repo by research).

### Secondary (MEDIUM confidence)

- `.planning/research/{ARCHITECTURE,FEATURES,PITFALLS,STACK}.md` — reused; Phase 3 probe corrected/refined claims (see State of the Art): `fn(move T)->U` generic map works; `Chars` not usable through generic terminals; `VecDeque`/`buf` don't avoid `Storable`; `_with` naming; eager-buffer key adapters.
- C# System.Linq semantics from REQUIREMENTS/CONTEXT and prior research (SelectMany/Concat/OrderBy/GroupBy/Reverse/Chunk/ToList/ToDictionary) — contract baseline; documented differences (one-shot vs re-enumeration, buffering, no `then_by`/`order_by_descending` lazy, `Chars` owned).

### Tertiary (LOW confidence)

- None material: every Blood/std/API behavior claim was probe-verified on the installed 0.0.23 toolchain; `[ASSUMED]` items — только дизайн-выборы в Assumptions Log (A1..A15), все с проверенными альтернативами.

## Metadata

**Confidence breakdown:**
- Standard Stack: **HIGH** — toolchain/std signatures quoted from local `std.sig`/`blood show`; no new deps; manifest/lock untouched; probe `blood check`/`test`/`lint` clean dev+release.
- Architecture: **HIGH** — все recommended сигнатуры/паттерны скомпилированы и прогнаны в `/tmp/opencode/linq3probe` (97/97 dev+release, lint 0); exact bounds/namespace/policy shapes verified; constraint alternatives probed (l3chars/l3diag/l3var).
- Pitfalls: **HIGH** — каждый pitfall воспроизведён в probe (`view_escapes`, `cannot_mutate_immutable_borrow`, `unsupported closure`, `use_after_move`, `mut_place_empty`, `old_syntax`, `unsupported_pattern`, `convention_mismatch`, `type_mismatch`, `unbound_name priv`) либо подтверждён std/language docs; design choices помечены `[ASSUMED]`.

**Research date:** 2026-12-26
**Valid until:** 2027-01-25 для pinned Blood 0.0.23 (pre-alpha compiler; при обновлении toolchain перепроверить `std.sig`/probe — особенно `fn(move T)->U` generic map, `Chars` generic-fn ограничение и `T: Storable` drain).
