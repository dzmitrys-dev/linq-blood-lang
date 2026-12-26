# linq operator vocabulary and C# mapping (Blood 0.0.23)

This document freezes the Phase 1 operator vocabulary and the C# System.Linq mapping
frame for the `linq` package on Blood 0.0.23. Semantic details — ownership, empty
sequences, ties/ordering/NaN, errors and overflow — live in the semantic contract at
[docs/contract.md](contract.md); the rules below reference it.

## Canonical vocabulary (Phase 1)

The following names are frozen for Phase 1. There is one canonical `snake_case`
operator per operation; nothing in this list has an alias.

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

### Pipeline operators (6)

`where`, `filter_map`, `select`, `index`, `take`, `skip`

### Terminals (23)

`any`, `any_where`, `all_where`, `count`, `count_where`, `first`, `first_opt`,
`first_or_default`, `last`, `last_opt`, `find`, `find_map`, `position`, `min`, `max`,
`min_by`, `max_by`, `aggregate`, `to_vec`, `to_map`, `to_set`, `to_lookup`, `each`

> **Scope note.** Broader System.Linq families — ordering (`order_by`, `then_by`),
> grouping (`group_by`), joins (`join`, `group_join`), set operations (`distinct`,
> `union`, `intersect`, `except`), fallible callbacks, `linq.Num`/`sum`/`average`, and
> the lazy (`linq.iter`), query DSL (`linq.query`) and SQL (`linq.sql`) forms — arrive
> in later roadmap phases and are not part of the Phase 1 surface.

## Naming rules

- One canonical `snake_case` operator per operation ported from System.Linq (PKG-03).
- Predicate variants take the `_where` suffix: `any` / `any_where`, `count` /
  `count_where`, and `all_where` (D-15). The same suffix applies to future predicate
  variants.
- `filter_map` is the only documented addition to System.Linq (PKG-03).
- No aliases: no `filter`, `map`, `fold` / `reduce`, `all()`, `first_or`, `map_ref`,
  `from(...)`, or `*_cloned` variants.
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

Frame for the full mapping table (completed in Phase 7, QUAL-01). The `Notes` column
records Phase 1 differences from System.Linq; semantics are frozen in
[docs/contract.md](contract.md).

| C# System.Linq | linq (Blood 0.0.23) | Notes |
|---|---|---|
| `Where` | `where` | predicate `T -> bool` (read-borrow); order preserved |
| `Select` | `select` | `(move T) -> U` (consumes); zero-clone |
| `Take` / `Skip` | `take` / `skip` | `u64` counts; never subtract, safe at `std.u64.MAX` |
| `First` / `FirstOrDefault` | `first` / `first_opt` / `first_or_default` | `first` fails `std.NotFound` on empty; `first_opt` returns `Option<T>`; `first_or_default` requires explicit `T: std.Default` |
| `Last` / `LastOrDefault` | `last` / `last_opt` | `last` fails `std.NotFound` on empty; no `last_or_default` |
| `Any` / `All` | `any` / `any_where` / `all_where` | no predicate-less `all()`; predicates short-circuit; empty `all_where` is `true` |
| `Count` | `count` / `count_where` | returns `u64`; empty is `0` |
| `Min` / `Max` | `min` / `max` | `Option<T>` on empty (no `fails`); follow `std.num.min`/`max` (ties first, NaN loses) |
| `MinBy` / `MaxBy` | `min_by` / `max_by` | equal keys keep the first element; NaN keys lose to ordered keys |
| `Aggregate` | `aggregate` | left fold `(move A, move T) -> A`; no result-projector overload in v1 — apply the result transformation to the returned `A` as a plain function/closure (or fold it into `f`); `aggregate` returns a scalar, not a `Seq` |
| `ToList` | `to_vec` | moves the internal `Vec<T>` without copying |
| `ToDictionary` | `to_map` | key borrows (`T -> K`), value consumes (`(move T) -> V`); duplicate key fails `linq.Error.DuplicateKey` before the value selector runs |
| `ToHashSet` | `to_set` | `Eq + Hash` keys; insertion order preserved until removal |
| `ToLookup` | `to_lookup` | `Map<K, Vec<V>>`; duplicate values append in encounter order |
| `ForEach` | `each` | `(move T) -> ()`; order preserved |
| `Index` | `index` | yields `(u64, T)` with 0-based positions |
| `ElementAt` / `ElementAtOrDefault` | `element_at` / `element_at_opt` | 0-based `u64` index; `element_at` fails `std.NotFound` out of range; `element_at_opt` returns `Option<T>` and never traps |
| `Single` / `SingleOrDefault` | `single` / `single_opt` | `single` fails `std.NotFound` on empty and `linq.Error.MultipleMatches` on more than one element; `single_opt` returns `Option<T>` and fails `Error.MultipleMatches`; both read at most two elements |
| `Contains` | `contains` | `T: std.Eq`; short-circuits on the first match; `false` on empty; the needle is read-borrowed and stays usable |
| `SequenceEqual` | `sequence_equal` | `T: std.Eq`; compares length then element order; empty equals empty; no cloning |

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
| no-argument `DefaultIfEmpty()` | Implicit `default(T)` fallback hides missing data; use explicit `Option` (`*_opt`) or `first_or_default` (`T: std.Default`) |
| `all()` (predicate-less) | No meaningful generic semantics for arbitrary `T`; use `any()` / `any_where(pred)` and `all_where(pred)` (D-16) |
| `from(...)` (single entry) | Blood has no overloads; the entry is the `from_*` family (D-01) |
| both-move `to_map` selectors | Two `(move T)` selectors fail `use_after_move`; the frozen form is key-borrow + value-move (D-14) |
