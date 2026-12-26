# Phase 1: Foundation, Semantics Contract & Eager Core - Pattern Map

**Mapped:** 2026-12-26
**Files analyzed:** 12 (8 продовых/контрактных + 4 тестовых)
**Analogs found:** 0 in-repo / 12 — репозиторий greenfield

> **Greenfield / tracked-source gate.** В репозитории нет исходников: `git ls-files` = `.gitignore`, `AGENTS.md`, `.planning/**`. Ни одного существующего файла-аналога в репо нет, выдумывать repo-пути нельзя. Все паттерны ниже взяты из **внерепозиторного verified-референса** — throwaway-проб `/tmp/opencode/linqprobe/*` (Blood 0.0.23: `blood check` ok, 28/28 тестов dev + `--release`, `blood lint` → `ok: 0 lint findings`, `blood pkg lock --offline` → `9 verified dependencies`) и `/tmp/opencode/linqpackagetest/package.blood` (копия с `name: "linq"`). Эти `/tmp`-пути — **не часть репозитория и не адреса для копирования**; planner создаёт все файлы заново в репо, используя приведённые ниже excerpt'ы как шаблон. Отдельно в этой сессии проверен `/tmp/opencode/patterns_probe` (см. Shared Patterns → Test fixtures). Существующие `.gitignore` и `AGENTS.md` **не модифицируются**.

## File Classification

| Новый файл (создать) | Role | Data Flow | Closest Analog | Match Quality |
|---|---|---|---|---|
| `package.blood` | config (manifest) | declarative (deps/caps/grants) | нет в репо; reference: `/tmp/opencode/linqpackagetest/package.blood:1-22` | reference-exact (non-repo) |
| `package.lock` | config (generated lockfile) | generated artifact | нет в репо; reference: `/tmp/opencode/linqprobe/package.lock:1-99` | generated only (`blood pkg lock --offline`) |
| `blood-lint.json` | config (lint policy) | static config | нет в репо; reference: `/tmp/opencode/linqprobe/blood-lint.json:1` | reference-exact (non-repo) |
| `LICENSE` | doc/legal | static | нет в репо | standard MIT text |
| `README.md` | docs (skeleton) | static | нет в репо; consumer call shape: RESEARCH.md:628-644 | doc deliverable |
| `docs/contract.md` | docs (semantics contract) | static | нет в репо; контент: RESEARCH.md:334-368 | doc deliverable |
| `docs/operators.md` | docs (naming + C# map) | static | нет в репо; контент: RESEARCH.md + D-01..D-16 | doc deliverable |
| `src/lib.blood` | core (value type + constructors + operators + terminals) | eager in-memory transform/aggregation over owned `Vec<T>` (consuming pipeline) | нет в репо; reference: `/tmp/opencode/linqprobe/src/lib.blood:1-411` | reference-exact (non-repo) |
| `src/source_tests.blood` | test (EAGER-01) | unit | нет в репо; reference: `/tmp/opencode/linqprobe/src/lib_tests.blood:1-94` | reference-exact (non-repo) |
| `src/pipeline_tests.blood` | test (EAGER-02..05, 21) | unit | нет в репо; reference: `/tmp/opencode/linqprobe/src/lib_tests.blood:96-135` | reference-exact (non-repo) |
| `src/terminal_tests.blood` | test (EAGER-24, 26, 29, 31, 33) | unit | нет в репо; reference: `/tmp/opencode/linqprobe/src/lib_tests.blood:137-274` | reference-exact (non-repo) |
| `src/edge_tests.blood` | test (edges, NaN, Char, ownership) | unit | нет в репо; reference: `/tmp/opencode/linqprobe/src/lib_tests.blood:276-333` + `src/extra_tests.blood:1-11` | reference-exact (non-repo) |

Модификаций существующих файлов нет: `.gitignore` (Blood-артефакты) и `AGENTS.md` уже есть — не перезаписывать (RESEARCH.md:242).

---

## Pattern Assignments

### `package.blood` (config, declarative)

**Analog:** нет в репо; reference `/tmp/opencode/linqpackagetest/package.blood:1-22` (probe-манифест с `name: "linq"`, ровно поля ниже; `blood pkg lock --offline` → 9 verified deps).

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

- `caps` — непустой ceiling `all five` (минимально достаточный при всех 4 test deps); `caps: []` запрещён (ошибка `exceeds ... caps ceiling`).
- `sql.pg` — только в `test_deps` (никогда в `deps`); `toolchain` и `grants` — root-only, здесь root `package.blood` (Phase 1 — один пакет).
- Никакого `main()` / `entry` в пакете/исходниках.

### `package.lock` (config, generated)

**Analog:** нет в репо; reference `/tmp/opencode/linqprobe/package.lock:1-99`.

- Не писать руками и не хардкодить хэши: сгенерировать `blood pkg lock --offline`, закоммитить. Ожидаемо `9 verified dependencies`: `sql` (runtime), `verify`, `sql.sqlite`, `bsqlite`, `sql.pg`, `pg`, `pool`, `tls`, `tls.io` (`test_only: true` у всех test-транзитивов, кроме runtime `sql`). Хэши/строки — в RESEARCH.md:164-174 (Package Legitimacy Audit).

### `blood-lint.json` (config, lint policy)

**Analog:** нет в репо; reference `/tmp/opencode/linqprobe/blood-lint.json:1`.

```json
{"lexicon": true, "allow": []}
```

- `allow` пустой; `"affine": ["linq.Type"]` добавлять только если появится намеренно move-only структура (в Phase 1 достаточно `@derive(Copy)` на тестовых фикстурах — `ok: 0 lint findings`).

### `LICENSE` (doc/legal)

**Analog:** нет. Стандартный MIT-текст, год 2026, правообладатель — `Dzmitry Sukhau` (git `user.name`), либо «linq contributors» на усмотрение планировщика. Кода/паттерна в репо нет.

### `README.md` (docs, skeleton)

**Analog:** нет. Скелет (не полный README — полный в Phase 7 / QUAL-06) по PKG-01..04:

- статус (pre-alpha, Phase 1: eager-ядро готово; lazy/DSL/SQL — roadmap-ссылки на `docs/`);
- установка/зависимость потребителя: `Dep { name: "linq", caps: [.Clock] }` (транзитивный `sql` требует `.Clock`; `blood pkg add` печатает точные `Dep`/`Grant`);
- предупреждение: `sql.pg`/`pg`/`tls` — test-only, unaudited crypto/TLS, никогда не runtime;
- быстрый eager-пример (валидированная форма вызова потребителя, RESEARCH.md:628-644):

```blood
linq.from_vec(std.slice.to_vec([1u64, 2, 3]))
    .where { x => x > 1 }
    .select { move x => x * 10 }
    .count()
```

- ссылки на `docs/contract.md` и `docs/operators.md`; пометка про будущие формы (lazy, DSL, SQL) без обещаний API Phase 1.
- Язык публичных доков — английский (RESEARCH A3, `[ASSUMED]`; публичный пакет для Blood/HOL-сообщества).

### `docs/contract.md` (docs, semantics contract — PKG-04)

**Analog:** нет; контент брать из RESEARCH.md:334-368 (Pattern 4) и решений D-05..D-16. Обязательные разделы/строки (grep-якоря из VALIDATION: `Empty`, `ties`, `NaN`, `Overflow`, `Ownership`, `Errors`):

1. **Ownership / ownership-move**: все операторы/терминалы `Seq<T>` потребляют получатель (`move s`), zero-clone, `*_cloned`-вариантов нет; `Seq<T>` — непрозрачная обёртка (`priv items: Vec<T>`); таблица ownership по 8 конструкторам (RESEARCH.md:338-347: `from_vec` move; `from_slice` clone `T: Clone`; `from_map` `into_entries()` move; `from_set` `Set.items()` clone `T: Clone + Eq + Hash`, **move `s`** по D-05/A1; `from_option` move; `from_str` scalar `std.text.Char`; `from_range*` owned `u64`).
2. **Callback ownership** (RESEARCH.md:351-360): `where/find/position/any_where/all_where/count_where` — `T -> bool` borrow; `select` `(move T) -> U`; `filter_map`/`find_map` `(move T) -> Option<U>`; `each` `(move T) -> ()`; `min_by`/`max_by` key `T -> K`; `aggregate` `(move A, move T) -> A`; **D-14 refinement**: `to_map`/`to_lookup` — key `T -> K` (borrow, вычисляется первым), val `(move T) -> V` (consume; при дубликате ключа не вызывается; `Error.DuplicateKey` до `val`).
3. **Empty sequence** (RESEARCH.md:362): `first`/`last` fail `std.NotFound`; `*_opt` → `None`; `first_or_default` (только явный `T: std.Default`, `first_or`/`last_or_default` не вводятся) → `default(T)`; `min*`/`max*` → `None` без `fails`; `count*` → 0; `aggregate` → `init`; `any*` → `false`; `all_where` → `true`; `find*`/`position` → `None`; операторы → пустой `Seq`; `each` → 0 вызовов.
4. **Ties / ordering / NaN** (RESEARCH.md:364, D-10, D-12): `min`/`max` через `std.num.min/max` (равные → первый аргумент; NaN проигрывает упорядоченному; два NaN → NaN); `min_by`/`max_by` — ключи сравниваются `std.Ord.unordered` + `std.Ord.cmp`, при равных ключах побеждает первый встретившийся; NaN-ключи (unordered) проигрывают упорядоченным (при всех NaN — первый); **NaN-ключи в hash-коллекциях** (`to_map`/`to_set`/`to_lookup`/будущие `group_by`/`distinct`): `NaN != NaN`, `Map.contains(NaN)` false, дубликаты вставляются отдельно, lookup не находит — документируется как ограничение `std.Map`/`Set`, без runtime-проверок. `+0.0`/`-0.0` равны.
5. **Errors** (D-11): публичный негенеричный `enum linq.Error { DuplicateKey }` — единый error-surface для доменных ошибок; `to_map` объявляет `fails { Error }`; `std.NotFound` переиспользуется для `first`/`last`; `std.Overflow` зарезервирован под `sum` Phase 2; `Option` — для отсутствия; других вариантов/payload в Phase 1 нет.
6. **Overflow / numeric policy** (D-12): обычная арифметика Blood checked/trap, без `@overflow(wrap)` в библиотеке; `aggregate` — ответственность колбэка; `count`/`position`/`index` — `u64`; `take`/`skip` без вычитания (сравнения `out.len() < n`, `i >= n`), насыщающиеся на `u64.MAX`; Phase 2 `sum` → `checked_add` + `fails std.Overflow`.
7. **Ordering**: `where`/`filter_map`/`select`/`index`/`take`/`skip`/`each` сохраняют порядок встречи; `from_map`/`from_set` — insertion-order (до `remove`); `to_lookup` дописывает дубликаты в порядке встречи; `from_str` — Unicode scalars (`std.text.Char`), `str.len()` — байты, не символы; `Char` не имеет generic `std.Eq`/`std.Hash` impl (ключи map через `Char` в v1 не поддерживаются — документировать).
8. **Untrusted keys**: `std.Map`/`Set` — unseeded (HashDoS-предупреждение std); для недоверенных ключей в будущем — `std.SecureMap`/сортировка; в Phase 1 задокументировать ограничение.

### `docs/operators.md` (docs, naming contract + C# mapping — PKG-03)

**Analog:** нет; контент из D-01..D-16 и RESEARCH.md:458. Обязательно (grep-якоря VALIDATION: `filter_map`, `C#`/`linq`):

- **Канонический словарь Phase 1** (заморожен): 8 конструкторов свободными функциями `linq.from_vec`, `from_slice`, `from_map`, `from_set`, `from_option`, `from_str`, `from_range`, `from_range_inclusive` + одноимённые `Seq.from_*`; операторы `where`, `filter_map`, `select`, `index`, `take`, `skip`; терминалы `any`, `any_where`, `all_where`, `count`, `count_where`, `first`, `first_opt`, `first_or_default`, `last`, `last_opt`, `find`, `find_map`, `position`, `min`, `max`, `min_by`, `max_by`, `aggregate`, `to_vec`, `to_map`, `to_set`, `to_lookup`, `each`.
- **Правила именования**: один канонический `snake_case` оператор на операцию (System.Linq-происхождение); предикатные формы — суффикс `_where` (`any`/`any_where`, `count`/`count_where`, `all_where`); `filter_map` — единственное документированное дополнение к System.Linq (PKG-03); без алиасов: нет `filter`, `map`, `fold`/`reduce`, `all()`, `first_or`, `map_ref`, `from(...)`, `*_cloned`; `all()` не вводится (D-16); `first_or_default` — opt-in (D-09).
- **C# mapping table frame** (полная таблица QUAL-01 — Phase 7): колонки `C# System.Linq | linq (Blood 0.0.23) | Notes`; показать `Where → where`, `Select → select`, `Take/Skip → take/skip`, `First/FirstOrDefault/Last → first/first_or_default/last`, `First?` `FirstOrDefault` → `first_opt`/`first_or_default`, `Any/All/Count → any/any_where/all_where/count/count_where`, `MinBy/MaxBy → min_by/max_by`, `Aggregate → aggregate` (projector-роль — `.select(...)` после `aggregate`), `ToMap/ToLookup/ToHashSet/ToList/ForEach → to_map/to_lookup/to_set/to_vec/each`, `Index → index`.
- **Явные omissions** (RESEARCH.md:458): `Cast`, `OfType`, `LongCount`, `AsEnumerable`/`AsQueryable`, `ToArray`, `System.Index`/`Range`; `all()`; `from(...)`; оба-move `to_map`.
- Язык — английский (A3).

### `src/lib.blood` (core, eager owned pipeline) — единый файл

**Analog:** нет в репо; reference `/tmp/opencode/linqprobe/src/lib.blood:1-411` (полная проверенная поверхность Phase 1).

**Раскладка:** рекомендуется один `src/lib.blood` (`namespace linq`). Опциональное дробление — только sibling-файлы в **том же** `namespace linq` (`src/seq.blood`, `src/sources.blood`, `src/ops.blood`); под-namespace (`namespace linq.sub`) падает `unbound_name: Seq`; `priv fn` виден только в своём файле (тогда `key_better_min/max` держать рядом с `min_by/max_by`). Все `pub` items — с `///` doc-комментарием.

**Imports / namespace pattern** (lines 1-2): импортов в Blood нет; `namespace linq` в каждом файле; prelude-имена (`Vec`, `Option`, `Map`, `Set`, `Seq`, `Error`) — без квалификации, остальное — `std.`/`sql.`.

**Error + opaque `Seq<T>`** (lines 4-14):

```blood
/// Domain failure surface for linq terminals.
@derive(Copy, Eq, Show)
pub enum Error {
    /// A duplicate key reached a key-unique materializer such as `to_map`.
    DuplicateKey
}

/// Owned eager query over an in-memory sequence.
pub struct Seq<T> {
    priv items: Vec<T>
}
```

**Constructors — пары free + `Seq.from_*`** (lines 16-107). Free-функции содержат реализацию, associated-функции делегируют (D-01):

```blood
/// Wrap an owned Vec without copying.
pub fn from_vec<T>(move items: Vec<T>) -> Seq<T> {
    Seq { items: items }
}

/// Clone slice elements into an owned Seq.
pub fn from_slice<T: std.Clone>(xs: [T]) -> Seq<T> {
    let out: Vec<T> = []
    for x in xs {
        out.push(x.clone())
    }
    Seq { items: out }
}

/// Move map entries in iteration order.
pub fn from_map<K: std.Eq + std.Hash, V>(move m: Map<K, V>) -> Seq<(K, V)> {
    Seq { items: m.into_entries() }
}

/// Clone set items into an owned Seq.
pub fn from_set<T: std.Clone + std.Eq + std.Hash>(move s: Set<T>) -> Seq<T> {
    Seq { items: s.items() }
}

/// Zero or one element from an Option.
pub fn from_option<T>(move o: Option<T>) -> Seq<T> {
    let out: Vec<T> = []
    match move o {
        .Some(x) => { out.push(x) }
        .None => {}
    }
    Seq { items: out }
}

/// Code points of a UTF-8 string.
pub fn from_str(s: str) -> Seq<std.text.Char> {
    let out: Vec<std.text.Char> = []
    for c in s.chars() {
        out.push(c)
    }
    Seq { items: out }
}

/// Half-open range as owned u64 values.
pub fn from_range(move r: std.Range) -> Seq<u64> {
    let out: Vec<u64> = []
    for x in r {
        out.push(x)
    }
    Seq { items: out }
}

/// Inclusive range as owned u64 values.
pub fn from_range_inclusive(move r: std.InclusiveRange) -> Seq<u64> {
    let out: Vec<u64> = []
    for x in r {
        out.push(x)
    }
    Seq { items: out }
}

pub fn Seq.from_vec<T>(move items: Vec<T>) -> Seq<T> {
    from_vec(move items)
}
// ... так же Seq.from_slice / from_map / from_set / from_option / from_str /
// from_range / from_range_inclusive (полный блок: lines 77-107)
```

**Pipeline operators** (lines 109-167) — consuming `move s`, свежий `Vec`:

```blood
pub fn Seq.where<T>(move s: Seq<T>, keep: T -> bool) -> Seq<T> {
    let out: Vec<T> = []
    for x in move s.items {
        if keep(x) {
            out.push(x)
        }
    }
    Seq { items: out }
}

pub fn Seq.filter_map<T, U>(move s: Seq<T>, f: (move T) -> Option<U>) -> Seq<U> {
    let out: Vec<U> = []
    for x in move s.items {
        if f(x) is .Some(v) {
            out.push(v)
        }
    }
    Seq { items: out }
}

pub fn Seq.select<T, U>(move s: Seq<T>, f: (move T) -> U) -> Seq<U> {
    let out: Vec<U> = []
    for x in move s.items {
        out.push(f(x))
    }
    Seq { items: out }
}

pub fn Seq.index<T>(move s: Seq<T>) -> Seq<(u64, T)> {
    let out: Vec<(u64, T)> = []
    let i: u64 = 0
    for x in move s.items {
        out.push((i, x))
        i += 1
    }
    Seq { items: out }
}

pub fn Seq.take<T>(move s: Seq<T>, n: u64) -> Seq<T> {
    let out: Vec<T> = []
    for x in move s.items {
        if out.len() < n {
            out.push(x)
        }
    }
    Seq { items: out }
}

pub fn Seq.skip<T>(move s: Seq<T>, n: u64) -> Seq<T> {
    let out: Vec<T> = []
    let i: u64 = 0
    for x in move s.items {
        if i >= n {
            out.push(x)
        }
        i += 1
    }
    Seq { items: out }
}
```

**Предикатные/счётные терминалы — `for ... else` (lint-clean, short-circuit)** (lines 169-209):

```blood
pub fn Seq.any<T>(move s: Seq<T>) -> bool {
    for x in move s.items {
        break true
    } else {
        false
    }
}

pub fn Seq.any_where<T>(move s: Seq<T>, keep: T -> bool) -> bool {
    for x in move s.items {
        if keep(x) {
            break true
        }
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

pub fn Seq.count<T>(move s: Seq<T>) -> u64 {
    s.items.len()
}

pub fn Seq.count_where<T>(move s: Seq<T>, keep: T -> bool) -> u64 {
    let out: u64 = 0
    for x in move s.items {
        if keep(x) {
            out += 1
        }
    }
    out
}
```

**`first*` / `last*` — `Option` + `fails { std.NotFound }` + `T: std.Default`** (lines 211-246):

```blood
pub fn Seq.first<T>(move s: Seq<T>) -> T fails { std.NotFound } {
    for x in move s.items {
        return x
    }
    fail std.NotFound {}
}

pub fn Seq.first_opt<T>(move s: Seq<T>) -> Option<T> {
    for x in move s.items {
        return .Some(x)
    }
    .None
}

pub fn Seq.first_or_default<T: std.Default>(move s: Seq<T>) -> T {
    for x in move s.items {
        return x
    }
    T.default()
}

pub fn Seq.last<T>(move s: Seq<T>) -> T fails { std.NotFound } {
    let out: Option<T> = .None
    for x in move s.items {
        out = .Some(x)
    }
    out ?? fail std.NotFound {}
}

pub fn Seq.last_opt<T>(move s: Seq<T>) -> Option<T> {
    let out: Option<T> = .None
    for x in move s.items {
        out = .Some(x)
    }
    out
}
```

**Поиск `find` / `find_map` / `position` → `Option`** (lines 248-275):

```blood
pub fn Seq.find<T>(move s: Seq<T>, keep: T -> bool) -> Option<T> {
    for x in move s.items {
        if keep(x) {
            return .Some(x)
        }
    }
    .None
}

pub fn Seq.find_map<T, U>(move s: Seq<T>, f: (move T) -> Option<U>) -> Option<U> {
    for x in move s.items {
        if f(x) is .Some(v) {
            return .Some(v)
        }
    }
    .None
}

pub fn Seq.position<T>(move s: Seq<T>, keep: T -> bool) -> Option<u64> {
    let i: u64 = 0
    for x in move s.items {
        if keep(x) {
            return .Some(i)
        }
        i += 1
    }
    .None
}
```

**`min`/`max` — через `std.num.min`/`max`; `min_by`/`max_by` — `std.Ord.unordered` + `std.Ord.cmp`, ties first** (lines 277-363):

```blood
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
// max — симметрично, std.num.max (lines 308-317)

priv fn key_better_min<K: std.Ord>(candidate: K, incumbent: K) -> bool {
    if std.Ord.unordered(candidate) {
        false
    } else if std.Ord.unordered(incumbent) {
        true
    } else {
        std.Ord.cmp(candidate, incumbent) == .Less
    }
}

priv fn key_better_max<K: std.Ord>(candidate: K, incumbent: K) -> bool {
    if std.Ord.unordered(candidate) {
        false
    } else if std.Ord.unordered(incumbent) {
        true
    } else {
        std.Ord.cmp(candidate, incumbent) == .Greater
    }
}

pub fn Seq.min_by<T, K: std.Ord>(move s: Seq<T>, key: T -> K) -> Option<T> {
    let out: Option<T> = .None
    let best_key: Option<K> = .None
    for x in move s.items {
        let k = key(x)
        match move best_key {
            .Some(bk) => {
                if key_better_min(k, bk) {
                    out = .Some(x)
                    best_key = .Some(k)
                } else {
                    best_key = .Some(bk)
                }
            }
            .None => {
                out = .Some(x)
                best_key = .Some(k)
            }
        }
    }
    out
}
// max_by — симметрично с key_better_max (lines 342-363)
```

**`aggregate` и `to_vec`** (lines 365-375):

```blood
pub fn Seq.aggregate<T, A>(move s: Seq<T>, move init: A, f: (move A, move T) -> A) -> A {
    let acc = move init
    for x in move s.items {
        acc = f(acc, x)
    }
    acc
}

pub fn Seq.to_vec<T>(move s: Seq<T>) -> Vec<T> {
    s.items
}
```

**Материализация `to_map` (fails `Error`), `to_set`, `to_lookup`, `each`** (lines 377-411):

```blood
pub fn Seq.to_map<T, K: std.Eq + std.Hash, V>(move s: Seq<T>, key: T -> K, val: (move T) -> V) -> Map<K, V> fails { Error } {
    let out: Map<K, V> = Map.new()
    for x in move s.items {
        let k = key(x)
        if out.contains(k) {
            fail Error.DuplicateKey
        }
        out.insert(k, val(x))
    }
    out
}

pub fn Seq.to_set<T: std.Eq + std.Hash>(move s: Seq<T>) -> Set<T> {
    let out: Set<T> = Set.new()
    for x in move s.items {
        out.insert(x)
    }
    out
}

pub fn Seq.to_lookup<T, K: std.Eq + std.Hash, V>(move s: Seq<T>, key: T -> K, val: (move T) -> V) -> Map<K, Vec<V>> {
    let out: Map<K, Vec<V>> = Map.new()
    for x in move s.items {
        let k = key(x)
        let v = val(x)
        out.push_entry(k, v)
    }
    out
}

pub fn Seq.each<T>(move s: Seq<T>, f: (move T) -> ()) {
    for x in move s.items {
        f(x)
    }
}
```

### `src/source_tests.blood` (test, EAGER-01)

**Analog:** нет в репо; reference `/tmp/opencode/linqprobe/src/lib_tests.blood:1-94` (+ fixtures разделяются между test-файлами, см. Shared Patterns).

Фикстуры и хелперы (lines 3-25) — объявить **один раз** на все тестовые файлы:

```blood
namespace linq

@derive(Copy, Eq, Show, std.Default)
pub struct Entry {
    pub id: u64,
    pub score: u64
}

@derive(Copy, Show)
pub struct FKey {
    pub id: u64,
    pub key: f64
}

fn sorted_u64(xs: [u64]) -> Vec<u64> {
    std.slice.to_vec(xs)
}

fn char_texts(xs: [str]) -> Vec<str> {
    std.slice.to_vec(xs)
}
```

Паттерны тестов (lines 27-94):
- `from_vec(sorted_u64([1u64, 2, 3]))`, `from_slice([4u64, 5, 6])` + проверка, что исходный срез не изменён; `Seq.from_vec`/`from_slice`/`from_option`/`from_range`/`from_range_inclusive`/`from_str` (lines 37-50);
- `from_map` сохраняет порядок вставки: ключи 2, затем 1 → `entries[0].0 == 2`, `entries[1].0 == 1` (lines 52-62);
- `from_set`: вставки 3, 1, 3 → `len == 2`, contains 1/3 (lines 64-73);
- `from_option`: `.Some(42)` → `[42]`, `Option<u64>.None` → пусто (lines 75-80);
- `from_str` unicode scalars vs bytes: `"a😀б"`: `s.len() == 7`, `count() == 3`, `.select { move c => std.text.from_scalar(c) }` → `["a", "😀", "б"]` (lines 82-87);
- `from_range`/`from_range_inclusive`: `[2,5)` → `[2,3,4]`, пустой `range(5,5)`, inclusиве `range_inclusive(2,5)` → `[2,3,4,5]`, `range_inclusive(2,2)` → `[2]` (lines 89-94).

### `src/pipeline_tests.blood` (test, EAGER-02/03/04/05/21)

**Analog:** нет в репо; reference `/tmp/opencode/linqprobe/src/lib_tests.blood:96-135` (+ capture-тесты lines 301-312).

Паттерны:
- `where` сохраняет порядок и захватывает локальную `threshold`: `.where { x => x > threshold }` (lines 96-100);
- `filter_map` — `{ move x => if ... { .Some(...) } else { .None } }`, порядок сохраняется, `None` отбрасывается (lines 102-107);
- `select` — `{ move x => x * 10 }` и проекция в пары `(x, x + 1)` (lines 109-115);
- `index` — `(u64, T)` с 0-based позициями (lines 117-124);
- `take`/`skip` границы: 0, 1, `std.u64.MAX`, пусто, `skip(1).take(2)`, `take(3).skip(1)`; ничего не вычитается, без underflow (lines 126-135);
- захват локальных в `select`/`filter_map` (lines 301-309).

### `src/terminal_tests.blood` (test, EAGER-24/26/29/31/33)

**Analog:** нет в репо; reference `/tmp/opencode/linqprobe/src/lib_tests.blood:137-274`.

Паттерны:
- `any`/`any_where`/`all_where`: пустые правила (`any` false, `all_where` true), short-circuit через счётчики захваченных локальных (1 вызов для `any_where`, 2 для `all_where`) (lines 137-159);
- `count`/`count_where` (lines 161-165);
- `first`/`first_opt`/`last`/`last_opt`: Some/None; пустой `first()`/`last()` через `let r = try empty.first(); assert r.is_err()` (lines 167-174, 183-190); `first_or_default` для `u64` и `Entry` (`T: std.Default`, lines 176-181);
- `find`/`find_map`/`position`: первый матч, none, пустой; `find_map` пропускает `None` и потребляет `T` (lines 192-200);
- `min`/`max` (lines 202-208) и `min_by`/`max_by`: ties → первый (id 2 для score 3, id 1 для score 5), пустой → `None` (lines 210-235);
- `aggregate`: левая свёртка `acc - x` и пустой → seed (lines 237-243, 311-312);
- `to_map` duplicate → `Error.DuplicateKey` через `try` + `match move bad { .Err(e) => ... }` (lines 245-254);
- `to_set` dedup; `to_lookup` порядок значений и порядок ключей (lines 256-266);
- `each` порядок и захват `seen` (lines 268-274);
- не-Copy элементы (`str`) проходят `first`/`min`/`find`/`min_by` (lines 313-326).

### `src/edge_tests.blood` (test, NaN / Char / limits)

**Analog:** нет в репо; reference `/tmp/opencode/linqprobe/src/lib_tests.blood:276-333` + `/tmp/opencode/linqprobe/src/extra_tests.blood:1-11`.

Паттерны:
- `min`/`max`/`min_by`/`max_by` с NaN: NaN-значения и NaN-ключи пропускаются, побеждает упорядоченный элемент (lines 276-299);
- `min_by` tie по `str.len()` → первый (`"b"` при `"b","a","c"` с длинами 1,1,1) (lines 322-326);
- `from_str` фильтр по `std.text.Char(97)` и конверсия `c.to_u64()` → `[97, 128512, 1073]` (lines 328-333);
- `to_lookup` ключи в порядке вставки `[1, 0]`; NaN-ключи в `to_map`: `[NaN, NaN, 1.0]` → `len == 3`, `lookup(NaN)` is none (extra_tests.blood:3-11).

---

## Shared Patterns

### Namespace, imports, qualification
- Все файлы (продовые и тестовые) — `namespace linq`; импортов нет. Prelude: `Vec`, `Option`, `Map`, `Set`, `Seq`, `Error`, `Result`; `std.*` квалифицируется (`std.Ord`, `std.num`, `std.text`, `std.Range`, `std.NotFound`, `std.Default`, `std.Hash`, `std.Eq`, `std.test`, `std.f64`).
- Sub-namespace в Phase 1 не вводить (`namespace linq.sub` в sibling-файле → `unbound_name: Seq`); sibling-файлы в `namespace linq` видят `pub` и `priv` друг друга (verified splitprobe / patterns_probe).

### Consuming ownership pattern (D-06/D-08)
- Каждый метод `Seq`: `move s: Seq<T>`; доступ к элементам через `for x in move s.items`; сборка результата — новый `let out: Vec<...> = []` + `out.push(...)`; возврат `Seq { items: out }` / owned значения. Никаких `Vec.get`/`clone` в операторах (кроме явных `from_slice`/`from_set` по контракту). `to_vec` возвращает `s.items` без копии.
- Вызов с именованным owned-источником требует `move` на call site (`from_vec(move v)`, `from_map(move m)`); временные значения — без `move`.

### Option / fails idiom
- Отсутствие → `Option<T>` (`*_opt`, `find`, `find_map`, `position`, `min*`, `max*`); доменная ошибка → `fails { Error }`, `fail Error.DuplicateKey`; стандартные ошибки → `fails { std.NotFound }`, `fail std.NotFound {}`; сохранение значения — `out ?? fail std.NotFound {}`.
- `match` не обрабатывает `fails`; в тестах — `?` (проброс) или `try expr` + `is_err()`/`match move result { .Err(e) => ... .Ok(_) => ... }`.
- Option-матчинг: `if f(x) is .Some(v) { ... }`; в тестах — `if opt is .Some(x) { assert_eq(...) } else { assert false }`; пустые значения типизировать: `let empty: Seq<u64> = ...`, `Option<u64>.None`, `Vec<Entry>.new()`, `let out: Vec<T> = []`.

### NaN / ordering
- `min`/`max` — `std.num.min(best, x)` / `std.num.max(best, x)`; `min_by`/`max_by` — `std.Ord.unordered` + `std.Ord.cmp` через `priv fn key_better_min` / `key_better_max`. Не заменять на `<`/`>` и не вводить runtime-валидацию NaN (D-12).

### Lint policy (PKG-02)
- `blood-lint.json`: `{"lexicon": true, "allow": []}`; lint-advice тоже исправлять кодом или `affine`, а не `allow`.
- `any`/`any_where`/`all_where` — только через `for ... else` (иначе `manual_for_else`).
- Тестовые value-структуры — `@derive(Copy, ...)` (иначе `unmarked_copy`); намеренно move-only — `linear struct` или `"affine": ["linq.Name"]`; неиспользуемые параметры замыканий — `_x` (иначе `unused_closure_param`).
- `blood lint --dead` не использовать как gate (он помечает `pub` API, используемый только тестами); gate — обычный `blood lint`.

### Test fixtures / helpers
- Общие фикстуры (`Entry`, `FKey`, `sorted_u64`, `char_texts`) объявить один раз (например, в начале `src/source_tests.blood`); они видны из соседних `*_tests.blood` в том же `namespace linq` — **проверено в этой сессии** на `/tmp/opencode/patterns_probe`: `blood check ok`, `blood test 2/2 passed`, `blood lint ok: 0 lint findings`.
- Повторное объявление одинакового helper-имени в двух test-файлах → ошибка `duplicate_definition` (проверено); все заголовки `test "..."` должны быть уникальны между всеми `*_tests.blood`.
- `std.test.assert_eq` требует `Eq + Show` (годится для `u64`, `str`, `Vec<u64>`, `Vec<str>`, `Option<u64>`, `Map`-ключей и т.п.); для `bool` и `std.text.Char` — `assert`/`==`; `Vec<std.text.Char>` не сравнивать `assert_eq` (у `Char` нет generic `Eq`) — конвертировать (`std.text.from_scalar`, `.to_u64()`).
- Тестовые данные из срезов — `std.slice.to_vec([...])` (хелпер `sorted_u64`).

### Blood 0.0.23 syntax traps (обязательно к соблюдению)
- `let` уже mutable (`let mut` запрещён); нет `;`; нет `as`/`recur`/`region`/`|x|`; нет `dyn`, `main()`, `dbg`, `std.Unsafe`, `ffi`.
- Замыкания в заголовках `if`/`while`/`for`/`match` — в скобках или сначала связать результат в `let`, потом `if`/`match` (например, `let r = s.min_by { ... }; if r is .Some(x)`).
- Ошибки/провалы должны обрабатываться полностью (`?`, `try`, `match`, `??`), иначе `unhandled_failure`.

### Gate commands (RESEARCH Validation / VALIDATION.md)
- После задач: `blood check && blood test` (+ `blood lint` при изменении кода/тестов/конфига).
- Phase gate: `blood check && blood test && blood test --release && blood lint` (`ok: 0 lint findings`); при изменении `package.blood` — `blood pkg lock --offline` (9 verified deps).
- Статические проверки: `rg -q 'Dep \{ name: "sql", source: \.Blood, caps: \[\.Clock\] \}' package.blood`, `rg -q 'name: "sql\.pg"' package.blood`, `! rg -q 'fn main' src`, `rg -q 'filter_map' docs/operators.md`, `rg -q 'C#.*linq|C# System' docs/operators.md`, `rg -q 'Empty|ties|NaN|Overflow|Ownership|Errors' docs/contract.md`.
- `blood test -k <filter>` возвращает exit 2 при нуле совпадений — в gate запускать unfiltered `blood test`.

---

## No Analog Found

| Файл | Role | Data Flow | Причина |
|---|---|---|---|
| `package.blood` | config | declarative | Репозиторий greenfield: нет пакетного манифеста; паттерн — verified манифест probe (внешний reference) |
| `package.lock` | config | generated | Генерируется `blood pkg lock --offline`; руками не пишется |
| `blood-lint.json` | config | static | Нет в репо; одно значение проверено probe |
| `LICENSE` | doc/legal | static | Нет файла; стандартный MIT-текст |
| `README.md` | docs | static | Нет в репо; skeleton по PKG-01..04 |
| `docs/contract.md` | docs | static | Нет в репо; контент из RESEARCH Pattern 4 |
| `docs/operators.md` | docs | static | Нет в репо; контент из D-01..D-16 |
| `src/lib.blood` | core | eager owned pipeline | Нет исходников в репо; эталон — probe `src/lib.blood:1-411` |
| `src/source_tests.blood` | test | unit | Нет тестов в репо; эталон — probe `lib_tests.blood:1-94` |
| `src/pipeline_tests.blood` | test | unit | Нет тестов в репо; эталон — probe `lib_tests.blood:96-135` |
| `src/terminal_tests.blood` | test | unit | Нет тестов в репо; эталон — probe `lib_tests.blood:137-274` |
| `src/edge_tests.blood` | test | unit | Нет тестов в репо; эталон — probe `lib_tests.blood:276-333`, `extra_tests.blood:1-11` |

Planner использует паттерны из этой карты (и RESEARCH.md Code Examples) как источник истины; внешние `/tmp/opencode/*` пути в PLAN.md как repo-пути не указывать.

## Metadata

- **Analog search scope:** `git ls-files` корня репо (`.gitignore`, `AGENTS.md`, `.planning/**`) — продовых исходников нет; non-repo verified references: `/tmp/opencode/linqprobe` (package.blood 22 стр., package.lock 99 стр., blood-lint.json, src/lib.blood 411 стр., src/lib_tests.blood 333 стр., src/extra_tests.blood 11 стр.), `/tmp/opencode/linqpackagetest/package.blood`, `/tmp/opencode/lqws` (consumer smoke), `/tmp/opencode/splitprobe` (same-namespace split), `/tmp/opencode/patterns_probe` (shared test fixtures — проверено в этой сессии).
- **Files scanned:** 6 reference-файлов probe + 2 файла probe-конфигов; repo docs `.planning/**` (CONTEXT/RESEARCH/VALIDATION/PROJECT/ROADMAP/STATE) и `AGENTS.md`.
- **Pattern extraction date:** 2026-12-26.
