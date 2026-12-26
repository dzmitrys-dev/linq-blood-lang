# linq semantic contract (Blood 0.0.23)

This document freezes the observable semantics of the `linq` package for Blood 0.0.23.
Every later form (lazy `std.Iter` core, query DSL, typed SQL builder) must obey the
rules recorded here. It covers the complete Phase 2 eager surface: `Seq<T>`, the
`from_*` source constructors, the ordered builder `Ordered<T>`, the pipeline operators,
the terminals, the free generators and the borrowed-slice helpers listed in
[`docs/operators.md`](operators.md). Phase 2 decisions D-01..D-14 are referenced where
a rule was fixed.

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
  `std.text.Char` is not hashable in Blood 0.0.23 (see the `from_str` note below).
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
  0.0.23, so Char-keyed maps (for example `to_map` keyed by `from_str` output) are not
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
- `count`, `position`, and the indices produced by `index` use `u64`.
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
