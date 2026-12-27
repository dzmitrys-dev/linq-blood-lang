# Phase 1: Foundation, Semantics Contract & Eager Core - Research

**Researched:** 2026-12-26
**Domain:** Blood 0.0.23 first-party package `linq` — package scaffold, frozen naming/semantics contract, eager `Seq<T>` core
**Confidence:** HIGH for stack, language constraints, API shapes, and semantics (verified by compiling, testing, and linting a complete Phase 1 probe on the installed Blood 0.0.23 toolchain); MEDIUM for three discretion points recorded in the Assumptions Log (`from_set` ownership choice, exact NaN helper wording, documentation language)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Implementation Decisions

#### Вход и источники
- **D-01:** Публичный вход eager-ядра — 7 свободных функций `linq.from_vec`, `linq.from_slice`, `linq.from_map`, `linq.from_set`, `linq.from_option`, `linq.from_str`, `linq.from_range` (плюс `linq.from_range_inclusive`) и одноимённые associated-функции `Seq.from_*` поверх одной реализации. Отдельного `linq.from(...)` нет: в Blood нет перегрузок, и `linq.from(...)` из EAGER-01 трактуется как это семейство `from_*`. — **Reversibility:** costly — имена публичного API и примеры во всех формах/документации зависят от них.
- **D-02:** `from_str(s: str) -> Seq<std.text.Char>` итерирует `s.chars()` (UTF-8 скаляры/кодовые точки), не байты и не строки; байтовая длина `str` vs количество символов документируется отдельно. — **Reversibility:** costly — смена типа элемента ломает сигнатуры и все использования.
- **D-03:** `from_map(move m: Map<K, V>) -> Seq<(K, V)>` через `Map.into_entries()`; порядок обхода Map (порядок вставки до `remove`) сохраняется. — **Reversibility:** costly — публичный тип элемента и порядок.
- **D-04:** `from_range(move r: std.Range) -> Seq<u64>` и `from_range_inclusive(move r: std.InclusiveRange) -> Seq<u64>` (плюс `Seq.from_range` / `Seq.from_range_inclusive`); конструктор `from_range(start, end)` не вводится, чтобы не конфликтовать по смыслу с будущим `range(start, count)` (C# count-семантика, EAGER-32). — **Reversibility:** costly — имена и сигнатуры публичного API.
- **D-05:** Владение при конструировании: `from_vec`, `from_map` (`into_entries`), `from_option` забирают элементы по move; `from_slice` (клонирует, `T: Clone`), `from_set` (`move s: Set<T>` потребляет контейнер, но элементы клонирует через `Set.items()`, `T: Clone`) и `from_str` создают owned-элементы; `from_range*` дают `u64`. Таблица move/clone по каждому источнику фиксируется в семантическом контракте. — **Reversibility:** costly — bounds `T: Clone` и семантика потребления источника являются публичным контрактом.

#### Ownership `Seq<T>`
- **D-06:** Все операторы и терминалы `Seq<T>` потребляют получатель: `move s: Seq<T>` → новый `Seq<U>` / `Seq<T>` либо owned-результат. Исходный `Seq` после цепочки недоступен (`use_after_move`); zero-clone; неразрушающие `*_cloned`-варианты в v1 не вводятся. Свободные не потребляющие функции над `[T]` — Phase 2 (EAGER-35). — **Reversibility:** costly — смена конвенции ломает каждый call site и публичный контракт.
- **D-07:** Владение параметров колбэков: `where` / `find` / `position` — предикат `T -> bool` (read-borrow); `select` — `(move T) -> U`; `filter_map` — `(move T) -> Option<U>`; `find_map` — `(move T) -> Option<U>` (zero-clone, первые `None` отбрасываются); `each` — `(move T) -> ()`; `min_by` / `max_by` — key selector `T -> K` (read-borrow, т.к. элемент возвращается); `aggregate` — `(move A, move T) -> A`. `map_ref` не вводится: `filter_map` — единственное документированное дополнение к System.Linq (PKG-03). — **Reversibility:** costly — сигнатуры замыканий в публичном API.
- **D-08:** Терминалы (`first*`, `last*`, `find*`, `position`, `min*`, `max*`, `aggregate`, `count*`, `any*`, `all*`, `each`, `to_*`) возвращают owned-значения (`T`, `Option<T>`, скаляры); `to_vec()` отдаёт внутренний `Vec<T>` без копирования. `Seq<T>` — непрозрачная обёртка: `priv items: Vec<T>`; публичная поверхность только через `from_*`, операторы и терминалы. — **Reversibility:** costly — смена модели владения/инкапсуляции затронет все call sites и тесты.

#### Пустые последовательности, ties, ошибки
- **D-09:** Пустая последовательность: `first` / `last` падают `std.NotFound`; `first_opt` / `last_opt` → `None`; `first_or_default` требует явный `T: Default` и возвращает `default(T)` на пустой (EAGER-26; это явный opt-in, `first_or(fallback)` и `last_or_default` в v1 не добавляются); `min` / `max` / `min_by` / `max_by` → `Option<T>` (`None` на пустой, без `fails`); `count()` → 0; `aggregate(seed, f)` → `seed`; `any` / `any_where` → `false`; `all_where` → `true` (вакуумно). — **Reversibility:** costly — публичные return-типы и failure-rows.
- **D-10:** Tie-breaking для `min_by` / `max_by`: при равных ключах побеждает первый встретившийся элемент (замена только при строго лучшем ключе), как в .NET `MinBy` / `MaxBy`; стабильность фиксируется в контракте и тестах. — **Reversibility:** costly — задокументированное детерминированное поведение и тесты.
- **D-11:** Единый error-surface для доменных ошибок — публичный негенеричный `enum linq.Error`; в Phase 1 вариант `DuplicateKey` (unit-вариант без payload). `to_map` объявляет `fails linq.Error` при дубликате ключа; в Phase 2 сюда добавляется вариант для `single` (>1 совпадение). `std.NotFound` / `std.Overflow` переиспользуются там, где они уже есть (first/last, sum). — **Reversibility:** costly — публичный тип ошибки, на который будут ссылаться другие формы API.
- **D-12:** NaN и overflow в семантическом контракте наследуют `std`, без linq-специфичных runtime-проверок: ordering/min/max следуют `std.Ord` (NaN — unordered; реализация может использовать `std.num.min/max` и `std.Ord.unordered` + `cmp`); hash-операции с NaN-ключами (`to_map` / `to_set` / `group_by` / `distinct`) документируются как несогласованное ограничение (NaN != NaN, lookup не находит); `sum` — `checked_add` + `fails std.Overflow` (EAGER-30, Phase 2); `aggregate` — ответственность пользовательского колбэка; обычная арифметика Blood — checked/trap. — **Reversibility:** reversible — политика документационная и может быть ужесточена позже без миграции.
- **D-13:** `aggregate(move s: Seq<T>, init: A, f: (move A, move T) -> A) -> A` — левая свёртка в порядке элементов; пустая последовательность возвращает `init`. Result-projector и вариант без seed не вводятся (роль projector'а играет `.select(...)` после aggregate; C#-таблица это поясняет). — **Reversibility:** costly — сигнатура публичного терминала.
- **D-14:** `to_map(move s, key: T -> K, val: (move T) -> V) fails linq.Error` (дубликат ключа → `linq.Error.DuplicateKey`) и `to_lookup(move s, key: T -> K, val: (move T) -> V) -> Map<K, Vec<V>>` (дубликаты дописываются в порядке встречи). Уточнение по результатам Blood 0.0.23 probe: key-selector читает `T` по заимствованию (иначе `use_after_move`), value-selector забирает `T` по move (zero-clone, без `T: Clone`); ключ вычисляется первым, проверка дубликата — до вычисления value. Варианты только с key-selector или только с парами не вводятся; для `Seq<(K, V)>` селекторы извлекают `p.0` / `p.1`. — **Reversibility:** costly — сигнатуры материализации.

#### Имена предикатных форм
- **D-15:** Предикатные варианты получают суффикс `_where`: `any()` (проверка непустоты, short-circuit на первом элементе) / `any_where(pred)`; `all_where(pred)`; `count() -> u64` / `count_where(pred) -> u64`. То же правило распространяется на будущие предикатные варианты, включая `[T]`-слой (`count_where`, EAGER-35). — **Reversibility:** costly — замороженный naming-контракт.
- **D-16:** `all()` без предиката не вводится: для произвольного `T` у него нет осмысленной generic-семантики; EAGER-24 трактуется как `any()` / `any_where(pred)` + `all_where(pred)`. Это зафиксированное уточнение EAGER-24. — **Reversibility:** reversible — добавление `all()` позже не сломает существующий код.

#### Зафиксированные ограничения Phase 1 (из PROJECT / REQUIREMENTS; заново не обсуждались)
- Пакет: `package.blood` (`name: "linq"`, `version`, `src: "src"`, namespace `linq`, MIT, `toolchain: "0.0.23"`), `package.lock` коммитится; один корневой пакет.
- Зависимости: runtime — только `pkg/sql` (`Dep { name: "sql", source: .Blood, caps: [.Clock] }`); test-only — `pkg/verify`, `pkg/sql.sqlite` (с `Grant { via: ["sql.sqlite", "bsqlite"], caps: [.Clock, .Fs, .Stdio] }`) и `pkg/sql.pg` по PKG-01 — перед планированием сверить caps ceiling/grants с локальной документацией 0.0.23 (STATE.md blocker). `caps` ceiling не пустой (`caps: []` запрещён); `sql.pg` не попадает в runtime-deps.
- В библиотечном пакете нет `main()` / `entry`; примеры — тесты/README или отдельный workspace-член в Phase 7.
- `blood check`, `blood test`, `blood lint` без ошибок; `blood-lint.json` настроен, включая политику `unmarked_copy` (`@derive(Copy)` / `linear` / `affine`); `{"lexicon": true}` совместим с именами.
- Контракт: канонические `snake_case`-имена System.Linq, один оператор на операцию, `filter_map` — единственное дополнение; C# mapping table frame и правила пустых/ties/ошибок/overflow/NaN/порядка/ownership-move документируются в репозитории (PKG-03, PKG-04).
- Blood 0.0.23 ограничения: нет `dyn`, перегрузок, blanket impl, generic trait methods, хранимых захватывающих замыканий, генераторов/макросов, импортов; `priv fn Type.method` виден только в своём файле; closures в заголовках `if` / `while` / `for` требуют скобок; `let` — mutable; без `;`; заголовки тестов — уникальные символы.

### Discretion агента
- Где именно и как разбить документы контракта (`docs/operators.md`, `docs/contract.md`, секции README) и в каком формате вести C#-таблицу — на усмотрение планировщика, при соблюдении PKG-03 / PKG-04.
- Конкретная раскладка `src/` (`src/eager/...` vs один файл), разбиение файлов и под-namespace внутри `namespace linq`.
- Детали `blood-lint.json` (какие структуры `@derive(Copy)`, какие в `affine`), точные derives у `linq.Error`.
- Внутренняя реализация операторов (циклы vs `std`-хелперы) и имена private-хелперов.
- Имена/организация тестовых файлов (`*_tests.blood`) и конкретные сообщения в тестах.

### Deferred Ideas (OUT OF SCOPE)
- None — discussion stayed within phase scope.
</user_constraints>

## Project Constraints (from AGENTS.md)

- **Language/toolchain:** Blood `0.0.23` (installed `blood 0.0.23 (#304e45c1, store vintage #ce5d0f30)`) only; no compiler fork/patch, no alternate compilers (BloodC/Transfusion), no `npx`/npm/pip/cargo as build stack. Pin `toolchain: "0.0.23"` in the single root `package.blood` (if a workspace is later added in Phase 7, `toolchain` and `grants` move to `workspace.blood`).
- **Package identity:** `package.blood` with `name: "linq"`, `version: "0.1.0"`, `src: "src"` (recommended), namespace `linq` in source files, MIT `LICENSE`. One root package; no `main()`/`entry` in the library package.
- **Runtime dependency boundary:** only `pkg/sql` (`Dep { name: "sql", source: .Blood, caps: [.Clock] }`); test-only `pkg/verify`, `pkg/sql.sqlite` and `pkg/sql.pg` with required grants (`sql.sqlite` -> `bsqlite`; `sql.pg` -> `pg`, `tls`, `tls.io`). `sql.pg`/`pg`/`tls` never runtime deps; `sql.pg`'s crypto/TLS is pre-alpha/unaudited and test-only.
- **Capabilities:** do not set `caps: []`; ceiling must be non-empty and must cover test-dep grant needs (verified all five `[.Clock, .Fs, .Stdio, .Net, .Random]` required when `sql.pg` is a test dep). No `ffi`, C sources, `@repr(C)`, `std.Unsafe`, or `dbg` in library code.
- **Naming:** Blood `snake_case` for functions/fields/files; UpperCamel types/variants; `from_*` constructors, `to_*` owned results, `as_*` views, `into_*` consuming; spell out `Error`/`Options`/`Config`/`Context`; no stutter; one canonical System.Linq-derived name per operation (`where`, `select`, `filter_map`, `index`, `take`, `skip`, `aggregate`, ...); no `filter`/`map` aliases; keep C# names only in the documentation mapping table. `blood-lint.json` with `{"lexicon": true, "allow": []}` must pass.
- **Contract deliverables:** naming contract (PKG-03), semantic contract for empty/ties/errors/overflow/NaN/ordering/ownership-move (PKG-04), C# mapping table frame, and `///` doc comments on every `pub` item.
- **Quality gates:** `blood check`, `blood test`, `blood lint` clean; lint findings (advice too, ideally zero) fixed via code or `blood-lint.json` (`affine` for move-only structs; `@derive(Copy)` where valid). `blood test` exits `2` on zero matches; CI uses unfiltered tests.
- **Blood 0.0.23 limitations to respect:** no `dyn`/trait objects, no stored capturing/effectful closures, no generators/`yield`, no macros/syntax extension, no blanket impls or generic trait methods or associated types/operator overloading, no imports (prelude names only; qualify others), no `?Discard` linear pipeline claim in v1; closures in `if`/`while`/`for`/`match` headers need parentheses; no trailing `;`; `let` bindings are mutable; `let mut`/`as`/`recur`/`region`/`|x|` legacy forms refused.
- **Performance/future quality:** preserve zero-clone consuming pipelines; avoid hidden clones (`Vec.get`, `Vec.filter`, `Map.get`, etc.); `std.Map`/`Set` are unseeded (not HashDoS-safe for untrusted keys) — use `std.SecureMap` only if a future untrusted-key path requires it; benchmarks/examples are Phase 7 except where Phase 1 requires docs/contract.

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| PKG-01 | Blood 0.0.23 package `linq` (`package.blood`: name, namespace, MIT, toolchain); runtime dep only `pkg/sql`; test-only `pkg/verify`, `pkg/sql.sqlite`, `pkg/sql.pg` (+ grants); no `main()` in library | Exact verified manifest + lock in Standard Stack / Package Legitimacy Audit; 9 locked deps; no `main`; verified `blood pkg lock --offline`, check/test; cached manifest quotes for caps/grants |
| PKG-02 | `blood check`, `blood test`, `blood lint` pass; lint config includes `unmarked_copy` policy | Verified probe: check ok, 28 tests pass dev+release, lint `0 lint findings` with `{"lexicon": true, "allow": []}`; `manual_for_else` fix pattern; `affine` schema verified; test fixture `@derive(Copy)` guidance |
| PKG-03 | Unified naming: canonical snake_case System.Linq names, one canonical operator per op, `filter_map` the only documented addition | Frozen list in Standard Stack / Code Examples; all names compiled and passed `blood lint` lexicon; `blood map --sig 'linq.*'` verified; `all()` absent per D-16; aliases anti-pattern |
| PKG-04 | Documented semantic contract: empty, ties, errors, overflow/NaN, ordering, ownership/move | Verified behaviour matrix in Architecture Patterns / Common Pitfalls + docs outline; probe tests cover empty, ties, NotFound, DuplicateKey, NaN, move/clone, order; Assumptions/Open Questions flag 2 wording decisions |
| EAGER-01 | Constructors accept `Vec<T>`, `[T]`, `Map<K,V>`, `Set<T>`, `Option<T>`, `str`, `Range`, (`InclusiveRange`) and return `Seq<T>` | Verified 8 free functions `linq.from_*` + 8 `Seq.from_*`; exact signatures/ownership in Standard Stack; probe tests for all sources (UTF-8 chars, Map order, Set order, ranges) |
| EAGER-02 | `where` filters by predicate preserving order | Verified signature `Seq.where<T>(move s, keep: T -> bool) -> Seq<T>`; capture test and order test pass |
| EAGER-03 | `filter_map` takes `(move T) -> Option<U>`, keeps only `.Some` | Verified signature/loop; order/drop-None test passes, non-Copy strings pass; closure captures locals |
| EAGER-04 | `select` projects `T -> U` | Verified signature `(move T) -> U`; owned projection test + capture test pass |
| EAGER-05 | `index` yields `(u64, T)` | Verified signature `Seq.index<T>(move s) -> Seq<(u64, T)>`; test asserts 0-based order |
| EAGER-21 | `take` / `skip` limit element count | Verified signatures; probe covers 0, len, >len, `u64.MAX`, empty, `skip.take`/`take.skip`; no underflow/saturation |
| EAGER-24 | `any`/`all` with/without predicate short-circuit (D-16 refinement) | Verified `any()`, `any_where(T->bool)`, `all_where(T->bool)` (no `all()`); probe tests empty rules and short-circuit call counters (1 / 2 calls) |
| EAGER-26 | `first`/`first_opt`/`first_or_default` and `last`/`last_opt`; empty `first`/`last` fail `std.NotFound` | Verified signatures, `fails { std.NotFound }`, `T: std.Default`; tests cover Some/None, empty failure via `try`, default on empty (`u64` and derived struct) |
| EAGER-29 | `find`, `find_map`, `position` return `Option` | Verified signatures; tests cover first match/none/empty; `find_map` skips `None` and consumes `T` |
| EAGER-31 | `min`, `max`, `min_by`, `max_by`, `aggregate`, `count` work with defined empty/tie semantics | Verified signatures + `std.num.min/max` and `Ord.unordered/cmp` tie/NaN rules; tests cover empty None, ties first, no-NaN, NaN skip, left fold/seed, count/count_where |
| EAGER-33 | `to_vec`, `to_map` (duplicate key error), `to_set`, `to_lookup`, `each` materialize | Verified signatures (with D-14 key-borrow/val-move correction); tests cover move `to_vec`, duplicate `linq.Error.DuplicateKey`, set dedup, lookup append/order, `each` order with capturing closure |
</phase_requirements>

## Summary

Phase 1 is greenfield: the repository currently has only `.gitignore`, `AGENTS.md`, and `.planning/` (verified `ls`). A complete throwaway implementation of the Phase 1 surface was built and exercised in `/tmp/opencode/linqprobe` on the installed Blood `0.0.23` toolchain: `blood check` is clean, 28 sibling `*_tests.blood` tests pass in dev and `--release`, `blood lint` reports `0 lint findings` with `{"lexicon": true, "allow": []}`, and `blood pkg lock --offline` reports `9 verified dependencies`. The probe also proved the empty-caps ceiling, test-dep grants, `sql.pg` test-only dependency, duplicate-key error path, UTF-8 char source, NaN rules, and external consumer callability (`linq.from_vec`, `linq.Seq.from_slice`, `linq.Error.DuplicateKey`) from a workspace consumer.

The implementation shape is settled: `namespace linq` with public `enum Error { DuplicateKey }` and opaque `pub struct Seq<T> { priv items: Vec<T> }`; eight free constructors `linq.from_*` and matching `Seq.from_*` associated functions delegating to one implementation; inherent generic `move`-receiver pipeline methods (`where`, `filter_map`, `select`, `index`, `take`, `skip`) and terminals (`any`, `any_where`, `all_where`, `first*`, `last*`, `find*`, `position`, `min*`, `max*`, `aggregate`, `count*`, `to_vec`, `to_map`, `to_set`, `to_lookup`, `each`). No extension traits, `dyn`, stored closures, or `main()` belong in this phase. The only contract correction forced by the language is D-14: `to_map`/`to_lookup` cannot take two `(move T)` selectors (second use fails `use_after_move`); the verified compiling form is key selector `T -> K` (read-borrow) followed by value selector `(move T) -> V` (owned, zero-clone).

**Primary recommendation:** Plan Phase 1 as (1) manifest/lock/lint scaffold with the exact verified `package.blood` (including non-empty caps ceiling and all grants), (2) one `namespace linq` core implementing the verified signatures from this research (record the D-14 key-borrow/val-move refinement and the D-12 std-helper NaN rule in `docs/contract.md`), (3) source/pipeline/terminal tests in sibling `*_tests.blood` files, (4) `docs/contract.md`, `docs/operators.md` (naming + C# mapping table frame), `README.md` skeleton, and MIT `LICENSE`, and (5) gate with `blood check && blood test && blood test --release && blood lint` plus manifest/document greps.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|-------------|----------------|-----------|
| Source constructors (`from_vec`, `from_slice`, `from_map`, `from_set`, `from_option`, `from_str`, `from_range`, `from_range_inclusive`; free + `Seq.from_*`) | Blood library core — eager `Seq<T>` (`namespace linq`, `src/`) | Package manifest (`package.blood`, std/capability boundary) | Native sources normalize into owned `Vec<T>` at the boundary: owned containers move, borrowed views clone (per-source table in contract); no service/FFI/network. |
| Pipeline operators (`where`, `filter_map`, `select`, `index`, `take`, `skip`) | Eager core — inherent generic methods on `Seq<T>` | — | `move s: Seq<T>` consuming methods preserve element order and avoid clones; wrapper type avoids forbidden extension-trait/blanket-impl and std-inherent name collisions. |
| Terminals / materializers (`any`, `any_where`, `all_where`, `first*`, `last*`, `find`, `find_map`, `position`, `min`, `max`, `min_by`, `max_by`, `aggregate`, `count`, `count_where`, `to_vec`, `to_map`, `to_set`, `to_lookup`, `each`) | Eager core — inherent methods on `Seq<T>` | Standard error types (`std.NotFound`; `std.Overflow` in Phase 2) / `linq.Error` | Return owned values/`Option`/`fails`; `to_vec` moves internal storage; absence is `Option`, failure is `fails`; no host services. |
| Domain error surface (`linq.Error { DuplicateKey }`) | Eager core public type (`namespace linq`) | — | Single non-generic enum shared by future forms; unit variant avoids payload/`Discard` issues; Phase 2 extends with `single` error variant. |
| Package scaffold, capability ceiling, grants, lint policy | Repository build/manifest tier (`package.blood`, `package.lock`, `blood-lint.json`) | Blood 0.0.23 toolchain (`blood pkg/toolchain`) | Pins toolchain/versions, isolates runtime `pkg/sql` from test-only deps, configures lint (`lexicon`, `unmarked_copy` policy), no runtime component. |
| Naming + semantics contract, C# mapping frame, README skeleton | Documentation tier (`docs/contract.md`, `docs/operators.md`, `README.md`) | `///` doc comments on public items | Frozen vocabulary and semantics shared by Phases 2–6; PKG-03/PKG-04 deliverables; no runtime effect. |
| Validation harness | Test tier (`src/*_tests.blood`, built-in `blood test`; `pkg/verify` test dep ready for later phases) | `blood check`/`blood lint` gates | Pure deterministic tests, no server/DB; side-effect-free core; reports via built-in assertions. |

## Standard Stack

### Core

| Library / Tool | Version | Purpose | Why Standard |
|----------------|---------|---------|--------------|
| Blood toolchain (`blood`) | `0.0.23` (`#304e45c1`, store vintage `#ce5d0f30`); pin `toolchain: "0.0.23"` | Compiler, type/ownership/effect checker, test runner, linter, package manager, docs map | Only installed/verified toolchain (`blood --version`); pre-1.0 has no back-compat, so pin and re-check `std.sig`/`pkg.sig` on bumps. |
| Blood `std` (built into 0.0.23) | ships with 0.0.23 | `Vec<T>`, `Map<K,V>`, `Set<T>`, `Option<T>`, `str`/`std.text.Chars`, `std.Range`/`InclusiveRange`, `std.Ord`/`num`, `std.Default`, `std.NotFound`, test harness | No third-party runtime needed for the eager core; supplies the source primitives and ordering/error types. |
| `pkg/sql` | `0.1.0` (`source: .Blood`, `caps: [.Clock]`, lock hash `blake3:4629c754...`) | Runtime interface dependency required by PKG-01 (no Phase 1 eager code uses it; typed SQL builder uses it Phases 5–6) | Only runtime dep allowed (`PROJECT`); pinned tag `v0.0.23`, pure std, no FFI/FS/network (`pkg/sql/package.blood:1-5`), locked. |
| `pkg/verify` | `0.1.0` (`source: .Blood`, no caps) | Test-only property/differential testing library (ready for Phase 2/3; manifest/lock required by PKG-01) | `test_deps` only; not fetched by consumers; verified resolution/lock (`blood pkg lock --offline`). |
| `pkg/sql.sqlite` (+ `bsqlite`) | `0.1.0` each (`source: .Blood`, caps `[.Clock, .Fs, .Stdio]`) | Test-only SQLite `sql.Db` adapter for Phase 5/6 integration; manifest/lock required by PKG-01 | Requires `Dep ... caps` plus `Grant { via: ["sql.sqlite", "bsqlite"], caps: [.Clock, .Fs, .Stdio] }`; verified. |
| `pkg/sql.pg` (+ `pg`, `pool`, `tls`, `tls.io`) | `0.1.0` each (`source: .Blood`, caps `[.Clock, .Fs, .Net, .Random]`) | Test-only PostgreSQL adapter per PKG-01/SQL-12 (golden SQL/live later; no PG server in Phase 1) | Requires grants for `pg`, `tls`, `tls.io`; all `test_only: true` in lock; pulls unaudited crypto/TLS but never runtime/consumer-shipped. Verified caps ceiling/grants; resolves STATE.md blocker. |
| Clang (`$BLOOD_CC`) | 21.1.8 installed (needs 16+) | Native codegen/linking for `blood test`/native builds | Host prerequisite only; no C sources or FFI in this repo. |
| Git | 2.53.0 | Commit `package.lock`, code, docs | Repository/lock hygiene; `package.lock` must be committed. |

### Supporting Standard APIs (exact signatures from 0.0.23 `std.sig`)

| API | Exact signature (quoted from local `std.sig`) | Purpose / Use |
|-----|-----------------------------------------------|---------------|
| `std.Map.into_entries` | `fn std.Map.into_entries<K, V>(move m: Map<K, V>) -> Vec<(K, V)>` | `from_map`: consumes Map and preserves entry order without `Clone` bounds. |
| `std.Map.push_entry` | `fn std.Map.push_entry<K: std.Eq + std.Hash, T>(mut m: Map<K, Vec<T>>, move k: K, move item: T)` | `to_lookup`: append duplicate key values in encounter order. |
| `std.Set.items` | `fn std.Set.items<T: std.Clone>(s: Set<T>) -> Vec<T>` | `from_set`: copies items in set entry order; `T: Clone`. |
| `std.text.chars` / `Chars` | `struct std.text.Chars { pub s: view str, pub at: u64 }`; `fn std.text.chars(s: view str) -> std.text.Chars`; `impl std.Iter<std.text.Char> for std.text.Chars` | `from_str`: iterate Unicode scalars (`Char = u32 where ...`). |
| `std.text.Char` | `type std.text.Char = u32 where self < 1114112 && (self < 55296 || self > 57343)` | Element type of `from_str`; supports `==` and `.to_u64()` in probe; lacks generic `std.Eq` impl (see Pitfalls). |
| `std.Range` / `std.InclusiveRange` | `struct std.Range { pub cur: u64, pub end: u64 }`; `struct std.InclusiveRange { pub cur: u64, pub end: u64, pub done: bool }`; `std.iter.range(start,end)` / `std.iter.range_inclusive(start,end)` | `from_range` / `from_range_inclusive` sources (`impl std.Iter<u64>`). |
| `std.num.min` / `std.num.max` | `fn std.num.min<T: std.Ord>(move a: T, move b: T) -> T`; `fn std.num.max<T: std.Ord>(move a: T, move b: T) -> T` | `Seq.min` / `Seq.max`; docs: returns `a` when equal, NaN loses to the other operand. |
| `std.Ord` | `fn std.Ord.cmp(a: Self, b: Self) -> Ordering`; `fn std.Ord.unordered(v: Self) -> bool` | `min_by`/`max_by` key comparison; `unordered` identifies NaN/unordered keys. |
| `std.Default` | `fn std.Default.default() -> Self from {}` | `first_or_default` (`T.default()`), explicit `T: std.Default` bound only. |
| `std.NotFound` / `std.Overflow` | `struct std.NotFound {}`; `struct std.Overflow {}` | Failure types for `first`/`last`; future `sum` (Phase 2); reuse std types (D-11). |
| `std.Vec.get_view` / `std.Vec.get_cloned` | `fn std.Vec.get_view<T>(v: std.Vec<T>, i: u64) -> std.Option<view T>` (etc.) | Future/non-consuming lookup; Phase 1 consumes `items` directly, avoid `Vec.get` clones/traps. |
| `std.slice.to_vec` | `fn std.slice.to_vec<T: std.Clone>(xs: [T]) -> Vec<T>` | Test helper to create `Vec<T>` from literal arrays in tests (verified). |
| `std.test.assert_eq` / `assert` | `std.test.assert_eq(label, got, want)`; built-in `assert` in tests | Test assertions; use `assert` for `std.text.Char` comparisons and boolean checks. |

**Installation (verified in probe):**

```bash
# Toolchain already installed: blood 0.0.23 (#304e45c1), Clang 21.1.8
blood pkg lock --offline   # writes package.lock; reports "9 verified dependencies"
blood pkg fetch --offline  # reports 9 verified dependencies (cache; omit --offline in fresh CI)
blood check
blood test
blood test --release
blood lint
```

**Toolchain / package notes (verified):**
- Do not use `caps: []`. With `sql.pg` as a test dep, `caps: [.Clock, .Fs, .Stdio]` fails `pg exceeds ... capability Net`; `[.Clock, .Fs, .Stdio, .Net]` fails `capability Random`; the minimal verified ceiling is `caps: [.Clock, .Fs, .Stdio, .Net, .Random]` (or omit `caps`, but then no explicit ceiling). `test_caps` does not replace `caps` for dependency grants (`caps: [.Clock] + test_caps: [...]` still failed `bsqlite ... Fs`).
- `toolchain` and `grants` are root-only in a workspace: when testing a workspace consumer, putting `toolchain`/`grants` in a member `package.blood` is refused (`field 'toolchain' is root-only ...`, `grants are approved only in the root workspace.blood or package.blood`). In the Phase 1 single-package repo, both belong in root `package.blood`.
- External consumer (`/tmp/opencode/lqws`, package renamed `linq`) compiled with `Dep { name: "linq", caps: [.Clock] }` and successfully called `linq.from_vec`, `linq.Seq.from_slice`, and `linq.Error.DuplicateKey`; consumer grant is `.Clock` because of the transitive `sql` dependency (document in README).
- Splitting core files inside `src/` is allowed only if they stay in `namespace linq`; a `namespace linq.sub` sibling failed to see `Seq` (`unbound_name`) — see Architecture Patterns.

## Package Legitimacy Audit

> Blood has no npm/PyPI/crates registry for this package; all dependencies are first-party Blood packages (`source: .Blood`) resolved from `anomalyco/blood` at the compiler's `refs/tags/v0.0.23` release tag and pinned with blake3 hashes in `package.lock`. `blood pkg lock --offline` reported `9 verified dependencies`; no registry gate (`npm`/`pip`/`cargo`) applies and no community/slopsquatted packages are involved.

| Package | Registry / Source | Version | Locked hash (`package.lock`) | Scope | Verdict | Disposition |
|---------|-------------------|---------|------------------------------|-------|---------|-------------|
| `sql` | `.Blood` — `anomalyco/blood` tag `v0.0.23` (commit `f3fc22cb...`) | `0.1.0` | `blake3:4629c754a6534ac50d9d9d8a9594e36ab065b7bf7fc43f170ddf542333f7a7a1` | runtime (`deps`; caps `[.Clock]`; lock lines 34–41) | OK | Approved (only runtime dep) |
| `verify` | `.Blood` — same tag/commit | `0.1.0` | `blake3:7f1213f55720b3b0205d1ee4b18657644a33faf885cdbeb1ea8a20c04e422ead` | test (`test_deps`, no caps; lock lines 89–97) | OK | Approved test-only; not fetched by consumers |
| `sql.sqlite` | `.Blood` — same tag/commit | `0.1.0` | `blake3:d847546362231a253a3e6ef11ee8c8d556d2ee35797b451dc00de36ea1424ee5` | test (`test_deps`, caps `[.Clock, .Fs, .Stdio]`; lock lines 56–65) | OK | Approved test-only |
| `sql.pg` | `.Blood` — same tag/commit | `0.1.0` | `blake3:9c3396d6ae5032aa44dfe56be954b821ab473029bc9c308bf1d0df88603edfe1` | test (`test_deps`, caps `[.Clock, .Fs, .Net, .Random]`; lock lines 44–53) | OK for supply chain (pinned first-party); crypto/TLS caveat | Approved test-only; never runtime/production |
| `bsqlite` | `.Blood` (transitive of `sql.sqlite`) | `0.1.0` | `blake3:4075b713203aec2f36d0313fe8a335ba8d6973f8a2fa26412854b11e6e87e520` | test transitive (`test_only: true`; lock lines 3–11) | OK | Approved test-only |
| `pg` | `.Blood` (transitive of `sql.pg`) | `0.1.0` | `blake3:59ed4c5726c5f54f4e4f3f1649b7bcbb2ef76eadbe45cdc7dfe67aacc0de2840` | test transitive (lock lines 13–22) | OK | Approved test-only |
| `pool` | `.Blood` (transitive of `sql.pg` via `pg`) | `0.1.0` | `blake3:e38b6d11e0d7f5500e24d2acd42c2920424e56ad9aec06226acffa4286958c1d` | test transitive (lock lines 24–31) | OK | Approved test-only |
| `tls` | `.Blood` (transitive of `sql.pg`/`pg`) | `0.1.0` | `blake3:0fc3519b29a4a027a03da5eaa22d50248e6969b880cc2a98cc9ad513e634369e` | test transitive (lock lines 67–75) | OK (unaudited crypto/TLS caveat) | Approved test-only |
| `tls.io` | `.Blood` (transitive of `sql.pg`/`pg`) | `0.1.0` | `blake3:3fcfe5968dffca7ee721e4322cd84e04cbe50f74a805190272bb7936d453d69c` | test transitive (lock lines 77–86) | OK (unaudited crypto/TLS caveat) | Approved test-only |

**Packages removed due to `[SLOP]` verdict:** none.
**Packages flagged suspicious `[SUS]`:** none (all first-party locked). Caveat: `sql.pg`/`pg`/`tls`/`tls.io` are test-only and carry Blood's pre-alpha, unaudited crypto/TLS warning (`~/.cache/blood/v1/pkgs/9c33.../package.blood:1-6`: "cryptography and TLS are EARLY PRE-ALPHA and UNAUDITED. Do not use them in production."); they are never part of `deps`, never fetched by consumers, and Phase 1 does not run them.

## Architecture Patterns

### System Architecture Diagram

```text
Native Blood sources: Vec<T>, [T], Map<K,V>, Set<T>, Option<T>, str, std.Range, std.InclusiveRange
        │
        │  linq.from_vec / from_slice / from_map / from_set / from_option / from_str /
        │  from_range / from_range_inclusive   (same logic via Seq.from_* companions)
        ▼
   Seq<T> { priv items: Vec<T> }   (namespace linq; opaque, owned)
        │
        ├─ where(T -> bool)                  ──▶ Seq<T>      preserves order, borrows predicate
        ├─ filter_map((move T) -> Option<U>) ──▶ Seq<U>      drops .None, preserves order
        ├─ select((move T) -> U)             ──▶ Seq<U>
        ├─ index()                           ──▶ Seq<(u64, T)>  (0-based)
        ├─ take(n) / skip(n)                 ──▶ Seq<T>      saturating bounds, order preserved
        │
        └─ terminals (owned results):
             any() / any_where(pred) / all_where(pred) ──▶ bool        (short-circuit; no all())
             count() / count_where(pred)                ──▶ u64
             first() / last()      fails { std.NotFound } ──▶ T         (empty fails)
             first_opt() / last_opt()                   ──▶ Option<T>
             first_or_default()  [T: std.Default]       ──▶ T
             find(pred)                                 ──▶ Option<T>
             find_map((move T) -> Option<U>)            ──▶ Option<U>
             position(pred)                             ──▶ Option<u64>
             min() / max() / min_by(key) / max_by(key)  ──▶ Option<T>
             aggregate(init, (move A, move T) -> A)     ──▶ A
             to_vec()                                   ──▶ Vec<T>    (moves internal storage)
             to_map(key, val)      fails { Error }      ──▶ Map<K,V>
             to_set()                                   ──▶ Set<T>
             to_lookup(key, val)                        ──▶ Map<K, Vec<V>>
             each((move T) -> ())                       ──▶ ()

No lazy/SQL path in Phase 1: pkg/sql, pkg/verify, pkg/sql.sqlite, pkg/sql.pg are manifest/lock/test-dep only here.
```

### Recommended Project Structure

```text
linq-blood-lang/
├── package.blood          # name "linq", version, src "src", toolchain "0.0.23",
│                          # caps all five, deps sql, test_deps verify/sql.sqlite/sql.pg, grants
├── package.lock           # committed; 9 locked deps (sql runtime; 8 test_only)
├── blood-lint.json        # {"lexicon": true, "allow": []}; add "affine": ["linq.Type", ...] if needed
├── LICENSE                # MIT
├── README.md              # skeleton: status, install/dep/grant lines, quick eager example, links to docs
├── AGENTS.md              # existing project instructions; keep GSD/stack sections
├── docs/
│   ├── contract.md        # PKG-04: ownership/move, empty, ties, errors, overflow/NaN, ordering contracts
│   └── operators.md       # PKG-03: canonical vocabulary + C# System.Linq mapping table frame
└── src/
    ├── lib.blood          # namespace linq — Error, Seq<T>, constructors, operators, terminals (or split below)
    ├── eager/             # optional split (same `namespace linq`!), e.g. seq.blood, sources.blood, ops.blood
    ├── source_tests.blood # or lib_tests.blood split by concern; sibling *_tests.blood discovered by blood test
    ├── pipeline_tests.blood
    └── terminal_tests.blood
```

- **File split constraint (verified):** splitting `Seq` and its methods across `src/seq.blood` + `src/ops.blood` in the same `namespace linq` compiles (priv field access/construction works across sibling files in the same package+namespace). A sub-namespace (`namespace linq.sub`) in a sibling file fails with `unbound_name: Seq is not bound`; keep Phase 1 core files in `namespace linq` (folders may differ, namespace may not). `priv fn` is visible only in its own file; use `priv fn` helpers only where called or keep helpers `pub`? Keep internal helpers in same file or same namespace (sibling private free functions callable by short name per `blood guide language`).
- Documentation files are written in English for the public Blood/HOL community `[ASSUMED]` (see Assumptions A3); `///` doc comments on every `pub` item are required regardless.
- `priv items` is opaque: external consumers cannot read it (consumer probe accessed only public API). Tests in sibling files should use public terminals; same-file tests could access `priv` via test title starting `Name.` if ever required (not recommended).
- `blood new --lib` scaffold files (`.gitattributes` `* text=auto eol=lf`, `.gitignore`) are optional additions; `.gitignore` already exists in repo and `AGENTS.md` is curated — do not overwrite `AGENTS.md` or lose GSD/stack sections.

### Pattern 1: Owned opaque `Seq<T>` + paired free/associated constructors

Free functions and `Seq.from_*` are both public per D-01; one implementation, companion delegates. Verified exact signatures (`src/lib.blood:5-107`):

```blood
@derive(Copy, Eq, Show)
pub enum Error {
    DuplicateKey
}

pub struct Seq<T> {
    priv items: Vec<T>
}

pub fn from_vec<T>(move items: Vec<T>) -> Seq<T> { Seq { items: items } }

pub fn Seq.from_vec<T>(move items: Vec<T>) -> Seq<T> {
    from_vec(move items)
}
```

- `linq.Error` derive set `Copy, Eq, Show` is the verified probe choice `[ASSUMED]` (A4; derives were planner discretion).
- Constructors: `from_vec`, `from_slice`, `from_map`, `from_set`, `from_option`, `from_str`, `from_range`, `from_range_inclusive`; each has `Seq.from_*`.
- No `linq.from(...)` single entry and no `from_range(start, end)` (reserved for future C# count-semantics `range(start, count)`, EAGER-32).

### Pattern 2: Consuming move-receiver pipeline (zero-clone)

Every operator takes `move s: Seq<T>`, iterates `for x in move s.items`, builds a fresh `let out: Vec<...> = []`, and returns `Seq { items: out }`. Verified implementations (`src/lib.blood:109-167`):

```blood
pub fn Seq.where<T>(move s: Seq<T>, keep: T -> bool) -> Seq<T> {
    let out: Vec<T> = []
    for x in move s.items {
        if keep(x) { out.push(x) }
    }
    Seq { items: out }
}

pub fn Seq.filter_map<T, U>(move s: Seq<T>, f: (move T) -> Option<U>) -> Seq<U> {
    let out: Vec<U> = []
    for x in move s.items {
        if f(x) is .Some(v) { out.push(v) }
    }
    Seq { items: out }
}

pub fn Seq.select<T, U>(move s: Seq<T>, f: (move T) -> U) -> Seq<U> {
    let out: Vec<U> = []
    for x in move s.items { out.push(f(x)) }
    Seq { items: out }
}
```

- No `from { ... }` provenance rows were needed for these eager generic callbacks in 0.0.23; plain `(move T) -> U` / `T -> bool` compiled and passed.
- Callbacks are inline closures and may capture local variables, including mutating them (verified: `where`, `select`, `filter_map`, `aggregate`, `each` counters/accumulators).
- `.where { ... }` on a named `Seq` local consumes it; any later use fails `use_after_move` (verified). Free-function calls with named owned sources need `move` at call site (`from_vec(move v)`, `from_map(move m)`); temporaries need no keyword.

### Pattern 3: Terminals — `Option`, `fails`, `std` error reuse, `linq.Error`

```blood
pub fn Seq.first<T>(move s: Seq<T>) -> T fails { std.NotFound } {
    for x in move s.items { return x }
    fail std.NotFound {}
}

pub fn Seq.first_or_default<T: std.Default>(move s: Seq<T>) -> T {
    for x in move s.items { return x }
    T.default()
}

pub fn Seq.to_map<T, K: std.Eq + std.Hash, V>(
    move s: Seq<T>,
    key: T -> K,              // D-14 refinement: key borrows T, value consumes T
    val: (move T) -> V,
) -> Map<K, V> fails { Error } {
    let out: Map<K, V> = Map.new()
    for x in move s.items {
        let k = key(x)
        if out.contains(k) { fail Error.DuplicateKey }
        out.insert(k, val(x))
    }
    out
}
```

- **Exact failure syntax:** `fails { std.NotFound }` / `fails { Error }` (braced failure set); `fail std.NotFound {}` / `fail Error.DuplicateKey` at raise sites. D-14 prose `fails linq.Error` means this failure row.
- `first`/`last` loop moves elements and returns owned value; `last` keeps `Option<T>` and finishes `out ?? fail std.NotFound {}`; `to_vec` simply returns `s.items` (verified no copy).
- `to_map` checks `out.contains(k)` (borrow) before moving `k` into `insert`; on duplicate, `val(x)` is not evaluated and `Error.DuplicateKey` is raised; `to_lookup` uses `out.push_entry(k, v)` (std handles new key / append duplicate in encounter order).
- `min`/`max` use `std.num.min(best, x)` / `std.num.max(best, x)`; `min_by`/`max_by` use `std.Ord.unordered` + `std.Ord.cmp` via private `key_better_min`/`key_better_max` helpers (verified). This matches std's documented "NaN is unordered; min/max skip it" and first-on-tie behavior; `[ASSUMED]` interpretation of D-12 "без runtime-проверок" as no linq-specific validation/trapping (see Open Questions if a strictly branchless `<` wording is preferred).

### Pattern 4: Exact semantics matrix (content for `docs/contract.md`)

**Constructors / ownership:**

| Constructor | Source parameter | Ownership / clone | Element type / order |
|---|---|---|---|
| `from_vec` | `move items: Vec<T>` | moves ownership, zero clone | `T`; Vec order |
| `from_slice` | `xs: [T]` (borrowed slice) | clones each item (`T: std.Clone`); source untouched | `T`; slice order |
| `from_map` | `move m: Map<K,V>` | `Map.into_entries()` moves `(K,V)` without `Clone` | `(K,V)`; Map entry order (insertion until `remove`) |
| `from_set` | `move s: Set<T>` (recommended `[ASSUMED]`, see Assumptions) | `Set.items()` clones (`T: Clone + Eq + Hash`); set entry order | `T`; Set entry order (insertion until removal; verified [3,1] for inserts 3,1,3) |
| `from_option` | `move o: Option<T>` | moves `Some` payload; `None` → empty | `T`; 0 or 1 |
| `from_str` | `s: str` (borrowed) | chars are copied scalars into owned `Vec<Char>`; source reusable | `std.text.Char` (UTF-8 scalar); char order; `str.len()` is bytes, not count |
| `from_range` | `move r: std.Range` | yields owned `u64` | `u64`; `[cur, end)`; empty if `cur >= end` (via `std.iter.range`) |
| `from_range_inclusive` | `move r: std.InclusiveRange` | yields owned `u64` (uses std `done` flag) | `u64`; inclusive both ends |

**Callback ownership:**

| Operator / terminal | Callback type | Ownership of element |
|---|---|---|
| `where` / `find` / `position` / `any_where` / `all_where` / `count_where` | `T -> bool` | read-borrow element (element later moved/kept as needed) |
| `select` | `(move T) -> U` | consumes element; `U` generic, zero clone |
| `filter_map` | `(move T) -> Option<U>` | consumes; `None` drops, `Some(v)` kept in order |
| `find_map` | `(move T) -> Option<U>` | consumes until first `Some`; `None` skipped |
| `each` | `(move T) -> ()` | consumes; visits all in order |
| `min_by` / `max_by` | `T -> K` where `K: std.Ord` | key borrows, winning element returned owned; tie keeps first |
| `to_map` / `to_lookup` | `key: T -> K`, `val: (move T) -> V` | key borrows first, then val consumes (D-14 correction, verified) |
| `aggregate` | `(move A, move T) -> A` | consumes accumulator and element; left fold |

**Empty sequence rules:** `first` / `last` → fail `std.NotFound`; `first_opt` / `last_opt` → `None`; `first_or_default` → `T.default()` (requires explicit `T: std.Default`; no `first_or`, no `last_or_default`); `min` / `max` / `min_by` / `max_by` → `None` (no `fails`); `count` / `count_where` → `0`; `aggregate(init, f)` → `init`; `any` / `any_where` → `false`; `all_where` → `true`; `find` / `find_map` / `position` → `None`; `where` / `filter_map` / `select` / `index` / `take` / `skip` → empty `Seq`; `to_vec` → empty `Vec`; `to_map` / `to_set` / `to_lookup` → empty map/set; `each` → no calls.

**Ties / ordering / NaN:** `min`/`max` follow `std.num.min`/`max` (equal returns first argument; NaN operand loses to the other operand; two NaNs stay NaN); `min_by`/`max_by` keep the first element on equal keys (replace only on strictly better key) and treat unordered (NaN) keys as losing to ordered keys / first if all unordered (probe-verified with `Entry` ties and `FKey` NaN); `where`/`filter_map`/`select`/`index`/`take`/`skip`/`each`/`to_lookup` preserve encounter order; `from_map`/`to_lookup` key order is insertion order while no `remove` happens (`Map` docs); `to_lookup` duplicate values append in encounter order. Hash keys with NaN follow `std.Map`/`Set` limitation: `NaN != NaN`, `Map.contains(NaN)` is false, repeated NaN keys insert separately, lookup misses (verified: `to_map` over `[NaN, NaN, 1.0]` has `len() == 3` and `lookup(NaN) == None`; no `DuplicateKey` raised; documented, not runtime-guarded). `+0.0`/`-0.0` are equal/hash-compatible per std docs.

**Error surface:** `linq.Error` is public non-generic enum with Phase 1 unit variant `DuplicateKey`; `to_map` raises it on duplicate key (first duplicate in iteration order). `std.NotFound` reused for `first`/`last`; `std.Overflow` reserved for `sum` Phase 2; `Option` used for absence (`*_opt`, `find`, `find_map`, `position`, `min*`, `max*`). No other error variants or payloads in Phase 1.

**Overflow / numeric policy:** normal Blood arithmetic is checked/traps (no `@overflow(wrap)` in normal code); `aggregate` arithmetic is user callback responsibility; `count`/`position`/`index` use `u64`; `take`/`skip` compare counts and never subtract (avoid underflow; verified `skip(u64.MAX)` and `take(u64.MAX)`); Phase 2 `sum` will use `checked_add` + `fails std.Overflow` (EAGER-30), `average -> f64` (EAGER-30/31). `from_range_inclusive` relies on `std.InclusiveRange`'s `done` flag for endpoint edge safety.

### Anti-Patterns to Avoid

- **Extension trait on `Vec`/`Map`/`Set`/`Option`/`str`/`[T]` or blanket impl over `std.Iter`:** refused (`not_built_yet: trait_call`, `blanket_impl`, `dot_call: no method`) or silently shadows `std` inherent methods; use wrapper `Seq<T>` inherent methods and free functions.
- **D-14 both `(move T)` selectors:** impossible to call twice on one element (`use_after_move`); do not "fix" with `T: Clone`/clone; use key `T -> K` borrow + val `(move T) -> V`.
- **Storing closures or `dyn`:** `dyn` is `unsupported_type`; stored callbacks must be capture-free `fn` pointers (lazy Phase 3) or inline closures in eager calls. Do not design Phase 1 around stored callbacks.
- **Public `items` field / tuple struct leak:** D-08 requires opaque `priv items: Vec<T>`; return values only through `to_vec`/terminals.
- **Cloning in operators:** `where`/`select`/`filter_map`/`take`/`skip`/`min_by`/`max_by` must consume/move `T` without `Clone` bounds; do not use `Vec.get`/`Vec.filter`/`Vec.map` (they clone).
- **Introducing aliases:** no `filter`, `map`, `fold`/`reduce`, `all()`, `first_or(fb)`, `from(...)`, or `_cloned` variants in Phase 1 (`filter_map` is the only addition; D-15/D-16).
- **Replacing std errors with custom ones:** reuse `std.NotFound` for first/last and `std.Overflow` later; only domain duplicates/multi-match use `linq.Error`.
- **Building a workspace for Phase 1 examples:** no `main()` in library package; keep tests as `*_tests.blood`/README snippets; workspace belongs to Phase 7 if needed.
- **Hand-editing `package.lock` or skipping lock:** use `blood pkg lock` and commit generated lock; never hand-roll hashes.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---|---|---|---|
| Manifest dependency/capability resolution | Hand-written lockfile / hardcoded hashes / manual grants guessing | `blood pkg add ... --test` to print exact `Dep`/`Grant` lines, then `blood pkg lock [--offline]` and commit `package.lock` | Tool verifies tag `v0.0.23`, blake3 hashes, caps ceiling and transitive grants; `blood check` enforces ceilings |
| Lint policy | Disabling lint or ad-hoc `allow` | `blood-lint.json` with `{"lexicon": true, "allow": []}`; `@derive(Copy)` for copyable structs; `"affine": ["linq.Type"]` for intentional move-only structs; `for ... else` for searches | Built-in lints enforce naming lexicon and `unmarked_copy`; verified 0 findings |
| Test harness/assertions | Custom assert/printing framework | Built-in `blood test`, `assert`, `std.test.assert_eq`; `*_tests.blood` siblings; `provide` only when needed | Zero setup, exit code contract, release mode available; no Node/Python needed |
| Source extraction | Manual byte indexing, manual UTF-8 decode, `str.len()` as char count | `s.chars()` (`std.text.Chars`), `Map.into_entries()`, `Set.items()`, `std.iter.range`/`range_inclusive`, `std.Range`/`InclusiveRange` | Handles scalar boundaries, ownership/order, inclusive edge `done` flag correctly; avoids UTF-8 boundary traps |
| Generic ordering/min/max compare | Custom ads-hoc NaN/ordering logic | `std.num.min`/`max`, `std.Ord.cmp`, `std.Ord.unordered`, `std.num.by_key` | Std documents equal→first, NaN unordered/skipped; avoids inconsistency with `Vec.sort`/`Ord` |
| Default values | Manual zero/empty constructors | `T.default()` with explicit `T: std.Default` only in `first_or_default` (test `@derive(std.Default)` fixtures) | Explicit opt-in, no hidden fallback for `first`/`last` |
| Error/absence plumbing | Custom Result wrapper/exception/panic-style sentinel | `Option<T>`, `fails { E }`, `?`, `??`, `fail`, `try` in tests | Idiomatic Blood effects; typed rows checked; no hidden panics |
| Iterating/mutating owned `Vec` in operators | `Vec.get` / `Vec.remove(0)` / `Vec[i]` on user index | `for x in move s.items`, `push`, `len`; `get_view`/`get_cloned` only where non-consuming borrow is needed | Avoids hidden clones, bounds traps and O(n²) shifts |
| Env/tool availability checks | Custom shell bootstrap for compiler/caps | `blood --version`, `blood toolchain list`, `blood pkg fetch --offline`, `blood check` | Toolchain already installed/cached; checks are authoritative |

## Common Pitfalls

### Pitfall 1: D-14 two `(move T)` selectors cannot compile

**What goes wrong:** writing `to_map(move s, key: (move T) -> K, val: (move T) -> V)` makes the second selector use `x` after the key moved it: `[access] rejected use_after_move` (verified with probe `to_map_both_moves`).
**Why:** Blood values are affine/moved by value; no implicit borrow/Clone between two consuming callbacks.
**How to avoid:** use `key: T -> K` (read-borrow) evaluated first, then `val: (move T) -> V`; check duplicate with `out.contains(k)` before moving `k` into `insert` and calling `val(x)`. For `to_lookup` use `Map.push_entry(k, v)` (no `lookup` clone; `Map.push_entry` exists in std). Document refinement in `docs/contract.md` and `docs/operators.md`.
**Warning signs:** `use_after_move` at `val(x)`; `trait_impl` missing `Clone` if you add `T: Clone` workaround.

### Pitfall 2: `caps` ceiling vs test-only grants and workspace root-only fields

**What goes wrong:** `caps: []` or `caps: [.Clock]` fails when adding `pkg/sql`/`sql.sqlite`/`sql.pg` test deps: `cannot grant 'sql' capability .Clock`, `bsqlite exceeds its package.blood edge: capability Fs exceeds ... own caps ceiling`, `pg exceeds ... capability Net/Random`. In a workspace, toolchain/grants in a member manifest are refused.
**Why:** 0.0.23 checks a package's own `caps` ceiling against every `Dep`/`Grant` edge including `test_deps` grants; workspace root owns `toolchain`/`grants`.
**How to avoid:** single package: omit `caps` or declare non-empty `caps: [.Clock, .Fs, .Stdio, .Net, .Random]` (minimal verified with all four test deps); include exact grants from `blood pkg add`; keep `sql.pg` in `test_deps` only; in Phase 7 workspace, move toolchain/grants to `workspace.blood`. Commit `package.lock` (`9 verified dependencies`).
**Warning signs:** `exceeds ... own caps ceiling`, `grants are approved only in the root workspace.blood`, `field 'toolchain' is root-only`, `sql.pg` appearing under `deps`, `test_only` missing on transitive lock entries.

### Pitfall 3: Lint findings (`manual_for_else`, `unmarked_copy`, `unused_closure_param`)

**What goes wrong:** manual `any`/`all` loops emit `advice lint[manual_for_else]`; test value structs holding only Copy fields emit `advice lint[unmarked_copy]`; unused closure params emit warning. `"lexicon": true` may also reject non-idiomatic names (though all canonical Phase 1 names passed).
**Why:** Blood lint prefers `for ... else` searches, explicit `@derive(Copy)`/`linear struct`/`"affine"` decisions, and named/underscore params.
**How to avoid:** implement `any`/`any_where`/`all_where` with `for x in move s.items { ... break true/false } else { false/true }`; derive `@derive(Copy)` on copyable test structs (e.g. `Entry`, `FKey`), use `linear struct` or `"affine": ["linq.Entry"]` only when intentionally move-only; use `_x` for deliberately unused params; run `blood lint` (verified `ok: 0 lint findings`).
**Warning signs:** `advice lint[unmarked_copy]`, `manual_for_else`, `unused_closure_param`, nonzero lint findings.

### Pitfall 4: Ownership, opaque fields, and cross-file/cross-namespace access

**What goes wrong:** moving `s.items` from a `Seq` defined in another namespace fails; external consumer accessing `.items` fails; using `s` after `.count()`/`.where()` gives `use_after_move`; passing a named `Vec` to `from_vec(v)` without `move v` fails (`move` arg required); sub-namespace sibling cannot see `Seq`.
**Why:** D-06 consuming pipeline; D-08 opaque priv field; Blood privacy home rules and move semantics.
**How to avoid:** keep all core files in `namespace linq` (subfolders allowed); construct and destructure `Seq` only in home namespace; use `move s.items` loops; tests assert `use_after_move` indirectly by consuming fresh sequences rather than reusing; call `from_vec(move v)`/`from_map(move m)` for named sources; document that `Seq` is single-use.
**Warning signs:** `use_after_move`, `unbound_name: Seq`, `privacy_violation`, `linear_not_consumed` on moved params.

### Pitfall 5: Syntax/test traps in 0.0.23 examples and tests

**What goes wrong:** unparenthesized trailing closures in `if`/`while`/`for`/`match` headers (`if s.min_by { ... } is .Some(x)` or `match move s.min_by { ... } {`) are syntax errors; `let mut`/`as`/`;` refused; empty `[]`/`.None` inference fails; `std.text.Char` lacks generic `std.Eq` so `std.test.assert_eq` on `Vec<Char>` fails; tests ignoring `fails` get `unhandled_failure`; `match` without `move` borrows payload.
**Why:** parser/checker rules and refined type trait impls in pre-alpha Blood.
**How to avoid:** bind callback results to a local before `if`/`match`, or parenthesize `(s.min_by { ... })`; use `if let`/`match move`; annotate empty values (`let empty: Vec<u64> = []`, `Option<u64>.None`, `Vec<Entry>.new()`); use `std.slice.to_vec([..])` to build Vec test data; for `Char` compare with `assert c == std.text.Char(97)` or map `.to_u64()` / `std.text.from_scalar(c)`; in tests use `?` to propagate expected failures, or `try expr` + `.is_err()` / match `.Err(e)`; handle all `fails`.
**Warning signs:** `syntax_error` pointing at closure in header; `untyped_literal`/`type_argument`; `unhandled_failure`; `trait_impl: no impl of std.Eq for std.text.Char`.

### Pitfall 6: Numeric/NaN/overflow and hash-key edge semantics

**What goes wrong:** using `<`/`>` operators for generic min/max/min_by/max_by gives NaN-first retention and differs from `std.num.min/max` (which skip NaN); `NaN` keys in `to_map`/`to_set`/`to_lookup` don't dedupe and lookups miss (verified `Map` limitation); signed-to-unsigned conversions unchecked (`-4.to_u64()` huge); `take`/`skip` subtraction can underflow; `@overflow(wrap)` wrongly disables traps.
**Why:** Blood float comparison/`Ord` semantics, `std` hash collections' `NaN != NaN`, checked arithmetic/traps.
**How to avoid:** use `std.num.min/max` and `std.Ord.unordered`/`cmp` helpers (probe verified NaN skips/ties first); document NaN-key limitation (no runtime rejection per D-12); use `take`/`skip` comparisons without subtraction or clamp with `if n >= len`; test `u64.MAX`/empty/ties/NaN; leave arithmetic checked, defer `sum` checked_add+fails Overflow to Phase 2; never call `@overflow(wrap)` outside checksum tests.
**Warning signs:** test asserting NaN-first or `DuplicateKey` on NaN; `integer_overflow` trap; `take`/`skip` huge n panic; `Map.contains(NaN)` surprise.

### Pitfall 7: `from_str` bytes vs scalars and refined `Char`

**What goes wrong:** treating `str.len()` as character count (bytes vs UTF-8 scalars); using `from_str(s)` output with generic `Eq`/`Hash` bounds (e.g. `to_map` keyed by Char) fails because `std.text.Char` has no `std.Eq`/`Hash` impls in 0.0.23; assuming `from_str` includes empty/line semantics.
**Why:** `std.text.Char = u32 where ...` refined type; `chars()` iterates scalars; `std.text` has no trait impl for Char exposed in `std.sig`.
**How to avoid:** document `from_str` emits `std.text.Char` scalar sequence (not bytes/lines), byte length = `s.len()`, char count via `count()`/`s.char_count()`; examples compare chars with `==`, `.to_u64()`, or `std.text.from_scalar(c)`; tests avoid `assert_eq` on Vec<Char>; state Char-keyed maps need conversion if later supported.
**Warning signs:** wrong `std.test.assert_eq` type error on Char; docs claiming byte elements.

### Pitfall 8: `blood test`/`blood check` command semantics

**What goes wrong:** `blood test -k <filter>` exits `2` when zero tests match (CI gate falsely red); `blood build` is not a library gate (no binary/main; `blood build` is for programs); filtered test selection can hide missing tests; `blood check` alone does not run tests/lint; lint advice still counts against clean-lint goal.
**Why:** Blood test exit-code contract and library package model.
**How to avoid:** CI/phase gate runs unfiltered `blood test` (and optionally `--release`), `blood check`, `blood lint`; use `-k` only interactively when a matching test title is guaranteed; no `main()`; document commands.
**Warning signs:** exit 2 from `blood test`; `no tests matched`; `blood build` demanded for library.

### Pitfall 9: Semantic/documentation drift across forms and spec amendments

**What goes wrong:** docs copy C# overloads/names (`all()`, `from(...)`, `filter` aliases, `first_or(fallback)`, both-move to_map) that this phase deliberately does not provide; or docs claim APIs without verifying `blood show`/probe; or `unmarked_copy` policy undocumented.
**Why:** Requirements/decisions intentionally refine System.Linq (D-16 all_where only, D-09 first_or_default only, D-14 refinement, D-01 no generic `from`); pre-alpha Blood API shapes differ from C#.
**How to avoid:** write `docs/contract.md` and `docs/operators.md` from the verified matrix in this research; include C# mapping table frame with "C# Today / `linq` / notes" and explicit omissions (`Cast`, `OfType`, `LongCount`, `AsEnumerable`/`AsQueryable`, `ToArray`, `System.Index`/`Range`; later QUAL-01); include `filter_map` only addition, `any`/`any_where`/`all_where`, `first_or_default` opt-in; link expected future forms/phases without implementing them; verify every snippet compiles via tests.
**Warning signs:** docs mentioning `all()` or `map_ref` or `from(xs)`; C# table stale; tests not matching documented empty/ties rules.

## Common Pitfalls (additional operational notes)

- **Offline/first-run:** `blood pkg add` in a fresh environment requires authority approval; paste printed `Dep`/`Grant` lines into `package.blood` then `blood pkg lock`; offline cache already holds all 9 packages here (`blood pkg fetch --offline` verified). Never add `sql.pg` to `deps`.
- **`dbg`:** banned in external deps and stripped in release; keep zero `dbg` in library source; use tests/assertions or `std.test` output.
- **No `main`/entry:** do not add executable entry to library; consumer smoke examples belong outside library package; Phase 7 can add workspace member if runnable examples are required.

## Code Examples

All examples below are drawn from `/tmp/opencode/linqprobe`, which compiled and passed 28 tests (check/test/release-test/lint clean) on Blood 0.0.23. Use them as implementation and test templates; condensed snippets preserve the verified constructs/signatures.

### Verified manifest (`package.blood`)

Source: `/tmp/opencode/linqprobe/package.blood:1-22` (probe name `linqprobe`; final repo uses `name: "linq"`, verified by compiling/running a copy named `linq` in `/tmp/opencode/linqpackagetest`).

```blood
/// Foundation package for linq.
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

- `name`/`version`/`src`/`toolchain`/`caps`/`deps`/`test_deps`/`grants` exact field names verified; note `toolchain` must sit here because Phase 1 is a single package (workspace members reject root-only fields).
- `pkg/verify`, `pkg/sql.sqlite`, `pkg/sql.pg` are resolved/locked only in Phase 1 `[ASSUMED]` (A5; SQL/verify execution work belongs to later phases); if desired, add one `verify.property` smoke test now.
- `caps` all five is the minimal verified set with all four test deps; do not use `caps: []`.

### Verified lint config and test pattern

`blood-lint.json`:

```json
{"lexicon": true, "allow": []}
```

If an intentionally move-only struct must not be `@derive(Copy)`, list it under `"affine": ["linq.TypeName"]` (verified with `linq.FKey`). With `@derive(Copy)` fixtures, the config above yields `ok: 0 lint findings`.

Test file (`src/lib_tests.blood`, `namespace linq`; exact verified excerpts from `/tmp/opencode/linqprobe/src/lib_tests.blood`):

```blood
namespace linq

@derive(Copy, Eq, Show, std.Default)
pub struct Entry {
    pub id: u64,
    pub score: u64
}

fn sorted_u64(xs: [u64]) -> Vec<u64> {
    std.slice.to_vec(xs)
}

test "take and skip edges" {
    std.test.assert_eq("take0", from_vec(sorted_u64([1, 2])).take(0).to_vec(), sorted_u64([]))
    std.test.assert_eq("take1", from_vec(sorted_u64([1, 2, 3])).take(1).to_vec(), sorted_u64([1]))
    std.test.assert_eq("take big", from_vec(sorted_u64([1, 2])).take(std.u64.MAX).to_vec(), sorted_u64([1, 2]))
    std.test.assert_eq("skip0", from_vec(sorted_u64([1, 2])).skip(0).to_vec(), sorted_u64([1, 2]))
    std.test.assert_eq("skip1", from_vec(sorted_u64([1, 2, 3])).skip(1).to_vec(), sorted_u64([2, 3]))
    std.test.assert_eq("skip big", from_vec(sorted_u64([1, 2])).skip(std.u64.MAX).to_vec(), sorted_u64([]))
}

test "first and first_opt" {
    std.test.assert_eq("first", from_vec(sorted_u64([9, 8])).first()?, 9)
    std.test.assert_eq("first_opt some", from_vec(sorted_u64([9, 8])).first_opt(), .Some(9u64))
    std.test.assert_eq("first_opt none", from_vec(sorted_u64([])).first_opt(), Option<u64>.None)
    let empty: Seq<u64> = from_vec(sorted_u64([]))
    let r = try empty.first()
    assert r.is_err()
}

test "to_map and duplicate key error" {
    let m = from_vec(sorted_u64([1, 2, 3])).to_map({ x => x }, { move x => x * 10 })?
    std.test.assert_eq("map len", m.len(), 3)
    let bad = try from_vec(sorted_u64([1, 2, 3])).to_map({ x => x % 2 }, { move x => x })
    match move bad {
        .Err(e) => { assert e == Error.DuplicateKey }
        .Ok(_) => assert false
    }
}
```

- Test bodies may use `?` (propagates a failure as test failure) and `try expr` to inspect `Result`.
- `std.test.assert_eq` needs `Eq + Show`; use `assert` for `std.text.Char` or booleans.
- Test titles are symbols: keep them unique across all `*_tests.blood` files; avoid a title equal to a function name.
- Use `for ... else` (below) to silence `manual_for_else`; use typed empty values (`let empty: Vec<u64> = []`, `Vec<Entry>.new()`, `Option<u64>.None`) and `std.slice.to_vec([...])` helpers to avoid `type_argument`.

### Verified pipeline / terminals

Source: `/tmp/opencode/linqprobe/src/lib.blood` (signatures and loops compiled/tested; see Read excerpts lines 109–411).

```blood
// any/all_where using for...else (lint-clean; verbatim probe lines 169-195)
pub fn Seq.any<T>(move s: Seq<T>) -> bool {
    for x in move s.items {
        break true
    } else {
        false
    }
}

pub fn Seq.all_where<T>(move s: Seq<T>, keep: T -> bool) -> bool {
    for x in move s.items {
        if !keep(x) {
            break false
        }
    } else {
        true
    }
}

// min/max follow std.num (ties keep first; NaN loses to the other operand)
pub fn Seq.min<T: std.Ord>(move s: Seq<T>) -> Option<T> {
    let out: Option<T> = .None
    for x in move s.items {
        out = match move out {
            .Some(best) => .Some(std.num.min(best, x))
            .None => .Some(x)
        }
    }
    out
}

// min_by/max_by use std.Ord.unordered so NaN keys are skipped, ties keep first
priv fn key_better_min<K: std.Ord>(candidate: K, incumbent: K) -> bool {
    if std.Ord.unordered(candidate) {
        false
    } else if std.Ord.unordered(incumbent) {
        true
    } else {
        std.Ord.cmp(candidate, incumbent) == .Less
    }
}

// to_lookup appends duplicates in encounter order
pub fn Seq.to_lookup<T, K: std.Eq + std.Hash, V>(
    move s: Seq<T>, key: T -> K, val: (move T) -> V,
) -> Map<K, Vec<V>> {
    let out: Map<K, Vec<V>> = Map.new()
    for x in move s.items {
        let k = key(x)
        let v = val(x)
        out.push_entry(k, v)
    }
    out
}
```

### Verified consumer call shape

External consumer (workspace member with `Dep { name: "linq", caps: [.Clock] }`) compiled and passed:

```blood
namespace consumer

pub fn demo() -> u64 {
    linq.from_vec(std.slice.to_vec([1u64, 2, 3]))
        .where { x => x > 1 }
        .select { move x => x * 10 }
        .count()
}

test "consumer uses linq public api" {
    assert demo() == 2
    let s = linq.Seq.from_slice([5u64, 6])
    assert s.count() == 2
    let e = linq.Error.DuplicateKey
    assert e == .DuplicateKey
}
```

## State of the Art

| Old / Textbook Approach | Current Verified Approach (Blood 0.0.23) | Changed / Why | Impact on Phase 1 |
|---|---|---|---|
| Extension trait/blanket trait over `Vec`/`Iter` (Rust Itertools/C# extension methods) | Opaque wrapper `Seq<T>` with inherent generic methods; free constructors `linq.from_*` | 0.0.23: foreign extension methods invisible, generic trait methods `not_built_yet`, blanket impls refused, `std.Vec` inherent names shadow traits | All Phase 1 ops live on `Seq<T>`; no extension traits |
| Storing capturing closures / `dyn Iterator` adapters | Inline closures at eager calls/terminals; lazy adapters (Phase 3) only `fn` pointers/policy structs | 0.0.23 refuses stored capturing/effectful closures and `dyn` | Phase 1 eager methods accept inline closures incl. capturing/mutating locals; no stored callbacks |
| Both callbacks `(move T)` for `to_map`/`to_lookup` | Key selector `T -> K` (borrow) then value `(move T) -> V` | Two `(move T)` uses fail `use_after_move` (probe) | Contract refinement to D-14; zero-clone, no `T: Clone` bound |
| Manual loops for `any`/`all` | `for ... else { break ... } else { ... }` | `blood lint` `manual_for_else` advice; `for` expression returns break value | Lint-clean implementation |
| Float `<`/`>` for generic min/max | `std.num.min`/`max`; `min_by`/`max_by` via `Ord.unordered`/`cmp` | Std docs: NaN unordered, min/max skip NaN; ties return first | Deterministic NaN/ties contract; verified tests |
| `str` bytes / lines as source | `from_str` wraps `s.chars()` -> `Seq<std.text.Char>` | D-02; UTF-8 scalar semantics, refined `Char` (no generic `Eq` impl) | Document byte vs char length, test conversion via `from_scalar`/`.to_u64()` |
| `caps: []` or consumer-supplied `sql.pg` only (old research SUMMARY/STACK) | Non-empty `caps` all five; `sql.pg` test-only dep with grants per PKG-01; runtime only `sql` | PKG-01/SQL-12 require test-only `sql.pg`; verified manifest check requires cap ceiling cover grants; `test_only: true` keeps consumers clean | Updates STATE.md blocker; record test-only crypto caveat |
| Workspace-level toolchain/grants assumed inside member package | Root `package.blood` holds `toolchain` + `grants` (no workspace in Phase 1); workspace moves them to `workspace.blood` | Verified error `field 'toolchain' is root-only`; `grants are approved only in the root workspace.blood or package.blood` | Phase 1 stays single package; Phase 7 workspace knows rule |

**Deprecated/outdated:** Context7 `/anomalyco/blood` snapshots (v0.0.19) are stale vs local 0.0.23; use local `std.sig`/`pkg.sig`/`blood show --docs` as source of truth. Earlier SUMMARY/STACK statements "keep `sql.pg` consumer-supplied only / not test dep" are superseded by PKG-01 + CONTEXT; current verified answer is test-only `sql.pg` with grants and `test_only: true`. Earlier ARCHITECTURE sketches included `map_ref`/`from(...)`/optional `all()`: Phase 1 uses D-01/D-07/D-16 (`filter_map` only addition, no `all()`).

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `from_set` takes `move s: Set<T>` (owned collection consumed, consistent with `from_vec`/`from_map`/`from_option`); a borrowed `s: Set<T>` variant also compiles but makes Set reusable. `[ASSUMED]` | Standard Stack / Architecture Patterns / Code Examples | Call sites/tests differ by `move` keyword; if borrow preferred, API docs/tests need adjustment. Low-medium; decide before freezing `docs/contract.md`. |
| A2 | NaN/ties implementation uses `std.num.min/max` for `min`/`max` and `std.Ord.unordered`+`cmp` for `min_by`/`max_by` (NaN keys skipped, first tie wins), matching std docs; "без runtime-проверок" interpreted as no linq-specific validation/trapping. `[ASSUMED]` | Summary / Pattern 3–4 / Pitfall 6 | If contract must literally avoid `unordered`/branch, using `<`/`>` changes NaN behavior (first NaN sticks); Phase 2 tests/contract could drift. Confirm wording in contract; low-medium. |
| A3 | Repository documentation (`README.md`, `docs/*.md`) is written in English for the public Blood/HOL community; planning artifacts stay as they are. `[ASSUMED]` | Recommended Project Structure / Open Questions | If Russian docs requested, content needs translation; no code/API impact. Low. |
| A4 | `linq.Error` derives `Copy, Eq, Show` and Phase 1 contains only unit variant `DuplicateKey`; no details/payload. `[ASSUMED]` (derives were planner discretion; behavior verified) | Code Examples / Pattern 3 | If different derives expected, test equality/Show changes; no runtime risk. Low. |
| A5 | Phase 1 only resolves/locks `pkg/verify`, `pkg/sql.sqlite`, `pkg/sql.pg` test deps (PKG-01); actual property/SQLite/PG test usage is deferred to Phases 2/3/5/6. `[ASSUMED]` | Standard Stack / Validation Architecture | If acceptance expects a verify smoke test now, add one property test over take/skip or filter_map; no blocker. Low. |

**If this table is empty:** not applicable; 5 assumed choices above need planner/contract confirmation or are explicitly low-risk discretion.

## Open Questions (RESOLVED)

1. **D-14 `to_map`/`to_lookup` signature refinement** — RESOLVED: refined D-14 records key selector `T -> K` (borrow, evaluated first) and value selector `(move T) -> V`, with the duplicate check before value evaluation; plans 01-02 (docs/contract.md, docs/operators.md) and 01-05 (to_map/to_lookup implementation and tests) encode it.
   - What we know: literal `key: (move T) -> K, val: (move T) -> V` fails `use_after_move`; `key: T -> K, val: (move T) -> V` compiles, is zero-clone, and passes duplicate-key/lookup tests.
   - What's unclear: none technically; only whether planner records the refinement in CONTEXT-derived docs as a formal D-14 amendment.
   - Recommendation: record in `docs/contract.md` + `docs/operators.md`: key selector borrows `T`, value selector consumes `T`, key evaluated first; duplicate fails `linq.Error.DuplicateKey` before value evaluation. No user confirmation needed beyond accepting this RESEARCH clarification.

2. **NaN policy wording vs implementation** — RESOLVED: D-12 was refined to allow `std.num.min/max` and `std.Ord.unordered` + `cmp`; plan 01-04 implements those and adds NaN/tie edge tests in `src/edge_tests.blood`.
   - What we know: `std.num.min/max` skip NaN; `std.Ord.unordered(NaN)` true; `std.Ord.cmp(NaN, 1.0)=Greater`; `<` with NaN false both ways; probe implements skip-NaN + ties-first.
   - What's unclear: whether "без runtime-проверок" in D-12 forbids calling `std.Ord.unordered` inside `min_by`/`max_by` (we view it as using std trait, not custom validation) or wants plain `<`.
   - Recommendation: keep `std.num.min/max` for `min`/`max` and `Ord.unordered`+`cmp` for `min_by`/`max_by`; document "NaN/unordered keys lose to ordered keys; ties first"; add tests for `NaN` first/second/all-NaN.

3. **`from_set` ownership parameter** — RESOLVED: refined D-05 fixes `from_set(move s: Set<T>)` consuming the Set and cloning items via `Set.items()` (`T: std.Clone + std.Eq + std.Hash`); plan 01-01 implements it and plan 01-02 documents it.
   - What we know: both `move s: Set<T>` and borrowed `s: Set<T>` compile; `Set.items()` clones either way; Set order is insertion order while no remove (verified).
   - What's unclear: D-05 groups `from_set` with clone-producing constructors but says owned container sources move (`from_vec`/`from_map`/`from_option`).
   - Recommendation: use `move s: Set<T>` for consistent owned-collection consumption; document in constructor ownership table. If user prefers preserving Set reuse, switch to `s: Set<T>` and update call sites/tests.

4. **`from_str` `Char` ergonomics / trait limitation** — RESOLVED: documented as a Phase 1 limitation in `docs/contract.md` (plan 01-02); tests use `==`, `std.text.from_scalar(c)` and `.to_u64()`; no `Char` newtype or byte-source variant is added (D-02 locked).
   - What we know: `from_str` returns `Seq<std.text.Char>`; `s.len()` is bytes; `.chars()` scalars; `Char` supports `==` and `.to_u64()`/`std.text.from_scalar(c)`, but `std.Eq` trait impl is absent (`assert_eq` on `Vec<Char>` fails).
   - What's unclear: whether users expect `Char` in hash keys/maps in v1; `to_map` with Char keys would fail generic `Eq+Hash` bound.
   - Recommendation: document limitation and test/example conversion patterns; do not add a `Char` newtype or byte-source variant in Phase 1 (D-02 locked).

5. **Docs language and exact file layout** — RESOLVED: English `docs/contract.md`, `docs/operators.md`, `README.md` skeleton and MIT `LICENSE` are planned in 01-02, matching the Recommended Project Structure above.
   - What we know: discretion granted; existing research/STACK docs are English, CONTEXT is Russian; public package targets Blood community/HOL.
   - What's unclear: preferred docs language/file names beyond suggested `docs/contract.md`, `docs/operators.md`.
   - Recommendation: English docs, suggested paths; include `README.md` skeleton with install/dep/grant lines and links; include C# mapping table frame now (full QUAL-01 table Phase 7).

6. **Optional `pkg/verify` smoke test now?** — RESOLVED: omitted from Phase 1; `pkg/verify` stays a locked test dependency only (PKG-01), and property tests are deferred to Phases 2/3.
   - What we know: `pkg/verify` test dep locks/verifies; Phase 1 requirements do not require property tests; Phase 2/3 will use it.
   - What's unclear: whether including one small `verify.property` test in Phase 1 strengthens PKG-01 evidence or is scope creep.
   - Recommendation: optional; if included, test a simple law (e.g., `skip(a).take(b).to_vec()` length equals `min(b, len - min(a,len))` or `filter_map` conservation). Not blocking.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|-------------|-----------|---------|----------|
| Blood toolchain (`blood`) | compile/check/test/lint/pkg/docs | ✓ | `0.0.23` (`#304e45c1`, store vintage `#ce5d0f30`) | None — pin `toolchain: "0.0.23"`; blocking if missing |
| Clang (`$BLOOD_CC` / `clang`) | native codegen/link for test/build | ✓ | Ubuntu clang `21.1.8` (needs 16+) | None — install/point `BLOOD_CC`; blocking |
| Git | `package.lock` commit, repo | ✓ | `2.53.0` | none for build; repo present |
| `pkg/sql` (`.Blood`, runtime) | PKG-01 | ✓ offline cache | `0.1.0` (`blake3:4629...`) | Network `blood pkg fetch` if cache absent |
| `pkg/verify` (`.Blood`, test) | PKG-01 | ✓ offline cache | `0.1.0` (`blake3:7f12...`) | Network `blood pkg fetch` if cache absent |
| `pkg/sql.sqlite` (+`bsqlite`, test) | PKG-01 | ✓ offline cache | `0.1.0` | Network fetch; no DB server required |
| `pkg/sql.pg` (+`pg`,`pool`,`tls`,`tls.io`, test) | PKG-01 | ✓ offline cache | `0.1.0` | Network fetch if absent; no PostgreSQL server required in Phase 1 |
| Node.js (GSD tooling only) | orchestrator tooling, not Blood build | ✓ | `v24.10.0` | not needed for package build/test |
| PostgreSQL server | Phase 6 live integration only (not Phase 1) | ✗ (not required now) | — | Golden SQL for `.Postgres`; Phase 6 live optional when server/CI available |

**Missing dependencies with no fallback:** none — Blood 0.0.23, Clang 21.1.8, and all 9 locked packages are present/cached; `blood check`, `blood test`, `blood test --release`, `blood lint`, `blood pkg lock --offline` all pass in `/tmp/opencode/linqprobe`.
**Missing dependencies with fallback:** PostgreSQL server absent, not needed in Phase 1 (no SQL phase work; `sql.pg` is only a locked test dependency); later phases use golden `.Postgres` builds and `sql.sqlite.Memory` integration; live PG only when server/CI available.

## Validation Architecture

> Included because `workflow.nyquist_validation` is `true` in `.planning/config.json` (also `tdd_mode: true`, `security_enforcement: true`, `security_asvs_level: 1`).

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Blood 0.0.23 built-in `blood test` (sibling `*_tests.blood`; `assert`, `std.test.assert_eq`; `pkg/verify` test dep resolved for later property tests) |
| Config file | None required (Blood auto-discovers `*_tests.blood`); package gate config is `package.blood` (`toolchain: "0.0.23"`) + `blood-lint.json` (`{"lexicon": true, "allow": []}`) |
| Quick run command | `blood check && blood test` (fast dev build; ~28 tests in probe execute in seconds); run `blood lint` after source/test edits |
| Full suite command | `blood check && blood test && blood test --release && blood lint` (plus manifest/doc assertions below) |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|--------------|
| PKG-01 | Manifest/lock: name/version/src/toolchain; runtime `sql` only; test deps `verify`/`sql.sqlite`/`sql.pg` + exact grants; no `main`; 9 verified deps | Config/static + gate | `blood pkg lock --offline && blood check && rg -q 'Dep \{ name: "sql", source: \.Blood, caps: \[\.Clock\] \}' package.blood && rg -q 'name: "sql\.pg"' package.blood && ! rg -q 'fn main' src` | ❌ Wave 0 (`package.blood`, `package.lock`) |
| PKG-02 | `blood check`, `blood test`, `blood lint` clean; lint config incl. `unmarked_copy` | Gate | `blood check && blood test && blood lint` (expect `ok: 0 lint findings`) | ❌ Wave 0 (`blood-lint.json`, tests) |
| PKG-03 | Naming contract documented: canonical snake_case, one op per op, `filter_map` only addition, no `all()`/aliases; lexicon clean | Doc/static + lint | `blood lint` + `rg -q 'filter_map' docs/operators.md && rg -q 'C#.*linq|C# System' docs/operators.md` (manual table review) | ❌ Wave 0 (`docs/operators.md`) |
| PKG-04 | Semantic contract documented: empty, ties, errors, overflow/NaN, ordering, ownership/move; matches tested behavior | Doc/static + manual review | `rg -q 'Empty|ties|NaN|Overflow|Ownership|Errors' docs/contract.md` (manual review of each row) + corresponding behavior tests below | ❌ Wave 0 (`docs/contract.md`) |
| EAGER-01 | All constructors accept native sources + return `Seq<T>`: `from_vec`, `from_slice`, `from_map`, `from_set`, `from_option`, `from_str`, `from_range`, `from_range_inclusive` (free + `Seq.*`) | Unit/integration | `blood test` (source tests in `src/source_tests.blood`) | ❌ Wave 0 (`src/source_tests.blood`) |
| EAGER-02 | `where` filters, captures, preserves order | Unit | `blood test` (`pipeline_tests.blood`) | ❌ Wave 0 |
| EAGER-03 | `filter_map` consumes, keeps Some, drops None, preserves order; non-Copy elements | Unit | `blood test` (`pipeline_tests.blood`) | ❌ Wave 0 |
| EAGER-04 | `select` projects owned `(move T) -> U`; captures locals | Unit | `blood test` (`pipeline_tests.blood`) | ❌ Wave 0 |
| EAGER-05 | `index` yields `(u64, T)` from 0 in order | Unit | `blood test` (`pipeline_tests.blood`) | ❌ Wave 0 |
| EAGER-21 | `take`/`skip` boundaries: 0, len, >len, `u64::MAX`, empty, composition; no underflow | Unit | `blood test` (`pipeline_tests.blood`) | ❌ Wave 0 |
| EAGER-24 | `any()`/`any_where(pred)`/`all_where(pred)` short-circuit and empty rules (no `all()`) | Unit | `blood test` (`terminal_tests.blood`: counter-based short-circuit assertions) | ❌ Wave 0 |
| EAGER-26 | `first`/`first_opt`/`first_or_default`, `last`/`last_opt`; empty first/last fail `std.NotFound`; Default opt-in | Unit | `blood test` (`terminal_tests.blood`, use `?` and `try`) | ❌ Wave 0 |
| EAGER-29 | `find`/`find_map`/`position` return `Option`; first match, none, empty; `find_map` skips None/consumes | Unit | `blood test` (`terminal_tests.blood`) | ❌ Wave 0 |
| EAGER-31 | `min`/`max`/`min_by`/`max_by` empty None, ties first, NaN skip/unordered; `aggregate` left fold/seed; `count`/`count_where` | Unit | `blood test` (`terminal_tests.blood`/`edge_tests.blood`) | ❌ Wave 0 |
| EAGER-33 | `to_vec` moves storage; `to_map` duplicate → `linq.Error.DuplicateKey`; `to_set` dedup; `to_lookup` appends/order; `each` order/capture | Unit | `blood test` (`terminal_tests.blood`) | ❌ Wave 0 |

> Note: `blood test -k <name>` exits 2 on zero matches; the gate uses unfiltered `blood test` (or `--list` sanity). For docs rows, manual review is justified because prose/table semantics cannot be fully asserted in Blood, but `rg` presence checks + names covered by `blood lint` lexicon reduce drift.

### Sampling Rate

- **Per task commit:** `blood check && blood test` (fast dev suite; uses cached tests when possible), plus `blood lint` after any source/test/doc-config change.
- **Per wave merge:** `blood check && blood test && blood lint`; verify manifest snippet via `blood pkg lock --offline` when `package.blood`/lock changed.
- **Phase gate:** `blood check && blood test && blood test --release && blood lint`; manifest/doc grep assertions above; optional fresh-consumer workspace smoke (verified pattern: `Dep { name: "linq", caps: [.Clock] }`, call `linq.from_vec`, `linq.Seq.from_slice`, `linq.Error.DuplicateKey`). Full suite green before `/gsd-verify-work`.

### Wave 0 Gaps

- [ ] `src/source_tests.blood` — EAGER-01: all 8 constructors free + `Seq.*`, ownership/clone, `from_str` scalar/byte distinction, Map/Set/Range order, Option empty/Some, `from_slice` source unchanged.
- [ ] `src/pipeline_tests.blood` — EAGER-02/03/04/05/21: order, captures, non-Copy (`str`) flow, index, take/skip edges + MAX, composition, closure headers parenthesized.
- [ ] `src/terminal_tests.blood` — EAGER-24/26/29/31/33: short-circuit counters, empty/fail/Default, Option search, ties/NaN, left fold, count, materializers, duplicate error, lookup order, each capture.
- [ ] `src/edge_tests.blood` (optional split) — NaN key `to_map` limitation, `std.text.Char` conversion/comparison, `Option<u64>.None`/empty vec inference patterns.
- [ ] Shared test fixtures — `@derive(Copy, Eq, Show, std.Default)` value structs (e.g., `Entry`, `FKey`), unique test titles; avoid `unmarked_copy` advice.
- [ ] `blood-lint.json` — `{"lexicon": true, "allow": []}` (and `"affine": [...]` only if a move-only struct must stay non-Copy).
- [ ] `package.blood` + committed `package.lock` — exact manifest/grants above; `blood pkg lock` generated, 9 verified deps; no `main()`.
- [ ] `docs/contract.md`, `docs/operators.md`, `README.md` skeleton, MIT `LICENSE` — PKG-03/PKG-04 deliverables; doc grep checks.
- [ ] Framework install: **none** — Blood 0.0.23 + Clang 21.1.8 installed; no pytest/vitest/node package manager needed; `pkg/verify` only locked for later.

## Security Domain

> `security_enforcement: true`, `security_asvs_level: 1`, `security_block_on: high`; Phase 1 is a pure in-memory library with no auth/session/network/FS/crypto surface. Security focus is supply chain, capability ceiling, memory/UTF-8 safety, arithmetic/overflow, and data-dependent hash behavior.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|------------------|
| V1 Architecture / Secure Design | Yes | Clear runtime/test dependency boundary (only `pkg/sql` runtime; 8 test-only locked packages); non-empty `caps` ceiling; manifest grants reviewed; no `main`/FFI/`std.Unsafe`/network services in library; no `dbg`; toolchain pin `0.0.23` |
| V2 Authentication | No | No authentication/identity surface in an in-memory library |
| V3 Session Management | No | No sessions/state persistence; `Seq<T>` is a value consumed per call |
| V4 Access Control | No (application) | No application authorization model; host capability access is covered by V1 manifest/grants; consumers grant only `.Clock` via `Dep` (verified) |
| V5 Validation & Encoding | Yes (bounded) | Generic typed operators; no string concatenation/parsing/deserialization in Phase 1; `from_str` iterates UTF-8 scalar `chars()` (no raw byte slicing/non-boundary indexing); `take`/`skip` saturating comparisons; no unchecked user index; test edge cases; document untrusted-key `Map`/`Set` limitation |
| V6 Cryptography | No | Phase 1 implements no crypto/random/TLS; `sql.pg`/`pg`/`tls` are test-only locked deps with unaudited crypto caveat (never runtime/consumer-shipped) |
| V7 Error Handling & Logging | Yes | Typed `fails` rows (`std.NotFound`, `linq.Error`), `Option` for absence; no silent catch-all/swallow; no `dbg`/secret logging in library; unit error variants carry no sensitive payloads |
| V8 Data Protection | No (in-memory) | No storage/transmission; elements owned by caller and moved/returned; no secret-specific APIs in Phase 1 |
| V9 Communications | No | No network; `sql` edge only requests `.Clock`; no `.Net` in library code (caps are manifest ceiling only due test deps) |
| V10 Malicious Code | No | No dynamic code/macros/FFI; fixed package dependencies only |
| V14 Configuration | Yes | Manifest/package config review: `package.blood`, `package.lock` hashes, `blood-lint.json`; no secrets/env in library; no `main`/entry |

### Known Threat Patterns for the Phase 1 Stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Supply-chain / cross-ecosystem package confusion | Tampering | No npm/PyPI/crates; first-party `source: .Blood` only; pinned `refs/tags/v0.0.23`, commit `f3fc22cb...`; blake3 hashes in committed `package.lock`; `blood pkg lock --offline`/`check`; `sql.pg`/`tls` test-only (`test_only: true`) never runtime |
| Capability escalation / host access from library functions | Elevation of Privilege | Explicit non-empty `caps` ceiling; grants only for test deps; library functions have no `needs` rows (pure eager core); no `ffi`/`std.Unsafe`/`main`/`entry`; consumers only grant `.Clock` via `Dep`; no `dbg`/Log usage |
| Untrusted-key hash flooding in `Map`/`Set` materializers (`to_map`/`to_set`/`to_lookup`) | Denial of Service | `std.Map`/`Set` docs warn unseeded; document limitation in `docs/contract.md` (untrusted keys should be trusted or converted; future `std.SecureMap` requires `.Random`); Phase 1 has no network/untrusted input boundary; no hidden caching |
| Integer overflow / underflow / conversion traps | Tampering / Denial of Service | Blood default checked arithmetic traps; no `@overflow(wrap)` in library; `take`/`skip` compare without subtracting; `u64` counts/indices; test `u64.MAX`; `aggregate` callback responsibility documented; Phase 2 `sum` uses `checked_add` + `fails std.Overflow`; conversions in tests only with explicit typed values |
| UTF-8 boundary bugs / byte-vs-char confusion in `from_str` | Tampering / Denial of Service | Use `s.chars()` scalar iteration (never index non-boundary); document `str.len()` bytes vs char count; tests with multi-byte/emoji Cyrillic; refined `std.text.Char` ensures scalar validity; no manual UTF-8 decoding |
| Error swallowing / lost failure signals | Repudiation / Tampering | `fails` rows checked; tests use `?`/`try`; match exhaustively; no `catch _ => ()`; `_opt`/`Option` explicit absence; `linq.Error` unit variant; no panics/traps on empty sequences except documented `std.NotFound` |
| Sensitive data leakage via error/debug output | Information Disclosure | Errors carry no payload in Phase 1 (`DuplicateKey` unit; `std.NotFound` unit); no `dbg` or logging in library; `@derive(Copy, Eq, Show)` on `linq.Error`; callers control elements |
| Unaudited crypto/TLS pulled transitively | Tampering / Information Disclosure | `sql.pg`/`pg`/`tls` are `test_deps` only (`test_only: true` in lock); consumers do not fetch package `test_deps`; never promote to `deps`; Phase 1 no TLS/PG execution; document caveat in Package Legitimacy Audit/README |
| Accidental hidden clones / resource exhaustion via eager materialization | Denial of Service / Performance | Consuming `Vec` move loops; no hidden clone in operators; `to_vec` moves storage; eager materialization inherent/documented; no unbounded service loops; tests use small inputs |

## Sources

### Primary (HIGH confidence)

- **Installed Blood 0.0.23 toolchain** — `/home/dzmitry/.blood/bin/blood` (`blood 0.0.23 (#304e45c1, store vintage #ce5d0f30)`), Clang `Ubuntu clang version 21.1.8`; local guides run 2026-12-26: `blood guide packages`, `blood guide testing`, `blood guide naming`, `blood guide style`, `blood guide list`; local skill references `/home/dzmitry/.blood/toolchains/v0.0.23/share/skill/{SKILL.md, std.sig, pkg.sig, references/language.md, references/traps.md}`.
  - `std.sig:1893-1901` (`std.Iter`, `Range`, `InclusiveRange`), `std.sig:2812-2824` (`Overflow`, `NotFound`, `Ordering`, `Ord`, `Default`), `std.sig:2376-2398` (`Set`, `Map` items/insert/push_entry), `std.sig:2399-2402` (`Map.insert/shift_remove`), `std.sig:2254-2279` (`Map` lookup/contains/push_entry), `std.sig:2369` (`Map.into_entries`), `std.sig:6570-6572` (`from_scalar`, `Char`), `std.sig:6728-6733` (`Chars`/`CharIndices`), `std.sig:6946-6971` (`Vec` len/push/get/get_view/sort), `std.sig:7015-7020` (`Vec.any/all/find/count/extend`), `std.sig:1085-1087` (`std.num.min/max/clamp`), `std.sig:2432-2442` (`f64.is_nan/min/max/minimum/maximum`).
  - `blood show --docs std.Map.into_entries`, `std.Set.items`, `std.Set.insert`, `std.Ord`, `std.Ord.unordered`, `std.num.min`, `std.num.by_key`, `std.f64.min/max/minimum` — quoted semantics: Map iteration insertion order until `remove`; Set items insertion order until removal; `std.num.min` NaN loses/equal returns first; `Set.items` copy; `Map`/`Set` unseeded/HashDoS note.
- **Complete throwaway probe `/tmp/opencode/linqprobe`** (created this session): manifest/lock/`blood-lint.json`/`src/lib.blood`/`src/lib_tests.blood`/`src/extra_tests.blood`; `blood check` ok; `blood test` 28/28 passed dev and `--release`; `blood lint` `ok: 0 lint findings`; `blood pkg lock --offline`/`fetch --offline` `9 verified dependencies`; `blood map --sig 'linq.*'` listed public API; `blood test --list` 28 tests. Probe paths/lines cited inline (`/tmp/opencode/linqprobe/package.blood:1-22`, `package.lock:1-99`, `src/lib.blood:1-411`).
- **Adjacent probes** (this session): `/tmp/opencode/lqws` workspace consumer with package name `linq` (`Dep { name: "linq", caps: [.Clock] }`, external calls `linq.from_vec`, `linq.Seq.from_slice`, `linq.Error.DuplicateKey` passed; workspace root-only toolchain/grants errors observed); `/tmp/opencode/linqpackagetest` package named `linq` check/test/lint/release pass; `/tmp/opencode/splitprobe` same-namespace split compiles, subnamespace fails `unbound_name: Seq`; `/tmp/opencode/p1probe` `blood new --lib` scaffold (`package.blood`, `lib.blood`, `.gitattributes`, `.gitignore`, `AGENTS.md`) and caps/grants `pkg add` outputs.
- **Cached first-party package manifests** (`~/.cache/blood/v1/pkgs/<hash>/package.blood`): `sql` (`4629.../package.blood:1-5`: pure SQL interface, caps `[.Clock]`), `sql.pg` (`9c33.../package.blood:1-9`: unaudited crypto/TLS warning, caps `[.Clock, .Fs, .Net, .Random]`), `sql.sqlite` (`d847.../package.blood:1-4`), `verify` (`7f12.../package.blood:1-4`: caps `[]`), `bsqlite` (`4075.../package.blood:4-6`), `pg` (`59ed...`), `tls` (`0fc3...`), `tls.io` (`3fcf...`), `pool` (`e38b...`); hashes match `package.lock`.
- **Project artifacts:** `.planning/phases/01-foundation-semantics-contract-eager-core/01-CONTEXT.md` (decisions copied verbatim), `.planning/REQUIREMENTS.md`, `.planning/ROADMAP.md`, `.planning/STATE.md` (blockers/open questions), `.planning/PROJECT.md`, `.planning/config.json` (nyquist/security/tdd flags), `AGENTS.md` (project/stack instructions).

### Secondary (MEDIUM confidence)

- Existing `.planning/research/{SUMMARY,ARCHITECTURE,FEATURES,PITFALLS,STACK}.md` — reused as starting context; their Blood 0.0.23 language findings were re-verified against local toolchain; superseded items noted in State of the Art (`sql.pg` test-only dependency, D-14 refinement, no `map_ref`/`from(...)`/`all()`, caps/test-dep ceiling).
- Blood `blood guide` docs for naming/style/traps/testing (local, dated with 0.0.23); Context7 `/anomalyco/blood` v0.0.19 snapshots are stale and not relied on.
- Microsoft System.Linq semantics (from CONTEXT decisions; ties/.NET MinBy/MaxBy behavior embedded in D-10; no new web lookup needed for Phase 1).

### Tertiary (LOW confidence)

- None material for Phase 1. The 5 assumptions in the Assumptions Log are explicit planner/discussion choices, not external factual claims; all behavioral claims about Blood/std were probe-verified.

## Metadata

**Confidence breakdown:**
- Standard Stack: **HIGH** — versions, manifest fields, caps/grants, lock hashes, std signatures verified on installed 0.0.23 and full probe `blood check`/`test`/`lint`/`pkg lock`.
- Architecture: **HIGH** — `Seq<T>` wrapper, inherent generic methods, constructors, consuming pipeline, errors/Options all compiled and tested; cross-file namespace and external consumer behavior verified.
- Pitfalls: **HIGH** — all listed pitfalls either reproduced diagnostics (`use_after_move`, caps ceiling, root-only toolchain/grants, `never` etc.) or directly observed lint/test/probe behavior; external System.Linq semantics limited to locked decisions.

**Research date:** 2026-12-26
**Valid until:** 2027-01-25 for this pinned Blood 0.0.23 toolchain (pre-alpha compiler; re-verify `std.sig`/`pkg.sig` and rerun probe on any toolchain bump).
