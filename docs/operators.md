# linq operator vocabulary and C# mapping (Blood 0.0.23)

This document freezes the Phase 2 eager operator vocabulary (`Seq<T>`) and the Phase 3
Form L lazy `linq.iter` vocabulary, plus the C# System.Linq mapping table, for the
`linq` package on Blood 0.0.23. The lazy surface is part of the shipped surface while
the query DSL (`linq.query`) and SQL (`linq.sql`) remain later roadmap phases.
Semantic details — ownership, empty sequences, ties/ordering/NaN, errors, numeric
policy, untrusted keys, borrowed-slice helpers and the lazy one-shot/buffering rules —
live in the semantic contract at [docs/contract.md](contract.md); the rules below
reference it.

## Canonical vocabulary (Phase 2 eager surface)

The following names are frozen for the eager surface. There is one canonical
`snake_case` operator per operation; nothing in this list has an alias.

### Constructors (8)

Free functions `linq.from_*` plus the matching `Seq.from_*` associated functions:

| Constructor | Source |
|---|---|
| `from_vec` | `move Vec<T>` |
| `from_slice` | `[T]` (borrows the slice, clones elements) |
| `from_map` | `move Map<K, V>` (yields `(K, V)` pairs) |
| `from_set` | `move Set<T>` |
| `from_option` | `move Option<T>` |
| `from_str` | `str` (Unicode scalars as `std.text.Char`) |
| `from_range` | `move std.Range` (half-open) |
| `from_range_inclusive` | `move std.InclusiveRange` |

### Pipeline operators

Returning `Seq<T>` (26): `where`, `filter_map`, `select`, `index`, `take`, `skip`,
`select_many`, `reverse`, `take_while`, `skip_while`, `chunk`, `zip`, `concat`,
`append`, `prepend`, `default_if_empty`, `distinct`, `distinct_by`, `union`,
`union_by`, `intersect`, `intersect_by`, `except`, `except_by`, `join`, `group_join`.

Ordering operators returning `Ordered<T>` (2): `order_by`, `order_by_descending`.

Grouping operator returning `Map<K, Vec<T>>` (1): `group_by`.

### Ordered builder (`Ordered<T>`)

- `Seq.order_by` / `Seq.order_by_descending` perform a stable key sort and return
  `Ordered<T>`, a wrapper around the sorted sequence plus tie-group metadata.
- `Ordered.then_by` / `Ordered.then_by_descending` refine ties only, stably.
- Every `Seq` pipeline operator and terminal is delegated on `Ordered<T>`:
  non-ordering pipeline operators return a plain `Seq` and drop the tie-group
  metadata; `order_by` / `order_by_descending` on `Ordered` produce a fresh ordering;
  failing delegations keep the same failure rows. See
  [docs/contract.md](contract.md) for the tie/NaN rules.

### Terminals (32)

`any`, `any_where`, `all_where`, `count`, `count_where`, `first`, `first_opt`,
`first_or_default`, `last`, `last_opt`, `find`, `find_map`, `position`, `min`, `max`,
`min_by`, `max_by`, `aggregate`, `to_vec`, `to_map`, `to_set`, `to_lookup`, `each`,
`contains`, `sequence_equal`, `single`, `single_opt`, `element_at`, `element_at_opt`,
`sum`, `average`, `collect_result`

### Free generators (3)

| Generator | Signature | Notes |
|---|---|---|
| `range` | `linq.range(start: u64, count: u64) -> Seq<u64> fails { std.Overflow }` | C# `Enumerable.Range` count semantics (`start, start+1, …, start+count-1`); `count == 0` is empty; overflow of `start + count - 1` fails `std.Overflow` |
| `repeat` | `linq.repeat<T: std.Clone>(value: T, count: u64) -> Seq<T>` | clones the value `count` times; `count == 0` is empty |
| `empty` | `linq.empty<T>() -> Seq<T>` | no bounds; an empty `Seq<T>` |

### Numeric trait `linq.Num`

`linq.Num` exposes `zero() -> Self from {}`, `add(a, b) -> Self`,
`checked_add(a, b) -> Self fails { std.Overflow }`, `div(a, b) -> Self` and
`to_f64(x: Self) -> f64`, implemented for `u8`, `u16`, `u32`, `u64`, `i8`, `i16`, `i32`,
`i64`, `f32` and `f64`. `sum` folds with `checked_add` (empty -> `zero()`, integer
overflow -> `std.Overflow`, floats IEEE `NaN`/`Infinity`); `average` accumulates
`to_f64` in `f64` and returns `f64` (empty -> `std.NotFound`, values above `2^53` lose
precision, integer `sum` overflow is not inherited). `Num.add` is plain `+` and is never
called by `sum`/`average` (which use `checked_add`); integer overflow traps
`integer_overflow` per Blood checked arithmetic (not a typed failure; use `checked_add`
for `std.Overflow`), while floats follow IEEE 754 (`NaN`/`Infinity` propagate). `Num.div`
is plain `/` and is never called by `sum`/`average`; integer divide-by-zero and
`MIN / -1` trap per Blood arithmetic; floats follow IEEE `inf`/`NaN`.

### Fallible callbacks

`where`, `select`, `aggregate` and `each` take fallible callbacks (`fails E`) under the
same canonical names: `E` is implicit (only in the callback type and the return row,
never in `<...>`), the first failure propagates via `?` and stops the traversal, and
infallible callbacks still unify with no failure row (no `?`, no `fails`). There are no
try-suffixed aliases. `collect_result<T, E>(Seq<Result<T, E>>) -> Result<Vec<T>, E>`
short-circuits on the first `.Err`.

### Borrowed-slice layer

Free functions over `[T]`: `where_slice_copy` (`T: std.Copy`), `where_slice_clone`
(`T: std.Clone`), `select_slice` (`T -> U from { xs, f }`, owned results only) and
`count_where_slice` (`-> u64`). The scalar-only `CountExt<T>` trait (`count_where ->
u64`, `any_where -> bool`, `all_where -> bool`, `position -> Option<u64>`) is
implemented for `Vec<T>` and `[T]`. The layer is non-consuming; arrays auto-borrow for
the free functions but need a `[T]` coercion for trait methods; closures passed to
trait methods need typed literals, and non-`Copy` method-call predicates need an
annotated parameter (e.g. `{ w: str => w.len() > 1u64 }`) or a typed local; no `std`
inherent names are reused.

> **Scope note.** The Phase 2 eager surface is complete: ordering (`order_by`/`then_by`
> and the `Ordered<T>` builder), grouping (`group_by`, `to_lookup`), joins (`join`,
> `group_join`), set operations (`distinct*`/`union*`/`intersect*`/`except*`),
> partitioning and combining operators, generation (`range`/`repeat`/`empty`),
> `linq.Num`/`sum`/`average`, fallible callbacks with `collect_result`, and the
> borrowed `[T]` helpers with `CountExt<T>` are part of the Phase 2 eager surface. The
> Form L lazy (`linq.iter`) surface is documented below and is part of the shipped
> surface; the query DSL (`linq.query`) and SQL (`linq.sql`) forms remain later roadmap
> phases.

## Form L lazy vocabulary (linq.iter)

The Form L lazy surface shares the frozen `snake_case` naming contract and mirrors the
eager operator set where both forms exist. Every chain method consumes `move self` and
returns a new `Lazy`; pipelines are one-shot cursors (see
[docs/contract.md](contract.md#lazy-pipelines-form-l)).

### Entry and cursor

- `linq.iter.from<I: std.Iter<T>, T>(move it: I) -> Lazy<I, T>` — wraps any
  `std.Iter<T>` (`Range`, `InclusiveRange`, a custom `I`, or another `Lazy`); the
  resulting `Lazy<I, T>` implements `std.Iter<T>`, so `for x in lazy` and
  `Vec.extend(move lazy)` work. Deferred and zero-allocation (C# `AsEnumerable` closest
  analogue; no `IEnumerable` hierarchy).

### Sources and converters

| Converter | Bounds | Ownership / order (streaming, no intermediate buffer) |
|---|---|---|
| `from_vec` | `T: std.Storable` | moves `Vec<T>`, reverses in place, no clone; encounter order |
| `from_slice` | `T: std.Clone + std.Storable` | clones elements; source slice stays readable; slice order |
| `from_map` | `K: std.Storable`, `V: std.Storable` | consumes `Map<K, V>` via `into_entries()`; `(K, V)` in insertion order |
| `from_set` | `T: std.Clone + std.Storable` | consumes `Set<T>`, clones via `Set.items()`; Set order |
| `from_option` | `T: std.Storable` | moves `Option<T>`; 0 or 1 element |
| `from_str` | none | owns copied `std.text.Char` scalars via `s.chars()`; `str` stays usable; scalar order |
| `from_chars` | none | owns a concrete copy of `std.text.Chars`; scalar order |
| `from_char_indices` | none | owns copied `(u64, std.text.Char)` `(byte_offset, char)` pairs |

`Chars`/`CharIndices` hold `view str` in Blood 0.0.23: a direct
`linq.iter.from(s.chars())` is concrete `for`/`Vec.extend` only, and generic terminals
need `from_str`/`from_chars`/`from_char_indices` (see [docs/contract.md](contract.md)).

### Streaming adapters (deferred, zero-allocation)

Deferred state machines with O(1) stack state and no heap allocation (proven by
`@budget(max_heap_allocs: 0)` private wrappers in `src/lazy_budget_tests.blood`):

- Base: `where`, `select`, `filter_map`, `select_many`, `take`, `skip`, `take_while`,
  `skip_while`, `chain`, `zip`, `index`, `fuse`.
- Policy forms (`_with`): `where_with`, `select_with`, `filter_map_with`,
  `take_while_with`, `skip_while_with`.

Bounds and callbacks: `where`/`take_while`/`skip_while` take `fn(T) -> bool`
(read-borrow); `select` takes `fn(move T) -> U`; `filter_map` takes
`fn(move T) -> Option<U>`; `select_many` takes `fn(move T) -> J` with `J: std.Iter<U>`
(flatten `Vec` rows via `linq.iter.from_vec`); `chain` concatenates (`C# Concat`; no
`concat` alias); `zip` stops at the shorter side; `index` yields `(u64, T)`; `fuse`
makes `.None` sticky; `take`/`skip` use guarded `u64` countdowns (never decremented at
zero, safe at `std.u64.MAX`). No streaming adapter declares `fails`/`needs` and none
adds a clone bound.

### Buffering adapters (explicit allocation)

These allocate and are **not** zero-allocation. Full-buffer adapters (`distinct`,
`reverse`, `order_by*`, `group_by*`, `distinct_by*`) require finite sources; `chunk` with
`size > 0` holds at most one chunk buffer (memory bounded by chunk size) and streams
incrementally even over an infinite source.

- Deferred (drains on first `next`): `chunk` (`Vec<T>` chunks, `T: std.Storable`;
  `chunk(0)` empty without pulling; trailing partial chunk kept), `distinct`
  (first-occurrence order, `T: std.Eq + std.Hash + std.Storable`, no `Clone`), `reverse`
  (full buffer, `T: std.Storable`).
- Eager buffering at call time (drains immediately and returns
  `Lazy<VecIter<...>, ...>`): `order_by` / `order_by_with` (`T: std.Storable`,
  `K: std.Ord`; stable ascending via `std.Ord.cmp`, `NaN` last ascending; no lazy
  descending/`then_by`), `group_by` / `group_by_with` (`T: std.Storable`,
  `K: std.Eq + std.Hash + std.Storable`; yields `(K, Vec<T>)` items with
  first-appearance keys and encounter-order buckets), `distinct_by` /
  `distinct_by_with` (`T: std.Storable`, `K: std.Eq + std.Hash`; first occurrence per
  key).

Buffering cost is measured with `std.perf.heap_allocs()`; buffering adapters are not
covered by `@budget(max_heap_allocs: 0)`.

### Terminals

- Folding and materializing: `aggregate` (canonical left fold; no `fold`/`reduce`
  aliases; `fails E` callbacks propagate via `?`), `count`, `count_where`, `each`
  (`(move T) -> () fails E`), `to_vec`, `to_map` (`key: T -> K` borrows first, duplicate
  `linq.Error.DuplicateKey` before the value selector), `to_set`, `any`, `any_where`,
  `all_where`.
- Search and extremes: `find`, `find_map`, `position`, `min`, `max`, `min_by`,
  `max_by`, `sum` (`linq.Num.checked_add`, `std.Overflow`), `average` (`f64`,
  `std.NotFound` on empty).
- Access: `first`, `first_opt`, `first_or_default` (`T: std.Default`), `last`,
  `last_opt`, `element_at`, `element_at_opt` (0-based `u64`; equality-counter scan).

Inline closures, including capturing ones, are accepted in terminals because they
execute immediately. Terminals follow the Phase 1/2 empty/ties/NaN/overflow/error
semantics in [docs/contract.md](contract.md). Not part of Form L v1: `single`,
`single_opt`, `contains`, `sequence_equal`, `to_lookup`.

### Result-item core

- `collect_result` — terminal consuming `Lazy<I, Result<T, E>>` and returning
  `Result<Vec<T>, E>`; short-circuits at the first `.Err` via `?`; empty -> `.Ok` of an
  empty `Vec`; no `T: Clone`.
- `ok_values` / `err_values` — streaming zero-allocation adapters yielding only `.Ok`
  payloads / only `.Err` values and dropping the other.
- `filter_map({ move r => r.ok() })` — documented ok-projection recipe. Lazy stored
  callbacks remain infallible; errors travel as `Result` items.

### Policy traits

Root `namespace linq` traits used by the `_with` adapters:

| Trait | Method | Used by |
|---|---|---|
| `linq.Pred<T>` | `fn check(p: Self, x: T) -> bool from {}` | `where_with`, `take_while_with`, `skip_while_with` |
| `linq.MapFn<T, U>` | `fn apply(m: Self, x: T) -> U from {}` | `select_with`; key selector for `order_by_with`, `group_by_with`, `distinct_by_with` |
| `linq.FilterMapper<T, U>` | `fn apply(m: Self, x: T) -> Option<U> from {}` | `filter_map_with` |

Policy methods read-borrow immutable state and promise owned results (`from {}`);
policy state is immutable (aggregation belongs in terminal inline closures) and is
moved into the adapter once, read-borrowed per item, with no `Copy` bound.

```blood
@derive(Copy, Show)
struct Gt {
    n: u64
}
impl linq.Pred<u64> for Gt {
    fn check(p: Gt, x: u64) -> bool {
        x > p.n
    }
}

@derive(Copy, Show)
struct AddN {
    n: u64
}
impl linq.MapFn<u64, u64> for AddN {
    fn apply(m: AddN, x: u64) -> u64 {
        x + m.n
    }
}

@derive(Copy, Show)
struct HalfEven {
    add: u64
}
impl linq.FilterMapper<u64, u64> for HalfEven {
    fn apply(m: HalfEven, x: u64) -> Option<u64> {
        if x % 2 == 0 {
            .Some(x / 2 + m.add)
        } else {
            .None
        }
    }
}

let out = linq.iter.from(0..10)
    .where_with(Gt { n: 5 })
    .select_with(AddN { n: 100 })
    .filter_map_with(HalfEven { add: 1 })
    .to_vec() // [54, 55]
```

### Form L naming rules

- `_with` marks the policy form of a base operator (`where` -> `where_with`, ...). It
  is not a new operator: Blood has no overloads and `fn` pointers cannot implement
  traits, so the policy form needs a distinct name.
- `_where` stays the suffix for predicate terminals: `any_where`, `all_where`,
  `count_where`.
- `chain` is the canonical lazy concatenation and there is no `concat` alias (eager
  `concat` stays).
- No aliases: no `fold`/`reduce`, `map`, `filter`, `all()` or `first_or` aliases exist.
- Lazy `single`/`single_opt`, `contains`, `sequence_equal`, `to_lookup`, `then_by`,
  `then_by_descending` and `order_by_descending` are not part of the Form L surface;
  multi-key ordering uses a tuple/struct key selector such as `{ p => (p.0, p.1) }`
  with `order_by`/`order_by_with`.
- `select_many` takes `fn(move T) -> J` with `J: std.Iter<U>`; flatten `Vec` rows via
  `linq.iter.from_vec` (there is no `Vec`-specific callback overload).
- `order_by_with` exists in Form L as the `linq.MapFn<T, K>` policy form of `order_by`
  (not a comparator overload; the eager comparator overload remains omitted per
  CONV-01).

## Naming rules

- One canonical `snake_case` operator per operation ported from System.Linq (PKG-03).
- Predicate variants take the `_where` suffix: `any` / `any_where`, `count` /
  `count_where`, and `all_where` (D-15). The same suffix applies to future predicate
  variants.
- Key-selected set variants take the `_by` suffix: `distinct_by`, `union_by`,
  `intersect_by`, `except_by` (read-borrow key selector `T -> K`; no comparator
  objects).
- Free `[T]` helpers take the `_slice` suffix (`where_slice_copy`, `where_slice_clone`,
  `select_slice`, `count_where_slice`); the scalar extension trait is `CountExt<T>`
  with `count_where`, `any_where`, `all_where` and `position`.
- Option-returning terminals follow the `_opt` convention (`single_opt`,
  `element_at_opt`, `first_opt`, `last_opt`), distinct from `first_or_default`
  (`T: std.Default`).
- `filter_map` is the only documented addition to System.Linq (PKG-03).
- No aliases: no `filter`, `map`, `fold` / `reduce`, `all()`, `first_or`, `map_ref`,
  `from(...)`, or `*_cloned` variants.
- No eager `chain` alias: `chain` is reserved for the lazy `std.Iter` form (Phase 3);
  eager concatenation is `concat`.
- No eager `order_by_with` comparator overload in v1 (deferred to CONV-01); eager
  ordering takes key selectors only. (Form L has `order_by_with` as the
  `linq.MapFn<T, K>` policy key-selector form, above.)
- No try-suffixed fallible aliases (`select_try`, `where_try`, ...): fallibility is the
  implicit `fails E` on the canonical operators.
- `default_if_empty(fallback)` requires the explicit fallback value; the no-argument
  `DefaultIfEmpty()` form is omitted.
- `to_lookup` remains `Map<K, Vec<V>>` (keys in first-appearance order, duplicate
  values appended in encounter order).
- `all()` without a predicate is intentionally absent — for an arbitrary `T` it has no
  meaningful generic semantics; use `any()` / `any_where(pred)` and `all_where(pred)`
  (D-16).
- `first_or_default` is the explicit `T: std.Default` opt-in for an empty sequence, and
  no `last_or_default` exists (D-09).
- There is no single `from(...)` entry: the `from_*` constructor family is the entry
  (D-01).
- `to_map` and `to_lookup` take a borrowing key selector (`T -> K`) and a moving value
  selector (`(move T) -> V`); see the D-14 refinement in
  [docs/contract.md](contract.md#callback-ownership).

## C# System.Linq mapping

The table covers the Phase 1 and Phase 2 eager surface; the Form L lazy rows follow in
[Form L mapping](#form-l-mapping). Phase 7 (QUAL-01) extends the table with the
query-DSL and SQL forms and reviews it in full. The `Notes` column records differences
from System.Linq; semantics are frozen in [docs/contract.md](contract.md).

| C# System.Linq | linq (Blood 0.0.23) | Notes |
|---|---|---|
| `Where` | `where` | predicate `T -> bool` (read-borrow); order preserved; accepts fallible callbacks (`fails E`, propagate via `?`) |
| `Select` | `select` | `(move T) -> U` (consumes); zero-clone; accepts fallible callbacks (`fails E`, propagate via `?`) |
| `SelectMany` | `select_many` | callback `(move T) -> Vec<U>`; flattens in order; the eager form does not accept a generic iterator |
| `Take` / `Skip` | `take` / `skip` | `u64` counts; never subtract, safe at `std.u64.MAX` |
| `TakeWhile` / `SkipWhile` | `take_while` / `skip_while` | read-borrow predicate; short-circuit after the first `false`; order preserved |
| `Chunk` | `chunk` | returns `Seq<Vec<T>>`; `chunk(0)` returns an empty `Seq`; trailing partial chunk kept |
| `Zip` | `zip` | yields `(T, U)` pairs; stops at the shorter side |
| `DefaultIfEmpty` | `default_if_empty(fallback)` | explicit fallback required; empty -> `[fallback]`; no-argument `DefaultIfEmpty()` omitted |
| `Concat` | `concat` | consumes both sequences; order preserved; `chain` is lazy-only |
| `Append` / `Prepend` | `append` / `prepend` | consume the value; no `Clone` bound; order preserved |
| `Reverse` | `reverse` | reverses in place; returns `Seq<T>` |
| `OrderBy` / `OrderByDescending` | `order_by` / `order_by_descending` | stable; returns `Ordered<T>`; NaN last ascending / first descending per `std.Ord.cmp` (differs from C# `Comparer<double>.Default`, where NaN is smallest); no comparator overload |
| `ThenBy` / `ThenByDescending` | `then_by` / `then_by_descending` | refine ties only, stably; `Ordered<T>` methods |
| `GroupBy` | `group_by` | returns `Map<K, Vec<T>>`; keys in first-appearance order, buckets in encounter order; key selector read-borrows; `K: std.Eq + std.Hash`; no `T: Clone` |
| `Join` | `join` | inner join; outer order then inner match order; duplicate keys yield cartesian matches; `T: Clone + I: Clone`; keys compare with `std.Eq` (`None == None` in memory only — SQL `NULL` differs) |
| `GroupJoin` | `group_join` | one result per outer in outer order with owned `Vec<I>` in inner order (empty when unmatched); only `I: Clone` |
| `Distinct` / `DistinctBy` | `distinct` / `distinct_by` | first-occurrence order without duplicates; `T: std.Eq + std.Hash` (or `K: std.Eq + std.Hash`); no `T: Clone`; NaN hash limitation inherited |
| `Union` / `UnionBy` | `union` / `union_by` | first sequence then unseen from the second; first-occurrence order; no `Clone` |
| `Intersect` / `IntersectBy` | `intersect` / `intersect_by` | first-occurrence order of the first sequence; no `Clone` |
| `Except` / `ExceptBy` | `except` / `except_by` | first-occurrence order of the first sequence; no `Clone` |
| `Contains` | `contains` | `T: std.Eq`; short-circuits on the first match; `false` on empty; the needle is read-borrowed and stays usable |
| `SequenceEqual` | `sequence_equal` | `T: std.Eq`; compares length then element order; empty equals empty; no cloning |
| `First` / `FirstOrDefault` | `first` / `first_opt` / `first_or_default` | `first` fails `std.NotFound` on empty; `first_opt` returns `Option<T>`; `first_or_default` requires explicit `T: std.Default` |
| `Last` / `LastOrDefault` | `last` / `last_opt` | `last` fails `std.NotFound` on empty; no `last_or_default` |
| `Single` / `SingleOrDefault` | `single` / `single_opt` | `single` fails `std.NotFound` on empty and `linq.Error.MultipleMatches` on more than one element; `single_opt` returns `Option<T>` and fails `Error.MultipleMatches`; both read at most two elements; no implicit default value |
| `ElementAt` / `ElementAtOrDefault` | `element_at` / `element_at_opt` | 0-based `u64` index; `element_at` fails `std.NotFound` out of range; `element_at_opt` returns `Option<T>` and never traps |
| `Any` / `All` | `any` / `any_where` / `all_where` | no predicate-less `all()`; predicates short-circuit; empty `all_where` is `true` |
| `Count` | `count` / `count_where` | returns `u64`; empty is `0` |
| `Sum` | `sum` | `T: linq.Num`; folds with `checked_add`; integer overflow fails `std.Overflow`; empty -> `zero()`; floats follow IEEE (`NaN`/`Infinity` propagate) |
| `Average` | `average` | `T: linq.Num`; accumulates `f64` via `to_f64` and returns `f64`; empty fails `std.NotFound`; values above `2^53` lose precision; integer `sum` overflow is not inherited |
| `Min` / `Max` | `min` / `max` | `Option<T>` on empty (no `fails`); follow `std.num.min`/`max` (ties first, NaN loses) |
| `MinBy` / `MaxBy` | `min_by` / `max_by` | equal keys keep the first element; NaN keys lose to ordered keys |
| `Aggregate` | `aggregate` | left fold `(move A, move T) -> A`; accepts fallible callbacks (`fails E`, propagate via `?`); no result-projector overload in v1 — apply the result transformation to the returned `A` as a plain function/closure (or fold it into `f`); `aggregate` returns a scalar, not a `Seq` |
| `ToList` | `to_vec` | moves the internal `Vec<T>` without copying |
| `ToDictionary` | `to_map` | key borrows (`T -> K`), value consumes (`(move T) -> V`); duplicate key fails `linq.Error.DuplicateKey` before the value selector runs |
| `ToHashSet` | `to_set` | `Eq + Hash` keys; insertion order preserved until removal |
| `ToLookup` | `to_lookup` | `Map<K, Vec<V>>`; keys in first-appearance order, duplicate values append in encounter order |
| `ForEach` | `each` | `(move T) -> ()`; order preserved; accepts fallible callbacks (`fails E`, propagate via `?`) |
| `Index` | `index` | yields `(u64, T)` with 0-based positions |
| `Range` | `range` | free function `linq.range(start, count)`; C# count semantics (`start..start+count-1`); `count == 0` empty; overflow of `start + count - 1` fails `std.Overflow` |
| `Repeat` | `repeat` | free function `linq.repeat(value, count)`; requires `T: std.Clone`; count 0 empty |
| `Empty` | `empty` | free function `linq.empty<T>()`; no bounds |
| `Where`/`Select`/`Count`/`Any`/`All`/`FindIndex` over arrays | slice layer | free `where_slice_copy`, `where_slice_clone`, `select_slice`, `count_where_slice` plus scalar-only `CountExt<T>` (`count_where`, `any_where`, `all_where`, `position`); non-consuming `[T]`; arrays auto-borrow for free functions and need a `[T]` coercion for trait methods; typed literals required in trait-call closures, and non-`Copy` method-call predicates need an annotated parameter or typed local |

### Form L mapping

The lazy `linq.iter` surface mirrors the eager mapping with one-shot cursor semantics,
explicit streaming vs buffering timing, `Storable` bounds and callback/policy rules
from [docs/contract.md](contract.md). Streaming adapters are deferred and
zero-allocation; buffering adapters allocate and are noted below.

| C# System.Linq | linq Form L (`linq.iter`) | Notes |
|---|---|---|
| `AsEnumerable` | `linq.iter.from(it)` | lazy module entry wrapping any `I: std.Iter<T>`; closest analogue, no `IEnumerable` hierarchy; one-shot cursor |
| `Where` | `where` / `where_with` | `fn(T) -> bool` capture-free pointer, or `linq.Pred<T>` policy; streaming zero-allocation |
| `Select` | `select` / `select_with` | `fn(move T) -> U` or `linq.MapFn<T, U>`; streaming zero-allocation |
| `SelectMany` | `select_many` | iterator callback `fn(move T) -> J` with concrete `J: std.Iter<U>`; streaming zero-allocation; flatten `Vec` via `linq.iter.from_vec` |
| `Concat` | `chain` | lazy canonical concatenation (no `concat` alias; eager `concat` stays); streaming zero-allocation |
| `Take` / `Skip` | `take` / `skip` | `u64` counts; guarded countdowns (never decrement at zero), safe at `std.u64.MAX`; streaming zero-allocation |
| `TakeWhile` / `SkipWhile` | `take_while` / `skip_while` (+ `take_while_with` / `skip_while_with`) | capture-free pointer or `linq.Pred<T>`; short-circuit after the first `false`; streaming zero-allocation |
| `Chunk` | `chunk` | deferred buffering on first `next`; one chunk buffer; `chunk(0)` empty without pulling; trailing partial chunk kept; `T: std.Storable` |
| `Distinct` / `DistinctBy` | `distinct` / `distinct_by` (+ `distinct_by_with`) | `distinct` deferred full buffer (`T: Eq + Hash + Storable`, no `Clone`); `distinct_by*` eager buffer at call returning `Lazy<VecIter<...>, ...>` (`T: Storable`, `K: Eq + Hash`); first-occurrence order; inherited NaN limitation |
| `OrderBy` | `order_by` / `order_by_with` | eager buffer at call returning `Lazy<VecIter<...>, ...>` cursor; stable ascending only; no `then_by`/`order_by_descending` (use tuple/struct key); `NaN` sorts last ascending per `std.Ord`; `T: Storable`, `K: Ord`; `_with` takes `linq.MapFn<T, K>` |
| `GroupBy` | `group_by` / `group_by_with` | eager buffer at call returning `Lazy<VecIter<...>, ...>` cursor yielding `(K, Vec<T>)` items; first-appearance keys, encounter-order buckets; `T: Storable`, `K: Eq + Hash + Storable`; `_with` takes `linq.MapFn<T, K>`; inherited NaN limitation |
| `Reverse` | `reverse` | deferred full buffer on first `next` (`T: std.Storable`); not zero-allocation; yields reversed encounter order |
| `Zip` | `zip` | pairs `(T, U)`; stops at the shorter side; streaming zero-allocation |
| `Index` | `index` | yields `(u64, T)` with 0-based positions; streaming zero-allocation |
| `Any` / `All` | `any` / `any_where` / `all_where` | short-circuit; empty `all_where` is `true`, empty `any`/`any_where` is `false`; inline closures allowed in terminals |
| `Count` | `count` / `count_where` | `u64`; empty `0`; inline closures allowed in terminals |
| `Aggregate` | `aggregate` | left fold with fallible callbacks (`fails E`, propagate via `?`); empty returns init; no `fold`/`reduce` alias |
| `Sum` / `Average` | `sum` / `average` | `T: linq.Num`; `sum` uses `checked_add` (`std.Overflow`; empty `zero()`); `average` returns `f64` (empty `std.NotFound`) |
| `Min` / `Max` / `MinBy` / `MaxBy` | `min` / `max` / `min_by` / `max_by` | `Option<T>` on empty; ties keep first; NaN loses; key selector read-borrows |
| `First` / `FirstOrDefault` | `first` / `first_opt` / `first_or_default` | `first` fails `std.NotFound` on empty; `first_opt` returns `Option<T>`; `first_or_default` requires `T: std.Default` |
| `Last` / `LastOrDefault` | `last` / `last_opt` | `last` fails `std.NotFound` on empty; `last_opt` returns `Option<T>` |
| `ElementAt` / `ElementAtOrDefault` | `element_at` / `element_at_opt` | 0-based `u64`; `element_at` fails `std.NotFound` out of range; `element_at_opt` returns `Option<T>`; equality-counter scan |
| `ToList` / `ToDictionary` / `ToHashSet` / `ForEach` | `to_vec` / `to_map` / `to_set` / `each` | drain the pipeline; `to_map` fails `linq.Error.DuplicateKey` before the value selector; `each` accepts `fails E`; inline closures allowed |
| `FindIndex` | `position` | returns `Option<u64>` 0-based index; short-circuits; `Option`, not `int` |
| *(no C# analogue)* | `collect_result` / `ok_values` / `err_values` | Result-item core: `collect_result` returns `Result<Vec<T>, E>` short-circuiting at the first `.Err`; `ok_values`/`err_values` stream only `.Ok`/`.Err` payloads; stored lazy callbacks stay infallible |

## Explicit omissions

| C# System.Linq | Omission reason |
|---|---|
| `Cast` | Blood has no subtyping, `object` or runtime type identity |
| `OfType` | Same — no runtime type checks or heterogeneous object hierarchy |
| `LongCount` | `count` already returns `u64` |
| `AsEnumerable` | No `IEnumerable<T>` hierarchy to upcast from; eager `Seq` has no upcast hierarchy. Form L provides the lazy `linq.iter.from(it)` wrapping analogue (closest entry) |
| `AsQueryable` | No `IQueryable`/expression-tree layer; the SQL builder is a typed builder, not lambda translation |
| `ToArray` | No fixed-size array result type is exposed in v1; use `to_vec` |
| `System.Index` / `Range` | No C# index/range shorthand syntax (`^1`, `..`); use `take`/`skip`/`index` and explicit `u64` counts |
| no-argument `DefaultIfEmpty()` | Implicit `default(T)` fallback hides missing data; use `default_if_empty(fallback)` with an explicit fallback, or explicit `Option` (`*_opt`) / `first_or_default` (`T: std.Default`) |
| comparator overloads / eager `order_by_with` | No comparator overload in v1 (deferred to CONV-01); `order_by` / `then_by` take key selectors `T -> K`. Form L `order_by_with` is the `linq.MapFn<T, K>` policy key-selector form, not a comparator |
| eager `chain` | `chain` is reserved for the lazy `std.Iter` form (Phase 3); eager concatenation is `concat` |
| lazy `single` / `single_opt` | Not part of the Form L v1 terminal set; use `any` / `count` / `first*` on `Lazy` |
| lazy `contains` / `sequence_equal` | Not part of the Form L v1 surface (remain eager-only) |
| lazy `to_lookup` | Not part of the Form L v1 surface; `group_by` and `to_map` cover the lazy materializers |
| lazy `then_by` / `then_by_descending` / `order_by_descending` | Not in Form L v1; use a tuple/struct key selector with `order_by` / `order_by_with` (e.g. `{ p => (p.0, p.1) }`) |
| lazy `concat` alias | No alias — `chain` is the canonical lazy concatenation |
| `fold` / `reduce` aliases | Remain absent; `aggregate` is the canonical left fold |
| `SingleOrDefault` implicit default | Replaced by `single_opt` returning `Option<T>` (empty -> `None`, more than one -> `linq.Error.MultipleMatches`) |
| `CountBy` / `AggregateBy` (modern .NET conveniences) | Deferred — not part of the v1 System.Linq port; `group_by` covers grouping |
| `IEqualityComparer` / `IComparer` overloads | No trait objects in Blood; the `_by` key-selector variants (`distinct_by`, `union_by`, `intersect_by`, `except_by`) replace them |
| `all()` (predicate-less) | No meaningful generic semantics for arbitrary `T`; use `any()` / `any_where(pred)` and `all_where(pred)` (D-16) |
| `from(...)` (single entry) | Blood has no overloads; the entry is the `from_*` family (D-01) |
| both-move `to_map` selectors | Two `(move T)` selectors fail `use_after_move`; the frozen form is key-borrow + value-move (D-14) |
