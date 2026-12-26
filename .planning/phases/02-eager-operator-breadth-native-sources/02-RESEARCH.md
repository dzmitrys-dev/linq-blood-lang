# Phase 2: Eager Operator Breadth & Native Sources - Research

**Researched:** 2026-12-26
**Domain:** Blood 0.0.23 first-party package `linq` — Form E operator breadth (ordering, grouping, joins, set ops, partitioning, element access, generation), `linq.Num`, fallible eager callbacks, `[T]` slice helpers
**Confidence:** HIGH for stack/mechanics/signatures/semantics — a complete Phase-2 probe `/tmp/opencode/linq2probe` (copy of the repo `src/` + all Phase 2 code) compiles with `blood check`, passes **103 tests** in dev and `--release`, and reports **`ok: 0 lint findings`** with `{"lexicon": true, "allow": []}` on the installed Blood 0.0.23 toolchain; MEDIUM for four discretionary API-shape choices recorded in the Assumptions Log (select_many callback type, `join`/`group_join` selector ownership/`Clone` bounds, `Ordered` delegation scope, `range` overflow failure) — every alternative was probed and compiles.

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions

#### Ordering & grouping
- **D-01:** `order_by`/`order_by_descending` perform a **stable** sort by key `T -> K` (`K: std.Ord`) and return an **ordered-builder type** (wrapper around `Seq<T>`) that exposes `then_by`/`then_by_descending` (refining ties only, stable) and delegates terminals to the inner `Seq`. `reverse` reverses the order. No `order_by_with` comparator overload in v1 (v2/CONV-01). Ties on equal keys preserve original encounter order; NaN follows D-12/std.Ord. `— Reversibility: costly — public API shape (ordered-builder) and documented stability.`
- **D-02:** `group_by(key)` returns `Map<K, Vec<T>>` in **first-appearance key order**, elements in encounter order; key selector `T -> K` read-borrow; `K: std.Eq + std.Hash`. `to_lookup(key, val)` stays `Map<K, Vec<V>>` appending duplicates in encounter order. Map remove-order caveat (use no removals in these operators) documented. `— Reversibility: costly — public return type/ordering.`

#### Joins, concatenation, set ops
- **D-03:** `join(inner, outer_key, inner_key, result)` is an inner join preserving outer order then inner match order; duplicate keys yield cartesian matches; keys `K: std.Eq + std.Hash`; `Option` keys compare with std `Eq` (None == None; SQL differs — documented). `group_join(inner, outer_key, inner_key, result)` yields each outer with `Vec<Inner>` of matches in inner order (empty Vec when none). `zip(other)` yields `(T, U)` pairs stopping at the shorter sequence. `default_if_empty(fallback)` uses only an explicit fallback value (no implicit `default(T)`). `— Reversibility: costly — public signatures and ordering contract.`
- **D-04:** `concat(other)`, `append(value)`, `prepend(value)` consume receiver/argument, preserve order, no aliases (`chain` is lazy-only in Phase 3). `— Reversibility: costly — API names/semantics.`
- **D-05:** Set ops `distinct`/`distinct_by`, `union`/`union_by`, `intersect`/`intersect_by`, `except`/`except_by` preserve **first-occurrence order without duplicates**, `T: std.Eq + std.Hash`, `*_by` key selector `T -> K` read-borrow. Union = first seq then unseen from second; intersect = first-occurrence order of first; except = first-occurrence order of first not in second. Unseeded `std.Map`/`Set` HashDoS and NaN-key limitations documented in `docs/contract.md`; no runtime NaN guards (D-12 Phase 1). `— Reversibility: costly — ordering/duplicate semantics.`

#### Partitioning, quantifiers, element access
- **D-06:** `take_while(pred)` / `skip_while(pred)` use read-borrow `T -> bool`, preserve order and short-circuit; `chunk(size)` returns `Seq<Vec<T>>`; `chunk(0)` returns an empty `Seq` (never hangs/panics; documented). `contains(value)` uses `T: std.Eq`; `sequence_equal(other)` compares length and element order with `std.Eq`. `element_at(i) -> T fails std.NotFound` (out of range), `element_at_opt(i) -> Option<T>` (0-based `u64`, never traps). `— Reversibility: costly — public API/edge semantics.`
- **D-07:** `single()` returns `T fails { std.NotFound, linq.Error }` — empty → `std.NotFound`, more than one → new `linq.Error.MultipleMatches`; `single_opt() -> Option<T> fails linq.Error` — empty → `None`, one → `Some`, more than one → `linq.Error.MultipleMatches`; reads at most 2 elements. No silent overwrite. `— Reversibility: costly — typed error surface.`

#### Numeric abstraction & generation
- **D-08:** Public trait `linq.Num` implemented for `u8`, `u16`, `u32`, `u64`, `i8`, `i16`, `i32`, `i64`, `f32`, `f64` (zero/add/checked_add/division/conversion as needed by operators; exact method set fixed in RESEARCH/planning). `sum()` accumulates with `checked_add` and fails `std.Overflow` on overflow (empty → zero). `average()` returns `f64` (integer inputs converted to `f64`), empty → `fails std.NotFound`; NaN/float follows std. `aggregate` remains a left fold (`(move A, move T) -> A`), overflow is the callback's responsibility. `— Reversibility: costly — public trait + overflow contract.`
- **D-09:** `range(start, count)` matches C# `Enumerable.Range` **count** semantics (not end), `u64` elements with checked bounds (overflow rejected/documented); `repeat(value, count)` requires `T: std.Clone`; `empty<T>() -> Seq<T>`. `default_if_empty(fallback)` only explicit fallback. `— Reversibility: costly — generation semantics.`

#### Effects, slice helpers, error/docs contract
- **D-10:** Fallible eager callbacks (`fails E`) for `select`/`where`/`aggregate`/`each` propagate via `?`; no exceptions/panics; `collect_result` for `Result`-item sequences returns `Result<Vec<T>, E>` (short-circuit on first error). Function naming/shape per Blood 0.0.23 capability probes (research decides exact signatures; single canonical operator per operation, no alias sprawl). `— Reversibility: costly — public effect signatures.`
- **D-11:** Borrowed-slice layer: free functions over `[T]`/`Vec<T>` for non-consuming ops (e.g. `where_slice_copy`/`where_slice_clone`, `select_slice`, `count_where_slice`) plus a **scalar-only** extension trait (`CountExt::count_where` and similar scalar names that do NOT collide with `std` inherent `Vec`/`[T]` names `filter`/`map`/`find`/`count`); `Seq<T>` remains the primary API. `— Reversibility: costly — public helper names/bounds.`
- **D-12:** Error surface: add `linq.Error.MultipleMatches` (unit variant) to the existing non-generic `linq.Error`; reuse `std.NotFound` / `std.Overflow` where standard; all new failure modes typed; no new panics. `— Reversibility: costly — public error enum.`
- **D-13:** Naming/callback conventions carry forward from Phase 1: one canonical System.Linq snake_case name per operator (no `filter`/`map`/`fold`/`reduce` aliases), `_where` suffix for predicate variants, read-borrow `T -> bool` / `T -> K` for predicates/key selectors, `(move T) -> U` for owned transforms, consuming `move self` for `Seq` operators and terminals. `— Reversibility: costly — frozen naming contract.`
- **D-14:** Documentation & quality gates: extend `docs/contract.md`, `docs/operators.md` (C# mapping rows, omissions, laziness/ownership notes), README examples; tests must cover empty/one/many, ties, NaN, overflow (`MAX`/`MIN`, `checked_add`), ordering/stability, duplicate keys, `chunk(0)`, `element_at` out-of-range, single multi-match, fallible propagation, `[T]` helpers; `blood check`, `blood test` dev/release, `blood lint`, `blood pkg lock --offline` remain green. `— Reversibility: reversible — docs/tests can be extended.`

#### Carried-forward locked decisions (Phase 1; not re-opened)
- Consuming `move self` `Seq<T>`; opaque `priv items`; `select`/`filter_map`/`find_map`/`each` take `(move T)`; predicates read-borrow; `to_map` key borrow + value move, duplicate fails before value; `min`/`max`/`min_by`/`max_by` return `Option<T>`, ties first, NaN unordered per std; `first`/`last` fail `std.NotFound`; `first_or_default` explicit `T: Default`; no `all()`, no `linq.from(...)`, no `map_ref`; `linq.Error` enum.

### the agent's Discretion

`02-CONTEXT.md` does not have a separate Discretion section; `<specifics>` states: exact Blood 0.0.23 signatures (ordered-builder mechanics, `linq.Num` method set, fallible callback shape) are to be probe-verified in RESEARCH/planning. Implementation details below (internal group-id mechanism, helper names, file layout, test file organisation) are within this discretion as long as locked decisions, naming contract, and `docs/contract.md` are honoured.

### Deferred Ideas (OUT OF SCOPE)

- Comparator overload `order_by_with(cmp)` (v2/CONV-01); lazy forms/adapters (Phase 3); DSL (Phase 4); SQL (Phases 5–6); benchmarks/examples/full C# mapping table (Phase 7). None added to Phase 2 scope.
</user_constraints>

## Project Constraints (from AGENTS.md)

- **Language/toolchain:** Blood `0.0.23` only (`blood 0.0.23 (#304e45c1, store vintage #ce5d0f30)`); no compiler fork/patch; no `npx`/npm/pip/cargo build stack. `toolchain: "0.0.23"` stays in the single root `package.blood`.
- **Package identity:** `package.blood` (`name: "linq"`, `version: "0.1.0"`, `src: "src"`, `toolchain: "0.0.23"`, non-empty `caps`, runtime `Dep { name: "sql", source: .Blood, caps: [.Clock] }`, test_deps `verify`, `sql.sqlite`, `sql.pg` with grants) — verified unchanged (`package.blood:1-22`); namespace `linq`; MIT `LICENSE`; no `main()`/`entry` in the library package.
- **Runtime dependency boundary:** only `pkg/sql`; `sql.pg`/`pg`/`tls`/`tls.io` stay test-only (unaudited crypto/TLS caveat). Phase 2 needs **no manifest/lock change**; verified `blood pkg lock --offline` → `pkg: 9 verified dependencies`.
- **No `duplicate_definition`:** all Phase 2 code stays in `namespace linq`; public names across packages must be unique; private top-level items are per-package-and-namespace (free `priv fn`/`priv struct` visible to sibling files in the same package+namespace; `priv fn Type.method` only in its own file).
- **Naming (frozen):** Blood `snake_case` for functions/fields/files; UpperCamel types/variants; `from_*` constructors, `to_*` owned results, `as_*` views, `into_*` consuming; no stutter; one canonical System.Linq-derived name per operation (`order_by`, `group_by`, `select_many`, `element_at`, `default_if_empty`, …); `_where` predicate suffix and `_by` key-selector suffix (`distinct_by`, `union_by`, …); `filter_map` remains the only addition; keep C# names only in docs mapping. `blood-lint.json` is `{"lexicon": true, "allow": []}` (`blood-lint.json:1`).
- **Contract deliverables:** extend `docs/contract.md` and `docs/operators.md` (`docs/operators.md:38-42` explicitly defers ordering/grouping/joins/set ops/fallible/`linq.Num`/`[T]` helpers to Phase 2), README quick-start/roadmap; `///` doc comment on every `pub` item (C# analogue, forms, fails, example where useful).
- **Quality gates:** `blood check`, `blood test` (dev + `--release`), `blood lint` clean (advice too); `blood test` exits `2` on zero matches (use unfiltered tests in gates); `blood pkg lock --offline` still 9 verified deps.
- **Blood 0.0.23 language limits:** no `dyn`/trait objects, no stored capturing/effectful closures, no generators/yield, no macros/syntax extension, no blanket impls (`impl<T> Trait for T`), no generic trait methods, no associated types, no operator overloading for custom types, no imports (qualify `std.` names; prelude `Vec`/`Option`/`Result`/`Map`/`Set`/`Ordering`/`NotFound`/`Eq` are bare), no `;`, `let` locals are mutable (no `let mut`), no `as` casts (`to_*`), legacy `recur`/`region`/`|x|` refused, trailing brace closures need parentheses in `if`/`while`/`for`/`match` headers.
- **Zero-clone consuming core:** `Seq<T>` operators consume `move s: Seq<T>`; avoid hidden clones (`Vec.get`, `Vec.filter`, `Map.get`, `Map.keys`, `Set.items`); `std.Map`/`Set` are unseeded (HashDoS warning) — untrusted-key limitation documented, no runtime NaN guards; `@overflow(wrap)` banned outside checksum/bench tests; no `ffi`/`std.Unsafe`/`dbg` in library code.
- **Test conventions:** sibling `*_tests.blood`; unique test titles across the package; `assert` / `std.test.assert_eq`; helper functions calling `std.test.assert_eq` need `needs { std.test.Asserts }`; `@derive(Copy)` on copy-only fixtures to satisfy `unmarked_copy`; `"affine"` list in `blood-lint.json` only for intentional move-only structs; `for ... else` for search loops (`manual_for_else`).

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| EAGER-06 | `select_many` разворачивает `T -> iterable<U>` в плоскую последовательность | Verified `f: (move T) -> Vec<U>` (recommended) and `-> Seq<U>` alternative; `std.Iter` variant requires manual `next` loop. Pattern 5 / probe `more_ops_probe.blood`. |
| EAGER-07 | `order_by` / `order_by_descending` стабильно сортируют по ключу `T -> K` (`K: std.Ord`) | Verified with `Vec.sort_by` (stable) + `Ordered<T>` group-id builder; NaN/ties/descending tested. Pattern 1. |
| EAGER-08 | `then_by` / `then_by_descending` уточняют порядок через ordered-builder тип | Verified `Ordered<T>` (wraps `Seq<T>` + `groups: Vec<u64>`) tie refinement, multi-key chains, stable; terminal/operator delegation probed. Pattern 1. |
| EAGER-09 | `reverse` меняет порядок элементов | Verified `Seq.reverse<T>(move s) -> Seq<T>` via `Vec.reverse()`; non-Copy `str` tested. Pattern 5. |
| EAGER-10 | `group_by` возвращает `Map<K, Vec<V>>` в порядке первого появления групп | Verified `Map.push_entry` build; first-appearance key order + encounter order inside buckets; empty. Pattern 3. |
| EAGER-11 | `to_lookup` возвращает multimap `Map<K, Vec<V>>`; дубликаты ключей дописываются | **Already implemented in Phase 1** (`src/lib.blood:466-474`, `Map.push_entry`); verified re-check: Phase 1 test `to_lookup key order and NaN key limitation` + terminal tests pass; Phase 2 only documents/keeps it. |
| EAGER-12 | `join` (inner join) сопоставляет outer/inner по ключам (`K: Eq + Hash`) с result selector | Verified `join<T: Clone, I: Clone, K: Eq+Hash, R>` with `Map<K, Vec<I>>` + `get_cloned` bucket; outer order → inner match order; cartesian duplicates; `Option<K>` keys; empty sides. Pattern 3. |
| EAGER-13 | `group_join` отдаёт для каждого outer-элемента `Vec<Inner>` совпадений | Verified `group_join<T, I: Clone, K, R>` result `(move T, move Vec<I>) -> R`, empty `Vec` when none, inner order; no `T: Clone`. Pattern 3. |
| EAGER-14 | `zip` объединяет элементы попарно до длины короткой последовательности | Verified `zip<T, U>(move s, move other) -> Seq<(T,U)>`; reverse + `try_pop`/pop loop; both shorter-side directions, empty. Pattern 5. |
| EAGER-15 | `default_if_empty(fallback)` подставляет явный fallback, если последовательность пуста | Verified `default_if_empty<T>(move s, move fallback: T) -> Seq<T>`; empty → `[fallback]`, non-empty unchanged. Pattern 5. |
| EAGER-16 | `concat`, `append`, `prepend` конкатенируют последовательности/элементы | Verified signatures, consume args, order preserved, no Clone bounds, non-Copy `str` tested. Pattern 5. |
| EAGER-17 | `distinct` и `distinct_by` сохраняют первое вхождение (через `Eq + Hash`) | Verified zero-clone `Map<T, ()>` / `Map<K, T>` + `into_entries` extraction; first-occurrence order; NaN limitation asserted. Pattern 4. |
| EAGER-18 | `union` и `union_by` объединяют последовательности без дублей | Verified first-seq-then-unseen-from-second; first-occurrence order; `*_by` key selector; zero-clone. Pattern 4. |
| EAGER-19 | `intersect` и `intersect_by` оставляют пересечение без дублей | Verified first-occurrence order of first sequence; `Set` membership of second; `*_by` uses key sets. Pattern 4. |
| EAGER-20 | `except` и `except_by` оставляют разницу без дублей | Verified first-occurrence order of first not in second; `Set` of second; `*_by` key sets; zero-clone. Pattern 4. |
| EAGER-22 | `take_while` и `skip_while` ограничивают по предикату | Verified short-circuit call counters (`take_while` stops on first false, `skip_while` never re-calls after release), order preserved, read-borrow predicate. Pattern 5. |
| EAGER-23 | `chunk(size)` разбивает последовательность на `Vec<T>`-чанки | Verified `Seq<Vec<T>>`; `chunk(0)` empty Seq, `chunk(u64.MAX)` one chunk, last partial chunk, empty input, non-Copy elements. Pattern 5. |
| EAGER-25 | `contains` проверяет наличие элемента; `sequence_equal` сравнивает последовательности | Verified `contains<T: Eq>(move s, value: T) -> bool` (read-borrow needle, short-circuit) and `sequence_equal<T: Eq>(move s, move other) -> bool` (length + order, empty==empty). Pattern 6. |
| EAGER-27 | `single` / `single_opt`: `single` падает при 0 или >1 совпадении; ошибка типизирована | Verified `Error.MultipleMatches`; `single` `fails { std.NotFound, Error }` (empty→`std.NotFound`, >1→`MultipleMatches`); `single_opt` `-> Option<T> fails { Error }`; reads at most 2. Pattern 6. |
| EAGER-28 | `element_at` и `element_at_opt` возвращают элемент по `u64`-индексу | Verified `element_at` `fails { std.NotFound }` out-of-range, `element_at_opt` `-> Option<T>` never traps; `u64.MAX`, empty. Pattern 6. |
| EAGER-30 | Трейт `linq.Num` реализован для `u8..u64`, `i8..i64`, `f32`, `f64`; `sum` использует `checked_add` → `std.Overflow`; `average` → `f64` | Verified exact trait methods (`zero`/`add`/`checked_add`/`div`/`to_f64`), all 10 impls, `sum` overflow on integer MAX/MIN, float sum (NaN/Inf), `average` empty `std.NotFound`, NaN/Inf, all types. Pattern 2. |
| EAGER-32 | `range(start, count)` (count semantics), `repeat(value, count)`, `empty<T>()` | Verified `range` count semantics + `std.Overflow` rejection at `u64` bounds; `repeat` `T: Clone`; `empty<T>()`; tested MAX edges & zero count. Pattern 8. |
| EAGER-34 | Fallible eager callbacks (`fails E`) для `select`/`where`/`aggregate`/`each` с пробросом через `?`; базовый `collect_result` | Verified single canonical signature with implicit failure variable `E` (no extra names) keeps all Phase 1 infallible callers unchanged; `?`/helper/`try`/`catch` call patterns; `collect_result` short-circuit (incl. non-Copy). Pattern 7. |
| EAGER-35 | Free-функции над `[T]` и scalar-only extension trait для неконсьюмящих операций без коллизий со std inherent-именами | Verified `where_slice_copy`/`where_slice_clone`/`select_slice`/`count_where_slice` + `CountExt<T>` (`count_where`/`any_where`/`all_where`/`position`) for `Vec<T>` and `[T]`; literal-typing caveat; no from-row requirement. Pattern 9. |
</phase_requirements>

## Summary

Phase 2 is a greenfield extension of the Phase 1 `namespace linq` core against a pinned Blood `0.0.23` compiler: no new packages, no manifest/lock change (`blood pkg lock --offline` still `9 verified dependencies`), no `main()`. A complete implementation of every Phase-2 family was built and exercised in `/tmp/opencode/linq2probe` (repo `src/` copied + `Error.MultipleMatches` + all new operators/terminals/trait/slice layer): `blood check` ok, **103 tests pass in dev and `--release`**, `blood lint` `ok: 0 lint findings` with `{"lexicon": true, "allow": []}`. Every signature in this document is the exact signature that compiled and passed those tests.

Two language findings shape the design more than anything else:

1. **Fallible callbacks use Blood's *implicit* failure variable `E`, not a declared type parameter.** `pub fn Seq.select<T, U>(move s: Seq<T>, f: (move T) -> U fails E) -> Seq<U> fails E` (same shape as std's `Vec.sort_by<T>` at `std.sig:6987`) compiles and *unifies to no failure* for an infallible closure — so the existing `select`/`where`/`aggregate`/`each` gain fallibility **in place**, with zero new operator names and zero breakage of Phase 1 callers (all Phase 1 tests still pass unchanged). Declaring `E` in `<...>` instead breaks inference and must not be done.
2. **`Ordered<T>` (ordered-builder) works without storing closures via a `groups: Vec<u64>` tie-class vector** alongside the inner `Seq<T>`: `order_by`/`order_by_descending` stably sort `Vec<(T, K)>` with `Vec.sort_by` + `std.Ord.cmp`, then compress equal-key runs into group ids; `then_by`/`then_by_descending` stably re-sort by `(old_group, new_key)` and re-compress groups; terminals/operators delegate to the inner `Seq`. Multi-key chains, descending mixes, NaN ties, `str` keys and `str` elements all pass.

Other settled shapes: `linq.Num` has exactly `zero() -> Self from {}`, `add(Self, Self) -> Self`, `checked_add(Self, Self) -> Self fails { std.Overflow }`, `div(Self, Self) -> Self`, `to_f64(Self) -> f64`; `sum` folds with `checked_add` (empty → `zero`, float `checked_add` never fails); `average` accumulates `f64` via `to_f64` and fails `std.NotFound` on empty; set ops are zero-clone (`Map<T, ()>` / `Map<K, T>` + `into_entries`, `Set` for membership); `join` uses `T: Clone + I: Clone` with `(move T, move I) -> R` and `group_join` uses `I: Clone` with `(move T, move Vec<I>) -> R`; `select_many` flattens `(move T) -> Vec<U>`; `range(start, count)` fails `std.Overflow` when `count > 0 && start + count - 1 > u64::MAX`; `[T]` helpers are free functions plus a scalar-only `CountExt<T>` trait on `Vec<T>` and `[T]` (never colliding with std inherent names).

**Primary recommendation:** Plan Phase 2 as one extension of `src/lib.blood` (optionally split same-namespace sibling files) plus same-namespace test files, implementing the exact signatures in this document; change `select`/`where`/`aggregate`/`each` to the implicit-`fails E` form in place; add `Error.MultipleMatches`; build `Ordered<T>`/`linq.Num`/slice layer as described; extend `docs/contract.md`, `docs/operators.md`, README; gate with `blood check && blood test && blood test --release && blood lint && blood pkg lock --offline`.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|--------------|----------------|-----------|
| Ordering (`order_by`, `order_by_descending`, `then_by`, `then_by_descending`, `reverse`) | Eager core — `Seq<T>` + `Ordered<T>` wrapper (`namespace linq`) | `std.Ord` / `std.Vec.sort_by` | Stable key sort materializes in the owned `Vec`; tie classes live in the wrapper so `then_by` needs no stored closures. |
| Grouping / joins (`group_by`, `join`, `group_join`, `to_lookup`) | Eager core — `Seq<T>` inherent methods | `std.Map<K, Vec<V>>` (`push_entry`, `get_cloned`, `into_entries`) | Eager join/group is a hash-index build + ordered emit; `to_lookup` already exists from Phase 1. |
| Set ops (`distinct*`, `union*`, `intersect*`, `except*`) | Eager core — `Seq<T>` inherent methods | `std.Map<T, ()>` / `std.Map<K, T>` / `std.Set<T>` | First-occurrence order without duplicates falls out of insertion-ordered Map; `into_entries` recovers owned elements zero-clone. |
| Partitioning / sequence combining (`take_while`, `skip_while`, `chunk`, `zip`, `concat`, `append`, `prepend`, `default_if_empty`, `select_many`, `reverse`) | Eager core — `Seq<T>` inherent methods | `std.Vec` (`try_pop`, `reverse`, `push`), `std.Iter` only if caller returns a concrete iterator | Consuming `move` loops keep zero-clone semantics; `chunk(0)` guarded. |
| Element access / quantifiers (`single*`, `element_at*`, `contains`, `sequence_equal`) | Eager core — `Seq<T>` terminals | `std.NotFound`, `linq.Error.MultipleMatches`, `std.Eq` | Typed failure rows; `u64` index loops never trap; short-circuit search loops. |
| Numeric abstraction (`linq.Num`, `sum`, `average`) | Public trait `linq.Num` + `Seq<T>` terminals | `std.<int>.checked_add`, `std.<num>.to_f64`, `std.Overflow`, `std.NotFound` | Domain trait for genericity; integer overflow becomes typed failure; average defined in `f64`. |
| Fallible eager callbacks (`select`/`where`/`aggregate`/`each`, `collect_result`) | Eager core — existing `Seq<T>` methods (implicit `fails E`) + `collect_result` terminal | Blood effect system (`?`, `try`, `catch`) | Single canonical operator per operation; infallible callers unchanged; failure propagates via `?`. |
| Generation (`range`, `repeat`, `empty`) | Eager core — free functions in `namespace linq` | `u64` checked arithmetic, `std.Clone` | Not tied to an existing sequence; free `linq.range` etc. return `Seq`. |
| Borrowed-slice layer (`*_slice` free fns, `CountExt<T>`) | Eager core — free functions + scalar-only trait (`namespace linq`) | `std.Copy`/`std.Clone` for materializing helpers | Non-consuming entry for `[T]`/`Vec<T>`; scalar returns avoid borrow tainting; no std-name collisions. |
| Contract/docs/tests | Docs (`docs/contract.md`, `docs/operators.md`, `README.md`) + sibling `*_tests.blood` | `blood check`/`test`/`lint` | D-14 requires contract extension and edge-case coverage; no runtime component. |
| Package manifest / lock / capabilities | Unchanged (`package.blood`, `package.lock`, `blood-lint.json`) | — | No new dependencies; 9 verified deps; lint lexicon unchanged. |

## Standard Stack

### Core

| Library / Tool | Version | Purpose | Why Standard |
|----------------|---------|---------|--------------|
| Blood toolchain (`blood`) | `0.0.23` (`#304e45c1`, store vintage `#ce5d0f30`) | Compiler, checker, test runner (dev/release), linter | Only installed/verified toolchain; `package.blood:6` pins `toolchain: "0.0.23"`. Pre-1.0: re-verify on bumps. |
| Blood `std` (0.0.23) | ships with toolchain | `Vec<T>`, `[T]`, `Map<K,V>`, `Set<T>`, `Option<T>`, `Ordering`, `Ord`, `Eq`, `Hash`, `Clone`, `Copy`, `checked_add`, `to_f64`, `std.Overflow`, `std.NotFound` | Supplies every primitive Phase 2 needs; no third-party runtime code. |
| `pkg/sql` | `0.1.0` (`source: .Blood`, caps `[.Clock]`) | Existing runtime dependency (unused by Phase 2 code) | Kept untouched; consumer `Dep { name: "linq", caps: [.Clock] }` unchanged. |
| `pkg/verify`, `pkg/sql.sqlite`, `pkg/sql.pg` | `0.1.0` each | Existing test-only dependencies | Kept untouched; property tests optional for Phase 2 laws (`pkg/verify` already locked). No new deps. |

### Supporting Standard APIs (exact signatures observed in 0.0.23 `std.sig`)

| API | Exact signature (quoted) | Purpose in Phase 2 |
|-----|--------------------------|--------------------|
| `std.Vec.sort_by` | `fn std.Vec.sort_by<T>(mut v: std.Vec<T>, cmp: (T, T) -> std.Ordering fails E) fails E` (`std.sig:6987`); docs: "keeping equal items in order" (stable) | `order_by` / `order_by_descending` / `then_by` / `then_by_descending` comparator sort; infallible comparator needs no failure row on `linq` methods (verified). |
| `std.slice.sort_by` | `fn std.slice.sort_by<T>(mut xs: [T], cmp: (T, T) -> Ordering fails E) fails E` (`std.sig:4877`) | Alternative stable sort; prefer `Vec.sort_by` directly (see Pitfall 10). |
| `std.sort.sort_by_key` / `std.Vec.sort_by_key` | `fn std.sort.sort_by_key<T, K: std.Ord>(mut xs: [T], key: T -> K from { key } fails E) fails E` (`std.sig:4943`); `fn std.Vec.sort_by_key<T, K: std.Ord>(mut v: Vec<T>, key: T -> K from { key } fails E) fails E` (`std.sig:4945`) | Docs: stable, key once per item; **not chosen** because key closure receives a read-borrow and cannot move non-Copy keys (`moved_read_param`); comparator on precomputed pairs avoids `K: Clone`. |
| `std.Ord.cmp` / `std.Ord.unordered` | `fn std.Ord.cmp(a: Self, b: Self) -> Ordering`; `fn std.Ord.unordered(v: Self) -> bool` (`std.sig:2819-2820`) | Key comparison in ordering and group equality; NaN behavior verified below. |
| `std.Vec.pop` / `std.Vec.try_pop` / `std.Vec.reverse` | `fn std.Vec.pop<T: ?Discard>(mut v: std.Vec<T>) -> T fails { std.NotFound }` (`std.sig:6960`); `fn std.Vec.try_pop<T: ?Discard>(mut v: std.Vec<T>) -> std.Option<T>` (`std.sig:6961`); `fn std.Vec.reverse<T: ?Discard>(mut v: std.Vec<T>)` (`std.sig:6993`) | `zip` front-to-front pairing (reverse both + `try_pop`/pop); `reverse` operator. |
| `std.Map.push_entry` | `fn std.Map.push_entry<K: std.Eq + std.Hash, T>(mut m: Map<K, Vec<T>>, move k: K, move item: T)` (`std.sig:2279`) | `group_by` bucket append (zero COW clone); Phase 1 `to_lookup`. |
| `std.Map.get_cloned` / `std.Map.get_view` / `std.Map.contains` | `fn std.Map.get_cloned<K: std.Eq + std.Hash, V: std.Clone>(m: std.Map<K, V>, k: K) -> std.Option<V>` (`std.sig:2260`); `fn std.Map.get_view<K: std.Eq + std.Hash, V>(m: std.Map<K, V>, k: K) -> std.Option<view V>` (`std.sig:2262`); `fn std.Map.contains<K: std.Eq + std.Hash, V>(m: std.Map<K, V>, k: K) -> bool` (`std.sig:2264`) | `join`/`group_join` bucket fetch (`get_cloned`); `distinct`/set ops membership (`contains`). |
| `std.Map.into_entries` | `fn std.Map.into_entries<K, V>(move m: Map<K, V>) -> Vec<(K, V)>` (`std.sig:2369`) | Recover owned elements (as keys of `Map<T, ()>` or values of `Map<K, T>`) preserving insertion order without Clone. |
| `std.Map.insert` | `fn std.Map.insert<K: std.Eq + std.Hash, V>(mut m: Map<K, V>, move k: K, move v: V)` (`std.sig:2399`) | First-occurrence insert. |
| `std.Set.insert` / `std.Set.contains` | `fn std.Set.insert<T: std.Eq + std.Hash>(mut s: Set<T>, move x: T) -> bool` (`std.sig:2389`); `fn std.Set.contains<T: std.Eq + std.Hash>(s: Set<T>, x: T) -> bool` (`std.sig:2386`) | `intersect`/`except` membership of the consumed second sequence. |
| `std.<int>.checked_add` | `fn std.u8.checked_add(a: u8, b: u8) -> u8 fails { Overflow }` … `u16/u32/u64/i8/i16/i32/i64` (`std.sig:2921-2944`) | `Num.checked_add` integer impls; `sum` overflow. Floats have no `checked_add` (not in std.sig); float impl uses `a + b` (never fails). |
| `std.<num>.to_f64` | `fn std.u8.to_f64(x: u8) -> f64 = @intrinsic("cast")` (`std.sig:3035`) and siblings; `std.f32.to_f64` (`std.sig:3110`) | `Num.to_f64` impls (`f64` identity). |
| `std.Option` `Eq` (and hash) | `impl<T: std.Eq> std.Eq for Option<T>` (`std.sig:3168`); no `Hash for Option` row is printed in `std.sig`, yet `Map<Option<u64>, u64>` / `Map<Option<str>, u64>` compile and look up correctly (probe `map_option_probe`) | `Option<K>` join/group keys match `None == None`; verified working under `K: Eq + Hash`. |
| `std.Overflow` / `std.NotFound` | `struct std.Overflow {}`; `struct std.NotFound {}` (`std.sig:2812-2813`) | `sum`/`range` overflow typed failure; `single`/`element_at`/`average` not-found typed failure. |
| `std.Reverse<T>` | `fn std.Reverse.new<T>(move value: T) -> std.Reverse<T>`; `impl<T: Ord> Ord for std.Reverse<T>` (`std.sig:1791-1794`) | Probed alternative for composite-key ordering; not needed by the group-id design. |

**Installation (no new packages):**

```bash
blood pkg lock --offline   # unchanged: pkg: 9 verified dependencies
blood check
blood test
blood test --release
blood lint
```

**Version verification (2026-12-26):** `blood --version` → `blood 0.0.23 (#304e45c1, store vintage #ce5d0f30)`; Clang 21.1.8; `git 2.53.0`; repo `package.blood:6` `toolchain: "0.0.23"`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; `blood check` → `ok: check`; baseline `blood test` → `34` Phase 1 tests pass. Probe `/tmp/opencode/linq2probe` → `103` tests pass dev + `--release`, `blood lint` → `ok: 0 lint findings`.

## Package Legitimacy Audit

> No external packages are installed in Phase 2: `package.blood` is unchanged and `blood pkg lock --offline` reports the same `9 verified dependencies` as Phase 1 (first-party `source: .Blood` packages pinned to `v0.0.23` with blake3 hashes). Blood has no npm/PyPI/crates registry for these; the Package Legitimacy Gate (registry lookup) does not apply and no `[SLOP]`/`[SUS]` package is introduced.

| Package | Registry / Source | Version | Scope | Verdict | Disposition |
|---------|-------------------|---------|-------|---------|-------------|
| (none new) | — | — | — | — | No change from Phase 1 audit (9 locked first-party deps: `sql` runtime; `verify`, `sql.sqlite`, `bsqlite`, `sql.pg`, `pg`, `pool`, `tls`, `tls.io` test-only) |

**Packages removed due to `[SLOP]` verdict:** none.
**Packages flagged as suspicious `[SUS]`:** none.

## Architecture Patterns

### System Architecture Diagram

```text
Native sources (Phase 1 unchanged): Vec<T> / [T] / Map<K,V> / Set<T> / Option<T> / str / Range
        │  linq.from_*
        ▼
    Seq<T> { priv items: Vec<T> }
        │
        ├─ Phase 2 pipeline operators (consume move s: Seq<T>) ─────────────────────────────┐
        │   select_many(move T -> Vec<U>)                ──▶ Seq<U>                        │
        │   order_by(key: T -> K) / order_by_descending   ──▶ Ordered<T>  (Seq + groups)   │
        │       Ordered.then_by(key) / then_by_descending ──▶ Ordered<T>  (refine ties)    │
        │       Ordered.<terminals/operators> (delegate)  ──▶ value / Seq<T>               │
        │   reverse()                                     ──▶ Seq<T>                       │
        │   group_by(key: T -> K)                        ──▶ Map<K, Vec<T>> (first key)     │
        │   join(inner, ok, ik, result)                  ──▶ Seq<R>                        │
        │   group_join(inner, ok, ik, result)            ──▶ Seq<R>                        │
        │   zip(other)                                   ──▶ Seq<(T,U)>                    │
        │   default_if_empty(fallback)                   ──▶ Seq<T>                       │
        │   concat(other) / append(v) / prepend(v)       ──▶ Seq<T>                       │
        │   distinct / distinct_by / union* / intersect* / except* ──▶ Seq<T>              │
        │   take_while / skip_while / chunk(size)        ──▶ Seq<T> / Seq<Vec<T>>          │
        │                                                                                 │
        ├─ Phase 2 terminals (owned results, typed failures) ───────────────────────────────┤
        │   contains(value) / sequence_equal(other)      ──▶ bool                         │
        │   single() fails {NotFound, Error} / single_opt() fails {Error}                  │
        │   element_at(i) fails {NotFound} / element_at_opt(i) ──▶ Option<T>              │
        │   sum() fails {Overflow} / average() fails {NotFound} ──▶ T / f64               │
        │   collect_result() ──▶ Result<Vec<T>, E>                                         │
        │   select/where/aggregate/each (now implicit `fails E`) ──▶ fallible variants    │
        │                                                                                 │
        ├─ Free generation: range(start,count) fails {Overflow} / repeat(v,count) / empty<T>() │
        ├─ linq.Num trait: zero/add/checked_add/div/to_f64 (10 primitive impls)               │
        └─ [T] non-consuming layer: where_slice_copy/clone, select_slice, count_where_slice  │
            + scalar-only CountExt<T> on Vec<T> / [T]: count_where, any_where, all_where, position
```

### Recommended Project Structure

```text
src/                                # all files stay in `namespace linq`
├── lib.blood                       # existing Phase 1 surface (extended in place: Error, select/where/aggregate/each)
├── order.blood                     # Ordered<T>, order_by/_descending, then_by/_descending, pack/refine helpers
├── group.blood                     # group_by, join, group_join
├── set_ops.blood                   # distinct(_by), union(_by), intersect(_by), except(_by) + map extract helpers
├── ops_more.blood                  # reverse, select_many, take_while, skip_while, chunk, zip, concat, append, prepend, default_if_empty
├── access.blood                    # single(_opt), element_at(_opt), contains, sequence_equal
├── generate.blood                  # range, repeat, empty
├── num.blood                       # Num trait + 10 impls + sum, average
├── fallible.blood                  # collect_result (select/where/aggregate/each live in lib.blood)
├── slice.blood                     # where_slice_copy/clone, select_slice, count_where_slice, CountExt<T>
├── *_tests.blood                   # Phase 1 test files + new sibling test files (same namespace, discovered by `blood test`)
└── (existing Phase 1 files unchanged unless noted)
```

- Splitting files in `namespace linq` is allowed (`Seq`/`Ordered` fields accessible across same package+namespace); `priv fn Type.method` is only visible in its own file — use free `priv fn` helpers shared across files or keep helpers next to callers.
- Test fixtures: `priv struct`/`priv fn` top-level items are visible across sibling files in the same package+namespace (Phase 1 evidence: `Entry`/`sorted_u64` in `src/source_tests.blood` used from `terminal_tests.blood`/`edge_tests.blood`; repo `blood test` 34/34). Keep unique struct/fn/test-title names to avoid `duplicate_definition`.

### Pattern 1: Ordered-builder `Ordered<T>` (stable order_by/then_by via tie-group ids)

**What:** `order_by`/`order_by_descending` build `Vec<(T, K)>`, sort it stably with `Vec.sort_by` using `std.Ord.cmp`, then compress equal-key runs into `groups: Vec<u64>` (0,1,2,…). `then_by`/`then_by_descending` attach the previous group id and the new key, stably sort by `(old_group, new_key)` (descending key comparator for `*_descending`), re-compress equal `(old_group, key)` runs into new group ids. The ordered builder holds `Seq<T>` + `groups: Vec<u64>` — literally a wrapper around the inner `Seq`; no closures or keys are stored. **Ties on previous keys keep their encounter order** because the second sort is stable over an already ordered vector.

**Verified code (`/tmp/opencode/linq2probe/src/order_probe.blood`, compiles + passes):**

```blood
pub struct Ordered<T> {
    priv seq: Seq<T>,
    priv groups: Vec<u64>
}

pub fn Seq.order_by<T, K: std.Ord>(move s: Seq<T>, key: T -> K) -> Ordered<T> {
    let keyed: Vec<(T, K)> = []
    for x in move s.items {
        let k = key(x)
        keyed.push((x, k))
    }
    keyed.sort_by { a, b => std.Ord.cmp(a.1, b.1) }   // stable; no fails row needed
    pack_ordered(keyed)
}

pub fn Seq.order_by_descending<T, K: std.Ord>(move s: Seq<T>, key: T -> K) -> Ordered<T> {
    let keyed: Vec<(T, K)> = []
    for x in move s.items {
        let k = key(x)
        keyed.push((x, k))
    }
    keyed.sort_by { a, b => std.Ord.cmp(b.1, a.1) }
    pack_ordered(keyed)
}

priv fn pack_ordered<T, K: std.Ord>(move keyed: Vec<(T, K)>) -> Ordered<T> {
    let out_items: Vec<T> = []
    let out_groups: Vec<u64> = []
    let gid: u64 = 0
    let have: bool = false
    let prev: Option<K> = .None
    for pair in move keyed {
        let (x, k) = pair
        let same = false
        if have {
            match prev {
                .Some(pk) => { if std.Ord.cmp(pk, k) == .Equal { same = true } }
                .None => {}
            }
        }
        if have && !same { gid += 1 }
        out_items.push(x)
        out_groups.push(gid)
        prev = .Some(k)
        have = true
    }
    Ordered { seq: Seq { items: out_items }, groups: out_groups }
}

pub fn Ordered.then_by<T, K: std.Ord>(move o: Ordered<T>, key: T -> K) -> Ordered<T> {
    refine_groups(move o, key, true)
}

pub fn Ordered.then_by_descending<T, K: std.Ord>(move o: Ordered<T>, key: T -> K) -> Ordered<T> {
    refine_groups(move o, key, false)
}

priv fn refine_groups<T, K: std.Ord>(move o: Ordered<T>, key: T -> K, ascending: bool) -> Ordered<T> {
    let items = o.seq.items
    let gids = o.groups
    let tmp: Vec<(T, u64, K)> = []
    let i: u64 = 0
    for x in move items {
        let g = gids[i]
        let k = key(x)
        tmp.push((x, g, k))
        i += 1
    }
    if ascending {
        tmp.sort_by { a, b =>
            let first = std.Ord.cmp(a.1, b.1)
            if first == .Equal { std.Ord.cmp(a.2, b.2) } else { first }
        }
    } else {
        tmp.sort_by { a, b =>
            let first = std.Ord.cmp(a.1, b.1)
            if first == .Equal { std.Ord.cmp(b.2, a.2) } else { first }
        }
    }
    let out_items: Vec<T> = []
    let out_groups: Vec<u64> = []
    let gid: u64 = 0
    let have: bool = false
    let prev_g: u64 = 0
    let prev_k: Option<K> = .None
    for item in move tmp {
        let (x, g, k) = item
        let same = false
        if have && g == prev_g {
            match prev_k {
                .Some(pk) => { if std.Ord.cmp(pk, k) == .Equal { same = true } }
                .None => {}
            }
        }
        if have && !same { gid += 1 }
        out_items.push(x)
        out_groups.push(gid)
        prev_g = g
        prev_k = .Some(k)
        have = true
    }
    Ordered { seq: Seq { items: out_items }, groups: out_groups }
}
```

**Terminal / operator delegation (verified patterns):**

```blood
pub fn Ordered.to_vec<T>(move o: Ordered<T>) -> Vec<T> { o.seq.to_vec() }
pub fn Ordered.count<T>(move o: Ordered<T>) -> u64 { o.seq.count() }
pub fn Ordered.first<T>(move o: Ordered<T>) -> T fails { std.NotFound } { o.seq.first()? }
pub fn Ordered.find<T>(move o: Ordered<T>, keep: T -> bool) -> Option<T> { o.seq.find(keep) }
pub fn Ordered.any_where<T>(move o: Ordered<T>, keep: T -> bool) -> bool { o.seq.any_where(keep) }
pub fn Ordered.to_map<T, K: std.Eq + std.Hash, V>(move o: Ordered<T>, key: T -> K, val: (move T) -> V)
    -> Map<K, V> fails { Error } { o.seq.to_map(key, val)? }
pub fn Ordered.aggregate<T, A>(move o: Ordered<T>, move init: A, f: (move A, move T) -> A fails E)
    -> A fails E { o.seq.aggregate(move init, f)? }
pub fn Ordered.take<T>(move o: Ordered<T>, n: u64) -> Seq<T> { o.seq.take(n) }
pub fn Ordered.where<T>(move o: Ordered<T>, keep: T -> bool fails E) -> Seq<T> fails E { o.seq.where(keep)? }
pub fn Ordered.select<T, U>(move o: Ordered<T>, f: (move T) -> U fails E) -> Seq<U> fails E { o.seq.select(f)? }
pub fn Ordered.skip<T>(move o: Ordered<T>, n: u64) -> Seq<T> { o.seq.skip(n) }
```

- Failing delegations **must** use `?` (`o.seq.first()?`, `o.seq.to_map(...)?`, `o.seq.where(keep)?`); a bare tail call is `unhandled_failure` even when the fails row matches.
- Delegating pipeline operators too (`take`, `where`, `select`, `skip`, …) returns `Seq<T>` and drops `groups`; verified compiling — see Open Question 3 (D-01 mandates terminals; operator delegation makes `.order_by(k).take(n)` work).
- NaN: `std.Ord.cmp(NaN, x) == .Greater`, `cmp(x, NaN) == .Less`, `cmp(NaN, NaN) == .Equal` (verified probe). Ascending puts NaN **last**; descending puts NaN **first**; equal NaN keys are in the same group and `then_by` refines them. This differs from C# `Comparer<double>.Default` (NaN smallest ascending) — document in `docs/contract.md` + C# mapping as std.Ord semantics (D-01/D-12).
- Verified tests: ties keep original order (5-row fixture), `then_by`/`then_by_descending` refine ties only, triple chain (`order_by_descending` → `then_by` → `then_by_descending`) yields `[5,1,3,4,2]`, `str` key + `str` then, tuple key, empty/singleton, NaN last ascending, NaN ties refined, NaN first descending.

### Pattern 2: `linq.Num` + `sum`/`average`

**What (D-08 exact method set fixed here):**

```blood
pub trait Num {
    fn zero() -> Self from {}
    fn add(a: Self, b: Self) -> Self
    fn checked_add(a: Self, b: Self) -> Self fails { std.Overflow }
    fn div(a: Self, b: Self) -> Self
    fn to_f64(x: Self) -> f64
}
```

- Impls for `u8`, `u16`, `u32`, `u64`, `i8`, `i16`, `i32`, `i64`, `f32`, `f64` (all 10 compiled, lint-clean).
- Integers: `zero` → `0`; `add(a,b)` → `a + b`; `checked_add` → `std.<T>.checked_add(a, b)?`; `div(a,b)` → `a / b`; `to_f64` → `std.<T>.to_f64(x)`.
- Floats: `zero` → `0.0`; `add` → `a + b`; `checked_add` → `a + b` (declares `fails { std.Overflow }` but never fails; float overflow yields ±Infinity); `div` → `a / b`; `to_f64` → `x` (f64) / `std.f32.to_f64(x)` (f32).
- Calls: `Num.zero()`, `Num.add(2u8, 3)`, `Num.checked_add(...)`, `Num.div(1.0f64, 4.0)`, `Num.to_f64(3u8)` all verified (trait name as receiver; `T` inference from expected type/arguments).
- `from {}` on `zero()` was verified optional (both compile); include it to match std (`std.Default.default() -> Self from {}`, `std.sig:2824`).

```blood
pub fn Seq.sum<T: Num>(move s: Seq<T>) -> T fails { std.Overflow } {
    let acc: T = Num.zero()
    for x in move s.items {
        acc = Num.checked_add(acc, x)?
    }
    acc
}

pub fn Seq.average<T: Num>(move s: Seq<T>) -> f64 fails { std.NotFound } {
    let n = s.items.len()
    if n == 0 {
        fail std.NotFound {}
    }
    let total: f64 = 0.0
    for x in move s.items {
        total += Num.to_f64(x)
    }
    total / std.u64.to_f64(n)
}
```

- `sum`: empty → `zero` (`0`/`0.0`); `u8 [200, 100]` → `Err(std.Overflow)`; `u64 [MAX, 1]` → overflow; `i8 [MAX, 1]` / `[MIN, -1]` → overflow; float `[NaN, 1.0]` → NaN; `[INFINITY, 1.0]` → Infinity (verified).
- `average`: empty → `Err(std.NotFound)`; `[1,2,3,4]` → `2.5`; `i64 [-2,2]` → `0.0`; `f32`/`f64`; NaN → NaN; Infinity → Infinity (verified). Integer inputs are converted per element (`to_f64`) and summed in `f64`, so integer `sum` overflow is **not** an average failure; values above 2^53 lose precision — document.
- `div` is the plain `/` contract (integer divide-by-zero / signed `MIN / -1` trap `division_by_zero`/`integer_overflow` in Blood; float IEEE inf/NaN); `sum`/`average` do not call `Num.div` (average divides `f64` by `u64.to_f64(n)`).
- `Num.add` is unused by `sum`/`average` but is part of EAGER-30's trait contract (zero/add/division/conversion + checked_add from D-08).

### Pattern 3: `group_by`, `join`, `group_join` (and unchanged `to_lookup`)

```blood
pub fn Seq.group_by<T, K: std.Eq + std.Hash>(move s: Seq<T>, key: T -> K) -> Map<K, Vec<T>> {
    let out: Map<K, Vec<T>> = Map.new()
    for x in move s.items {
        let k = key(x)
        out.push_entry(k, x)
    }
    out
}

pub fn Seq.join<T: std.Clone, I: std.Clone, K: std.Eq + std.Hash, R>(
    move s: Seq<T>,
    move inner: Seq<I>,
    outer_key: T -> K,
    inner_key: I -> K,
    result: (move T, move I) -> R,
) -> Seq<R> {
    let index: Map<K, Vec<I>> = Map.new()
    for y in move inner.items {
        let k = inner_key(y)
        index.push_entry(k, y)
    }
    let out: Vec<R> = []
    for x in move s.items {
        let k = outer_key(x)
        let bucket: Vec<I> = index.get_cloned(k) ?? Vec.new()
        for y in move bucket {
            out.push(result(x.clone(), y))
        }
    }
    Seq { items: out }
}

pub fn Seq.group_join<T, I: std.Clone, K: std.Eq + std.Hash, R>(
    move s: Seq<T>,
    move inner: Seq<I>,
    outer_key: T -> K,
    inner_key: I -> K,
    result: (move T, move Vec<I>) -> R,
) -> Seq<R> {
    let index: Map<K, Vec<I>> = Map.new()
    for y in move inner.items {
        let k = inner_key(y)
        index.push_entry(k, y)
    }
    let out: Vec<R> = []
    for x in move s.items {
        let k = outer_key(x)
        let bucket: Vec<I> = index.get_cloned(k) ?? Vec.new()
        out.push(result(x, move bucket))
    }
    Seq { items: out }
}
```

- `group_by`: `Map` insertion order = first-appearance key order; bucket order = encounter order; `push_entry` handles new key/append; no `T` bounds; empty → empty `Map`; key selector `T -> K` read-borrows (Phase 1 D-14 style: `let k = key(x)` then `x` moves into `push_entry`). `Map.remove` caveat: these operators never remove; docs note order is only guaranteed until a removal.
- `join`: builds `Map<K, Vec<I>>` preserving inner encounter order; iterates outer in order; for each outer clones the bucket (`get_cloned`) and emits result for each inner in bucket order → outer order primary, inner match order secondary; duplicate keys yield cartesian matches. Verified `Option<K>` keys (`None` matches `None`, `Some(5)` matches `Some(5)`), empty outer, empty inner, mixed/duplicate keys.
- Ownership: selected design uses owned result selector `(move T, move I) -> R` with `T: Clone + I: Clone` (outer cloned per match; inner bucket cloned per outer). Verified alternatives: `(T, move I) -> R` (`I: Clone`, zero outer clone) and `(T, I) -> R` (no Clone bounds, view borrows, zero clone) — see Assumptions/Open Questions.
- `group_join`: no `T: Clone` (each outer used once); `I: Clone` needed to clone the bucket per outer; result selector gets an owned `Vec<I>` (empty `Vec` when no key match). Verified empty-bucket case `(4, 0)` and duplicate buckets. Alternative without `I: Clone` verified: result `(move T, Vec<I>) -> R` with borrowed bucket (`Vec` param read-borrow; pass `view Vec<I>` or a local empty `Vec`) — see Open Question 2.
- `to_lookup` (EAGER-11): unchanged from Phase 1 (`src/lib.blood:466-474`); semantics identical to Phase 1 docs (`Map<K, Vec<V>>`, duplicates appended, key borrow + value move, no `T: Clone`).

### Pattern 4: Set ops — first-occurrence order, zero-clone

`Map` insertion order (until removal) plus `into_entries()` gives ordered dedupe without cloning elements:

```blood
priv fn collect_map_keys<T, U>(move m: Map<T, U>) -> Vec<T> {
    let entries = m.into_entries()
    let out: Vec<T> = []
    for entry in move entries {
        let (k, _v) = entry
        out.push(k)
    }
    out
}

priv fn collect_map_values<T, U>(move m: Map<T, U>) -> Vec<U> {
    let entries = m.into_entries()
    let out: Vec<U> = []
    for entry in move entries {
        let (_k, v) = entry
        out.push(v)
    }
    out
}

pub fn Seq.distinct<T: std.Eq + std.Hash>(move s: Seq<T>) -> Seq<T> {
    let seen: Map<T, ()> = Map.new()
    for x in move s.items {
        if !seen.contains(x) {
            seen.insert(x, ())
        }
    }
    Seq { items: collect_map_keys(move seen) }
}

pub fn Seq.distinct_by<T, K: std.Eq + std.Hash>(move s: Seq<T>, key: T -> K) -> Seq<T> {
    let seen: Map<K, T> = Map.new()
    for x in move s.items {
        let k = key(x)
        if !seen.contains(k) {
            seen.insert(k, x)
        }
    }
    Seq { items: collect_map_values(move seen) }
}
```

- `union`: insert unseen from first `Seq` then unseen from second (dedup inside first too); recover keys via `collect_map_keys`. `union_by`: same with `Map<K, T>` and `collect_map_values`.
- `intersect`: build `Set<T>` from `other.items` (moves, no clone); iterate first: if `in_other.contains(x) && !kept.contains(x) { kept.insert(x, ()) }`; `collect_map_keys(move kept)` → first-occurrence order of first. `intersect_by`: build `Set<K>` of keys of second (`let k = key(y); other_keys.insert(k)`), then `Map<K, T>` kept keyed by first's keys (`!other_keys.contains(k) && !kept.contains(k)`), output values.
- `except`: `Set<T>` of second; keep `Map<T, ()>` where `!in_other.contains(x) && !kept.contains(x)`; keys out. `except_by`: `Set<K>` of second's keys; `Map<K, T>` of first keys not in other; values out.
- Bounds: `T: std.Eq + std.Hash` for non-`_by`; `K: std.Eq + std.Hash` for `_by` (no `T` bounds; no `Clone` anywhere). `contains(x)`/`contains(k)` borrow (don't move) so `x`/`k` is then moved into `insert` or dropped.
- Ordering contract verified: `union([3,1,2,3], [2,4,1,4,5])` → `[3,1,2,4,5]`; `intersect([3,1,2,3,1], [2,4,1])` → `[1,2]`; `except([3,1,2,3,1], [2,4])` → `[3,1]`; `*_by` verified with keyed `SItem` rows; empty cases (`no intersect` → 0).
- NaN limitation propagated from std `Map`/`Set` (no runtime guard per D-12): `distinct([NaN, NaN, 1.0])` has length 3 (NaN never equals itself) — verified test; document for all set ops and `group_by`/`join`.
- Note `std.Set<T>` is internally `Map<T, ()>` (`std.sig:2377`), so `Set` ordering is insertion order too; membership sets don't need order.

### Pattern 5: Partitioning / combining / flattening / reverse

- **`reverse`**: `let out = s.items; out.reverse(); Seq { items: out }` (`std.Vec.reverse`, `std.sig:6993`); non-Copy `str` tested; empty → empty.
- **`take_while`**: loop `for x in move s.items { if keep(x) { out.push(x) } else { break } }` — bare `break` allowed (no `for_else` value); predicate not called after first false; empty → 0 calls; all-true → all (verified call counts `3` for `[1,2,3,1]` with `x < 3`).
- **`skip_while`**: boolean flag `skipping = true`; while skipping call predicate; first false flips flag and pushes x; afterwards predicate is never called again (verified `calls == 3` for `[1,2,3,1]`, `x < 3`); all-true → empty; all-false → all.
- **`select_many`**: recommended `f: (move T) -> Vec<U>`; loop `let inner = f(x); for u in move inner { out.push(u) }`; empty inner Vec → 0 elements; verified `[2,3]` → `[0,1,0,1,2]`. Alternatives probed: `f: (move T) -> Seq<U>` (iterate `move inner.items`) and `I: std.Iter<U>` (requires manual `loop { match std.Iter.next(mut inner) { .Some(u) => ..., .None => break } }` because `for u in inner` on a generic `I: std.Iter<U>` is `unsupported trait_call`). See Open Question 1.
- **`chunk`**:

```blood
pub fn Seq.chunk<T>(move s: Seq<T>, size: u64) -> Seq<Vec<T>> {
    let out: Vec<Vec<T>> = []
    if size == 0 {
        return Seq { items: out }
    }
    let cur: Vec<T> = []
    for x in move s.items {
        cur.push(x)
        if cur.len() == size {
            out.push(move cur)
            cur = Vec.new()
        }
    }
    if cur.len() > 0 {
        out.push(move cur)
    }
    Seq { items: out }
}
```

  Verified: `[1,2,3,4,5]` size 2 → `[[1,2],[3,4],[5]]`; `size 0` → 0 chunks (no hang/panic); `size u64::MAX` → 1 chunk; size 1 → 3 chunks; empty → 0; `cur = Vec.new()` after `out.push(move cur)` verified.
- **`zip`** (reverse both, pair from the front via `try_pop`/`pop` loop):

```blood
pub fn Seq.zip<T, U>(move s: Seq<T>, move other: Seq<U>) -> Seq<(T, U)> {
    let left = s.items
    let right = other.items
    left.reverse()
    right.reverse()
    let out: Vec<(T, U)> = []
    while left.try_pop() is .Some(a) {
        if right.try_pop() is .Some(b) {
            out.push((a, b))
        } else {
            break
        }
    }
    Seq { items: out }
}
```

  Verified: `[1,2,3] zip [10,20]` → `[(1,10),(2,20)]`; `[1] zip [10,20,30]` → `[(1,10)]`; empty; `["a","b"] zip [1,2,3]` → `[("a",1),("b",2)]`. The earlier `(try left.pop()).ok() is .Some(a)` variant also works (`std.sig:6960`); `try_pop` (`std.sig:6961`) is cleaner. Do **not** pop from the back without reversing first (that yields the suffix of the longer side).
- **`concat` / `append` / `prepend`**: `concat` loops `move s.items` then `move other.items`; `append(move s, move value: T)` pushes value after; `prepend(move s, move value: T)` pushes value before; no bounds/Clone; verified order + non-Copy `str` + empty cases.
- **`default_if_empty(move s, move fallback: T)`**: if `s.items.len() == 0` push fallback; else move all items; verified empty → `[9]`, non-empty unchanged, `str` fallback.

### Pattern 6: `single`/`single_opt`, `element_at*`, `contains`, `sequence_equal`, `Error.MultipleMatches`

`Error` becomes:

```blood
@derive(Copy, Eq, Show)
pub enum Error {
    DuplicateKey,
    MultipleMatches
}
```

(Phase 1 `src/lib.blood:6-9` quoted `DuplicateKey`; add unit variant `MultipleMatches`, D-12.)

```blood
pub fn Seq.single<T>(move s: Seq<T>) -> T fails { std.NotFound, Error } {
    let out: Option<T> = .None
    let count: u64 = 0
    for x in move s.items {
        if count == 0 {
            out = .Some(x)
            count = 1
        } else {
            fail Error.MultipleMatches
        }
    }
    out ?? fail std.NotFound {}
}

pub fn Seq.single_opt<T>(move s: Seq<T>) -> Option<T> fails { Error } {
    let out: Option<T> = .None
    let count: u64 = 0
    for x in move s.items {
        if count == 0 { out = .Some(x); count = 1 } else { fail Error.MultipleMatches }
    }
    out
}

pub fn Seq.element_at<T>(move s: Seq<T>, index: u64) -> T fails { std.NotFound } {
    let at: u64 = 0
    for x in move s.items {
        if at == index { return x }
        at += 1
    }
    fail std.NotFound {}
}

pub fn Seq.element_at_opt<T>(move s: Seq<T>, index: u64) -> Option<T> {
    let at: u64 = 0
    for x in move s.items {
        if at == index { return .Some(x) }
        at += 1
    }
    .None
}

pub fn Seq.contains<T: std.Eq>(move s: Seq<T>, value: T) -> bool {
    for x in move s.items {
        if x == value { break true }
    } else {
        false
    }
}

pub fn Seq.sequence_equal<T: std.Eq>(move s: Seq<T>, move other: Seq<T>) -> bool {
    let a = s.items
    let b = other.items
    if a.len() != b.len() { return false }
    let n = a.len()
    for i in 0..n {
        if !(a[i] == b[i]) { return false }
    }
    true
}
```

- `single`: reads at most 2 elements (`fail` on the second); empty → fails `std.NotFound`; one → owned element; >1 → fails `linq.Error.MultipleMatches`. `single_opt`: empty → `.None`; one → `.Some`; >1 → `Error.MultipleMatches`. Verified via `catch` (empty→111, multi→222) and `try` on `single_opt`.
- `element_at`/`element_at_opt`: 0-based `u64`; out-of-range incl. `u64::MAX` → `std.NotFound` / `None`; never traps (`at` increments cannot overflow because a Vec length ≤ usize/u64; loop ends first); verified empty, index 0/2, index 5, MAX.
- `contains`: `value: T` is a read-borrow param (needle stays usable; verified `str` needle and `u64` local); short-circuits; empty → false. `sequence_equal`: compares length first then element order (borrows via indexing, no moves/clones), short-circuits on first mismatch; `empty == empty` → true; order matters; verified `str`.
- `contains` uses `x == value` (operator dispatches via `std.Eq`); `std.Eq.eq(x, value)` likewise works (both compile).

### Pattern 7: Fallible eager callbacks (implicit `fails E`) + `collect_result`

**The single canonical mechanism (recommended, verified against all 34 Phase 1 tests + new tests):** declare the failure variable `E` **only** in the callback type and return row; never list `E` in `<...>`:

```blood
pub fn Seq.where<T>(move s: Seq<T>, keep: T -> bool fails E) -> Seq<T> fails E { ... if keep(x)? { ... } ... }
pub fn Seq.select<T, U>(move s: Seq<T>, f: (move T) -> U fails E) -> Seq<U> fails E { ... out.push(f(x)?) ... }
pub fn Seq.aggregate<T, A>(move s: Seq<T>, move init: A, f: (move A, move T) -> A fails E) -> A fails E {
    let acc = move init
    for x in move s.items { acc = f(acc, x)? }
    acc
}
pub fn Seq.each<T>(move s: Seq<T>, f: (move T) -> () fails E) fails E {
    for x in move s.items { f(x)? }
}

pub fn Seq.collect_result<T, E>(move s: Seq<Result<T, E>>) -> Result<Vec<T>, E> {
    let out: Vec<T> = []
    for item in move s.items {
        let v = item?
        out.push(v)
    }
    .Ok(out)
}
```

- Exact std precedent: `fn std.Vec.sort_by<T>(mut v: std.Vec<T>, cmp: (T, T) -> std.Ordering fails E) fails E` (`std.sig:6987`) and `std.Map.for_each<K, V>(m, f: (K, V) -> () fails E) fails E` (`std.sig:2365`).
- **Infallible callers:** call compiles with no `fails` on the caller and **no `?`**; adding `?` is `type_mismatch` ("`?` needs a call that can fail"). Verified all Phase 1 tests (`where`/`select`/`aggregate`/`each` with infallible closures) pass with the new signatures unchanged, plus new tests.
- **Fallible callers:** the call carries the concrete callback failure row; handle it with `?` (in a helper declaring `fails { MyErr }`, or in a test block where `?` fails the test). `try` on a function with one concrete failure yields `Result<T, E>`; `try { let v = call(...)?; ... }` works as a block; `catch { MyErr { .. } => ... }` works (for enum errors cover every variant of the enum — see Pitfall 7).
- Verified helper pattern (`fallible_probe_tests.blood`):
  `priv fn fail_select(move s: Seq<u64>) -> Vec<u64> fails { Bang } { let mapped = s.select_try({...})?; mapped.to_vec() }` → then `try fail_select(...)`. In the final design rename `select_try` → `select` (the probe used `_try` names before in-place replacement was verified; both work; the in-place replacement in `lib.blood` passed all 86 then-current tests, including all 34 Phase 1 tests).
- `collect_result`: `Result<Vec<T>, E>`; short-circuits at the first `.Err(e)` and never invokes later items' payloads (owned `Vec<Result<T,E>>` loop, `?` on owned item); empty → `.Ok(empty Vec)`; verified `Ok` values, middle `.Err`, empty, and non-Copy `T = str`.

### Pattern 8: Generation `range` / `repeat` / `empty`

```blood
pub fn range(start: u64, count: u64) -> Seq<u64> fails { std.Overflow } {
    let out: Vec<u64> = []
    if count == 0 {
        return Seq { items: out }
    }
    let last = start.checked_add(count - 1)?
    let _ = last
    for i in 0..count {
        out.push(start + i)
    }
    Seq { items: out }
}

pub fn repeat<T: std.Clone>(value: T, count: u64) -> Seq<T> {
    let out: Vec<T> = []
    let i: u64 = 0
    while i < count {
        out.push(value.clone())
        i += 1
    }
    Seq { items: out }
}

pub fn empty<T>() -> Seq<T> {
    Seq { items: Vec.new() }
}
```

- `range(start, count)` follows C# `Enumerable.Range`: `count` values `start, start+1, …, start+count-1` (NOT end-exclusive like `std.iter.range(start, end)`). `count == 0` → empty without touching `count - 1` (would underflow). Overflow check: `count > 0` and `start + count - 1 > u64::MAX` → fails `std.Overflow` (`checked_add`); after the check each `start + i` is safe. Verified `(1,3)→[1,2,3]`, `(5,0)→[]`, `(MAX,1)→[MAX]`, `(MAX,0)→[]`, `(MAX-1,2)→[MAX-1,MAX]`, `(MAX,2)` and `(MAX-1,3)` → `Err(std.Overflow)`. Huge `count` still means huge allocation — caller responsibility (document).
- `repeat(value, count)`: `value: T` read-borrow, each item `value.clone()`; count 0 → empty; `str` repeated verified (no `Copy` required).
- `empty<T>()`: free generic `linq.empty::<T>()` (type from expected slot: `let e: Seq<u64> = empty()`); verified count 0. Free functions per EAGER-32/D-09; optional `Seq.range`/`Seq.repeat`/`Seq.empty` delegates are not required (see Open Question 5).

### Pattern 9: Borrowed-slice layer (`[T]` free functions + `CountExt<T>`)

```blood
pub fn select_slice<T, U>(xs: [T], f: T -> U from { xs, f }) -> Vec<U> {
    let out: Vec<U> = []
    for x in xs {
        out.push(f(x))
    }
    out
}

pub fn where_slice_copy<T: std.Copy>(xs: [T], keep: T -> bool) -> Vec<T> {
    let out: Vec<T> = []
    for x in xs {
        if keep(x) {
            out.push(move x)
        }
    }
    out
}

pub fn where_slice_clone<T: std.Clone>(xs: [T], keep: T -> bool) -> Vec<T> {
    let out: Vec<T> = []
    for x in xs {
        if keep(x) {
            out.push(x.clone())
        }
    }
    out
}

pub fn count_where_slice<T>(xs: [T], keep: T -> bool) -> u64 {
    let out: u64 = 0
    for x in xs {
        if keep(x) {
            out += 1
        }
    }
    out
}

pub trait CountExt<T> {
    fn count_where(s: Self, keep: T -> bool) -> u64 from {}
    fn any_where(s: Self, keep: T -> bool) -> bool from {}
    fn all_where(s: Self, keep: T -> bool) -> bool from {}
    fn position(s: Self, keep: T -> bool) -> Option<u64> from {}
}

impl<T> CountExt<T> for Vec<T> {
    fn count_where(s: Vec<T>, keep: T -> bool) -> u64 { count_where_slice(s.view_of(), keep) }
    fn any_where(s: Vec<T>, keep: T -> bool) -> bool { /* for x in s { if keep(x) { break true } } else { false } */ }
    // all_where / position analogous (verified in probe)
}

impl<T> CountExt<T> for [T] {
    fn count_where(s: [T], keep: T -> bool) -> u64 { count_where_slice(s, keep) }
    // any_where / all_where / position analog (verified in probe)
}
```

- Findings from the probes:
  - Free functions take `xs: [T]`; `Vec<T>` and arrays auto-borrow at call sites (`where_slice_clone(v, ...)`, `where_slice_copy(arr, ...)` verified), `str` auto-borrows too (not exercised further). Source is not consumed (verified `v`/`words`/`arr` still readable after).
  - **`from { xs, f }` row:** in 0.0.23 both the bare `f: T -> U` and `f: T -> U from { xs, f }` compile for generic `U`; callers with owned `U` (including capturing closures and `str` via `.clone()`) work in both. (The prior ARCHITECTURE claim that `from { xs, f }` is *required* did not reproduce as a compile failure; keeping the explicit `from { xs, f }` is harmless, verified, and documents intent.) What *is* rejected is a closure returning a borrow of an element (`{ w => w }` or `{ r => r.name }` → `view_escapes: the closure's result holds an argument it does not take move; its callback contract does not allow`), independent of the `from` row — callers must return owned values (`.clone()`).
  - `CountExt<T>` (scalar-only methods returning `u64`/`bool`/`Option<u64>`) works as a method extension: `xs.count_where { x => x > t }` on `Vec<u64>`, `xs.view_of().count_where { ... }` on `[T]`, and via `let arr: [u64] = arr` coercion for arrays. `impl<T> CountExt<T> for Vec<T>` / `for [T]` are allowed (`blanket_impl` only forbids `impl<T> Trait for T`; the error reference explicitly says `impl<T> Trait for Vec<T>` keeps a head and is fine). Trait literal inference caveat: `v.count_where { x => x > 2 }` → `untyped_literal`; use `2u64` or a typed local (`let t: u64 = 2; x > t`). Method names must not collide with std inherent names (`filter`, `map`, `find`, `count`, `contains`, `any`, `all`, `sort_by`, `for_each`) — chosen names `count_where`, `any_where`, `all_where`, `position` verified non-colliding (trait `from {}` rows compile; clutter-free).
  - Scalar-only restriction honored (no `Vec`-returning trait methods; a `Vec`-returning trait method would need `from { s, keep }` and taint the result as borrowing the source per prior research; not used).

## Anti-Patterns to Avoid

- **Separate `*_try` aliases for fallible operators:** with the implicit-`fails E` mechanism, `select`/`where`/`aggregate`/`each` already accept both infallible and failing callbacks; adding `select_try`/`where_fallible` would violate "one canonical operator per operation" (D-10/D-13).
- **Declaring the failure variable in `<...>` (`<T, U, E>`):** breaks inference (`type_argument` for infallible callers). Keep `E` implicit.
- **Storing closures / `dyn` / trait objects / generic trait methods:** forbidden by 0.0.23; ordered-builder tie-group ids avoid key-closure storage; no `dyn`.
- **Building a public `IntoSeq`-/`IntoVec`-style trait to accept `Vec`/`Seq`/iterators in `select_many`:** a trait op returning a generic container from `move s: Self` triggers `view_escapes: ... borrows param 0` even with `from {}` on the trait (verified). Pick a concrete callback return type.
- **`for u in inner` over generic `I: std.Iter<U>`:** `unsupported trait_call`; if an iterator source is needed, write the explicit `loop { match std.Iter.next(mut inner) { .Some(u) => ..., .None => break } }` form (verified) — but eager `select_many` uses `Vec<U>`.
- **`Map.get_cloned` on a read-borrow `Map` parameter then moving the result:** produces borrow-tainted owned `Option<Vec<I>>`; moving bucket/elements into callbacks triggers `cannot_mutate_immutable_borrow`. In real operators the `Map` is built as a local; keep it local (verified).
- **Cloning an element from a `view` slice into a `move` callback:** `for y in bucket.view_of() { out.push(result(x.clone(), y.clone())) }` where `bucket` is `view Vec<I>` fails `cannot_mutate_immutable_borrow` when `result` takes `move I`; use `get_cloned` bucket + `for y in move bucket` (owned), or make the callback borrow `I` (verified alternatives).
- **`for entry in m.into_entries()` on a temporary Map:** the loop borrows the temporary; bind `let entries = m.into_entries()` and `for entry in move entries { let (k, v) = entry ... }` (verified helper pattern).
- **`std.slice.sort_by(mut v.view_of_mut(), ...)` inside a generic fn after pushing into `v`:** triggered `cannot_mutate_immutable_borrow` in the probe; use `Vec.sort_by` (stable, `std.sig:6987`) or `std.sort.sort_by_key` if the key is Copy/owned. Avoid `sort_by_key` for generic non-Copy keys (closure receives read-borrow → `moved_read_param`).
- **Naive `zip` by back-popping without reversing:** yields the suffix of the longer side, reversed; reverse both first and pop (`try_pop`), or index-compare for `sequence_equal`.
- **`chunk(0)` dividing/stepping by zero:** guard `size == 0` and return an empty `Seq`.
- **`range` as end-exclusive or with unchecked `start + count`:** C# count semantics; check `start.checked_add(count - 1)` for `count > 0`; `start + count` alone can overflow even when the last element fits (`start=MAX, count=1`).
- **`catch` arms missing variants of `linq.Error`:** `catch` must cover every variant of the named enum even if this call cannot raise it; add the missing arm or handle via a helper with a single `fails { E }` + `try`.
- **`try` on a multi-failure call (`fails { std.NotFound, Error }`):** `try` only wraps one failure type; use `catch` or a single-failure helper.
- **For-else / lint traps:** searches (`any`/`any_where`/`all_where`/`contains`) should use `for ... else` to avoid `manual_for_else`; helper fns that call `std.test.assert_eq` need `needs { std.test.Asserts }`; copy-only test fixtures need `@derive(Copy)` (`unmarked_copy`).
- **Reusing std inherent names on the extension trait** (`filter`, `map`, `count`, `find`, `contains`, `sort_by`, `for_each`) — std inherent methods shadow them.
- **Documentation drift:** do not claim C# NaN ordering (NaN is **last** ascending under `std.Ord.cmp`, not first), `Average` integer-sum overflow behavior (ours accumulates `f64`), or `Option` key matching in SQL (None == None only in-memory).

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Stable sort with tie refinement | Custom merge sort or storing comparator closures | `Vec.sort_by` + `std.Ord.cmp` + `groups: Vec<u64>` tie classes | `Vec.sort_by` is stable (`std.sig:6987` docs), zero element copies; no closure storage needed. |
| Keyed sort | `sort_by_key` with generic non-Copy key | Precompute `Vec<(T, K)>` and comparator on `.1` | `sort_by_key` closure gets read-borrow → `moved_read_param`; comparator borrows K. |
| Grouping/multimap | Manual linear bucket search | `Map.push_entry` (`std.sig:2279`) | Append-in-place zero COW clone, insertion order preserved. |
| First-occurrence dedupe / set ops | `Set` + `Clone`, or hash-of-only sets | `Map<T, ()>` / `Map<K, T>` + `contains` + `insert` + `into_entries` | Zero-clone recovery of owned elements in insertion order; `Set.contains` borrows. |
| Join lookup | Per-outer linear scan of inner | Build `Map<K, Vec<I>>` once via `push_entry`, fetch `get_cloned` | O(n+m) build and preserves outer/inner order. |
| Map element extraction | `Map.keys()`/`values()` (Clone) | `into_entries()` (`std.sig:2369`) + move loop | Consumes map, no Clone bound, insertion order. |
| Numeric checked add / conversions | Hand-rolled overflow math / bit tricks | `std.<int>.checked_add` (`std.sig:2921+`), `std.<num>.to_f64` (`std.sig:3035+`) | Std intrinsics; consistent Overflow failure. |
| `zip` lockstep | Index-based cloning or manual index loop | reverse + `try_pop`/`pop` (`std.sig:6960-6961`) | Moves owned items, no Clone; correct for unequal lengths. |
| `reverse` | Index loop copying | `Vec.reverse` (`std.sig:6993`) | In-place zero-alloc. |
| `contains`/`sequence_equal` comparisons | Custom equality | `std.Eq` (`x == value` / `a[i] == b[i]`) | Trait-bound generic equality. |
| Slice helper iteration | Reimplement predicate loops in trait + free fns separately | `count_where_slice` called from `CountExt::count_where`; shared simple loops | Single semantics; scalar return avoids borrow taint. |
| Test assertions / fixtures | Ad-hoc prints | `assert`, `std.test.assert_eq`; `@derive(Copy, Eq, Show)` fixtures; `needs { std.test.Asserts }` helpers | Built-in runner, lint-clean. |

## Common Pitfalls

### Pitfall 1: Implicit `fails E` vs explicit generic `E`, and handling at call sites
**What goes wrong:** writing `pub fn Seq.select<T, U, E>(move s, f: (move T) -> U fails E) -> Seq<U> fails E` makes infallible calls fail `type_argument` ("takes 3 type arguments, but 2 were written"). Calling a fallible-callback operator without `?`/try/catch gives `unhandled_failure` ("the callee forwards its caller's failures..."); adding `?` to an infallible-callback call gives `type_mismatch` ("`?` needs a call that can fail"); wrapping a 2-failure call (`single`) in `try` gives `type_mismatch` ("`try` wraps exactly one failure...").
**Why:** Blood binds `E` from the callback's failure row; infallible closure = empty row (no failure on the call); explicit `<E>` cannot infer; tail calls do not implicitly propagate failures.
**How to avoid:** keep `E` out of `<...>`; infallible callers write no `?`; failing-callback callers handle with `?` inside a concrete `fails { MyErr }` helper or `try { ... }` block; for multi-failure functions use `catch` (covering every variant of `linq.Error`) or wrap in a single-failure helper for `try`.
**Warning signs:** `type_argument: takes N type arguments`, `unhandled_failure` at the operator call, `non_exhaustive_match` on `catch`.

### Pitfall 2: `for` over a generic `std.Iter` is `unsupported trait_call`; `select_many` callback type
**What goes wrong:** `pub fn select_many<T, U, I: std.Iter<U>>(... f: (move T) -> I)` with `for u in inner` fails `[check] unsupported trait_call`.
**Why:** 0.0.23 `for` desugaring for a generic `I: std.Iter<U>` is not implemented; `std.Range`/`Chars` concrete iterators work.
**How to avoid:** eager `select_many` takes `(move T) -> Vec<U>` (recommended, verified); if iterator-returning support is ever needed, use `loop { match std.Iter.next(mut inner) { .Some(u) => ..., .None => break } }` (verified). `Seq<U>` callback return also verified (`for u in move inner.items` same namespace).
**Warning signs:** `unsupported trait_call` at `for ... in` over a type parameter.

### Pitfall 3: `Map.get_cloned` on a read-borrow Map param / cloning from `view` slices into `move` callbacks
**What goes wrong:** `fn f(index: Map<K, Vec<I>>, ...) { let b = index.get_cloned(k) ?? []; for y in move b { result(x.clone(), y) } }` fails `cannot_mutate_immutable_borrow` at `result(...)`; likewise `for y in bucket.view_of() { result(x.clone(), y.clone()) }` when `bucket` is `view Vec<I>` and `result` takes `move I`. `get_cloned` on a read-borrow map returns a value still tied to the borrow; `.clone()` on a loop item from a view slice keeps view provenance.
**Why:** view provenance / conservative borrow tracking in 0.0.23; `get_cloned`/`get_view` results from a borrowed `Map` parameter remain borrow-tainted; `for` over `bucket.view_of()` yields read-borrow items.
**How to avoid:** build the `Map` index as a local inside the operator (as `join`/`group_join` do), fetch bucket with `get_cloned` into an owned `Vec<I>` and iterate `for y in move bucket`. If the selector can borrow, prefer `(move T, I) -> R` with `get_view`/`view_of()` (verified alternative, no `I: Clone`). Never pass a user `Map` read-borrow into a helper that then moves `get_cloned` output.
**Warning signs:** `cannot_mutate_immutable_borrow` at the callback invocation; `view_escapes` mentioning the Map/slice.

### Pitfall 4: `into_entries()` temporary loop borrows; extraction helpers
**What goes wrong:** `for entry in seen.into_entries() { let (k, _v) = entry; out.push(k) }` fails `view_escapes` ("`out` keeps `entry`, a `for` element the loop borrows"). 
**Why:** the loop over a temporary Vec borrows it; destructuring from a borrowed tuple keeps a borrow.
**How to avoid:** bind `let entries = m.into_entries()`, iterate `for entry in move entries { let (k, v) = entry; ... }` (both `collect_map_keys` and `collect_map_values` verified). Apply to every `Map`-based op (`distinct*`, `union*`, `intersect*`, `except*`).
**Warning signs:** `view_escapes` with hint "`out` keeps `entry`, a `for` element the loop borrows".

### Pitfall 5: Ordered-builder details (delegation `?`, NaN ordering, group equality)
**What goes wrong:** delegating a fallible terminal with `o.seq.first()` (no `?`) → `unhandled_failure`; assuming NaN sorts first ascending (C#) → tests fail; using `Eq` instead of `std.Ord.cmp == .Equal` for grouping custom types with unordered values; trying to store previous key closures (forbidden).
**Why:** Blood doesn't auto-propagate tail failures; `std.Ord.cmp(NaN,x)=Greater, cmp(NaN,NaN)=Equal` (probed); closures can't be stored; `std.Ord` total order (Equal iff same).
**How to avoid:** use `?` in every failing delegation; compute tie groups with `std.Ord.cmp(...) == .Equal`; document NaN last ascending / first descending and NaN tie refinement; use the `groups: Vec<u64>` mechanism (no stored keys/closures). If delegating operators (`take`, `where`, `select`, `skip`) is included, return `Seq<T>` (plain methods without failure row; fallible ones `?`).
**Warning signs:** `unhandled_failure` at delegation; test expecting NaN first ascending; `moved_read_param`/view errors from storing key closures.

### Pitfall 6: Set-op ordering / dedupe via `Set` + `items()` clones, or wrong NaN assumptions
**What goes wrong:** `Set.items()` clones (`T: Clone`); relying on `Map` order after `remove`/`shift_remove` breaks; expecting `distinct([NaN, NaN])` to collapse to one (it yields length 2).
**Why:** `Set.items` is `T: Clone`; `Map.remove` swap-removes (order no longer insertion); `NaN != NaN` in std hash collections (documented limitation, D-12 no runtime guard).
**How to avoid:** use `Map<T, ()>`/`Map<K, T>` + `into_entries` (zero-clone, insertion order, no removals); document NaN key limitation for `distinct*`/`union*`/`intersect*`/`except*`/`group_by`/`join`; no runtime guards.
**Warning signs:** `T: Clone` added to `distinct`; tests of order after `remove`; `NaN` dedupe expectation.

### Pitfall 7: `zip` ordering, `chunk(0)`, `take_while`/`skip_while` long-circuit, `single` errors
**What goes wrong:** `zip` popping from the back without reversing returns the wrong suffix; `chunk(0)` without a guard divides/never flushes (or infinite); `skip_while` keeps calling predicate after first false; `single`/`single_opt` misuse `try` on two-failure `single`.
**Why:** `pop` is LIFO; `chunk` loop compares `cur.len() == size` (0 never true after push → must early-return); flag needed for skip.
**How to avoid:** reverse both sides then `try_pop`/pop; guard `size == 0`; use `skipping` flag; `single` uses `catch` (or helper) with `Error.MultipleMatches`/`std.NotFound`; `single_opt` (single `Error` failure) can use `try`. Verified `chunk` values, `zip` both lengths, call counts, `catch` sentinel tests.
**Warning signs:** `zip` pair order tests fail; `chunk(0)` hangs; `skip_while` call count > expected.

### Pitfall 8: Lint/literal/fixture traps
**What goes wrong:** `unmarked_copy` on copy-only test structs (e.g. `NRow { id, k: f64 }` needed `@derive(Copy)`); `manual_for_else` on search loops; `untyped_literal` in closures passed to trait methods (`v.count_where { x => x > 2 }`); `assert_eq` inside a helper without `needs { std.test.Asserts }`; duplicate test titles or duplicate `priv struct` names across sibling test files (`duplicate_definition`, global across package+namespace).
**Why:** lint policies + 0.0.23 trait-call closure inference doesn't propagate T into the closure literal; test assertions are a service (`std.test.Asserts`); top-level names are package-unique.
**How to avoid:** `@derive(Copy)` on copy-only fixtures (or `"affine"`); `for ... else` for `any_where`/`all_where`/`contains`; suffix/annotate literals in `CountExt` closures (`2u64`, or `let t: u64 = 2`); add `needs { std.test.Asserts }` to assertion helpers; pick unique fixture/test names and verify `blood lint` → `ok: 0 lint findings` (probe clean).
**Warning signs:** `advice lint[unmarked_copy]`, `advice lint[manual_for_else]`, `untyped_literal` at trait method closure, `service_wiring` on helper.

### Pitfall 9: `range` overflow and `sum`/`average` numeric details
**What goes wrong:** computing `start + count` for range overflow check (overflows when `start=MAX,count=1` even though last element fits); `count - 1` underflow when `count == 0`; `sum` on float expecting `std.Overflow`; `average` expecting integer overflow failure or exact integer result.
**Why:** range is inclusive of last = `start + count - 1`; floats have no `checked_add` and overflow to Infinity; average accumulates in `f64`.
**How to avoid:** early-return for `count == 0`, check `start.checked_add(count - 1)?`, then loop `start + i`; floats' `Num.checked_add` is `a + b` (declares Overflow, never fails); document average precision (values > 2^53 lose precision), NaN/Inf propagation, empty `std.NotFound`, and that integer `sum` overflow is not inherited by `average`.
**Warning signs:** tests for `range(MAX,1)` failing; `integer_overflow` trap; average tests on huge integers expecting exact.

### Pitfall 10: `sort_by` view borrowing and `get_cloned` taint; `sort_by_key` generic keys
**What goes wrong:** `std.slice.sort_by(mut keyed.view_of_mut(), ...)` after pushing into a generic `keyed` in a generic fn → `cannot_mutate_immutable_borrow`; `Vec.sort_by_key` with a generic non-Copy `K` closure → `moved_read_param` (closure param is read-borrow).
**Why:** view provenance after mutation; key closure read-borrow cannot move `K`.
**How to avoid:** use `Vec.sort_by` (`std.sig:6987`) on the owned `Vec<(T, K)>`; never use `sort_by_key` for generic `K` (works only when key is Copy/borrowable, e.g. `u64`).
**Warning signs:** `cannot_mutate_immutable_borrow` on `sort_by(mut v.view_of_mut())`; `moved_read_param` on `p.1`.

### Pitfall 11: Slice-layer trait calls and `from { xs, f }`
**What goes wrong:** calling `arr.count_where { ... }` on a fixed array `[T; N]` → `trait_impl: no impl of CountExt for [T; N]` (arrays auto-borrow only for free-fn `[T]` params); closures returning an element borrow → `view_escapes`; assuming `from { xs, f }` is required (it isn't; both forms compile).
**Why:** trait method receiver matching doesn't auto-borrow arrays to `[T]`; callback contracts forbid returning argument borrows.
**How to avoid:** for arrays bind/coerce `let arr_slice: [u64] = arr;` or `arr.view_of()`/`view_of` for Vec; closures must return owned values (`.clone()`); keep `from { xs, f }` as documentation or omit — either compiles (probe). Never use std-colliding names.
**Warning signs:** `trait_impl` for `[T; N]`, `view_escapes` in select closure.

## Code Examples

All snippets below are from `/tmp/opencode/linq2probe` (exact compiled code; see Patterns 1–9 for the full bodies). Use them as implementation/test templates.

### Ordered builder — call shape (verified)

```blood
let s = from_vec(orows())
    .order_by_descending { r => r.a }
    .then_by { r => r.b }
    .then_by_descending { r => r.id }
let ids: Vec<u64> = s.select { move r => r.id }.to_vec()
// [5, 1, 3, 4, 2] for the 5-row probe fixture
let n: u64 = from_vec(orows()).order_by { r => r.a }.count()
let first = from_vec(orows()).order_by { r => r.a }.first()?          // -> Ordered.first delegates
let mapped = from_vec(orows()).order_by { r => r.a }.to_map({ r => r.id }, { move r => r.b })?
```

### Num — call shapes (verified)

```blood
let total = from_vec(std.slice.to_vec([1u64, 2, 3])).sum()?                // 6
let empty_sum = from_vec(std.slice.to_vec<u64>([])).sum()?                 // 0
let overflow = try from_vec(std.slice.to_vec([200u8, 100])).sum()         // Err(std.Overflow)
let avg = from_vec(std.slice.to_vec([1u64, 2, 3, 4])).average()?           // 2.5 (f64)
let avg_empty = try from_vec(Vec<u64>.new()).average()                     // Err(std.NotFound)
let z: u8 = Num.zero()
let q = Num.div(1.0f64, 4.0)                                               // 0.25
```

### group_by / join / group_join (verified)

```blood
let g: Map<u64, Vec<OItem>> = from_vec(outers()).group_by { o => o.key }
let keys: Vec<u64> = std.slice.to_vec(g.keys_view())   // first-appearance order [2, 1, 9]

let joined = from_vec(outers()).join(
    from_vec(inners()),
    { o => o.key },
    { i => i.key },
    { move o, move i => (o.id, i.id) }
).to_vec()                                              // outer order, then inner match order

let grouped = from_vec(outers()).group_join(
    from_vec(inners()),
    { o => o.key },
    { i => i.key },
    { move o, move bucket => (o.id, bucket.len()) }
).to_vec()                                              // (4, 0) when no match
```

### Set ops (verified)

```blood
let d = from_vec(std.slice.to_vec([3u64, 1, 2, 3, 1])).distinct().to_vec()      // [3, 1, 2]
let u = from_vec(std.slice.to_vec([3u64, 1, 2, 3])).union(from_vec(std.slice.to_vec([2u64, 4, 1, 4, 5]))).to_vec() // [3,1,2,4,5]
let i = from_vec(std.slice.to_vec([3u64, 1, 2, 3, 1])).intersect(from_vec(std.slice.to_vec([2u64, 4, 1]))).to_vec() // [1,2]
let e = from_vec(std.slice.to_vec([3u64, 1, 2, 3, 1])).except(from_vec(std.slice.to_vec([2u64, 4]))).to_vec() // [3,1]
let by_key = from_vec(rows).distinct_by { r => r.k }.to_vec()
```

### Fallible callbacks (verified)

```blood
// Infallible closure: no `?`, no fails on caller (Phase 1 call sites unchanged)
let out = from_vec(std.slice.to_vec([1u64, 2])).select { move x => x * 2 }.to_vec()
let even = from_vec(std.slice.to_vec([1u64, 2, 3])).where { x => x % 2 == 0 }.to_vec()

// Failing closure inside a concrete-fails helper (propagates via `?`)
priv fn fail_select(move s: Seq<u64>) -> Vec<u64> fails { Bang } {
    let mapped = s.select({ move x =>
        if x == 0 { fail Bang { at: 0 } }
        x * 2
    })?
    mapped.to_vec()
}
let r = try fail_select(from_vec(std.slice.to_vec([1u64, 0, 2])))   // Err(Bang{at:0})
```

```blood
let items: Vec<Result<u64, Bang>> = std.slice.to_vec([.Ok(1u64), .Err(Bang { at: 2 }), .Ok(3u64)])
let res: Result<Vec<u64>, Bang> = from_vec(items).collect_result()   // Err(Bang{at:2}), short-circuit
```

### Slice layer / CountExt (verified)

```blood
let v = std.slice.to_vec([5u64, 1, 4, 2])
let kept = where_slice_copy(v, { x => x > 2 })                  // [5,4]; v still readable
let words = std.slice.to_vec(["a", "bb"])
let kept_w = where_slice_clone(words, { w => w.len() > 1 })     // ["bb"]
let mapped = select_slice(v, { x => x + 10 })                   // owned U
let c = count_where_slice(v, { x => x > 2 })                    // 2
let n = v.count_where { x => x > 2u64 }                         // trait method (typed literal!)
let any = v.any_where { x => x == 4u64 }
let pos = v.view_of().position { x => x == 4u64 }               // Some(2)
```

### Single / element access / quantifiers / generation (verified)

```blood
let one = from_vec(std.slice.to_vec([7u64])).single()?                    // 7
let empty_val = from_vec(Vec<u64>.new()).single() catch {
    std.NotFound {} => 111u64,
    Error.MultipleMatches => 222u64,
    Error.DuplicateKey => 333u64,                                         // catch must cover Error exhaustively
}
let e = from_vec(std.slice.to_vec([10u64, 20])).element_at(1)?            // 20
let none = from_vec(std.slice.to_vec([10u64])).element_at_opt(std.u64.MAX) // None
let has = from_vec(std.slice.to_vec([1u64, 2, 3])).contains(2u64)         // true
let eq = from_vec(std.slice.to_vec([1u64, 2])).sequence_equal(from_vec(std.slice.to_vec([1u64, 2]))) // true
let r = range(1u64, 3)?.to_vec()                                          // [1,2,3]
let bad = try range(std.u64.MAX, 2)                                       // Err(std.Overflow)
let rep = repeat("a", 2).to_vec()                                         // ["a","a"]
let emp: Seq<u64> = empty()
```

## State of the Art

| Naive / Textbook Approach | Verified 0.0.23 Approach (Phase 2) | Why / Impact |
|---------------------------|-------------------------------------|--------------|
| Separate `select_try` / `where_try` fallible variants | Implicit `fails E` on the existing `select`/`where`/`aggregate`/`each` | Infallible callbacks unify with no failure (call has no fails row); `?` only for failing closures; one canonical name per op (D-10/D-13). |
| Ordered builder stores key selector closures or comparator chain | `groups: Vec<u64>` tie-class ids + `Vec<(T, K)>` stable sort per step | Closures cannot be stored; no keys retained after grouping; handles arbitrary generic `K`, descending mixes, NaN ties. |
| Composite key type `Ordered<T, K>` with `(K, K2)` tuples / `std.Reverse<K>` | Single `Ordered<T>` wrapper around `Seq<T>` + `groups` | One public type independent of key chain length; directions handled in comparator; `std.Reverse` only needed if composite keys are preferred (probed `impl<T: Ord> Ord for Reverse<T>`, `std.sig:1793`). |
| Generic `fails E` declared in `<T, E>` | `E` only in callback + return row (implicit) | Explicit `E` can't infer for infallible callers; std precedent `Vec.sort_by<T>` (`std.sig:6987`). |
| `select_many` generic over `std.Iter<U>` using `for` | `(move T) -> Vec<U>` (or `Seq<U>`); manual `std.Iter.next` loop if an iterator is needed | `for u in inner` on generic `I: std.Iter<U>` fails `unsupported trait_call`. |
| `Set` + `Clone` for distinct/union/intersect/except | `Map<T, ()>` / `Map<K, T>` + `contains`/`insert` + `into_entries` | Zero-clone, no `Clone` bound, first-occurrence order; `Set.contains` borrows. |
| `Option` keys unsupported by hash ops assumption (missing `Hash for Option` row in `std.sig`) | `Map<Option<u64>, u64>` / `Map<Option<str>, u64>` / `join` on `Option` keys verified working | `None == None` and `Some(k)` hash/compare correctly under `Eq + Hash`; SQL NULL semantics differ and are documented. |
| `std.Ord.cmp` treats NaN like C# (smallest) | `cmp(NaN,x)=Greater`, `cmp(NaN,NaN)=Equal`; NaN last ascending, first descending; equal NaNs tie-grouped | D-01/D-12 follow std.Ord; document C# difference in mapping. |
| `range(start, end)` end-exclusive or unchecked `start+count` | `range(start, count)` count semantics, checked `start + (count - 1)`, fails `std.Overflow` | Matches C# `Enumerable.Range` (minus int-specific max); typed failure instead of trap. |
| `average` sums integers then divides | Accumulate `f64` via `to_f64`, empty fails `std.NotFound` | D-08 `f64` result; NaN/Inf propagate; no integer overflow failure; document precision > 2^53. |
| `CountExt` extension trait with collections / std names | Scalar-only (`u64`/`bool`/`Option<u64>`) trait named `count_where`, `any_where`, `all_where`, `position` on `Vec<T>` and `[T]` | Avoids std inherent shadowing (`filter`, `map`, `find`, `count`, `contains`, `any`, `all`); scalar returns don't taint borrows. |
| `select_slice` requires `from { xs, f }` on callback | Both with and without `from { xs, f }` compile; closures returning element borrows always rejected | `from { xs, f }` kept as documented intent (harmless); callers return owned `U`. |
| Generic `IntoSeq` trait to unify `Vec`/`Seq`/iterators for `select_many` | Not viable: trait op `fn into_seq(move s: Self) -> Seq<U>` + `from {}` still fails `view_escapes: borrows param 0` | Choose a concrete callback return type (`Vec<U>` recommended). |

**Deprecated/outdated:**
- Prior ARCHITECTURE statement "`from { xs, f }` callback row is required for generic `U`; without it the compiler rejects `f(x)` as `view_escapes`" did not reproduce on 0.0.23 (both compile; the actual rejection is closures returning element borrows). Keep the row as documentation, do not test it as a compile requirement.
- Prior research "no numeric traits / per numeric type" (ARCHITECTURE Phase 2 scope row) is superseded by D-08/EAGER-30 (`linq.Num` trait with non-generic methods is feasible; generic trait *methods* remain `not_built_yet`).
- Context7 `/anomalyco/blood` snapshots (v0.0.19) remain stale; local 0.0.23 `std.sig`/`blood show` are authoritative.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `select_many` callback returns `Vec<U>` (recommended; `Seq<U>` also verified; `std.Iter<U>` needs manual `next` loop). `[ASSUMED]` choice among verified options | Pattern 5 / Open Q1 | If planner/user prefers `Seq<U>` or iterator, signature/tests change; small mechanical edit. |
| A2 | `join` result selector `(move T, move I) -> R` with `T: Clone + I: Clone`; `group_join` `(move T, move Vec<I>) -> R` with `I: Clone` (owned-transform convention, D-13). Verified no-Clone alternatives: `(T, I) -> R` / `(T, move I) -> R` / `(move T, Vec<I>) -> R` (borrowed bucket) | Pattern 3 / Open Q2 | Adding/removing `Clone` bounds and selector ownership changes public signatures & call closures; pick before locking tests. |
| A3 | `Ordered<T>` delegates all terminals (mandated by D-01); additionally delegating pipeline operators (verified `take`/`where`/`select`/`skip`) so `.order_by(k).take(n)` works | Pattern 1 / Open Q3 | If only terminals are delegated, `order_by(...).take/where` won't compile; need explicit conversion or add methods later. |
| A4 | `range` overflow is a typed failure `fails { std.Overflow }` (rejected) rather than a trap/clamp; `count == 0` always succeeds | Pattern 8 / Open Q4 | If contract wants clamping/trap/documented only, signature and tests change. |
| A5 | `range`/`repeat`/`empty` are free `linq.*` functions only (not `Seq.*` associated); `Seq.empty` etc. optional | Pattern 8 / Open Q5 | Missing convenience `Seq.range`; additive change, no breaking risk. |
| A6 | `Ordered` internal representation `Seq<T>` + `groups: Vec<u64>` (instead of composite-key generic `Ordered<T, K>` or per-key `Vec<(T, u64)>`) | Pattern 1 | Internal only; public `Ordered<T>` type name/shape remains; terminal performance O(n) group drop. |
| A7 | `Num` method set `zero`/`add`/`checked_add`/`div`/`to_f64` (names fixed; `div` per std `BigInt.div`/`simd.*.div`, `to_f64` per std cast name) | Pattern 2 | Trait method names are public contract; renaming later breaks impls/callers. |
| A8 | `CountExt<T>` methods `count_where`, `any_where`, `all_where`, `position`; free slice fns `where_slice_copy`, `where_slice_clone`, `select_slice`, `count_where_slice` (D-11 examples); other `*_slice` helpers optional | Pattern 9 / Open Q6 | Extra/missing scalar helpers are additive edits; trait method set is public. |
| A9 | `linq.Error.MultipleMatches` unit variant name (explicitly named in D-07/D-12) and `single` failure set order `{ std.NotFound, Error }` | Pattern 6 | Public error surface; locked by D-12, low risk. |
| A10 | Documentation remains English (Phase 1 A3 precedent); Phase 2 docs extend existing `docs/contract.md`/`docs/operators.md`/`README.md` | Project constraints | Translation only; no code impact. |
| A11 | EAGER-11 `to_lookup` needs no code change — Phase 1 implementation (`src/lib.blood:466-474`) + tests already satisfy the requirement; Phase 2 verifies/docs it | Phase Requirements | If acceptance expects a new Phase 2 `to_lookup` test, add one (existing terminal/edge tests already cover duplicates/order/NaN). |
| A12 | `collect_result` returns `Result<Vec<T>, E>` (explicit Result, not `fails E`), as stated by EAGER-34/D-10 | Pattern 7 | If `fails E` form desired, signature/callers change. |

**If this table is empty:** not applicable; the choices above are explicitly `[ASSUMED]` among probed alternatives and need planner/user confirmation before locking tests/docs.

## Open Questions

1. **`select_many` callback return type** — what we know: `Vec<U>` (recommended), `Seq<U>`, and manual `std.Iter` loop all compile; `for u in I: std.Iter` doesn't. What's unclear: whether "iterable<U>" in EAGER-06 was meant to be `Seq<U>`/`Vec<U>`. Recommendation: ship `(move T) -> Vec<U>` (ergonomic flatten of owned Vec fields; document `Seq`/`from_range` alternatives if needed); confirm with planner.
2. **`join` / `group_join` selector ownership & Clone bounds** — `join` owned `(move T, move I)` needs `T: Clone + I: Clone`; `group_join` owned `(move T, move Vec<I>)` needs `I: Clone`. Zero-Clone alternatives verified: `join` `(T, I) -> R` (no bounds) or `(T, move I) -> R` (`I: Clone` only); `group_join` `(move T, Vec<I>) -> R` (borrowed bucket, no bounds). Recommendation: owned-transform forms (match D-13 `(move T) -> U`; almost all Blood structs are structurally `Clone` unless linear). Confirm before tests lock signatures.
3. **`Ordered<T>` delegation scope** — D-01 mandates terminals; operators (`take`, `where`, `select`, `skip`, …) also verified delegating and return `Seq<T>`. Recommendation: delegate all `Seq` pipeline operators + terminals (so `.order_by(k).take(n)` works for users and Phase 4 DSL); if strictly terminals-only, add a documented conversion or accept the limitation.
4. **`range` overflow contract** — D-09 says "checked bounds (overflow rejected/documented)". Recommendation: `fails { std.Overflow }` (typed, no traps, D-12); confirm no user preference for clamping to `u64::MAX` or empty.
5. **`range`/`repeat`/`empty` placement** — EAGER-32 names them without receiver; recommendation: free `linq.range`/`linq.repeat`/`linq.empty`, optional `Seq.*` delegates mirror Phase 1's free+associated constructor pattern (not probed; trivial).
6. **Slice-layer exact public set** — recommendation: `where_slice_copy`, `where_slice_clone`, `select_slice`, `count_where_slice` + `CountExt<T> {count_where, any_where, all_where, position}`; optional symmetric free fns (`any_where_slice`, `all_where_slice`, `position_slice`) if planner wants parity. Confirm names before docs.
7. **`Num.div` semantics** — trait requires division; `average` does not use it. Is plain `/` (integer divide-by-zero traps `division_by_zero`, floats IEEE) the intended contract, or a checked division (`fails std.DivByZero`) preferred? Recommendation: plain `/` per EAGER-30 "division" and std `BigInt.div` precedent; document traps; `sum`/`average` unaffected.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|-------------|-----------|---------|----------|
| Blood toolchain (`blood`) | check/test/lint/pkg | ✓ | `0.0.23` (`#304e45c1`, store vintage `#ce5d0f30`) | None — pinned `toolchain: "0.0.23"`; blocking |
| Clang (`$BLOOD_CC`/clang) | native codegen/link for tests | ✓ | Ubuntu clang `21.1.8` (needs 16+) | None — blocking |
| Git | commit docs/code | ✓ | `2.53.0` | None for build |
| `pkg/sql` (runtime), `pkg/verify`, `pkg/sql.sqlite`, `pkg/sql.pg` (+ transitive `bsqlite`, `pg`, `pool`, `tls`, `tls.io`) | existing manifest/lock | ✓ offline cache | `0.1.0` each; `blood pkg lock --offline` → `9 verified dependencies` | Network `blood pkg fetch` if cache absent |
| Node.js (GSD tooling only) | orchestrator | ✓ | `v24.10.0` | not needed for Blood build |
| PostgreSQL server | not needed in Phase 2 | ✗ | — | no SQL work this phase |

**Missing dependencies with no fallback:** none — Blood 0.0.23 + Clang 21.1.8 + all 9 locked packages are present; baseline repo `blood check` ok, `blood test` 34/34; probe `/tmp/opencode/linq2probe` 103/103 dev+release, lint 0.
**Missing dependencies with fallback:** PostgreSQL server absent, not used in Phase 2 (Phases 6).

## Validation Architecture

> Included because `workflow.nyquist_validation` is `true` in `.planning/config.json` (also `tdd_mode: true`, `security_enforcement: true`, `security_asvs_level: 1`).

### Test Framework

| Property | Value |
|----------|-------|
| Framework | Blood 0.0.23 built-in `blood test` (sibling `*_tests.blood`; `assert`, `std.test.assert_eq`; helper assertions need `needs { std.test.Asserts }`; `pkg/verify` test dep already locked, optional property tests) |
| Config file | None required (auto-discovers tests); package gate config `package.blood` (`toolchain: "0.0.23"`) + `blood-lint.json` (`{"lexicon": true, "allow": []}`) |
| Quick run command | `blood check && blood test` (probe 103 tests execute in seconds) + `blood lint` after source/test edits |
| Full suite command | `blood check && blood test && blood test --release && blood lint` (+ `blood pkg lock --offline` if manifest touched) |

### Phase Requirements → Test Map

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|--------------|
| EAGER-06 | `select_many` flattens `(move T) -> Vec<U>`; empty inner; owned moves | Unit | `blood test` (new `src/more_ops_tests.blood` or similar) | ❌ Wave 0 |
| EAGER-07 | `order_by` / `order_by_descending` stable sort; ties preserve encounter order; NaN last asc / first desc; empty/single | Unit | `blood test` (`src/order_tests.blood`) | ❌ Wave 0 |
| EAGER-08 | `then_by` / `then_by_descending` refine ties only; triple chain; `str`/tuple keys; delegated terminals/operators | Unit | `blood test` (`src/order_tests.blood`) | ❌ Wave 0 |
| EAGER-09 | `reverse` order, empty, non-Copy `str` | Unit | `blood test` (`src/more_ops_tests.blood`) | ❌ Wave 0 |
| EAGER-10 | `group_by` first-appearance key order + bucket encounter order; empty | Unit | `blood test` (`src/group_join_tests.blood`) | ❌ Wave 0 |
| EAGER-11 | `to_lookup` duplicates appended/key order (Phase 1 coverage; re-verify with group convenience) | Unit | `blood test` (existing `src/terminal_tests.blood`, `src/edge_tests.blood`) | ✅ exists (`to_lookup` Phase 1) — optionally extend |
| EAGER-12 | `join` outer→inner order, cartesian duplicates, empty sides, `Option` keys, `T/I: Clone` | Unit | `blood test` (`src/group_join_tests.blood`) | ❌ Wave 0 |
| EAGER-13 | `group_join` match Vec inner order, empty Vec, no `T: Clone` | Unit | `blood test` (`src/group_join_tests.blood`) | ❌ Wave 0 |
| EAGER-14 | `zip` shorter-side stop both directions, empty, mixed types | Unit | `blood test` (`src/more_ops_tests.blood`) | ❌ Wave 0 |
| EAGER-15 | `default_if_empty` empty→fallback, non-empty unchanged, non-Copy fallback | Unit | `blood test` (`src/more_ops_tests.blood`) | ❌ Wave 0 |
| EAGER-16 | `concat`/`append`/`prepend` order, empty, non-Copy | Unit | `blood test` (`src/more_ops_tests.blood`) | ❌ Wave 0 |
| EAGER-17 | `distinct`/`distinct_by` first occurrence, empty, NaN limitation | Unit | `blood test` (`src/set_ops_tests.blood`) | ❌ Wave 0 |
| EAGER-18 | `union`/`union_by` first-then-second unseen order | Unit | `blood test` (`src/set_ops_tests.blood`) | ❌ Wave 0 |
| EAGER-19 | `intersect`/`intersect_by` first-occurrence order, empty/no intersection | Unit | `blood test` (`src/set_ops_tests.blood`) | ❌ Wave 0 |
| EAGER-20 | `except`/`except_by` first-occurrence order, empty | Unit | `blood test` (`src/set_ops_tests.blood`) | ❌ Wave 0 |
| EAGER-22 | `take_while`/`skip_while` order, call-count short-circuit, empty/all/none | Unit | `blood test` (`src/more_ops_tests.blood`) | ❌ Wave 0 |
| EAGER-23 | `chunk` sizes 2/1/MAX/0, empty, partial last chunk | Unit | `blood test` (`src/more_ops_tests.blood`) | ❌ Wave 0 |
| EAGER-25 | `contains` true/false/empty/needle reuse; `sequence_equal` equal/order/length/empty | Unit | `blood test` (`src/access_tests.blood`) | ❌ Wave 0 |
| EAGER-27 | `single` one/empty(`std.NotFound`)/multi(`MultipleMatches`); `single_opt` 0/1/multi | Unit | `blood test` (`src/access_tests.blood`) | ❌ Wave 0 |
| EAGER-28 | `element_at` 0/2/out-of-range/`u64.MAX`/empty; `element_at_opt` Some/None | Unit | `blood test` (`src/access_tests.blood`) | ❌ Wave 0 |
| EAGER-30 | `Num` all 10 impls; `sum` empty/overflow (`u8`/`u64`/`i8` MAX/MIN)/float NaN/Inf; `average` f64/empty NotFound/NaN/Inf/all types | Unit | `blood test` (`src/num_tests.blood`) | ❌ Wave 0 |
| EAGER-32 | `range` count semantics/zero/MAX edges/overflow; `repeat` Clone/zero/str; `empty` | Unit | `blood test` (`src/generate_tests.blood`) | ❌ Wave 0 |
| EAGER-34 | `select`/`where`/`aggregate`/`each` fallible closures propagate via `?` (success+failure, short-circuit); infallible calls unchanged (Phase 1 tests); `collect_result` Ok/Err short-circuit/empty/non-Copy | Unit | `blood test` (`src/fallible_tests.blood` + existing Phase 1 tests) | ❌ Wave 0 |
| EAGER-35 | `where_slice_copy`/`where_slice_clone`/`select_slice`/`count_where_slice` non-consuming, `CountExt` on Vec/`[T]` (count_where/any_where/all_where/position, short-circuit, empty, typed literals) | Unit | `blood test` (`src/slice_tests.blood`) | ❌ Wave 0 |
| PKG-02/D-14 | Gates: check/test dev+release/lint 0/docs updates/`blood pkg lock --offline` 9 deps | Gate/static | `blood check && blood test && blood test --release && blood lint && blood pkg lock --offline`; doc greps for new names in `docs/contract.md`/`docs/operators.md` | ❌ Wave 0 (doc updates) |

> Note: `blood test -k <name>` exits 2 on zero matches; gates use unfiltered `blood test`. Test titles must be unique across all `*_tests.blood` in the package (global namespace).

### Sampling Rate

- **Per task commit:** `blood check && blood test`; run `blood lint` after source/test edits (`blood lint` is fast and catches `unmarked_copy`/`manual_for_else`).
- **Per wave merge:** `blood check && blood test && blood lint`; run `blood test --release` at wave end (probe: dev + release both 103/103).
- **Phase gate:** `blood check && blood test && blood test --release && blood lint && blood pkg lock --offline`; docs updated (`docs/contract.md`, `docs/operators.md`, README); `git status` clean after commit. Full suite green before `/gsd-verify-work`.

### Wave 0 Gaps

- [ ] `src/order_tests.blood` — EAGER-07/08: stable ties, `then_by`/`then_by_descending`, triple chain, NaN order/ties, `str`/tuple keys, empty/single, delegated terminals + operators, `to_map` delegated fallible.
- [ ] `src/group_join_tests.blood` — EAGER-10/12/13: `group_by` key/element order, empty; `join` order/cartesian/empty/`Option` keys; `group_join` empty Vec; duplicate-key fixtures (`@derive(Copy, Eq, Show)`).
- [ ] `src/set_ops_tests.blood` — EAGER-17..20: `distinct*`, `union*`, `intersect*`, `except*`, empty cases, NaN distinct limitation, `*_by` keyed rows.
- [ ] `src/more_ops_tests.blood` — EAGER-06/09/14/15/16/22/23: `select_many`, `reverse`, `zip`, `default_if_empty`, `concat`/`append`/`prepend`, `take_while`/`skip_while` call counts, `chunk` 0/1/2/MAX/empty, non-Copy `str`.
- [ ] `src/access_tests.blood` — EAGER-25/27/28: `contains`, `sequence_equal`, `single`/`single_opt` (incl. `catch` sentinel arms for `Error`), `element_at*` (MAX/empty).
- [ ] `src/num_tests.blood` — EAGER-30: `Num` trait direct calls, all 10 types `sum`/`average`, overflows (`u8`/`u64`/`i8` MAX/MIN), float NaN/Inf, empty `sum` 0/`average` NotFound.
- [ ] `src/generate_tests.blood` — EAGER-32: `range` count/MAX/overflow/zero, `repeat` Clone/zero/`str`, `empty`.
- [ ] `src/fallible_tests.blood` — EAGER-34: helper `fails { MyErr }` propagation for `select`/`where`/`aggregate`/`each`, short-circuit call counts, infallible calls (no `?`), `try`/`try {}` block, `collect_result` Ok/Err/empty/`str`.
- [ ] `src/slice_tests.blood` — EAGER-35: free slice fns + `CountExt` on `Vec`/`[T]`/array; non-consuming source intact; literal typing (`2u64`); capture.
- [ ] Fixtures: `@derive(Copy, Eq, Show)` structs with unique names across files (avoid `duplicate_definition`/`unmarked_copy`); helper assertions `needs { std.test.Asserts }`.
- [ ] `docs/contract.md` / `docs/operators.md` / `README.md` updates (D-14): new operators/terminals/C# mapping rows, omissions, empty/ties/NaN/overflow/fallible/slice semantics, `Ordered` delegation, `Num`, `Error.MultipleMatches`.
- [ ] Framework install: **none** — Blood 0.0.23 + Clang 21.1.8 installed; no Node/Python/Rust; no new deps.

## Security Domain

> `security_enforcement: true`, `security_asvs_level: 1`, `security_block_on: high` (`.planning/config.json:52-54`). Phase 2 stays a pure in-memory library with no auth/session/network/FS/crypto; security focus is arithmetic safety, bounds safety, hash-table DoS caveat, error surfacing, and unchanged supply chain.

### Applicable ASVS Categories

| ASVS Category | Applies | Standard Control |
|---------------|---------|------------------|
| V1 Architecture / Secure Design | Yes | No new deps/ffi/unsafe/`main`; manifest/lock unchanged; all operators pure `Seq`/`Vec`/`Map`/`Set`; no hidden services. |
| V2 Authentication | No | No identity/auth surface. |
| V3 Session Management | No | No session/state persistence; value semantics only. |
| V4 Access Control | No (application) | No app authorization; capabilities unchanged (consumer `Dep` `.Clock` only via existing `sql`). |
| V5 Validation & Encoding | Yes (bounded) | `element_at`/`element_at_opt` replace indexing (no `bounds_check` trap on user `u64`); `chunk(0)` guarded; `range` checked bounds (`std.Overflow`); `sum` checked_add; `average` bounded conversion; no string parsing/deserialization added. `Map`/`Set` lookup with NaN documented. |
| V6 Cryptography | No | No crypto/random/TLS code; `sql.pg`/`tls` remain test-only. |
| V7 Error Handling & Logging | Yes | Typed failure rows only (`std.NotFound`, `std.Overflow`, `linq.Error.MultipleMatches`); no panics on empty/out-of-range/`chunk(0)`; `single`/`single_opt` explicit; `collect_result` returns `Result`; no `dbg`/logging in library. |
| V8 Data Protection | No (in-memory) | No storage/transmission; elements owned/moved; error variants carry no payload (`MultipleMatches` unit). |
| V9 Communications | No | No network; `.Net` remains manifest ceiling only (test deps). |
| V10 Malicious Code | No | No macros/FFI/dynamic code; fixed std + locked first-party deps. |
| V14 Configuration | Yes | `package.blood`/`package.lock`/`blood-lint.json` unchanged; verify `blood pkg lock --offline` 9 verified deps; no secrets/env in library. |

### Known Threat Patterns for the Phase 2 Stack

| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Integer overflow in `sum` / `range` / `Num.add`/`div` | Tampering / DoS | `sum` uses `checked_add` → typed `std.Overflow`; `range` checks `start.checked_add(count - 1)` and fails `std.Overflow`; floats documented (Infinity/NaN, no overflow failure); `div` traps documented; no `@overflow(wrap)` in library. |
| Out-of-bounds indexing / panics via `element_at`, `chunk(0)` | DoS / Tampering | `element_at` loops with `u64` equality (no `v[i]`), fails `std.NotFound`; `element_at_opt` never traps; `chunk(0)` early-returns empty `Seq`; `zip` stops at shorter; no user index arithmetic. |
| HashDoS / untrusted keys in `group_by`, joins, set ops | DoS | Inherited unseeded `std.Map`/`Set`; documented limitation in `docs/contract.md`; no runtime guards; future untrusted-key path uses `std.SecureMap` (needs `.Random`) or sort-based grouping — Phase 2 has no network/untrusted boundary. |
| NaN-key inconsistency (`NaN != NaN`) in hash-based ops | Tampering / correctness | Documented limitation (D-12): repeated NaN keys insert separately, lookups miss; no runtime guard; `distinct`/`group_by`/`join` inherit; verified test asserts `distinct([NaN,NaN,1.0]).len() == 3`. |
| Cartesian blow-up / memory amplification (`join`, `group_join`, `chunk` large size, `repeat`/`range` huge count) | DoS | Output is inherently caller-sized; no hidden caps (D-12 policy); document caller responsibility; chunk/clone behavior bounded by input; `repeat`/`range` count from caller. |
| Error swallowing / lost failures | Repudiation | `fails` rows checked; tests use `?`/`try`/`catch`; `catch` must be exhaustive over enum error variants; `collect_result` propagates first `Err`; no catch-all `_ => ()`; `single` distinguishes `std.NotFound` vs `linq.Error.MultipleMatches`. |
| Clone/allocation surprises in joins/set ops | Performance / resource | Set ops zero-clone via `Map` + `into_entries`; `group_by` `push_entry` zero-copy; `join`/`group_join` clone only buckets/outer as documented (`T: Clone`/`I: Clone` bounds visible); no `Vec.filter`/`Map.get` hidden clones in new code. |
| Documentation says C# behavior that differs (NaN order, `Option` keys in SQL, `Average` overflow) | Tampering of expectations | Document verified differences in `docs/contract.md` + C# mapping notes (qualified keys, NaN ordering under `std.Ord`, average `f64` accumulation, `DefaultIfEmpty` explicit fallback only). |

## Sources

### Primary (HIGH confidence)

- **Installed Blood 0.0.23 toolchain** — `/home/dzmitry/.blood/bin/blood` (`blood 0.0.23 (#304e45c1, store vintage #ce5d0f30)`), Clang `21.1.8`, `git 2.53.0`; local skill `/home/dzmitry/.blood/toolchains/v0.0.23/share/skill/{SKILL.md, std.sig, references/language.md, references/traps.md, references/errors.md}`:
  - `std.sig:2812-2824` quoted `std.Overflow {}`, `std.NotFound {}`, `trait std.Eq`, `trait std.Ord` (`cmp`, `unordered`), `trait std.Hash`, `trait std.Default` (`default() -> Self from {}`).
  - `std.sig:2255-2264`, `2279`, `2369`, `2386-2399` quoted Map/Set APIs (`get_cloned`, `get_view`, `contains`, `push_entry`, `into_entries`, `Set.insert`, `Set.contains`, `Map.insert`).
  - `std.sig:4876-4878`, `4943-4945`, `6987`, `6960-6961`, `6984`, `6993` quoted `sort_by`, `sort_by_key`, `Vec.pop`, `try_pop`, `reverse`, `Vec.sort_by`.
  - `std.sig:2921-2944`, `3035`, `3110`, `3168` quoted `checked_add`, `to_f64`, `impl<T: std.Eq> std.Eq for Option<T>`; `std.sig:1791-1794` `std.Reverse<T>`; `std.sig:2365` `Map.for_each` implicit `E`.
  - `references/language.md` and `references/traps.md` and `references/errors.md` read this session (closures, `from {}`/`fails E` typing, implicit failure, `blanket_impl` note for `Vec<T>`, `unmarked_copy`, `manual_for_else`, `let` mutability, `for`/`break` rules, error codes).
  - `blood show --docs std.Vec.sort_by`, `std.sort.sort_by_key`, `std.Vec.sort_by_key`, `std.Ord`, `std.Ord.cmp`, `std.Ord.unordered`, `std.Map.push_entry`, `std.Set.insert`, `std.sync.Shared.with_mutex` (quoted semantics: stable sort, insertion order, unordered NaN, `E` forwarding).
- **Complete Phase-2 probe `/tmp/opencode/linq2probe`** (created this session; copy of repo `src/` + new files): `blood check` ok; `blood test` **103/103** dev and `--release`; `blood lint` `ok: 0 lint findings` (`{"lexicon": true, "allow": []}`). Files: `order_probe.blood`/`order_probe_tests.blood`/`order_more_tests.blood`, `num_probe.blood`/`num_probe_tests.blood`, `group_join_probe.blood`/`group_join_probe_tests.blood`, `more_ops_probe.blood`/`more_ops_probe_tests.blood`, `fallible_probe.blood`/`fallible_probe_tests.blood`, `call_patterns_probe.blood`, `slice_probe.blood`/`slice_probe_tests.blood`, `misc_probe.blood`/`misc_probe_tests.blood`, `try_pop_probe.blood`, `map_option_probe.blood`; plus modified `lib.blood` (`Error.MultipleMatches`; `where`/`select`/`aggregate`/`each` implicit `fails E` — all 34 Phase 1 tests + new pass).
- **Secondary probe `/tmp/opencode/p2probe`** (fresh `blood new --lib`): verified `blood new`, `sort_by_key` signature `from { key }`, `f64` `Ord.cmp` behavior (`NaN` vs `1.0`, `NaN` vs `NaN`), `Option` keys in `Map`, trace of git/session env.
- **Repo artifacts (read this session):** `.planning/phases/02-eager-operator-breadth-native-sources/02-CONTEXT.md` (decisions copied verbatim), `.planning/REQUIREMENTS.md`, `.planning/ROADMAP.md`, `.planning/STATE.md`, `.planning/PROJECT.md`, `.planning/config.json`, `.planning/phases/01-foundation-semantics-contract-eager-core/{01-RESEARCH.md,01-PATTERNS.md,01-CONTEXT.md}`, `AGENTS.md`, `package.blood:1-22`, `blood-lint.json:1`, `README.md:1-62`, `docs/contract.md:1-179`, `docs/operators.md:1-104`, `src/lib.blood:1-482`, `src/*_tests.blood`; baseline repo `blood check` ok, `blood test` 34/34, `blood pkg lock --offline` 9 verified deps (git clean at `e6af012`).
- **In-repo quotes used:** `src/lib.blood:6-9` (`pub enum Error { DuplicateKey }`), `src/lib.blood:12-14` (`pub struct Seq<T> { priv items: Vec<T> }`), `src/lib.blood:118-135` (`where`/`select`/`filter_map` current signatures), `src/lib.blood:466-474` (`to_lookup` implementation), `package.blood:6-8` (`toolchain: "0.0.23"`, `caps: [...]`), `blood-lint.json:1` (`{"lexicon": true, "allow": []}`), `docs/operators.md:38-42` (scope note deferring Phase 2 families).

### Secondary (MEDIUM confidence)

- `.planning/research/{ARCHITECTURE,FEATURES,PITFALLS,SUMMARY,STACK}.md` — reused as starting context; Phase 2-relevant claims re-verified: Pattern 2 (slice ops) and Pattern 9 (`CountExt`) reproduced; their "`from { xs, f }` required" claim did not reproduce (noted in State of the Art); "no numeric traits" superseded by D-08 (`linq.Num` feasible with non-generic trait methods); PITFALLS on extension-trait limit/naming collisions confirmed in refined scalar-only form.
- C# System.Linq semantics from CONTEXT decisions/requirements (Average, GroupBy insertion order, Join null==null vs SQL NULL, Enumerable.Range count/overflow, NaN comparer) — not re-looked-up on the web; documented as project contract (differences noted where Blood `std.Ord`/`f64` accumulation differ).

### Tertiary (LOW confidence)

- None material: every behavioral claim about Blood/std/Phase 2 API was probe-verified on the installed 0.0.23 toolchain; the only `[ASSUMED]` items are the explicit API-shape choices in the Assumptions Log (all alternatives probed).

## Metadata

**Confidence breakdown:**
- Standard Stack: **HIGH** — toolchain/std signatures quoted from local `std.sig`/`blood show`; no new deps; manifest/lock verified unchanged; probe check/test/lint clean dev+release.
- Architecture: **HIGH** — all recommended signatures/bodies compiled and exercised in `/tmp/opencode/linq2probe` (103 tests); ordered-builder group-id mechanism, `Num` trait, joins/group_by, set ops, fallible implicit-`E`, slice layer verified; alternative ownership shapes probed for comparison.
- Pitfalls: **HIGH** — each listed pitfall was either directly reproduced in the probe (`cannot_mutate_immutable_borrow`, `view_escapes`, `unsupported trait_call`, `untyped_literal`, `unhandled_failure`, `non_exhaustive_match`, `type_argument`, `moved_read_param`, `unmarked_copy`) or observed in `std`/language docs.

**Research date:** 2026-12-26
**Valid until:** 2027-01-25 for the pinned Blood 0.0.23 toolchain (pre-alpha compiler; re-verify `std.sig` and rerun probe on any toolchain bump).
