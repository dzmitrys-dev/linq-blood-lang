# Phase 1: Foundation, Semantics Contract & Eager Core - Context

**Gathered:** 2026-12-26
**Status:** Ready for planning

<domain>
## Phase Boundary

Фаза 1 закладывает фундамент пакета `linq` под Blood 0.0.23 и замораживает общий словарь/семантику для всех четырёх будущих форм API:

- пакетный scaffold: `package.blood` (`name: "linq"`, `namespace: linq`, MIT, `toolchain: "0.0.23"`), runtime-зависимость только `pkg/sql`, test-only `pkg/verify` / `pkg/sql.sqlite` / `pkg/sql.pg` с нужными grants, без `main()`, `package.lock`, `blood-lint.json`, MIT `LICENSE`, скелет README;
- замороженный naming/semantics-контракт: канонические `snake_case`-имена по System.Linq (один оператор на операцию, `filter_map` — единственное дополнение), каркас C# mapping table и правила для пустых последовательностей, ties, ошибок, overflow/NaN, порядка и ownership/move;
- минимальный end-to-end eager-конвейер `Seq<T>`: конструкторы источников (`from_vec`, `from_slice`, `from_map`, `from_set`, `from_option`, `from_str`, `from_range`, `from_range_inclusive`), операторы `where` / `filter_map` / `select` / `index` / `take` / `skip`, терминалы `any` / `any_where` / `all_where` / `first*` / `last*` / `find` / `find_map` / `position` / `min` / `max` / `min_by` / `max_by` / `aggregate` / `count` / `count_where` и материализация `to_vec` / `to_map` / `to_set` / `to_lookup` / `each`;
- зелёные `blood check`, `blood test`, `blood lint` на этом срезе.

Покрываемые требования: PKG-01, PKG-02, PKG-03, PKG-04, EAGER-01, EAGER-02, EAGER-03, EAGER-04, EAGER-05, EAGER-21, EAGER-24, EAGER-26, EAGER-29, EAGER-31, EAGER-33.

Вне границ фазы: широта eager-операторов (`order_by`, `group_by`, `join`, set ops, `linq.Num`, fallible callbacks, `[T]` helpers) — Phase 2; lazy `std.Iter` core — Phase 3; query DSL — Phase 4; SQL — Phases 5–6; benchmark/доки/примеры/публикация — Phase 7.

</domain>

<decisions>
## Implementation Decisions

### Вход и источники
- **D-01:** Публичный вход eager-ядра — 7 свободных функций `linq.from_vec`, `linq.from_slice`, `linq.from_map`, `linq.from_set`, `linq.from_option`, `linq.from_str`, `linq.from_range` (плюс `linq.from_range_inclusive`) и одноимённые associated-функции `Seq.from_*` поверх одной реализации. Отдельного `linq.from(...)` нет: в Blood нет перегрузок, и `linq.from(...)` из EAGER-01 трактуется как это семейство `from_*`. — **Reversibility:** costly — имена публичного API и примеры во всех формах/документации зависят от них.
- **D-02:** `from_str(s: str) -> Seq<std.text.Char>` итерирует `s.chars()` (UTF-8 скаляры/кодовые точки), не байты и не строки; байтовая длина `str` vs количество символов документируется отдельно. — **Reversibility:** costly — смена типа элемента ломает сигнатуры и все использования.
- **D-03:** `from_map(move m: Map<K, V>) -> Seq<(K, V)>` через `Map.into_entries()`; порядок обхода Map (порядок вставки до `remove`) сохраняется. — **Reversibility:** costly — публичный тип элемента и порядок.
- **D-04:** `from_range(move r: std.Range) -> Seq<u64>` и `from_range_inclusive(move r: std.InclusiveRange) -> Seq<u64>` (плюс `Seq.from_range` / `Seq.from_range_inclusive`); конструктор `from_range(start, end)` не вводится, чтобы не конфликтовать по смыслу с будущим `range(start, count)` (C# count-семантика, EAGER-32). — **Reversibility:** costly — имена и сигнатуры публичного API.
- **D-05:** Владение при конструировании: `from_vec`, `from_map` (`into_entries`), `from_option` забирают элементы по move; `from_slice` (клонирует, `T: Clone`), `from_set` (`move s: Set<T>` потребляет контейнер, но элементы клонирует через `Set.items()`, `T: Clone`) и `from_str` создают owned-элементы; `from_range*` дают `u64`. Таблица move/clone по каждому источнику фиксируется в семантическом контракте. — **Reversibility:** costly — bounds `T: Clone` и семантика потребления источника являются публичным контрактом.

### Ownership `Seq<T>`
- **D-06:** Все операторы и терминалы `Seq<T>` потребляют получатель: `move s: Seq<T>` → новый `Seq<U>` / `Seq<T>` либо owned-результат. Исходный `Seq` после цепочки недоступен (`use_after_move`); zero-clone; неразрушающие `*_cloned`-варианты в v1 не вводятся. Свободные не потребляющие функции над `[T]` — Phase 2 (EAGER-35). — **Reversibility:** costly — смена конвенции ломает каждый call site и публичный контракт.
- **D-07:** Владение параметров колбэков: `where` / `find` / `position` — предикат `T -> bool` (read-borrow); `select` — `(move T) -> U`; `filter_map` — `(move T) -> Option<U>`; `find_map` — `(move T) -> Option<U>` (zero-clone, первые `None` отбрасываются); `each` — `(move T) -> ()`; `min_by` / `max_by` — key selector `T -> K` (read-borrow, т.к. элемент возвращается); `aggregate` — `(move A, move T) -> A`. `map_ref` не вводится: `filter_map` — единственное документированное дополнение к System.Linq (PKG-03). — **Reversibility:** costly — сигнатуры замыканий в публичном API.
- **D-08:** Терминалы (`first*`, `last*`, `find*`, `position`, `min*`, `max*`, `aggregate`, `count*`, `any*`, `all*`, `each`, `to_*`) возвращают owned-значения (`T`, `Option<T>`, скаляры); `to_vec()` отдаёт внутренний `Vec<T>` без копирования. `Seq<T>` — непрозрачная обёртка: `priv items: Vec<T>`; публичная поверхность только через `from_*`, операторы и терминалы. — **Reversibility:** costly — смена модели владения/инкапсуляции затронет все call sites и тесты.

### Пустые последовательности, ties, ошибки
- **D-09:** Пустая последовательность: `first` / `last` падают `std.NotFound`; `first_opt` / `last_opt` → `None`; `first_or_default` требует явный `T: Default` и возвращает `default(T)` на пустой (EAGER-26; это явный opt-in, `first_or(fallback)` и `last_or_default` в v1 не добавляются); `min` / `max` / `min_by` / `max_by` → `Option<T>` (`None` на пустой, без `fails`); `count()` → 0; `aggregate(seed, f)` → `seed`; `any` / `any_where` → `false`; `all_where` → `true` (вакуумно). — **Reversibility:** costly — публичные return-типы и failure-rows.
- **D-10:** Tie-breaking для `min_by` / `max_by`: при равных ключах побеждает первый встретившийся элемент (замена только при строго лучшем ключе), как в .NET `MinBy` / `MaxBy`; стабильность фиксируется в контракте и тестах. — **Reversibility:** costly — задокументированное детерминированное поведение и тесты.
- **D-11:** Единый error-surface для доменных ошибок — публичный негенеричный `enum linq.Error`; в Phase 1 вариант `DuplicateKey` (unit-вариант без payload). `to_map` объявляет `fails linq.Error` при дубликате ключа; в Phase 2 сюда добавляется вариант для `single` (>1 совпадение). `std.NotFound` / `std.Overflow` переиспользуются там, где они уже есть (first/last, sum). — **Reversibility:** costly — публичный тип ошибки, на который будут ссылаться другие формы API.
- **D-12:** NaN и overflow в семантическом контракте наследуют `std`, без linq-специфичных runtime-проверок: ordering/min/max следуют `std.Ord` (NaN — unordered; реализация может использовать `std.num.min/max` и `std.Ord.unordered` + `cmp`); hash-операции с NaN-ключами (`to_map` / `to_set` / `group_by` / `distinct`) документируются как несогласованное ограничение (NaN != NaN, lookup не находит); `sum` — `checked_add` + `fails std.Overflow` (EAGER-30, Phase 2); `aggregate` — ответственность пользовательского колбэка; обычная арифметика Blood — checked/trap. — **Reversibility:** reversible — политика документационная и может быть ужесточена позже без миграции.
- **D-13:** `aggregate(move s: Seq<T>, init: A, f: (move A, move T) -> A) -> A` — левая свёртка в порядке элементов; пустая последовательность возвращает `init`. Result-projector и вариант без seed не вводятся (роль projector'а играет `.select(...)` после aggregate; C#-таблица это поясняет). — **Reversibility:** costly — сигнатура публичного терминала.
- **D-14:** `to_map(move s, key: T -> K, val: (move T) -> V) fails linq.Error` (дубликат ключа → `linq.Error.DuplicateKey`) и `to_lookup(move s, key: T -> K, val: (move T) -> V) -> Map<K, Vec<V>>` (дубликаты дописываются в порядке встречи). Уточнение по результатам Blood 0.0.23 probe: key-selector читает `T` по заимствованию (иначе `use_after_move`), value-selector забирает `T` по move (zero-clone, без `T: Clone`); ключ вычисляется первым, проверка дубликата — до вычисления value. Варианты только с key-selector или только с парами не вводятся; для `Seq<(K, V)>` селекторы извлекают `p.0` / `p.1`. — **Reversibility:** costly — сигнатуры материализации.

### Имена предикатных форм
- **D-15:** Предикатные варианты получают суффикс `_where`: `any()` (проверка непустоты, short-circuit на первом элементе) / `any_where(pred)`; `all_where(pred)`; `count() -> u64` / `count_where(pred) -> u64`. То же правило распространяется на будущие предикатные варианты, включая `[T]`-слой (`count_where`, EAGER-35). — **Reversibility:** costly — замороженный naming-контракт.
- **D-16:** `all()` без предиката не вводится: для произвольного `T` у него нет осмысленной generic-семантики; EAGER-24 трактуется как `any()` / `any_where(pred)` + `all_where(pred)`. Это зафиксированное уточнение EAGER-24. — **Reversibility:** reversible — добавление `all()` позже не сломает существующий код.

### Зафиксированные ограничения Phase 1 (из PROJECT / REQUIREMENTS; заново не обсуждались)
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

</decisions>

<canonical_refs>
## Canonical References

**Downstream agents MUST read these before planning or implementing.**

### Project & requirements
- `.planning/PROJECT.md` — core value, constraints, language limitations, key decisions
- `.planning/REQUIREMENTS.md` — Phase 1 requirements (PKG-01..04, EAGER-01..05, 21, 24, 26, 29, 31, 33), Out of Scope, traceability
- `.planning/ROADMAP.md` — Phase 1 goal, success criteria, phase dependencies (Phases 3/5 depend only on Phase 1 naming/contract freeze)
- `.planning/STATE.md` — blockers/open questions (notably caps ceiling/grants for `pkg/sql.pg`, open design gaps)
- `AGENTS.md` — stack/toolchain notes and project constraints (Blood 0.0.23)

### Research (verified on Blood 0.0.23)
- `.planning/research/SUMMARY.md` — architecture overview, critical pitfalls, Phase 1 scope rationale, open gaps
- `.planning/research/ARCHITECTURE.md` — Pattern 1 (owned consuming `Seq<T>`), Pattern 2 (borrowed-slice ops, Phase 2), ownership/effects table, recommended layout, anti-patterns
- `.planning/research/FEATURES.md` — operator landscape, naming contract/C# mapping, anti-features, source/terminal semantics
- `.planning/research/STACK.md` — verified std/`pkg/sql` APIs, manifest/caps/grants, lint/test/bench commands, toolchain constraints
- `.planning/research/PITFALLS.md` — pitfalls 1, 3, 4, 5, 6, 10, 12, 13, 14, 15 and pitfall-to-phase mapping

No external specs/ADRs — requirements and decisions above are the source of truth.

</canonical_refs>

<code_context>
## Existing Code Insights

### Reusable Assets
- Нет — репозиторий пуст: только `.gitignore` (Blood-артефакты), `AGENTS.md` (стек/инструкции) и `.planning/`. Исходников `src/`, `package.blood`, `blood-lint.json` ещё нет — всё создаётся в Phase 1.

### Established Patterns
- Форма API: wrapper-тип `Seq<T>` с inherent generic методами; свободные `linq.from_*` делегируют тем же реализациям (`Seq.from_*`). Никаких extension traits над `std.Vec` / `[T]` / `std.Iter` в Phase 1 (blanket impl и foreign methods в Blood запрещены; `std`-имена `filter` / `map` / `find` / `count` перекрывают trait-методы).
- Потребляющий владеющий конвейер `move self` (research Pattern 1) с destructuring перед переносом полей; без `?Discard` (linear types не поддерживаются в v1).
- Примитивы источников из std 0.0.23: `Map.into_entries() -> Vec<(K, V)>`, `Set.items() -> Vec<T>` (`T: Clone`), `str.chars() -> std.text.Chars` (`std.text.Char = u32`), `std.Range` / `std.InclusiveRange` реализуют `std.Iter<u64>`; `Vec` / `buf` — носитель для `Seq`.
- Ошибки: `fails`-строки, `Option` для отсутствия, `std.NotFound` / `std.Overflow` для стандартных случаев, собственный негенеричный `linq.Error`.
- Синтаксические ловушки 0.0.23: closures в заголовках `if` / `while` / `for` — в скобках; `let` — mutable; без `;`; `match` не обрабатывает `fails` (использовать `try` / `?` / `??`); `fails { E }` для наборов, `fails E` для проброса; заголовки тестов — уникальные символы.

### Integration Points
- Корневой пакет: `package.blood` + `src/lib.blood` (`namespace linq`); будущие модули `linq.iter` (Phase 3), `linq.query` (Phase 4), `linq.sql` (Phase 5–6) добавят под-namespace-файлы без дочерних манифестов.
- Тесты — sibling `*_tests.blood` (рядом с `src/` или `src/*_tests.blood`); `blood test` обнаруживает их; ноль совпадений → exit code 2.
- `pkg/sql` доступен как runtime-зависимость, но eager-ядро Phase 1 его не использует; тестовые зависимости (`verify`, `sql.sqlite`, `sql.pg`) нужны для будущих фаз и соответствуют PKG-01.

</code_context>

<specifics>
## Specific Ideas

Внешних референсов/примеров пользователь не называл — стандартные подходы Blood 0.0.23 по research-документам (см. canonical_refs).

</specifics>

<deferred>
## Deferred Ideas

None — discussion stayed within phase scope.

</deferred>

---

*Phase: 1-Foundation, Semantics Contract & Eager Core*
*Context gathered: 2026-12-26*
