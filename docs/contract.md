# linq semantic contract (Blood 0.0.26)

This document freezes the observable semantics of the `linq` package for Blood 0.0.26.
It covers the complete Phase 2 eager surface (`Seq<T>`, the `from_*` source
constructors, the ordered builder `Ordered<T>`, the pipeline operators, the terminals,
the free generators and the borrowed-slice helpers), the Phase 3 Form L lazy
`linq.iter` surface (the one-shot `Lazy<I, T>` cursor, streaming/buffering adapters,
policy callbacks, owning sources and Result items) and the Phase 4 Form Q method-chain
query DSL surface (`linq.query`) listed in
[`docs/operators.md`](operators.md). Every later form (the typed SQL builder) must obey
the rules recorded here. Phase 2 decisions D-01..D-14 (eager sections), Phase 3
decisions D-01..D-10 (Form L section) and Phase 4 decisions D-01..D-08 (Form Q
section) are referenced where a rule was fixed.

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
- `Ordered<T>` is the ordered-builder wrapper around a `Seq<T>` plus tie-group
  metadata; its `then_by*` methods and delegating methods also consume
  `move o: Ordered<T>` and return owned values or a fresh `Ordered<T>` / `Seq<T>`.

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
| `take_while`, `skip_while` | `T -> bool` | read-borrow; the predicate stops being called after the first `false` (`skip_while` returns every later element without re-checking) |
| `select_many` | `(move T) -> Vec<U>` | consumes the outer element and flattens the returned `Vec<U>` in order |
| `order_by`, `order_by_descending`, `then_by`, `then_by_descending` | `T -> K` where `K: std.Ord` | the key selector borrows `T`; ordering returns `Ordered<T>` owning the elements; no closures are stored |
| `group_by` | `T -> K` where `K: std.Eq + std.Hash` | the key selector borrows; the element moves into its `Vec<T>` bucket |
| `join` | `outer_key: T -> K`, `inner_key: I -> K`, `result: (move T, move I) -> R` | `T: Clone + I: Clone`; outer cloned per match, inner bucket cloned per outer, the result selector owns both |
| `group_join` | `outer_key: T -> K`, `inner_key: I -> K`, `result: (move T, move Vec<I>) -> R` | `I: Clone` only (no `T: Clone`); the result receives the outer element and the owned bucket of matches (empty when unmatched) |
| `distinct`, `union`, `intersect`, `except` | none | `T: std.Eq + std.Hash`; no `Clone` bound; elements move through zero-clone `Map`/`Set` membership |
| `distinct_by`, `union_by`, `intersect_by`, `except_by` | `T -> K` where `K: std.Eq + std.Hash` | the key selector borrows; no `Clone` bound; elements move through owned buckets/values |
| `contains` | `value: T` | read-borrow needle (`T: std.Eq`); the needle stays usable; short-circuits on the first match |
| `sequence_equal` | none | `T: std.Eq`; compares length then element order by borrow; no clone |
| `single`, `single_opt`, `element_at`, `element_at_opt` | none | consumes the receiver; `single` reads at most two elements; `element_at` scans with a `u64` equality counter and never traps |
| `sum` | none | `T: linq.Num`; left fold in encounter order with `Num.checked_add` |
| `average` | none | `T: linq.Num`; converts each element with `Num.to_f64` and accumulates in `f64` |
| `collect_result` | none | consumes a `Seq<Result<T, E>>` and returns `Result<Vec<T>, E>` |
| `where_slice_copy`, `where_slice_clone`, `select_slice`, `count_where_slice`, `CountExt<T>` | `T -> bool` / `T -> U from { xs, f }` | `[T]` is read-borrowed (non-consuming); see "Borrowed-slice layer" |

**Fallible callbacks (D-10, D-13).** `where` (`T -> bool fails E`), `select`
(`(move T) -> U fails E`), `aggregate` (`(move A, move T) -> A fails E`) and `each`
(`(move T) -> () fails E`) accept fallible and infallible callbacks under the same
canonical names. The failure variable `E` is implicit: it appears only in the callback
type and the operator's return row, never in `<...>`. The first failure propagates via
`?` and stops the traversal (later elements are not visited). An infallible callback
unifies with no failure row, so infallible callers need neither `?` nor a `fails` row.
There are no try-suffixed aliases.

**Storable values.** Blood 0.0.26 refuses to move a value of an unknown type into a callback. The names that do so
ask for `std.Storable` on that type, in addition to the bounds listed below; the full table is in the
[0.5 upgrade guide](upgrade/0.5.md#linq-0-5-storable-callbacks).

**D-14 refinement for `to_map` / `to_lookup`.** Blood 0.0.26 rejects two `(move T)`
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
| `sum` | `Num.zero()` (`0` / `0.0`) |
| `average` | fails with `std.NotFound` |
| `any`, `any_where` | `false` |
| `all_where` | `true` (vacuously) |
| `find`, `find_map`, `position` | `None` |
| `contains` | `false` |
| `sequence_equal` | `true` when both sides are empty |
| `where`, `filter_map`, `select`, `index`, `take`, `skip` | an empty `Seq` |
| `take_while`, `skip_while` | an empty `Seq` with zero predicate calls |
| `chunk` | an empty `Seq` |
| `select_many`, `reverse` | an empty `Seq` |
| `distinct*`, `union*`, `intersect*`, `except*` | an empty `Seq` |
| `zip` | an empty `Seq` when either side is empty |
| `concat(other)` | the elements of `other` when the receiver is empty (and vice versa) |
| `append(value)`, `prepend(value)` | `[value]` when the receiver is empty |
| `default_if_empty(fallback)` | `[fallback]` |
| `group_by`, `to_lookup` | an empty `Map` |
| `to_vec` | an empty `Vec` |
| `to_map`, `to_set` | an empty `Map` / `Set` |
| `each` | performs zero calls |
| pipeline operators and terminals on `Ordered` | behave as their `Seq` counterparts on an empty sequence |

There is no implicit no-argument `DefaultIfEmpty()` fallback and no `last_or_default`:
`default_if_empty(fallback)` requires an explicit fallback value, `first_or_default` is
the only defaulting terminal and it is an explicit, opt-in `T: std.Default` choice.
`first_or(fallback)` is not part of the surface. `single` and `single_opt` on more than
one element fail with `linq.Error.MultipleMatches`. `chunk(0)` returns an empty `Seq`
for any input (it never hangs or panics), and `zip` stops at the shorter side.

## Ties, ordering, and NaN

### Minimum and maximum

- `min` and `max` follow `std.num.min` and `std.num.max`: equal operands keep the first
  argument, a NaN operand loses to the ordered operand, and two NaNs stay NaN.
- `min_by` and `max_by` compare keys with `std.Ord.unordered` and `std.Ord.cmp`. Equal
  keys keep the first encountered element — replacement happens only on a strictly
  better key (D-10). An unordered (NaN) key loses to an ordered key, and a sequence
  whose keys are all unordered keeps its first element (D-12).

### Stable ordering builder (`Ordered<T>`)

- `order_by(key)` / `order_by_descending(key)` perform a **stable** sort of the receiver
  by a borrowing key selector `T -> K` (`K: std.Ord`) and return `Ordered<T>` — a wrapper
  around the sorted `Seq<T>` plus tie-group metadata. Ties on equal keys preserve
  encounter order (D-01).
- `then_by(key)` / `then_by_descending(key)` **refine ties only**: elements tied in the
  previous ordering are stably sorted by the new key, while elements from different tie
  groups keep their group order. Tie groups are tracked with compressed `u64` group ids
  (no stored closures), and each `then_by*` step re-sorts stably within the existing
  groups.
- NaN follows `std.Ord.cmp`: `cmp(NaN, x) == .Greater`, `cmp(x, NaN) == .Less` and
  `cmp(NaN, NaN) == .Equal`. NaN keys therefore sort **last ascending** and **first
  descending**, and equal NaN keys share one tie group that `then_by*` can refine. This
  differs from C# `Comparer<double>.Default`, where NaN is the smallest value
  (D-01, D-12).
- `Ordered<T>` delegates every `Seq` pipeline operator and terminal. Non-ordering
  pipeline operators (`where`, `select`, `filter_map`, `index`, `take`, `skip`,
  `select_many`, `reverse`, `take_while`, `skip_while`, `chunk`, `zip`, `concat`,
  `append`, `prepend`, `default_if_empty`, `distinct*`, `union*`, `intersect*`,
  `except*`, `group_by`, `join`, `group_join`) return a plain `Seq` (or `Map`) and drop
  the tie-group metadata: the element order is preserved, but a following `then_by*` is
  not available. `order_by` / `order_by_descending` on `Ordered` re-sort the inner
  sequence and produce a fresh ordering with new groups. Failing delegations preserve
  their failure rows and propagate via `?`.
- No `order_by_with` comparator overload exists (deferred to CONV-01); ordering
  operators accept key selectors only.

### Grouping and joins

- `group_by(key)` returns `Map<K, Vec<T>>` with keys in **first-appearance order** and
  each bucket in **encounter order**; the key selector `T -> K` read-borrows,
  `K: std.Eq + std.Hash`, no `T` bounds, and an empty input yields an empty `Map` (D-02).
  `to_lookup` keeps the same ordering: keys in first-appearance order, duplicate-key
  values appended in encounter order.
- `Map` and `Set` iteration follows insertion order until an element is removed; the
  grouping, join and set operators never remove entries (D-02).
- `join(inner, outer_key, inner_key, result)` is an inner join: outer elements keep
  their encounter order and each outer element emits its inner matches in inner
  encounter order. Duplicate keys on either side produce the cartesian product of
  matches; an outer element with no match is dropped; an empty outer or inner sequence
  yields an empty `Seq`. The result selector `(move T, move I) -> R` owns both elements
  (`T: Clone + I: Clone`) (D-03).
- `group_join(inner, outer_key, inner_key, result)` emits one result per outer element
  in outer order with the owned `Vec<I>` of matches in inner order (an empty `Vec` when
  unmatched); only `I: Clone` is required (no `T: Clone`) (D-03).
- Keys compare with `std.Eq` before hashing. `Option` keys match `None == None` and
  `Some(k) == Some(k)` in memory; SQL `NULL` semantics differ (SQL `NULL` never equals
  `NULL`), so the in-memory `None == None` rule does not carry over to SQL (D-03).
  `std.text.Char` is not hashable in Blood 0.0.26 (see the `from_str` note below).
- `zip` pairs elements positionally until the shorter side ends; `concat` appends the
  second sequence in order; `append` / `prepend` add one element at the end / start;
  `select_many` flattens the returned `Vec<U>` in order; `default_if_empty(fallback)`
  uses only the explicit fallback; `reverse` reverses the current order (D-03, D-04, D-06).
- Join match multiplication is caller-sized (input sizes determine the output); there
  are no hidden caps.

### Set operations

- `distinct` / `distinct_by`, `union` / `union_by`, `intersect` / `intersect_by`,
  `except` / `except_by` preserve **first-occurrence order without duplicates**:
  - `union` yields the first sequence's elements in first-occurrence order, then the
    second sequence's elements that were not seen yet;
  - `intersect` yields the first sequence's elements (first-occurrence order) whose
    value (or key) is present in the second sequence;
  - `except` yields the first sequence's elements (first-occurrence order) whose value
    (or key) is not present in the second sequence.
- Non-`_by` variants require `T: std.Eq + std.Hash`; the `_by` variants take a
  read-borrow key selector `T -> K` with `K: std.Eq + std.Hash`. No `T: Clone` bound is
  used and no `Map.remove` is called (D-05).

### NaN keys in hash collections

`std.Map` and `std.Set` follow IEEE-754 hash semantics for NaN keys: `NaN != NaN`, so
`Map.contains(NaN)` is `false`, repeated NaN keys insert as separate entries, and a
lookup by NaN misses. This is a documented limitation inherited from `std.Map` /
`std.Set`; `linq` adds no runtime guard or rejection for NaN keys (D-12). The hash-based
Phase 2 operators — `group_by`, `join`, `group_join` and the set operations — inherit
the same limitation: repeated NaN keys insert separately, so `distinct` over
`[NaN, NaN, 1.0]` has length 3, and a NaN key forms separate `group_by` buckets rather
than one.

Zero signs do not split keys: `+0.0` and `-0.0` are equal (and hash-compatible).

### Ordering guarantees

- Encounter order is preserved by `where`, `filter_map`, `select`, `index`, `take`,
  `skip`, `take_while`, `skip_while`, `select_many`, `chunk`, `zip`, `concat`, `append`,
  `prepend`, `default_if_empty`, and `each`.
- `group_by` and `to_lookup` return keys in first-appearance order with encounter-order
  buckets; `join` yields outer order then inner match order; `group_join` yields outer
  order; set operations yield first-occurrence order without duplicates; `order_by*` and
  `then_by*` are stable (see above).
- `Map` and `Set` iteration follows insertion order until an element is removed
  (`Map.into_entries()` and `Set.items()` inherit this); the grouping, join and set
  operators perform no removals.
- `from_str` emits Unicode scalars (`std.text.Char`), not bytes and not lines.
  `str.len()` is a byte length, not a character count.
- `std.text.Char` lacks generic `std.Eq` / `std.Hash` trait implementations in Blood
  0.0.26, so Char-keyed maps (for example `to_map` keyed by `from_str` output) are not
  supported in v1; convert chars explicitly (for example via `.to_u64()` or
  `std.text.from_scalar`) when a hashable key is needed.

## Errors

- `linq.Error` is a public, non-generic enum with unit variants `DuplicateKey` and
  `MultipleMatches` (no payloads, D-11, D-12).
- `to_map` declares `fails { linq.Error }` and raises `linq.Error.DuplicateKey` on the
  first duplicate key in iteration order; the duplicate check runs before the value
  selector.
- `first`, `last` and `element_at` reuse `std.NotFound` for the empty-sequence failure;
  `element_at` fails `std.NotFound` when the 0-based `u64` index is out of range
  (including on an empty sequence), and `element_at_opt` returns `Option<T>` and never
  traps (D-06, D-12).
- `single` declares `fails { std.NotFound, linq.Error }`: empty fails `std.NotFound`,
  more than one element fails `linq.Error.MultipleMatches`, and it reads at most two
  elements. `single_opt` declares `fails { linq.Error }`: empty returns `.None`, one
  element returns `.Some`, and more than one element fails `linq.Error.MultipleMatches`
  (D-07, D-12).
- `sum` declares `fails { std.Overflow }` for integer overflow; `range` declares
  `fails { std.Overflow }` when `start + count - 1` exceeds `std.u64.MAX`; `average`
  declares `fails { std.NotFound }` on empty (D-08, D-09).
- Fallible callbacks (`select`, `where`, `aggregate`, `each`) propagate the callback
  failure via `?` (no panics or exceptions); the first failure stops the traversal.
  `collect_result` returns `Result<Vec<T>, E>` and short-circuits on the first `.Err`;
  an empty input returns `.Ok` of an empty `Vec`; no `T: Clone` bound is required
  (D-10).
- Absence of an element is expressed with `Option<T>`, never with a sentinel value or
  an error.
- No catch-all error swallowing: every failure mode is typed and `catch` arms cover all
  `linq.Error` variants. No other error variants or payloads exist.

## Overflow and numeric policy

- Normal Blood arithmetic is checked and traps on overflow; the library contains no
  `@overflow(wrap)` annotations.
- Arithmetic inside the `aggregate` callback is the caller's responsibility.
- `count`, `position`, and the indices produced by `index` use `u64` with checked
  increments (overflow traps `integer_overflow` only after 2^64 elements, practically
  unreachable); `index` starts at `0`.
- `take` and `skip` compare counts (`out.len() < n`, `i >= n`) and never subtract, so
  they are safe at `std.u64.MAX`.
- `linq.Num` is the numeric abstraction behind `sum` and `average`: it exposes
  `zero() -> Self from {}`, `add`, `checked_add` (`fails { std.Overflow }`), `div` and
  `to_f64` for `u8`, `u16`, `u32`, `u64`, `i8`, `i16`, `i32`, `i64`, `f32` and `f64`
  (D-08). Integer `checked_add` delegates to `std.<T>.checked_add`; float `checked_add`
  is `a + b` and never fails. `add` is plain `a + b`: under Blood's checked arithmetic
  integer overflow traps `integer_overflow` (not a typed failure; use `checked_add` for
  `std.Overflow`), while floats follow IEEE 754 (`NaN`/`Infinity` propagate and overflow
  yields `Infinity`). `sum` and `average` never call `Num.add`.
- `sum` folds with `checked_add` in encounter order: empty returns `zero()`, integer
  overflow fails `std.Overflow`, and float sums follow IEEE 754 (`NaN` / `Infinity`
  propagate and never fail).
- `average` accumulates `to_f64` per element in `f64` and returns `f64`: empty fails
  `std.NotFound`, `NaN` / `Infinity` propagate, integer `sum` overflow is not inherited
  (the integer sum is never computed), and values above `2^53` lose precision.
- `linq.Num.div` is plain `/` (integer divide-by-zero and signed `MIN / -1` trap in
  Blood; floats follow IEEE `inf` / `NaN`); `sum` and `average` never call `Num.div`
  (`average` divides the `f64` total by `std.u64.to_f64(n)`).
- `linq.range(start, count)` uses C# `Enumerable.Range` **count** semantics (yields
  `start, start+1, …, start+count-1`): `count == 0` returns an empty `Seq`; overflow of
  `start + count - 1` fails `std.Overflow` before any element is generated; huge counts
  allocate eagerly and remain the caller's responsibility (D-09).
- `linq.repeat(value, count)` requires `T: std.Clone` and clones the value `count` times
  (`count == 0` yields empty); `linq.empty<T>()` has no bounds.
- `chunk(0)` returns an empty `Seq` for any input; `chunk(size)` emits a trailing
  partial chunk for the remainder, and a `size` above the length yields one chunk.
- `zip` stops at the shorter side (pairs only for the shorter length).
- `take_while` and `skip_while` stop calling the predicate after the first `false`
  (short-circuit); `take_while` keeps the prefix and `skip_while` returns the suffix
  starting at the first `false` element.

## Untrusted keys

`std.Map` and `std.Set` are unseeded hash tables (their documentation warns about
HashDoS with attacker-controlled keys). This is inherited by `to_map`, `to_set`,
`to_lookup`, `group_by`, `join`, `group_join` and the set operations (`distinct*`,
`union*`, `intersect*`, `except*`), which all hash caller keys or values. Phase 2 has no
network or untrusted-input boundary; when untrusted keys are introduced later, the
contract path is `std.SecureMap` (which needs `.Random`) or sort-based grouping that
does not hash caller keys. NaN keys follow the documented `std.Map` / `std.Set`
limitation above; no runtime guard is added (D-12).

## Borrowed-slice layer

The non-consuming `[T]` layer (D-11) never consumes its source: `xs: [T]` is
read-borrowed and the source stays readable after the call.

| Helper | Signature | Result |
|---|---|---|
| `where_slice_copy` | `(xs: [T], keep: T -> bool)` with `T: std.Copy` | `Vec<T>` of matching elements in order |
| `where_slice_clone` | `(xs: [T], keep: T -> bool)` with `T: std.Clone` | `Vec<T>` of cloned matching elements in order |
| `select_slice` | `(xs: [T], f: T -> U from { xs, f })` | `Vec<U>` of owned projections in order |
| `count_where_slice` | `(xs: [T], keep: T -> bool)` | `u64` count of matches |
| `CountExt<T>` | trait implemented for `Vec<T>` and `[T]` | `count_where -> u64`, `any_where -> bool`, `all_where -> bool`, `position -> Option<u64>` |

- `select_slice` callbacks must return owned `U` values; a closure that returns a
  borrow of an element is rejected by `view_escapes`.
- `CountExt<T>` is scalar-only (no collection-returning methods), searches
  short-circuit, and `all_where` is vacuously `true` on empty. Its method names never
  reuse `std` inherent `Vec` / `[T]` names (`filter`, `map`, `find`, `count`,
  `contains`, `any`, `all`, `sort_by`, `for_each`) (D-13).
- `Vec<T>` and fixed arrays auto-borrow for the free functions, but trait methods on a
  fixed array need a `[T]` coercion (`let s: [u64] = arr;`). Closures passed to
  `CountExt` methods need typed literals (e.g. `2u64` or a typed local) because
  trait-call inference does not propagate `T` into the closure body. For non-`Copy` `T`
  that calls a method on the element, the typed literal alone is not enough: annotate the
  closure parameter (e.g. `words.count_where { w: str => w.len() > 1u64 }`) or compare
  against a typed local (`let needle: str = "bb"; w == needle`).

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

## Lazy pipelines (Form L)

The lazy pipeline is built over `std.Iter<T>` in namespace `linq.iter`. Every rule
below is pinned to the Phase 3 decisions (D-01..D-10) and mirrors the Phase 2 eager
contract wherever both forms expose the same operator. The full vocabulary and the
C# mapping rows live in [`docs/operators.md`](operators.md#form-l-lazy-vocabulary-linqiter).

### One-shot cursor semantics (D-07)

- `linq.iter.from<I: std.Iter<T>, T>(move it: I) -> Lazy<I, T>` wraps any
  `I: std.Iter<T>` (`std.Range`, `std.InclusiveRange`, a custom `impl std.Iter<T>`, a
  source converter or another `Lazy`) in the concrete newtype `Lazy<I, T>`. `Lazy`
  implements `std.Iter<T>` itself, so `for x in lazy` and `Vec.extend(move lazy)` work.
- Every chain method (`where`, `select`, `filter_map`, `select_many`, `take`, `skip`,
  `take_while`, `skip_while`, `chain`, `zip`, `index`, `fuse`, `chunk`, `distinct`,
  `reverse`, `order_by`, `group_by`, `distinct_by`, their `_with` policy forms,
  `ok_values` and `err_values`) consumes `move self` and returns a new `Lazy` adapter
  value. Terminals consume `move s: Lazy<I, T>` as well.
- Pipelines are **one-shot, single-pass cursors**, not re-enumerable collections: there
  is no caching, reset or re-enumeration in v1. Driving a terminal or a `for` loop pulls
  elements from the source once and exhausts it. To iterate the same data again,
  materialize it with `to_vec()` and start a fresh pipeline (for example
  `linq.iter.from_vec(v)`).
- One-shot use is a **compile-time** contract, not a runtime guard: because every chain
  method and terminal consumes `move self`, reusing a consumed pipeline is a
  `use_after_move` compile error. There is no runtime cursor check.
- `std.Iter` has only `next` and no fused guarantee. Standard sources (`Range`,
  `InclusiveRange`, `VecIter`, `OptionIter` and the converters) stay `.None` once
  exhausted. For a non-fused custom source that can revive after `.None`, call
  `.fuse()`: after the first `.None`, every later `next` returns `.None` (sticky
  exhaustion). The test fixture `LazyRevive` (`src/lazy_tests.blood`) demonstrates the
  difference — raw `linq.iter.from(LazyRevive { at: 0 })` yields `.Some(0)`, `.None`,
  `.Some(2)`, `.None`, `.Some(4)`, … while
  `linq.iter.from(LazyRevive { at: 0 }).fuse()` yields `.Some(0)` and then `.None`
  forever.

### Streaming vs buffering contract (D-04, D-08)

**Streaming adapters** are deferred state machines: they pull nothing until `next` and
hold only O(1) stack state (callback pointer plus a small counter/flag), with **zero
heap allocation**. Zero allocation is proven by private `@budget(max_heap_allocs: 0)`
wrappers in `src/lazy_budget_tests.blood` covering every streaming adapter group in dev
and release builds.

| Streaming adapter | Kind | Callback / behaviour |
|---|---|---|
| `where` / `where_with` | deferred, zero-alloc | `fn(T) -> bool` / `linq.Pred<T>` (`check`); keeps matching elements, order preserved |
| `select` / `select_with` | deferred, zero-alloc | `fn(move T) -> U` / `linq.MapFn<T, U>` (`apply`); maps each element |
| `filter_map` / `filter_map_with` | deferred, zero-alloc | `fn(move T) -> Option<U>` / `linq.FilterMapper<T, U>` (`apply`); keeps `.Some`, skips `.None` |
| `select_many` | deferred, zero-alloc | `fn(move T) -> J` with `J: std.Iter<U>`; drains each inner iterator before the next outer element |
| `take` | deferred, zero-alloc | `u64` count; `take(0)` returns `.None` without pulling; `take(std.u64.MAX)` keeps all |
| `skip` | deferred, zero-alloc | `u64` guarded countdown (`while left > 0`, never decremented at zero); preserves the remaining count across transient `.None`, so `skip(std.u64.MAX)` on a finite source is empty without underflow |
| `take_while` / `take_while_with` | deferred, zero-alloc | predicate stops at the first `false` and stays exhausted; order preserved |
| `skip_while` / `skip_while_with` | deferred, zero-alloc | predicate runs until the first `false`; later elements pass without re-checking |
| `chain` | deferred, zero-alloc | lazy concatenation: drains the first iterator then the second |
| `zip` | deferred, zero-alloc | pairs `(T, U)` positionally and stops at the shorter side |
| `index` | deferred, zero-alloc | pairs each element with its 0-based `u64` position as `(u64, T)` |
| `fuse` | deferred, zero-alloc | makes `.None` sticky after the first exhaustion |

**Buffering adapters** allocate and are **not** zero-allocation. Their cost is measured
separately with `std.perf.heap_allocs()` without an allocating terminal (deferred
adapters assert no allocation at call and a positive delta after the first `next`;
eager-at-call adapters assert a positive delta at call; no `@budget(max_heap_allocs: 0)`
is placed on them). Full-buffer adapters (`distinct`, `reverse`, `order_by*`, `group_by*`,
`distinct_by*`) rely on finite inputs (the caller is responsible for supplying a finite
source); `chunk(size > 0)` holds at most one chunk buffer and streams incrementally even
over an infinite source (memory bounded by `size`; a huge `size` such as
`std.u64.MAX` drains up to that size before yielding). The streaming alternatives
(`take`, `take_while`, `fuse`) remain available for bounded work. Their timing splits in
two:

- **Deferred buffering (drains on first `next`):**
  - `chunk(size)` holds at most one `Vec<T>` chunk buffer (`T: std.Storable`).
    `chunk(0)` is an empty pipeline and returns `.None` without pulling the source; a
    trailing partial chunk is kept; `chunk(std.u64.MAX)` on a finite source yields one
    chunk, and `size > 0` streams incrementally over an infinite source.
  - `distinct` drains the whole source into a full `Vec<T>` buffer using a zero-clone
    `Map<T, ()>` to record first occurrences (`T: std.Eq + std.Hash + std.Storable`, no
    `T: Clone` bound), then yields elements in first-occurrence order.
  - `reverse` drains the whole source into a full `Vec<T>` buffer (`T: std.Storable`)
    and yields elements in reverse encounter order.
- **Eager-at-call buffering (drains and buffers immediately when the method is called):**
  - `order_by(key)` / `order_by_with(policy)`, `group_by(key)` / `group_by_with(policy)`
    and `distinct_by(key)` / `distinct_by_with(policy)` drain the source and build their
    buffers at call time, returning `Lazy<VecIter<...>, ...>` cursors over the buffered
    result. This is required because a generic key callback `fn(T) -> K` cannot be
    stored in a field called inside `impl std.Iter::next` in Blood 0.0.26 (`view_escapes`).
  - Bounds: `order_by*` requires `T: std.Storable` and `K: std.Ord`; `group_by*`
    requires `T: std.Storable` and `K: std.Eq + std.Hash + std.Storable`; `distinct_by*`
    requires `T: std.Storable` and `K: std.Eq + std.Hash`. Ordering is stable ascending
    only (`std.Ord.cmp`: equal keys keep encounter order; `NaN` sorts last ascending);
    there is no lazy `then_by`, `then_by_descending` or `order_by_descending` —
    multi-key ordering uses a tuple/struct key selector such as
    `order_by({ p => (p.0, p.1) })`. `group_by`/`group_by_with` yield `(K, Vec<T>)`
    items with first-appearance keys and encounter-order buckets; `distinct_by` /
    `distinct_by_with` keep the first occurrence per key.

### Callback rules and policy traits (D-02, D-03)

Lazy stored callbacks live in adapter fields and therefore must be **capture-free `fn`
pointers**; Blood rejects capturing or effectful closures at compile time
(`unsupported closure` / `convention_mismatch`). The stored callback types are:

| Adapter parameter | Callback type | Notes |
|---|---|---|
| `where`, `take_while`, `skip_while` | `fn(T) -> bool` | read-borrows each element |
| `select` | `fn(move T) -> U` | consumes the element; write closure literals as `{ move x => ... }` |
| `filter_map` | `fn(move T) -> Option<U>` | consumes the element; `.None` skips |
| `select_many` | `fn(move T) -> J` with `J: std.Iter<U>` | consumes the element; inner iterator drained in order |
| `order_by`, `group_by`, `distinct_by` | `fn(T) -> K` | read-borrows the element; used only in eager-drained key adapters |

Stateful callbacks use the **policy traits** in root `namespace linq`:

- `linq.Pred<T>` — `fn check(p: Self, x: T) -> bool from {}` (used by `where_with`,
  `take_while_with`, `skip_while_with`).
- `linq.MapFn<T, U>` — `fn apply(m: Self, x: T) -> U from {}` (used by `select_with`,
  and as the policy key selector for `order_by_with`, `group_by_with`,
  `distinct_by_with`).
- `linq.FilterMapper<T, U>` — `fn apply(m: Self, x: T) -> Option<U> from {}` (used by
  `filter_map_with`).

Policy methods read-borrow their immutable state (`p: Self` / `m: Self`) and the item,
and promise an owned result with `from {}`; policy state stays immutable (aggregation
belongs in terminal inline closures), and the policy value is moved into the adapter
once and read-borrowed per item (no `Copy` bound). Because Blood has no method
overloading and `fn` pointers cannot implement traits, the policy form of a base
operator carries the `_with` suffix — `where_with`, `select_with`, `filter_map_with`,
`take_while_with`, `skip_while_with`, `order_by_with`, `group_by_with`,
`distinct_by_with` — and is documented as the policy form of that operator, not a
separate operator. Capturing inline closures are allowed only in terminals
(`aggregate`, `each`, `find`, `find_map`, `count_where`, `any_where`, `all_where`,
`position`, `min_by`, `max_by`, `to_map`, etc.) where they execute immediately; lazy
adapters accept only capture-free closure literals that coerce to the stored `fn`
pointers in the table above (or stateful policy structs via the `_with` forms). Lazy
adapters are infallible: `std.Iter::next` cannot fail, so no stored callback declares
`fails E` or `needs`.

Policy example:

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

### Source ownership and cloning (D-06)

| Source / converter | Parameter | Ownership / clone | Element type | Order |
|---|---|---|---|---|
| `linq.iter.from` | `move it: I` where `I: std.Iter<T>` | moves the iterator; no clone | `T` | source order |
| `from_vec` | `move v: Vec<T>` | moves the `Vec`, reverses it in place, no clone; `T: std.Storable` | `T` | `Vec` encounter order |
| `from_slice` | `xs: [T]` | clones each element; `T: std.Clone + std.Storable`; the source slice stays readable | `T` | slice order |
| `from_map` | `move m: Map<K, V>` | consumes the `Map` via `into_entries()`, no clone; `K: std.Storable`, `V: std.Storable` (no `Eq`/`Hash` bounds) | `(K, V)` | `Map` insertion order |
| `from_set` | `move s: Set<T>` | consumes the `Set` and clones items via `Set.items()`; `T: std.Clone + std.Storable` | `T` | `Set` order |
| `from_option` | `move o: Option<T>` | moves the payload, no clone; `T: std.Storable` | `T` | 0 or 1 element |
| `from_str` | `s: str` | owns copied `std.text.Char` scalars from `s.chars()`; the `str` stays usable | `std.text.Char` | scalar order |
| `from_chars` | `chars: std.text.Chars` | owns a copy of the concrete `Chars` (copies scalar-by-scalar) | `std.text.Char` | scalar order |
| `from_char_indices` | `ci: std.text.CharIndices` | owns copied `(byte_offset, char)` pairs | `(u64, std.text.Char)` | byte-offset order |

Std iterator sources (`std.Range`, `std.InclusiveRange`, a custom `I: std.Iter<T>` and
nested `Lazy` values) pass straight through `linq.iter.from`.

**Blood 0.0.26 limitation (`Chars`/`CharIndices` view holders).** `std.text.Chars` and
`std.text.CharIndices` hold a `view str` borrow, so a direct
`linq.iter.from(s.chars())` or `linq.iter.from(s.char_indices())` is type-correct only
for a concrete `for` loop or `Vec.extend`; generic terminals (`to_vec`, `count`, …)
over the resulting `Lazy<Chars, Char>` fail with `cannot_mutate_immutable_borrow`. Use
`from_str`, `from_chars` or `from_char_indices` for generic pipelines — those
converters own the copied scalars. `std.text.Char` also lacks `std.Eq`/`std.Hash` in
0.0.26, so Char-keyed maps remain unsupported (convert via `std.text.from_scalar` or
`.to_u64()` first).

### Terminal contract parity (D-05)

All lazy terminals consume `move s: Lazy<I, T>` and follow the existing Phase 1/2
empty/ties/NaN/overflow/error rules:

- `aggregate(init, f)` — canonical left fold `(move A, move T) -> A`; there are no
  `fold`/`reduce` aliases; empty returns `init`; a fallible callback (`fails E`)
  propagates the first failure via `?` and stops the traversal. `each(f)` is
  `(move T) -> () fails E` and performs zero calls on empty.
- `count()` / `count_where(pred)` return `u64` (`0` on empty); `to_vec` drains into an
  owned `Vec<T>`; `to_map(key, val)` computes the borrowing key selector `T -> K` first
  and fails `linq.Error.DuplicateKey` before the moving value selector `(move T) -> V`
  runs (D-14 parity); `to_set` (`T: std.Eq + std.Hash`) deduplicates in encounter order.
- `any`, `any_where`, `all_where` short-circuit; empty `any`/`any_where` is `false`,
  `all_where` is vacuously `true`, and `any()` pulls at most one element.
- `find`, `find_map`, `position` return `Option` (0-based `u64` position; short-circuit
  at the first match; `find_map` consumes `T` and skips `.None`).
- `min`/`max`/`min_by`/`max_by` return `Option<T>` (no `fails` row); ties keep the first
  encountered element and `NaN` loses to an ordered element (all-NaN keeps the first);
  `sum` folds with `linq.Num.checked_add`, returns `linq.Num.zero()` on empty and fails
  `std.Overflow` on integer overflow; `average` accumulates `linq.Num.to_f64` in `f64`
  with a `u64` count, returns `f64` and fails `std.NotFound` on empty.
- `first`/`last`/`element_at(i)` fail `std.NotFound` on empty or out-of-range;
  `first_opt`/`last_opt`/`element_at_opt(i)` return `Option<T>`; `first_or_default`
  requires the explicit `T: std.Default` bound. `element_at` and `element_at_opt` scan
  with a `u64` equality counter without `Vec` indexing or subtraction, so empty inputs
  and `std.u64.MAX` never trap.
- `take`/`skip` use guarded `u64` countdowns (`take` returns `.None` before
  decrementing at `left == 0`; `skip` decrements only while `left > 0` and preserves a
  remaining count across transient `.None`), so neither decrements at zero and both are
  safe at `std.u64.MAX`.
- Lazy v1 has no `single`/`single_opt`, `contains`, `sequence_equal` or `to_lookup`.

### Result-item core (D-09)

- `collect_result()` consumes a `Lazy<I, Result<T, E>>` and returns
  `Result<Vec<T>, E>`, short-circuiting at the first `.Err` via `?` (later items are
  never pulled); an empty pipeline returns `.Ok` of an empty `Vec` and no `T: Clone`
  bound is required.
- `ok_values()` and `err_values()` are streaming zero-allocation adapters: `ok_values`
  yields only `.Ok` payloads and drops `.Err` items; `err_values` yields only `.Err`
  values and drops `.Ok` items; encounter order is preserved.
- `filter_map({ move r => r.ok() })` is the documented ok-projection recipe over a
  `Result`-item pipeline. Lazy stored callbacks remain infallible; errors travel as
  `Result` items and are collected or streamed here.

### Hash/NaN inheritance and combining notes (D-12 carried)

- `distinct`, `distinct_by`, `group_by`, `to_map` and `to_set` inherit the unseeded
  `std.Map`/`std.Set` hashing surface (HashDoS warning for untrusted keys) and the
  `NaN != NaN` limitation: repeated `NaN` keys insert separately (`distinct` over
  `[NaN, NaN, 1.0]` has length 3) and a `NaN` lookup misses. No runtime guard is added;
  the future untrusted-key path remains `std.SecureMap` or sort-based grouping.
- `select_many` flattens inner iterators (`fn(move T) -> J`, `J: std.Iter<U>`); use
  `linq.iter.from_vec` for `Vec` rows.
- `chain` is the lazy concatenation (`C# Concat` maps here); there is no `concat` alias
  (eager `concat` stays).
- `zip` stops at the shorter side; `index` yields `(u64, T)` starting at zero; `fuse`
  makes `.None` sticky.

## Query DSL (Form Q)

The method-chain query DSL lives in namespace `linq.query` and wraps the shared eager
core in two opaque move-only values: `Query<T>` over `Seq<T>` and `OrderedQuery<T>`
over `Ordered<T>`. Every rule below is pinned to the Phase 4 decisions (D-01..D-08)
and mirrors the Phase 2 eager contract; the full Form Q vocabulary and the C# query
syntax mapping live in
[`docs/operators.md`](operators.md#form-q-query-dsl-vocabulary-linqquery).

### Entry and wrapper (D-01)

- `linq.query.from(move s: linq.Seq<T>) -> Query<T>` is the single wrap entry. The
  source builders `linq.query.from_vec`, `linq.query.from_slice`,
  `linq.query.from_map`, `linq.query.from_set`, `linq.query.from_option`,
  `linq.query.from_str`, `linq.query.from_range` and
  `linq.query.from_range_inclusive` delegate to the matching `linq.from_*` eager
  constructors and wrap the result, so constructor ownership, clone rules and element
  order are exactly the eager ones (D-01).
- `Query<T>` is an opaque, move-only, single-use wrapper holding an owned
  `linq.Seq<T>` (`priv seq`). There are no accessors, no `@derive(Copy)` and no stored
  closures; every method consumes `move q: Query<T>`, so reusing a consumed query is a
  `use_after_move` compile error, exactly like `Seq<T>` (D-01).
- `OrderedQuery<T>` (see Ordering) is the same kind of opaque move-only wrapper around
  `linq.Ordered<T>`.

### Immediate evaluation and no duplication (D-02, D-08, DSL-04)

- There is **no deferred in-memory plan**: every clause executes immediately at call
  time against the owned `Seq<T>` / `Ordered<T>` and returns a new `Query` /
  `OrderedQuery`. `Query` holds no operation list, no key selector and no callback.
- Clauses delegate to the shared eager `Seq` / `Ordered` core with **no duplicated operator implementations**: each clause is a thin wrapper around the public eager method and inherits its ordering, tie, NaN, error, overflow and bound semantics.
- Capturing inline closures are allowed in Form Q because they execute immediately:
  side effects are observable before the next call or terminal runs (for example a
  counter incremented inside a `where` predicate reaches its final value as soon as
  the clause returns, before `to_vec()`).
- Fallible `where`, `select`, `each` and `aggregate` carry the implicit `fails E`
  row and propagate the first failure via `?`, stopping traversal; infallible
  callbacks need no failure row or `?`. `join` and `group_join` result selectors are
  infallible (`(move T, move I) -> R` and `(move T, move Vec<I>) -> R`), and
  `first` declares `fails { std.NotFound }`. Callback conventions (`T -> bool` read
  borrow, `(move T) -> U`, `(move T) -> Vec<U>`, `(move A, move T) -> A`) and trait
  bounds are inherited unchanged from the eager core.

### Clauses (D-02..D-06)

- **Filtering and projection (D-02):** `where(keep)` keeps matching elements in order
  (`T -> bool fails E`); `select(f)` projects each element (`(move T) -> U fails E`);
  `select_many(f)` flattens each projected `Vec<U>` in order
  (`(move T) -> Vec<U>`).
- **Joins (D-03):** `join(inner, outer_key, inner_key, result)` takes an inner
  `Query<I>` and is an inner join in outer-then-inner order with cartesian matches for
  duplicate keys; it requires `T: std.Clone + I: std.Clone`, `K: std.Eq + std.Hash`
  and an infallible result selector `(move T, move I) -> R`.
  `group_join(inner, outer_key, inner_key, result)` emits one owned `Vec<I>` bucket
  per outer element in outer order (empty when unmatched); it requires only
  `I: std.Clone` (no `T: Clone`) and an infallible result selector
  `(move T, move Vec<I>) -> R`. `Option` keys match `None == None` in memory (the
  SQL `NULL` caveat stays).
- **Set operators (D-06):** `distinct()` keeps the first occurrence of each element
  and `distinct_by(key)` the first occurrence per key, both in first-occurrence order,
  delegating to the eager `Seq` operators (`T: std.Eq + std.Hash` or
  `K: std.Eq + std.Hash`, no `T: Clone`).
- **`let_` (D-06):** `let_(f)` computes an intermediate value while preserving the
  original element and returns `Query<(T, U)>` — the tuple projection
  `(original, computed)` replacing C# range-variable binding. The callback is
  `T -> U` (read borrow, no `T: Clone` bound). `let_` is the canonical name because
  `let` is a Blood keyword; there is no `with` alias.
- **Grouping (D-04):** `group_by(key)` returns `Map<K, Vec<T>>` with keys in
  first-appearance order and encounter-order buckets — exact eager parity.
  `group_by_into(key, f)` is the single fixed continuation form (form C):
  `f: (move Query<(K, Vec<T>)>) -> Query<U>` receives a query over the grouped
  `(K, Vec<T>)` entries and returns `Query<U>`.
- **Continuations (D-04):** `into(f)` applies an infallible immediate continuation
  `(move Query<T>) -> Query<U>` and returns its result unchanged. Both `into` and
  `group_by_into` invoke the inline closure immediately and never store it, so
  capturing closures are allowed. Because forwarding failures from a continuation is
  rejected by the compiler, fallible operations inside a continuation must be handled
  inside the closure (for example with `try`/`match`) or outside it; there is no
  fallible continuation variant.

### Ordering (D-05)

- `order_by(key)` / `order_by_descending(key)` return `OrderedQuery<T>` over
  `linq.Ordered<T>` (`K: std.Ord`, borrowing key selector) carrying tie-group
  metadata.
- `then_by(key)` / `then_by_descending(key)` refine ties only and stay stably sorted;
  `order_by` / `order_by_descending` on an `OrderedQuery` re-sort the query and discard
  the prior tie metadata, returning a fresh `OrderedQuery<T>`.
- NaN follows `std.Ord`: NaN keys sort last ascending and first descending.
- Every non-ordering clause on `OrderedQuery` (`where`, `select`, `select_many`,
  `join`, `group_join`, `distinct`, `distinct_by`, `let_`) delegates to the eager
  `Ordered` operator and returns a plain `Query` — tie metadata is dropped exactly
  like eager `Ordered`; `group_by` returns `Map`. `into` and `group_by_into` exist on
  `Query` only.

### Terminals (D-07)

`to_vec`, `count`, `count_where`, `any`, `any_where`, `all_where`, `first`,
`first_opt`, `first_or_default`, `each` and `aggregate` are available on both
`Query<T>` and `OrderedQuery<T>` and delegate to the matching eager terminal with
inherited empty/error/overflow/ties semantics:

- `to_vec` materializes an owned `Vec<T>`; `count` returns `u64`;
  `count_where(pred)` counts read-borrow matches.
- `any()` / `any_where(pred)` short-circuit at the first match and return `false` on
  empty; `all_where(pred)` short-circuits at the first mismatch and is vacuously
  `true` on empty; there is no predicate-less `all()`.
- `first` fails `std.NotFound` on empty; `first_opt` returns `Option<T>`;
  `first_or_default` requires the explicit `T: std.Default` bound.
- `each(f)` (`(move T) -> () fails E`) visits in order with zero calls on empty;
  `aggregate(init, f)` is a left fold `(move A, move T) -> A fails E` returning `init`
  on empty. Both propagate the first failure via `?`.

### Limitations (carried D-12)

- `group_by`, `group_by_into`, `join`, `group_join`, `distinct` and `distinct_by`
  inherit the unseeded `std.Map` / `std.Set` hashing surface and its HashDoS warning
  for untrusted keys (the future untrusted-key path remains `std.SecureMap` or
  sort-based grouping), plus the `NaN != NaN` limitation with no runtime guard
  (repeated NaN keys insert separately and a NaN lookup misses).
- Inputs are caller-sized in-memory collections: Form Q is eager with no hidden
  deferred buffering, so allocation and join/cartesian match counts are determined by
  the caller's input sizes.
- Form Q is in-memory only: there is no compiler query syntax, no macros, no stored
  closures and no SQL translation from `linq.query`; the typed SQL builder is a
  separate later form.

## Typed SQL builder (Form S)

The typed SQL builder lives in namespace `linq.sql` (`src/sql_expr.blood` and
`src/sql_select.blood`) and builds `sql.Query` values over the runtime
dependency `pkg/sql`. Every rule below is pinned to the Phase 5 decisions
(D-01..D-10); the full build guide is
[docs/sql-builder.md](sql-builder.md) and the vocabulary, naming rules and
mapping live in
[docs/operators.md](operators.md#form-s-typed-sql-vocabulary-linqsql). The
write builders, execution helpers and transaction interop are specified in
the next section.

### Deferred error build model (D-02, D-08)

- Builder and predicate methods are infallible: the first `sql.Error` is
  recorded and later appends are no-ops (**first error wins**). The error
  surfaces when the query is built (`build(dialect)` / `to_sql(dialect)`), or
  is inspected without building via `to_query().is_ok()`.
- An **errored query is never treated as empty**: `where`, `having`,
  `where_if` and `not` preserve an errored predicate so its deferred error is
  never silently dropped (empty ok predicates are the only omitted case).
- Invalid identifiers and aliases, `u64` values above `i64::MAX`, `None`
  operands in ordering or `between`, empty `from_query` sources,
  empty/errored join `ON` predicates, SQLite `INTERSECT ALL` / `EXCEPT ALL`
  and compound restrictions all record `sql.Error.Usage`.

### Strict `Option` typing, 3VL and empty predicate semantics (D-03)

- Operand types are tied to the column type `T` via `ColumnRef<T>` /
  `Operand<T>`: `eq`..`ge` on a nullable `Col<Option<U>>` require `Option<U>`
  operands (`Some(v)` binds `v`, `None` maps to the null test); there is no
  implicit unwrapping and non-nullable columns reject `Option` operands.
  `eq_opt`/`ne_opt`/`lt_opt`/`le_opt`/`gt_opt`/`ge_opt` compare a nullable
  `Option<U>` column/expression with a plain `U` value, `Col<U>` or `Expr<U>`
  (SQL 3VL: NULL yields UNKNOWN).
- `eq(col, None)` renders `IS NULL` and `ne(col, None)` renders `IS NOT NULL`;
  the builder **never renders `= NULL`** and never relies on SQL three-valued
  logic (3VL) for `None` equality.
- Ordering comparisons (`lt`/`le`/`gt`/`ge`) and `between` with a `None`
  operand record deferred `sql.Error.Usage` instead of binding a NULL.
- Empty membership semantics match `pkg/sql`: `in_list(col, [])` renders
  `1 = 0`; `not_in_list(col, [])` renders `1 = 1`. Lists with NULL elements
  bind NULLs and follow standard SQL 3VL (comparisons against NULL are
  unknown).
- `opt(Option.None, f)` returns an empty query without invoking `f`;
  `where_if(cond, pred)` returns `pred` when true and an empty query when
  false and `pred` is ok, while an errored predicate is preserved when false.
- `and`/`or` delegate to `pkg/sql` (`and_all`/`or_all`): a single predicate
  renders unwrapped, two or more are parenthesized; `not` wraps `NOT (...)`.

### SQL vs in-memory divergence (D-08)

Form S has **no 1:1 equivalence** with the in-memory forms for `group_by`,
`join`, `contains` or `order_by`:

- SQL `NULL` never equals `NULL`; `None == None` in memory does not carry
  over to SQL filters (`IS NULL` / `IS NOT NULL` are explicit).
- Collation and text comparison, `LIKE` case sensitivity (SQLite ASCII
  case-insensitive, PostgreSQL case-sensitive) and NULL ordering defaults
  differ by dialect: `asc` emits `ASC NULLS LAST`; `desc` emits plain `DESC`
  (PostgreSQL NULLs first and index-friendly, SQLite NULLs last); `order(...)`
  selects explicit placement.
- `COUNT(*)` counts rows including NULLs while `COUNT(col)` ignores NULLs;
  `SUM`/`AVG`/`MIN`/`MAX` ignore NULLs and return SQL NULL on empty/all-NULL
  input.
- SQL `ORDER BY` without a unique tie-breaker does not guarantee stable tie
  ordering; add a key tie-breaker for deterministic paging.

### Joins, grouping and set-operation rules (D-05..D-07)

- `join` is the single canonical inner join rendering `INNER JOIN <table> AS
  <alias> ON <on>` (C# `Join` analogue); `left_join` renders `LEFT JOIN`.
  There is no second inner-join alias; right/full joins are out of v1.
- Join table handles are trusted `sql.Query` values (`T.table()` or validated
  `sql.ident`), aliases flow through `push_ident`, and the typed ON predicate
  should use alias-qualified columns (`col_as`) because bare `T.c().col`
  renders an unqualified column name.
- Joins render in call order; an empty or errored ON records deferred
  `sql.Error.Usage`.
- `group_by(col)` chains columns in call order; `having(pred)` combines with
  `AND`; aggregate expressions (`count_all`, `count`, `sum`, `avg`, `min`,
  `max`) are usable in projections, `HAVING` and `ORDER BY`. `sum` casts
  integer columns to `BIGINT` and `avg` casts to `DOUBLE PRECISION` (both
  require `T: NumericCast`; overflow is a database error), so SQLite and
  PostgreSQL decode the documented number types. The builder does not validate
  grouped-column rules; the database rejects invalid SQL.
- Set operations (`union`, `union_all`, `intersect`, `intersect_all`,
  `except`, `except_all`) apply outer `order_by`/`limit`/`offset`/`first`,
  `with` and `with_prepare` to the whole compound. A first-arm tail before a
  set operation, or a second arm that is compound/has a CTE/has a tail, records
  deferred `sql.Error.Usage`; `count()` wraps a compound in a subquery and
  counts its rows. `for_update(mode)` attaches `FOR UPDATE` / `SKIP LOCKED` /
  `NOWAIT` on PostgreSQL; SQLite rejects locking queries with
  `sql.Error.Usage`, compound queries reject locking, and `count()` clears the
  lock. Body mutators
  after a set operation (`select*`, `distinct`, `where*`, `group_by`,
  `having`, `join`, `left_join`) are rejected with deferred `sql.Error.Usage`
  while outer tail, `with` and `with_prepare` remain allowed.
- `INTERSECT ALL` and `EXCEPT ALL` are gated on SQLite with deferred
  `sql.Error.Usage` (explicit dialect check because `sql.DialectCaps` has no
  set-operation `ALL` flag) and render on PostgreSQL; `UNION ALL` works on
  both. Mixed set-op precedence differs by dialect (SQLite left-to-right,
  PostgreSQL `INTERSECT` binds tighter): wrap mixed operations in a subquery.
- `WITH RECURSIVE` and CTE column lists are not supported in v1.

### Rendering invariants and bind limit (D-02, D-08, SQL-10)

- All SQL text is assembled through the public `pkg/sql` `QueryBuilder` /
  `Query` API (`begin`, `lit`, `push_query`, `push_to_val`, `push_val`,
  `push_ident`, `record_error`, `finish`) and rendered only by
  `sql.Query.build(dialect)`. There is no hand-built SQL string; `UpdateQ`
  renders its own `sql.Query` directly without placeholder re-encoding and
  `src/` does not call `sql.internal.*`.
- Every value is a bound `sql.Val` parameter and never appears in SQL text.
- Identifiers are validated through `pkg/sql` (`^[A-Za-z_][A-Za-z0-9_]*$`,
  128-byte maximum) and quoted double on SQLite/PostgreSQL; identifiers come
  only from typed `Col`/`Table` handles or validated `sql.ident`/`push_ident`.
  Every `sql.Query` argument is a trusted SQL-fragment input: `select_query`
  projections, `from_query` sources, join `table` / `on` positions, predicates
  (`where`, `where_if`, `having`, `and`/`or`/`not`, `opt` closure results,
  `case_when`/`SearchedCase.when` conditions) and `order_by` items. Pass only
  builder output, typed handles (`T.table()`, `T.cols_as(...)`) or fixed
  validated fragments; never pass raw user input through `sql.frag` /
  `sql.unsafe_raw` in any of these positions. `from_subquery` takes a typed
  `SelectQ` plus a validated alias. Typed columns passed to `select`,
  `select_as` and `group_by` are checked at render time against the query's
  `from`/`join` tables (`T.table()`/validated join handles): a foreign table
  records deferred `sql.Error.Usage`; columns from a table joined after the
  projection are allowed. Opaque sources (`from_query`/`from_cte`/
  `from_subquery`) and raw `sql.Query` predicates/orderings are not checked.
- Placeholders are `?` for SQLite and `$1`, `$2`, ... for PostgreSQL;
  subqueries, CTE bodies and compound arms splice `sql.Query` through
  `push_query`, which rebases `$n` placeholders and propagates deferred
  errors.
- `build(dialect)` enforces dialect gates and a **bind limit** check:
  `params.len() <= dialect.caps().max_bind_params`, failing with
  `sql.Error.Usage` when exceeded. Limits are SQLite `32,766`, PostgreSQL
  `32,767`, and MySQL/DuckDB `65,535`. There is no fake in-query IN chunking:
  larger sets require multiple statements/queries (or `pkg/sql`
  `sql.insert_many_chunked` for bulk inserts) or explicit partitioning.

### `to_query` vs `to_query_for` execution contract (D-02, SQL-15)

- `to_query()` renders the dialect-neutral form: offset-only queries use the
  portable `LIMIT ? OFFSET ?` sentinel (`9223372036854775807`) and no dialect
  gates or bind-limit check runs. It is for preview and composition only.
- `to_query_for(dialect)` renders the dialect-native form (SQLite
  `LIMIT -1 OFFSET ?`, PostgreSQL `OFFSET $n`), applies the same gates and
  bind-limit check as `build`, and returns an errored `sql.Query` (preserving
  `PrepareMode`) when they fail.
- Execution must use `to_query_for(Db.dialect())` or `build(dialect)` so
  dialect-native offset forms, gated errors and bind limits are preserved.

### Static/dynamic-shape caching and `with_prepare` (D-08)

- Typed handles (`T.table()`, `T.cols()`, `T.cols_as(alias)`, `sql.Col<T>`,
  `Col.of`, `col_as`) keep the static-shape flag for automatic statement
  caching under `sql.PrepareMode.Auto`.
- Identifiers through `push_ident`/`sql.ident` (aliases in `from_as`, joins,
  `select_as`, CTE names, `from_cte`, `count()`'s `"count"` alias),
  `sql.unsafe_raw`, and `in_list`/`not_in_list` mark the query dynamic-shape.
- `UpdateQ` keeps static/dynamic query shape from its own rendered clauses and
  WHERE predicates in `to_query`/`to_query_for` and execution, so
  `PrepareMode.Auto` skips automatic caching for dynamic shapes.
- `with_prepare(mode)` attaches a `sql.PrepareMode` and propagates it through
  `to_query`, `to_query_for` and `build`; use `sql.PrepareMode.Always` to
  cache dynamic-shape queries.

### pkg/sql boundaries (D-01, D-10, SQL-15)

- `@derive(sql.Table)` / `@derive(sql.Row)` remain the only schema and row
  sources; `sql.migrate` is not duplicated. `T.create_table_sql(dialect)`
  exposes derive DDL for test setup.
- `sql.Row` decode requires explicit column aliases (duplicate or missing
  column names are `sql.Error.Decode`); `count()` projects `COUNT(*) AS
  "count"` for a portable column name.
- `sql.Patch`, `sql.FieldPatch`, `sql.Tx` and the execution helpers
  (`exec`/`query_as`/`query_one`/`query_opt`/`scalar`/`scalar_opt`) are
  specified in the next section and in [docs/sql-builder.md](sql-builder.md).
- `sql.Recorder(dialect)` / `sql.RecorderCtrl` is the in-memory `sql.Db` test
  double used to assert recorded SQL and parameters against `build(dialect)`.
- `sql.pg` (with `pg`, `tls`, `tls.io`) is a **test-only** dependency with
  pre-alpha `unaudited` crypto/TLS and is never a runtime dependency; `pkg/sql`
  is the only runtime dependency of `linq`.

### Rows, relations and query tags (Phase 11/13)

- `SelectQ.into<T, R>()` replaces projections with static-shape `R.columns()` handles in order;
  empty `R.columns()` or an unknown column on a known main table (no joins/opaque source) records
  deferred `sql.Error.Usage` before any database call; first deferred error wins; compounds are
  rejected. Joined/opaque sources skip membership validation and render bare identifiers.
- `Joined<A, B>` (`pub left: A`, `pub right: Option<B>`) implements `sql.Row` with `a_<col>` and
  `b_<col>` requested columns; `SelectQ.select_joined<T, A, B>(a_alias, b_alias)` replaces
  projections with `"alias"."col" AS "prefix_col"` static-shape handles and binds no values. Left
  join decodes `right: None` when all mapped B cells are SQL `NULL`; a matched B row whose every
  selected column is `NULL` is indistinguishable from no match.
- `SelectQ.load_by` / `load_by_opt` deduplicate keys in first-seen order, run **zero** statements
  for an empty key list, preserve the base query's filters/order, chunk keys to fit
  `max_bind_params` (SQLite also caps at 14,000 IDs and a 32,000-token budget), and run one
  `SELECT ... WHERE key_col IN (...)` per chunk with static-shape bound predicates. Results are
  `Map<K, Vec<R>>` in first-appearance key order and encounter-order buckets; missing keys are
  omitted. `load_by_opt` takes a nullable `ColumnRef<Option<K>>` and `R -> Option<K>`, drops NULL
  keys, and returns `Map<K, Vec<R>>` keyed by non-null `K`.
- `tag_query(q, tag)` validates 1–64 ASCII `[A-Za-z0-9_.:-]` and prefixes `/*tag*/ ` to SQL;
  appears in `sql.SlowLog` `sql` output and keeps static/dynamic shape and `PrepareMode`, so
  prepared statements stay enabled. Invalid tags record deferred `sql.Error.Usage`.

### Paging, safe writes and search (Phase 12)

- **Keyset paging (ORM-05):** `SelectQ.keyset() -> KeysetQ<T>`, `key_asc`/`key_desc` mix asc/desc
  key columns, `after`/`before` take `[sql.Val]` cursor values, `where`/`where_required`/`limit`
  add filters/limit, `query_as<R>()` executes a page (backward pages are reversed to canonical
  order), and
  `each_batch<R, E>(batch_size, f)` iterates keyset pages until empty. The last key must be
  non-nullable and unique in a known main table (validated via `T.column_defs()` before the DB);
  column metadata validation is skipped for joined/opaque sources. Values bind as parameters;
  keyset pages visit every row once even with duplicate sort values. Cursor predicates use
  prefix-safe lexicographic OR/AND comparisons; index order is tested with live PostgreSQL
  `EXPLAIN`.
- **Versioned update (ORM-06):** `UpdateQ.versioned(col, seen) -> VersionedUpdateQ<T>` adds
  `WHERE ... AND col = seen` atomically and returns `UpdateOutcome.Updated { rows }`, `Stale` (row
  exists under the base predicate, version differed) or `NotFound` (no base row). Concurrent
  same-version writers produce exactly one `Updated` and one `Stale`.
- **Chunked writes and reads (ORM-07):** `InsertQ.exec_chunked()` / `exec_chunked_with(max_params)`
  split rows by bind limit and column count, run one transaction (savepoint under `sql.InTx`),
  roll back all chunks on any failure, return total affected rows, reject duplicate conflict-target
  keys within one `DO UPDATE` chunk with `sql.Error.Constraint`, and do not support `RETURNING`.
  `KeysetQ.each_batch<R, E>(batch_size, f)` bounds memory per page; live PostgreSQL 1,000,000-row
  measurement and SQLite `@budget` probe are recorded in `docs/production-proof.md`.
- **Fail-closed filter (ORM-08):** `where_required(pred)` on `SelectQ`/`KeysetQ`/`UpdateQ`/`DeleteQ`
  records `sql.Error.Usage` on an empty, blank or whitespace-only predicate (and preserves an
  errored predicate's own error) instead of omitting it; existing `where` semantics are unchanged.
  `KeysetQ.where_required` preserves `after`/`before`/`limit`, `query_as` and `each_batch`, and
  fails before any database call. A guard added with `SelectQ.where_required` before `.keyset()`
  stays active through `.keyset()`.
- **Escaped text search (ORM-09):** `contains(col, needle)`, `starts_with(col, prefix)` and
  `ends_with(col, suffix)` bind text and escape `%`, `_` and `\`, rendering `LIKE ? ESCAPE '\'`;
  hostile text stays a parameter and cannot widen the match.

## Typed SQL writes, execution and transactions (Form S)

`linq.sql` completes the Form S lifecycle on Blood 0.0.26 with typed write
builders (`InsertQ<T>`, `UpdateQ<T>`, `DeleteQ<T>`), execution helpers and
explicit `pkg/sql` transaction interop. The build guidance and examples live
in [docs/sql-builder.md](sql-builder.md); the operator vocabulary, naming
rules and C# mapping live in
[docs/operators.md](operators.md#form-s-typed-sql-vocabulary-linqsql). All
rules below are pinned to the Phase 6 decisions (D-01..D-10); writes add no
new dependency (`pkg/sql` remains the only runtime dependency).

### Write builder model and deferred errors (D-01..D-04)

- All write builder methods are infallible and follow the deferred
  first-error-wins model: the first `sql.Error` is recorded and later
  appends are no-ops. The error surfaces at `build`/`to_sql` or at an
  execution method (`exec`/`returning_*`); `to_query().is_ok()` inspects the
  deferred state without building.
- `to_query()` is a dialect-neutral preview without dialect gates or the
  bind-limit check. `to_query_for(dialect)` renders the target dialect,
  applies `DialectCaps` gates and the bind limit (`params.len() <=
  max_bind_params`), and returns an errored `sql.Query` preserving
  `PrepareMode` on failure. `build(dialect)` / `to_sql(dialect)` return
  `(str, Vec<sql.Val>)` / `str` with the same gates and bind limit.
- Every value binds as a `sql.Val` parameter; every identifier flows from
  `@derive(sql.Table)` / `sql.Col<T>` or validated `sql.ident`/`push_ident`.
  SQL text is produced only through `pkg/sql` `QueryBuilder`/`Query.build`.
- Structural guards: the first deferred error wins; empty/blank/errored
  WHERE predicates are never silently dropped; `UpdateQ` and `DeleteQ` refuse
  zero WHERE predicates without `allow_unbounded()`; `UpdateQ` refuses zero
  SET columns.
- Column table ownership: typed `sql.Col` handles passed to
  `InsertQ.set`/`set_many`/`on_conflict`/`do_update`,
  `UpdateQ.set`/`set_expr`/`set_null`/`set_default`/`set_if_some`/`set_patch`/
  `where_eq`, and `DeleteQ.where_eq` must satisfy
  `sql.Col.table(col) == T.table_name()`; a foreign handle records deferred
  `sql.Error.Usage`. Typed `SelectQ.select`/`select_as`/`group_by` columns are
  checked at render against `from`/`join` tables (columns from tables joined
  later are accepted; opaque `from_query`/`from_cte`/`from_subquery` sources
  and raw fragments are not checked). Computed `Expr` operands without table
  metadata, `@derive(sql.Patch)` field names, and arbitrary `where(pred)`
  fragments are not checked.
- `returning_star()` appends `RETURNING *`. `returning_one<R: sql.Row>()`,
  `returning_opt<R>()` and `returning_all<R>()` default to
  `RETURNING <R.columns()>` (each name validated via `push_ident`) unless
  `returning_star()` was called; empty `R.columns()` fails
  `sql.Error.Usage`. `has_returning` gates both forms.
- Callers use annotated binding inference (`let rows: Vec<T> = q.query_as()?`,
  `let row: T = q.returning_one()?`, ...) because Blood 0.0.26 requires all
  type arguments on generic-receiver methods.

### INSERT and upsert rules (D-01, D-04, SQL-06, SQL-09)

- `linq.sql.insert<T>()` starts from `T.table()`. `set(col, value)` binds a
  single-row value (`sql.Col<U>`, `U: sql.ToVal`); `set_many(col, [U])`
  binds a multi-row column (non-empty; all columns share the same row count;
  parameters bind row-major in call-order columns); `default_values()`
  renders `INSERT INTO <table> DEFAULT VALUES`.
- Deferred `sql.Error.Usage` (first error wins) is recorded for duplicate
  columns, `set` mixing with a multi-row `set_many` count other than 1,
  `set_many` row-count mismatch, empty `set_many` list, mixing
  `set`/`set_many` with `default_values()`, and `sql.ToVal` failures (for
  example `u64` above `i64::MAX`). An insert with no columns and no
  `default_values` fails at render.
- Upsert: `on_conflict(col)` appends a typed conflict-target column (repeat
  for multi-column targets; duplicates fail `Usage`). `do_nothing()` renders
  `ON CONFLICT (<targets>) DO NOTHING`; `do_update(col, value)` renders
  `ON CONFLICT (<targets>) DO UPDATE SET ...` (repeat for assignments, call
  order preserved; duplicate assignment columns fail `Usage`). Both require
  a conflict target; `do_nothing` rejects a prior `do_update` and vice
  versa. Any upsert mode requires `DialectCaps.has_on_conflict` (else
  deferred `sql.Error.Usage`).
- `do_update(col, value)` accepts an `Operand<U>`: a plain value binds as a
  parameter, `linq.sql.excluded(col)` renders the inserted row's value
  (`excluded.<col>`, including multi-row `set_many` inserts) and expressions
  render typed SQL; `do_update_excluded(col)` is shorthand for
  `do_update(col, excluded(col))`. Limits: no conflict `WHERE`, no
  partial-index/target filter, no multi-row chunking, and no combination of
  `default_values()` with an upsert action (`do_nothing`/`do_update` fails
  deferred `sql.Error.Usage` on every dialect because SQLite rejects
  `DEFAULT VALUES ON CONFLICT`). Large batches use multiple statements or
  `pkg/sql` `sql.insert_many`/`insert_many_chunked`.
- `InsertQ.with_prepare(mode)` propagates `sql.PrepareMode` through
  `to_query`/`to_query_for`/`build`/`exec`/`returning_*`.

### UPDATE and patch rules (D-02, SQL-07, SQL-15)

- `linq.sql.update<T>()` returns `UpdateQ<T>`, a move-chain builder with its
  own `sql.Query` renderer and deferred `Option<sql.Error>`; patch semantics
  stay delegated to `pkg/sql` `sql.Patch`/`sql.FieldPatch` through a dummy
  `sql.Update` accumulator whose SET assignments are extracted (without
  `sql.internal`).
- `set(col, value)` binds a `sql.Val`; `set_expr(col, expr)` assigns a typed
  expression (e.g. `add(age, 1i64)` -> `age = (age + ?)`); `set_null(col)`
  renders `col = NULL`;
  `set_default(col)` renders `col = DEFAULT` gated by
  `DialectCaps.has_set_default` (SQLite fails `sql.Error.Usage`, PostgreSQL
  renders `DEFAULT`); `set_if_some(col, opt)` drops the assignment on
  `Option.None` and assigns on `Option.Some(v)`. For nullable
  `sql.Col<Option<U>>` the option is `Option<Option<U>>`:
  `.Some(Option.Some(v))` sets, `.Some(Option.None)` sets `NULL`, `.None`
  skips. Duplicate columns fail `sql.Error.Usage`.
- Patch interop: `set_patch(col, patch, not_null: bool = false)` accepts
  `sql.FieldPatch<T>` / `std.FieldPatch<T>` via `sql.PatchField`;
  `apply_patch<P: sql.Patch>(patch)` calls `P.apply(patch, mut u)` for
  `@derive(sql.Patch)`. Semantics match `sql.patch_one`: `.Unchanged` skips;
  `.Clear`/`.Set(Val.Null)` renders `NULL` or fails `sql.Error.Constraint`
  when `not_null` is true; `.Default` renders `DEFAULT` (`has_set_default`
  gate); `.Set(v)` binds `v`; field order is SET order; duplicate resolved
  columns are rejected by `@derive(sql.Patch)` at derive time, and any
  duplicate reaching `sql.Update` (for example from a custom `sql.Patch`
  implementation) fails `sql.Error.Usage` at apply time. An all-`Unchanged`
  patch leaves zero SET and fails `sql.Error.Usage`.
- WHERE: canonical `where(pred)` (the `sql.Update.where_query` analogue; no
  `where_query` alias), `where_eq(col, value)` (delegates to `linq.sql.eq`,
  `Option.None` -> `IS NULL`), `where_if(cond, pred)` (`false` drops an ok
  predicate, preserves an errored one). Empty/blank/errored predicates record
  deferred `sql.Error`; multiple predicates combine with `AND`.
- Unbounded guard: zero WHERE predicates fail `sql.Error.Usage` at
  build/exec unless `allow_unbounded()` is called.
- `returning_star()` appends `RETURNING *`. `UpdateQ` has no `with_prepare`
  (static-shape `sql.Query`s auto-cache under `PrepareMode.Auto`) and no
  explicit `returning_cols([str])`; `returning_*<R>` supplies the column
  list.
- `to_query()`/`to_query_for(dialect)` render `UpdateQ` directly into a
  dialect-neutral `sql.Query` (no placeholder re-encoding; raw `sql.frag` is
  trusted text). `to_query()` applies only structural guards (deferred error,
  non-empty SET, WHERE/unbounded) without dialect gates or the bind limit and
  preserves static/dynamic shape; `to_query_for(dialect)` applies
  `has_returning`/`has_set_default`, duplicate-column case checks on
  SQLite/MySQL/DuckDB and the bind limit, returning an errored `sql.Query`
  with `PrepareMode.Auto` on failure. `build`/`to_sql` use the same gates and
  limit. `exec`/`returning_*` render through `update_query_for(Db.dialect())`
  and run `sql.Query` runners.

### DELETE rules (D-03, SQL-08)

- `linq.sql.delete<T>()` returns `DeleteQ<T>`.
- Mandatory WHERE guard: with zero WHERE predicates, `build`/`to_sql`/
  `to_query_for`/`exec`/`returning_*` fail `sql.Error.Usage` unless
  `allow_unbounded()` is called.
- `where(pred)` rejects empty/blank/errored predicates with deferred
  `sql.Error.Usage` (never silently dropped); `where_if(cond, pred)` drops an
  ok predicate when false but preserves an errored predicate; `where_eq(col,
  value)` delegates to `linq.sql.eq` (`Option.None` -> `IS NULL`).
- `returning_star()` appends `RETURNING *` (gated by `has_returning`);
  `with_prepare(mode)` propagates `PrepareMode`.
- `to_query()` applies only the structural mandatory-WHERE guard;
  `to_query_for(dialect)` applies `has_returning` and the bind limit and
  returns an errored `sql.Query` preserving `PrepareMode`. `exec` returns the
  affected row count (`i64`); `returning_*<R>` decode returned rows.

### Execution contract (D-05, SQL-11, SQL-14)

- All execution helpers declare `needs { sql.Db } fails { sql.Error }` and
  propagate errors via `?`:
  - write builders: `exec()` (affected rows, `i64`) and
    `returning_one<R: sql.Row>()` / `returning_opt<R>()` /
    `returning_all<R>()` on `InsertQ`/`UpdateQ`/`DeleteQ`;
  - `SelectQ`: `query_as<T, R: sql.Row>() -> Vec<R>`,
    `query_one<T, R>() -> R`, `query_opt<T, R>() -> Option<R>`,
    `scalar<T, U: sql.FromVal>() -> U`,
    `scalar_opt<T, U>() -> Option<U>`.
- `SelectQ` helpers render through `q.to_query_for(sql.Db.dialect())` and
  call the matching `pkg/sql` `Query` runner, so `SelectQ` dialect gates,
  dialect-native offset forms and the bind-limit check apply before execution.
  `InsertQ` and `DeleteQ` helpers render through their internal
  `insert_query_for`/`delete_query_for` paths (the same structural rendering as
  `to_query_for`, plus default `RETURNING` columns for `returning_*`) and apply
  their dialect gates and bind-limit check before calling the `Query` runner.
  `UpdateQ.exec`/`returning_*` render through `update_query_for` (same
  structural guards, capability gates and bind-limit check as `to_query_for`,
  plus default `RETURNING` columns for `returning_*`) and call the matching
  `pkg/sql` `Query` runner. Deferred builder errors fail before any SQL runs.
- `pkg/sql` runner semantics: `query_one` fails `sql.Error.NotFound` on zero
  rows and `sql.Error.Decode` on more than one; `query_opt` returns `None` on
  zero rows and fails `Decode` on more than one; `scalar` fails `NotFound` on
  zero rows and `Decode` on non-single-column shape or decode failure;
  `scalar_opt` returns `None` for zero rows or a SQL `NULL` cell and fails
  `Decode` on more than one row/shape/decode error. `returning_*` decode with
  the same `sql.Row` rules (below).
- No free execution functions (`exec`/`query_as`/`query_one`/`query_opt`/
  `scalar`/`scalar_opt`) exist in `linq.sql` (they would shadow `pkg/sql` in
  `namespace linq`), and `SelectQ` has no `exec`. Bind annotated locals
  because generic-receiver methods require all type arguments:
  `let rows: Vec<T> = q.query_as()?`, `let one: T = q.query_one()?`.

### Transactions (D-05, D-06, SQL-11, SQL-12, SQL-15)

- There is no implicit transaction in `linq`: each execution helper outside an
  explicit transaction auto-commits. Transactions come from `pkg/sql`:
  `sql.tx` (`TxMode.Deferred`), `sql.tx_write` (`TxMode.Immediate`),
  `sql.tx_with(mode, body)` (`Deferred`/`Immediate`/`Exclusive`/`ReadOnly`),
  `sql.savepoint(body)`, `sql.tx_retry`/`sql.tx_retry_write`/
  `sql.tx_retry_with`, and the linear `sql.Tx` handle.
- `tx_with`/`tx`/`tx_write` commit on normal return, roll back on body error
  or commit failure (preserving the primary error), and `sql.Tx` is linear
  (cannot be dropped).
- Pattern A: `provide { sql.InTx(tx.id()) } { ... }` rebinds the ambient
  `sql.Db` so ordinary `needs { sql.Db }` helpers (`InsertQ.exec`,
  `SelectQ.query_as`, `UpdateQ.exec`, `DeleteQ.exec`, ...) run in the
  transaction and may be called directly inside the `InTx` block. The
  regular-helper-function rule applies to inline block-taking helpers
  (`sql.tx`, `sql.tx_write`, `sql.tx_with`, `sql.savepoint`,
  `sql.tx_retry_with`): invoke those from a regular `needs { sql.Db }` helper
  while `InTx` (or another stacked stateful `Db` layer such as `QueryBudget`/
  `SlowLog`) is provided, not directly in a stacked stateful closure. Under
  `InTx`, nested `begin`/`commit`/`rollback` become savepoints (`sp_1`,
  `sp_2`, ...), and `sql.exec_script` fails `sql.Error.Usage`.
- Pattern B: direct `sql.Tx.*` runners (`tx.exec`, `tx.query_as`/`query_one`/
  `query_opt`/`scalar`/`scalar_opt`, `tx.returning_*`,
  `sql.Tx.patch_one`) accept a rendered `sql.Query`; render with
  `to_query_for(sql.Db.dialect())` or `build`.
- A nested `sql.tx*` started without `InTx` opens a second transaction:
  SQLite fails `sql.Error.Busy`, PostgreSQL runs on another connection.
- Savepoints isolate nested failures (`sql.savepoint`; failing body rolls
  back only the savepoint); retries re-run the body only on
  `sql.Error.Busy`/`sql.Error.Timeout`, `attempts` is the total attempt
  count (`0` -> `Usage` before `Db`), the body returns `Result<T, E>` via
  `try`, and a commit `Timeout` repeats the body so it must be idempotent.

### Dialects, bind limits and capabilities (D-06, SQL-12, SQL-14)

- SQLite and PostgreSQL are both runtime `sql.Dialect` values; `DialectCaps`
  gates all optional features. SQLite `has_returning=true`,
  `has_on_conflict=true`, `has_set_default=false`, `dollar_params=false`,
  `max_bind_params=32_766`. PostgreSQL `has_returning=true`,
  `has_on_conflict=true`, `has_set_default=true`, `dollar_params=true`,
  `max_bind_params=32_767`. MySQL/DuckDB (`65_535`, MySQL
  `has_returning=false`/`has_on_conflict=false`) are best-effort, untested in
  v1.
- Bind-limit overflow fails `sql.Error.Usage` at `build`/`to_query_for` and
  on the `SelectQ`/`InsertQ`/`UpdateQ`/`DeleteQ` execution paths. There is no
  implicit chunking. Large batches use multiple statements or `pkg/sql`
  `sql.insert_many_chunked`.
- SQLite execution runs in `sql.sqlite.Memory` (test-only in this repo);
  PostgreSQL is covered by golden `build(.Postgres)` SQL,
  `sql.Recorder(.Postgres)` exact call/SQL/parameter assertions, a test-only
  `sql.pg` compile smoke and CI live PostgreSQL 18 tests enabled by
  `LINQ_PG_URL` (the shared suite, `EXPLAIN` index test, concurrent updates and
  locks). Locally live tests are skipped unless `LINQ_PG_URL` is set.
  `sql.pg`/`pg`/`tls`/`tls.io` carry pre-alpha **unaudited** crypto/TLS and are
  never runtime dependencies.
- `linq.sql.sum` casts integer results to `BIGINT` and `avg` casts to
  `DOUBLE PRECISION`, so PostgreSQL `NUMERIC` decoding no longer affects them;
  overflow is an error. PgBouncer transaction pooling requires
  `PoolConfig { stmt_cache: .Off }`.

### pkg/sql interop boundaries (D-07, D-08, SQL-15)

- `sql.Row` decode: `@derive(sql.Row)` matches by column name,
  `@sql.Row(column: "...")` aliases; missing or duplicate requested columns
  fail `sql.Error.Decode`; extra columns are ignored; `Option<T>` maps SQL
  `NULL` to `None`; `FromVal` types are strict (`SELECT 1` as `f64`/`str` ->
  `Decode`, `1.5` as `i64` -> `Decode`, `-1` as `u64` -> `Decode`, `1` as
  `bool` -> `Ok`).
- Patches: `sql.Patch`/`sql.FieldPatch`/`std.FieldPatch`/`@derive(sql.Patch)`
  semantics (`.Unchanged`/`.Clear`/`.Default`/`.Set`, `not_null`
  `Constraint`, `has_set_default` gate, field order = SET order);
  `sql.patch_one`/`sql.patch_opt`/`sql.Tx.patch_one` produce the same UPDATE
  SQL as `UpdateQ.apply_patch` + key predicate for the same patch.
- `sql.Recorder(dialect)`/`sql.RecorderCtrl` is the in-memory `sql.Db` test
  double: records `Dialect`, `Exec`, `Returning`, `Begin`, `TxExec`,
  `Commit`, `Rollback`, exposes queued rows/exec/errors (`push_rows`,
  `push_exec`, `push_rows_err`, `push_exec_err`, `push_begin`,
  `clear_calls`, `reset`), and recorded statements equal `build(dialect)` for
  non-offset-only queries.
- `sql.Tx`/`sql.InTx` are used directly (see Transactions); no wrapper and
  no implicit transaction.
- `sql.migrate` (forward-only, SHA-256 checksums),
  `sql.sqlite.MemoryWith(MemoryOptions { migrations })` and
  `@derive(sql.Table)` derived CRUD (`T.insert`/`find`/`update`/`delete`,
  `T.create_table_sql(dialect)`) coexist with `linq.sql` builders on the same
  database; no second schema/migration world exists.
- `sql.insert_many`/`sql.insert_many_chunked` (Db-coupled, `[str]` columns +
  encoder) cover bulk inserts with an implicit `TxMode.Immediate` transaction
  for multi-chunk batches (savepoint under `InTx`); they support no
  `RETURNING`, upsert, `default_values` or typed column selection.

### Consumer manifest and capabilities (D-09, D-10, PKG-05)

- `package.blood` omits a `caps` ceiling so consumers are not forced to
  request all five capabilities; the only runtime dependency is `pkg/sql`
  with `.Clock`.
- Build-only consumer manifest:

  ```text
  Dep { name: "linq", caps: [.Clock] }
  ```

  ```text
  Grant { via: ["linq", "sql"], caps: [.Clock] }
  ```

  A fresh Git consumer with those lines (and `Dep { name: "linq", source:
  .Git { ... }, caps: [.Clock] }`) resolves `pkg: 2 verified dependencies`
  and passes `blood check`. Build paths require only these lines.
- Execution adapter manifest: SQLite adds
  `Dep { name: "sql.sqlite", source: .Blood, caps: [.Clock, .Fs, .Stdio] }`
  + `Grant { via: ["sql.sqlite", "bsqlite"], caps: [.Clock, .Fs, .Stdio] }`
  and provides `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }`;
  PostgreSQL is consumer-supplied (`sql.pg` test-only in this repo):
  `Dep { name: "sql.pg", source: .Blood, caps: [.Clock, .Fs, .Net, .Random] }`
  + grants `Grant { via: ["sql.pg", "pg"], caps: [.Clock, .Fs, .Net, .Random] }`,
  `Grant { via: ["sql.pg", "tls"], caps: [.Fs] }`,
  `Grant { via: ["sql.pg", "pg", "tls.io"], caps: [.Fs, .Net] }` (with the
  unaudited crypto/TLS caveat).
- All four API forms (`linq`, `linq.iter`, `linq.query`, `linq.sql`) are
  exposed by the one `linq` package; `sql.sqlite`/`sql.pg` are never imported
  by non-test library sources.
