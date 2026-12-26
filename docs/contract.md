# linq semantic contract (Blood 0.0.23)

This document freezes the observable semantics of the `linq` package for Blood 0.0.23.
Every later form (eager breadth, lazy `std.Iter` core, query DSL, typed SQL builder)
must obey the rules recorded here. It covers the Phase 1 eager surface: `Seq<T>`, the
`from_*` source constructors, the pipeline operators, and the terminals listed in
[`docs/operators.md`](operators.md).

## Ownership

### Consuming `Seq<T>` receivers

Every `Seq<T>` operator and terminal consumes its receiver: the method signature takes
`move s: Seq<T>` and produces either a new `Seq<U>` / `Seq<T>` or an owned terminal
value. The source `Seq` is gone after the call, and a second use is a `use_after_move`
compile error. This is the eager core's zero-clone convention (D-06):

- No clone happens between pipeline stages; elements move from one `Vec<T>` into the
  next.
- There are no non-consuming `*_cloned` variants in v1.
- `Seq<T>` is an opaque wrapper with one private field, `priv items: Vec<T>` (D-08).
  Callers reach elements only through constructors, operators and terminals; `to_vec`
  moves the internal `Vec<T>` out without copying.

### Constructor ownership

Each constructor normalizes one native Blood source into an owned `Vec<T>` (D-01..D-05):

| Constructor | Parameter | Ownership / clone | Element type | Order |
|---|---|---|---|---|
| `from_vec` | `move items: Vec<T>` | moves the `Vec` (no clone) | `T` | `Vec` order |
| `from_slice` | `xs: [T]` | clones each element; requires `T: std.Clone`; the source slice stays readable | `T` | slice order |
| `from_map` | `move m: Map<K, V>` | consumes the `Map` via `into_entries()` (no clone, no generic bounds) | `(K, V)` pairs | `Map` entry order |
| `from_set` | `move s: Set<T>` | consumes the `Set` and clones each item via `Set.items()`; requires `T: std.Clone` | `T` | `Set` entry order |
| `from_option` | `move o: Option<T>` | moves the `Some` payload; `None` produces an empty sequence | `T` | 0 or 1 element |
| `from_str` | `s: str` | copies Unicode scalars from `s.chars()` into owned values; the `str` stays usable | `std.text.Char` | scalar order |
| `from_range` | `move r: std.Range` | yields owned `u64` values over `[cur, end)` | `u64` | ascending |
| `from_range_inclusive` | `move r: std.InclusiveRange` | yields owned `u64` values, both endpoints included | `u64` | ascending |

Notes:

- `from_vec`, `from_map`, `from_option`, `from_range` and `from_range_inclusive` move
  their source values (no clone, no `T: std.Clone` bound).
- Only `from_slice` and `from_set` clone elements, and their `T: std.Clone` bound is
  part of the public contract.
- Every constructor is exposed twice: as a free `linq.from_*` function and as the
  matching `Seq.from_*` associated function. Both delegate to one implementation
  (D-01).

### Callback ownership

| Operator / terminal | Callback type | Element ownership |
|---|---|---|
| `where`, `find`, `position`, `any_where`, `all_where`, `count_where` | `T -> bool` | read-borrow: the predicate inspects `T`; the element stays owned so it can be kept or returned |
| `select` | `(move T) -> U` | consumes the element; `U` is arbitrary, no clone |
| `filter_map` | `(move T) -> Option<U>` | consumes the element; `.None` drops it, `.Some(v)` is kept in order |
| `find_map` | `(move T) -> Option<U>` | consumes elements until the first `.Some`; earlier `.None` results are skipped |
| `each` | `(move T) -> ()` | consumes each element, visiting all of them in order |
| `min_by`, `max_by` | `T -> K` where `K: std.Ord` | the key selector borrows `T`; the winning element is returned owned |
| `aggregate` | `(move A, move T) -> A` | consumes both the accumulator and the element; left fold |
| `to_map`, `to_lookup` | `key: T -> K` (borrow), `val: (move T) -> V` (consume) | key selector runs first, value selector consumes the element (D-14, see below) |

**D-14 refinement for `to_map` / `to_lookup`.** Blood 0.0.23 rejects two `(move T)`
selectors on the same element (`use_after_move`). The locked form is a borrowing key
selector `T -> K` followed by a moving value selector `(move T) -> V`. The key
selector evaluates first; the duplicate-key check for `to_map` happens before the
value selector runs, so on a duplicate key the value callback is not invoked and
`linq.Error.DuplicateKey` is raised. For `Seq<(K, V)>` sources, selectors extract the
pair's fields directly (`p.0` for the key, `p.1` for the value). There are no
key-only or pair-only overloads.

## Empty sequences

The empty-sequence behaviour is frozen (D-09, D-13). Operations never invent data for
an empty sequence; absence is either `Option::None`, an explicit `fails` failure, or an
identity value:

| Terminal / operator | Empty input result |
|---|---|
| `first`, `last` | fail with `std.NotFound` |
| `first_opt`, `last_opt` | `None` |
| `first_or_default` | `default(T)`; requires the explicit `T: std.Default` bound |
| `element_at` | fails with `std.NotFound` |
| `element_at_opt` | `None` |
| `single` | fails with `std.NotFound` |
| `single_opt` | `None` |
| `min`, `max`, `min_by`, `max_by` | `None`; these terminals do not declare `fails` |
| `count`, `count_where` | `0` |
| `aggregate(init, f)` | `init` |
| `any`, `any_where` | `false` |
| `all_where` | `true` (vacuously) |
| `find`, `find_map`, `position` | `None` |
| `where`, `filter_map`, `select`, `index`, `take`, `skip` | an empty `Seq` |
| `to_vec` | an empty `Vec` |
| `to_map`, `to_set`, `to_lookup` | an empty `Map` / `Set` |
| `each` | performs zero calls |

There is no implicit `DefaultIfEmpty()`-style fallback and no `last_or_default`:
`first_or_default` is the only defaulting terminal and it is an explicit, opt-in
`T: std.Default` choice. `first_or(fallback)` is not part of the surface.

## Ties, ordering, and NaN

### Minimum and maximum

- `min` and `max` follow `std.num.min` and `std.num.max`: equal operands keep the first
  argument, a NaN operand loses to the ordered operand, and two NaNs stay NaN.
- `min_by` and `max_by` compare keys with `std.Ord.unordered` and `std.Ord.cmp`. Equal
  keys keep the first encountered element — replacement happens only on a strictly
  better key (D-10). An unordered (NaN) key loses to an ordered key, and a sequence
  whose keys are all unordered keeps its first element (D-12).

### NaN keys in hash collections

`std.Map` and `std.Set` follow IEEE-754 hash semantics for NaN keys: `NaN != NaN`, so
`Map.contains(NaN)` is `false`, repeated NaN keys insert as separate entries, and a
lookup by NaN misses. This is a documented limitation inherited from `std.Map` /
`std.Set`; `linq` adds no runtime guard or rejection for NaN keys (D-12).

Zero signs do not split keys: `+0.0` and `-0.0` are equal (and hash-compatible).

### Ordering guarantees

- Encounter order is preserved by `where`, `filter_map`, `select`, `index`, `take`,
  `skip`, and `each`.
- `Map` and `Set` iteration follows insertion order until an element is removed
  (`Map.into_entries()` and `Set.items()` inherit this).
- `to_lookup` appends duplicate-key values to the same bucket in encounter order.
- `from_str` emits Unicode scalars (`std.text.Char`), not bytes and not lines.
  `str.len()` is a byte length, not a character count.
- `std.text.Char` lacks generic `std.Eq` / `std.Hash` trait implementations in Blood
  0.0.23, so Char-keyed maps (for example `to_map` keyed by `from_str` output) are not
  supported in v1; convert chars explicitly (for example via `.to_u64()` or
  `std.text.from_scalar`) when a hashable key is needed.

## Errors

- `linq.Error` is a public, non-generic enum with unit variants `DuplicateKey` and
  `MultipleMatches` (no payloads, D-11, D-12).
- `to_map` declares `fails { linq.Error }` and raises `linq.Error.DuplicateKey` on the
  first duplicate key in iteration order; the duplicate check runs before the value
  selector.
- `first`, `last` and `element_at` reuse `std.NotFound` for the empty-sequence failure.
- `element_at` fails `std.NotFound` when the 0-based `u64` index is out of range
  (including on an empty sequence); `element_at_opt` returns `Option<T>` and never
  traps (D-06, D-12).
- `linq.Error.MultipleMatches` is a unit variant raised by `single` and `single_opt`
  when more than one element matches (D-07, D-12). An empty `single` still fails
  `std.NotFound`; an empty `single_opt` returns `.None`.
- `std.Overflow` is reserved for the Phase 2 `sum` terminal; it is not raised by the
  Phase 1 surface.
- Absence of an element is expressed with `Option<T>`, never with a sentinel value or
  an error.
- No other error variants or payloads exist.

## Overflow and numeric policy

- Normal Blood arithmetic is checked and traps on overflow; the library contains no
  `@overflow(wrap)` annotations.
- Arithmetic inside the `aggregate` callback is the caller's responsibility.
- `count`, `position`, and the indices produced by `index` use `u64`.
- `take` and `skip` compare counts (`out.len() < n`, `i >= n`) and never subtract, so
  they are safe at `std.u64.MAX`.
- Phase 2 `sum` will use `checked_add` and declare `fails std.Overflow`; `average`
  returns `f64` (D-12).

## Untrusted keys

`std.Map` and `std.Set` are unseeded hash tables (their documentation warns about
HashDoS with attacker-controlled keys). This is inherited by `to_map`, `to_set`, and
`to_lookup`. Phase 1 has no network or untrusted-input boundary; when untrusted keys
are introduced later, the contract path is `std.SecureMap` (which needs `.Random`) or
sort-based grouping that does not hash caller keys.

## Constructors: move or clone

Short verdict summary for all eight constructors (same rows as the ownership table,
D-05):

| Constructor | Moves source | Clones elements | Bounds |
|---|---|---|---|
| `from_vec` | yes (moves `Vec<T>`) | no | none |
| `from_slice` | no (borrows slice) | yes | `T: std.Clone` |
| `from_map` | yes (consumes `Map`) | no | none |
| `from_set` | yes (consumes `Set`) | yes (`Set.items()`) | `T: std.Clone` |
| `from_option` | yes (moves `Some` payload) | no | none |
| `from_str` | no (borrows `str`) | copies scalars | none |
| `from_range` | yes (moves `std.Range`) | no | none |
| `from_range_inclusive` | yes (moves `std.InclusiveRange`) | no | none |
