# linq operator vocabulary and C# mapping (Blood 0.0.23)

This document freezes the Phase 2 eager operator vocabulary and the C# System.Linq
mapping table for the `linq` package on Blood 0.0.23. Semantic details — ownership,
empty sequences, ties/ordering/NaN, errors, numeric policy, untrusted keys and the
borrowed-slice layer — live in the semantic contract at
[docs/contract.md](contract.md); the rules below reference it.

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
> lazy (`linq.iter`), query DSL (`linq.query`) and SQL (`linq.sql`) forms remain later
> roadmap phases and are not part of the Phase 2 surface.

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
- No `order_by_with` comparator overload in v1 (deferred to CONV-01); ordering takes
  key selectors only.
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

The table covers the Phase 1 and Phase 2 eager surface; Phase 7 (QUAL-01) extends it
with the lazy, query-DSL and SQL forms and reviews it in full. The `Notes` column
records differences from System.Linq; semantics are frozen in
[docs/contract.md](contract.md).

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

## Explicit omissions

| C# System.Linq | Omission reason |
|---|---|
| `Cast` | Blood has no subtyping, `object` or runtime type identity |
| `OfType` | Same — no runtime type checks or heterogeneous object hierarchy |
| `LongCount` | `count` already returns `u64` |
| `AsEnumerable` | No `IEnumerable<T>` hierarchy to upcast from |
| `AsQueryable` | No `IQueryable`/expression-tree layer; the SQL builder is a typed builder, not lambda translation |
| `ToArray` | No fixed-size array result type is exposed in v1; use `to_vec` |
| `System.Index` / `Range` | No C# index/range shorthand syntax (`^1`, `..`); use `take`/`skip`/`index` and explicit `u64` counts |
| no-argument `DefaultIfEmpty()` | Implicit `default(T)` fallback hides missing data; use `default_if_empty(fallback)` with an explicit fallback, or explicit `Option` (`*_opt`) / `first_or_default` (`T: std.Default`) |
| comparator overloads / `order_by_with` | No comparator overload in v1 (deferred to CONV-01); `order_by` / `then_by` take key selectors `T -> K` |
| eager `chain` | `chain` is reserved for the lazy `std.Iter` form (Phase 3); eager concatenation is `concat` |
| `SingleOrDefault` implicit default | Replaced by `single_opt` returning `Option<T>` (empty -> `None`, more than one -> `linq.Error.MultipleMatches`) |
| `CountBy` / `AggregateBy` (modern .NET conveniences) | Deferred — not part of the v1 System.Linq port; `group_by` covers grouping |
| `IEqualityComparer` / `IComparer` overloads | No trait objects in Blood; the `_by` key-selector variants (`distinct_by`, `union_by`, `intersect_by`, `except_by`) replace them |
| `all()` (predicate-less) | No meaningful generic semantics for arbitrary `T`; use `any()` / `any_where(pred)` and `all_where(pred)` (D-16) |
| `from(...)` (single entry) | Blood has no overloads; the entry is the `from_*` family (D-01) |
| both-move `to_map` selectors | Two `(move T)` selectors fail `use_after_move`; the frozen form is key-borrow + value-move (D-14) |
