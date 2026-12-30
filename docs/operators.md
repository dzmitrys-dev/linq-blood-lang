# linq operator vocabulary and C# mapping (Blood 0.0.28)

This document freezes the Phase 2 eager Form E operator vocabulary (`Seq<T>`), the
Phase 3 Form L lazy `linq.iter` vocabulary, the Phase 4 Form Q method-chain query
DSL `linq.query` vocabulary and the Form S typed SQL surface `linq.sql`
(builder, write builders, execution helpers and transaction interop), plus the
C# System.Linq mapping table, for the `linq` package on Blood 0.0.28. All four
surfaces are part of the shipped surface. Semantic details — ownership, empty
sequences, ties/ordering/NaN, errors, numeric policy, untrusted keys,
borrowed-slice helpers, the lazy one-shot/buffering rules, the Form Q
eager/immediate rules and the Form S build/write/execution/transaction
semantics — live in the semantic contract at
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
> Form L lazy (`linq.iter`) surface, the Form Q method-chain query DSL
> (`linq.query`) surface and the Form S typed SQL surface (`linq.sql` — typed
> builder, write builders, execution helpers and transaction interop) are
> documented below and are part of the shipped surface.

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

`Chars`/`CharIndices` hold `view str` in Blood 0.0.28: a direct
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

## Form Q query DSL vocabulary (linq.query)

The Form Q method-chain query DSL wraps the shared eager core in the namespace
`linq.query`. Every clause evaluates eagerly/immediately over the owned `Seq<T>` /
`Ordered<T>` and delegates to the shared eager operator (see
[docs/contract.md](contract.md#query-dsl-form-q)); there is no deferred plan and no
duplicated operator implementation. The full vocabulary is frozen below.

### Entry and wrappers

- `linq.query.from(move s: linq.Seq<T>) -> Query<T>` — wrap an owned eager `Seq<T>`
  (C# `AsQueryable` analogue; the only entry that takes `Seq<T>`).
- Source builders (free functions, fully qualified; each delegates to `linq.from_*`):
  `linq.query.from_vec`, `linq.query.from_slice`, `linq.query.from_map`,
  `linq.query.from_set`, `linq.query.from_option`, `linq.query.from_str`,
  `linq.query.from_range`, `linq.query.from_range_inclusive`.
- `Query<T>` — opaque, move-only, single-use wrapper holding an owned `linq.Seq<T>`
  (no accessor, no stored closure). `OrderedQuery<T>` — opaque move-only wrapper
  holding a `linq.Ordered<T>` carrying tie-group metadata.
- Attached constructors such as `Query.from(...)` / `q.from(...)` do not exist: the
  entry points are the free `linq.query.from*` functions only.

### Query clauses (declared on `Query<T>`)

| Clause | Delegates to | Bounds / behaviour |
|---|---|---|
| `where(keep)` | `Seq.where` | `T -> bool fails E`; order preserved; implicit `?` propagation |
| `select(f)` | `Seq.select` | `(move T) -> U fails E`; order preserved; implicit `?` propagation |
| `select_many(f)` | `Seq.select_many` | `(move T) -> Vec<U>`; flattens in order |
| `join(inner, outer_key, inner_key, result)` | `Seq.join` | `inner: Query<I>`; `T: Clone + I: Clone`, `K: Eq + Hash`; outer-then-inner order, cartesian duplicate matches, `None == None` in memory; infallible `(move T, move I) -> R` |
| `group_join(inner, outer_key, inner_key, result)` | `Seq.group_join` | `inner: Query<I>`; `I: Clone` only; owned `Vec<I>` bucket (empty when unmatched); infallible `(move T, move Vec<I>) -> R` |
| `distinct()` | `Seq.distinct` | `T: Eq + Hash`; first-occurrence order |
| `distinct_by(key)` | `Seq.distinct_by` | `K: Eq + Hash`; first-occurrence order |
| `let_(f)` | `Seq.select` | `T -> U`; returns `Query<(T, U)>` `(original, computed)`; no `T: Clone`; canonical `let_`, no `with` alias |
| `group_by(key)` | `Seq.group_by` | `K: Eq + Hash`; returns `Map<K, Vec<T>>` in first-appearance key order with encounter-order buckets |
| `group_by_into(key, f)` | `Seq.group_by` + `Map.into_entries` | single form C: `f: (move Query<(K, Vec<T>)>) -> Query<U>` invoked immediately |
| `into(f)` | inline call | infallible `(move Query<T>) -> Query<U>` invoked immediately; no stored closure |
| `order_by(key)` / `order_by_descending(key)` | `Seq.order_by*` | `K: Ord`; returns `OrderedQuery<T>` |

### Ordered clauses (declared on `OrderedQuery<T>`)

- Ordering refinements returning `OrderedQuery<T>`: `then_by(key)` and
  `then_by_descending(key)` refine ties stably; `order_by(key)` and
  `order_by_descending(key)` re-sort and discard prior tie metadata.
- Tie metadata drop: every non-ordering clause delegates to `Ordered.*` and returns a
  plain `Query` — `where`, `select`, `select_many`, `join`, `group_join`, `distinct`,
  `distinct_by`, `let_`; `group_by` returns `Map<K, Vec<T>>`. A following `then_by*`
  is unavailable after these clauses (compile-time). `into` / `group_by_into` are
  `Query`-only.
- NaN ordering follows `std.Ord` (last ascending, first descending).

### Terminals (on both `Query<T>` and `OrderedQuery<T>`)

`to_vec`, `count`, `count_where`, `any`, `any_where`, `all_where`, `first`,
`first_opt`, `first_or_default`, `each`, `aggregate` — each delegates immediately to
the matching eager terminal with inherited empty/error/overflow/ties semantics:
`first` fails `std.NotFound` on empty; `first_opt` returns `Option<T>`;
`first_or_default` requires `T: std.Default`; `all_where` is vacuously `true` on
empty; `aggregate` is a left fold returning `init` on empty; `each` and `aggregate`
propagate implicit `fails E` via `?`; there is no predicate-less `all()`.

### Form Q naming rules

- `let_` is the canonical name for the C# query `let` clause (no with alias).
  `let` is a Blood keyword, so the trailing underscore is part of the name; the
  result is the `(T, U)` tuple projection because Blood has no query range variables.
- `all_where` is the canonical predicate terminal and a predicate-less `all()` is
  absent; `_where` remains the predicate-terminal suffix.
- `group_by_into` has one fixed form (form C) and there is no fallible continuation
  variant.
- `q.from(...)` attached constructors do not exist; the entry is the free
  `linq.query.from*` function family.
- No aliases: no `filter`, `map`, `fold`, `reduce` or `first_or` aliases exist in
  Form Q.
- No `filter_map`, `index`, `take`, `skip`, `zip`, `concat`, `reverse` or set-operation
  clauses, and no `to_map`, `to_lookup`, `sum`, `average`, `single*`, `contains` or
  `sequence_equal` terminals in the DSL. Form Q is eager/immediate with no deferred
  in-memory plan; Form L covers lazy pipelines.

## Form S typed SQL vocabulary (linq.sql)

The Form S typed SQL surface lives in namespace `linq.sql` over `pkg/sql`: the
typed build path (`sql.Query` values built without a database), write builders
(INSERT/upsert, UPDATE/patch and DELETE with guards and `RETURNING`),
execution helpers and `pkg/sql` transaction interop. The full guide is
[docs/sql-builder.md](sql-builder.md); semantic rules live in
[docs/contract.md](contract.md#typed-sql-builder-form-s) and
[docs/contract.md](contract.md#typed-sql-writes-execution-and-transactions-form-s).

### Typed model handles

- `@derive(sql.Table)` / `@sql.Table(name: "...")` from `pkg/sql`;
  `T.c()`, `T.pk()`, `T.table()`, `T.cols()`, `T.cols_as(alias)`,
  `T.table_name()`, `T.pk_column()`, `T.column_defs()`,
  `T.create_table_sql(dialect)`, `sql.Col<T>`.
- `linq.sql.col(c)` (bare `"name"`), `linq.sql.col_as(c, alias)`
  (`"alias"."name"`), `sql.Col.of(c, alias)`; `linq.sql.val(x)` bound scalar.
- `linq.sql.ColumnRef<T>` (`write_column`, `column_table`) and
  `linq.sql.Operand<T>` (`write_expr`, `write_cmp`) are the typed predicate-handle
  traits: `sql.Col<T>` and `Expr<T>` implement both (`column_table` returns
  `Some(table)` for a `sql.Col<T>` and `None` for a computed `Expr<T>`), while
  primitive values, `Option<U>` and `sql.Val` implement `Operand<T>`.

### Predicates

`eq`, `ne`, `lt`, `le`, `gt`, `ge`, `like`, `not_like`, `is_null`,
`is_not_null`, `in_list`, `not_in_list`, `between`, `and`, `or`, `not`, `opt`,
`where_if` — typed by `ColumnRef<T>` / `Operand<T>`; column-to-column via
`col_as` or `sql.Col<T>` / `Expr<T>` operands. For a nullable `Option<T>`
column compared with a plain `T` value/column/expression use `eq_opt`,
`ne_opt`, `lt_opt`, `le_opt`, `gt_opt` or `ge_opt` (SQL 3VL: NULL yields
UNKNOWN). `NumericCast` maps numeric types for `sum`/`avg` casts
(`sum_cast_type`, `avg_cast_type`). `write_column`/`write_expr`
render typed references (`sql.Col<T>` or `Expr<T>`) into a `sql.QueryBuilder`,
`write_cmp` writes the comparison operator plus operand (values bind as
`sql.Val` parameters), and `column_table` exposes the owning table name when the
operand is a `sql.Col<T>`. `CompareOp` enumerates the typed
comparison operators (`Eq`, `Ne`, `Lt`, `Le`, `Gt`, `Ge`) carried by operands,
and `TextKind` is the marker trait for text-typed columns/operands (`str`,
`Option<str>`) accepted by `like` / `not_like` and `lower` / `upper`.

### SELECT builder functions

`linq.sql.from`, `from_as`, `from_query`, `from_cte`, `from_subquery`,
`select`, `select_as`, `select_query`, `distinct`, `where`, `where_if`,
`order_by`, `asc`, `desc`, `order`, `limit`, `offset`, `first`, `count`,
`for_update` (with `LockMode`: `ForUpdate`, `SkipLocked`, `NoWait`).
Typed columns passed to `select`/`select_as`/`group_by` are checked against
`from`/`join` tables at render time; a foreign table records
`sql.Error.Usage` before the database is reached. `desc` renders plain
`DESC` (PostgreSQL index-friendly, NULLs first there; SQLite keeps NULLs
last); `asc` renders `ASC NULLS LAST`. `count()` wraps a query with
`distinct`/`group_by`/`having`/`limit`/`offset`/set ops in a subquery and
counts its rows; a plain query renders plain `COUNT(*)`.

### Joins

`join` (canonical `INNER JOIN` with typed `ON` predicate and aliases),
`left_join` (`LEFT JOIN`).

### Grouping and aggregates

`group_by`, `having`, `count_all`, `count`, `sum`, `avg`, `min`, `max`
(typed `Expr<u64>` / `Expr<T>` / `Expr<f64>` aggregates usable in projections,
`having` and `order_by`). `sum` casts integer types to `BIGINT` and `avg`
casts to `DOUBLE PRECISION`; both require `linq.sql.NumericCast`, and overflow
is a database error.

### Extended SQL

`cte`, `with`, `exists`, `in_subquery`, `union`, `union_all`, `intersect`,
`intersect_all`, `except`, `except_all`. `Cte` is the owned CTE definition
(name plus body query) consumed by `with`, and `SetOp` enumerates the compound
kinds (`Union`, `UnionAll`, `Intersect`, `IntersectAll`, `Except`, `ExceptAll`).

### Scalar expressions

`add`, `sub`, `mul`, `div`, `lower`, `upper`, `coalesce`, `case_of`,
`case_when` with `.when` / `.else_` / `.end()` and `Expr.to_query` /
`Expr.build` / `Expr.to_sql`.

### Rows, relations and query tags

- `SelectQ.into<T, R>(...)`: project only `R.columns()` into a row type; unknown columns fail
  before the database when the main table is known.
- `Joined<A, B>` (`pub left: A`, `pub right: Option<B>`; implements `sql.Row` with `a_`/`b_`
  columns) and `SelectQ.select_joined<T, A, B>(a_alias, b_alias)`: decode two joined tables with
  colliding column names; a left join gives `Option<B>`.
- `SelectQ.load_by<T, K, R, C>(key_col, keys, key_fn)` and
  `SelectQ.load_by_opt<T, K, R, C>(key_col, keys, key_fn)`: deduplicated, chunked batched relation
  loading into `Map<K, Vec<R>>` with one statement per chunk and no statement for empty keys;
  `load_by_opt` handles nullable foreign keys.
- `tag_query(q: sql.Query, tag: str)`: prefix a fixed `/*tag*/ ` comment for `sql.SlowLog` while
  preserving static/dynamic shape and `PrepareMode` (prepared statements stay on).
- `SelectQ.keyset()` -> `KeysetQ<T>` with `key_asc`/`key_desc` (mixed directions), `after`/`before`
  ([sql.Val] cursors), `where`, `where_required`, `limit`, `to_query`/`to_query_for`/`build`/
  `to_sql`, `query_as`, `each_batch`: keyset paging that refuses nullable or non-unique last keys
  before the database; `where_required` fails closed before any query and `SelectQ.where_required`
  stays active through `.keyset()`.
- `UpdateQ.versioned(col, seen)` -> `VersionedUpdateQ<T>` with `exec_versioned() -> UpdateOutcome`
  (`Updated { rows }`, `Stale`, `NotFound`), plus query/build helpers.
- `InsertQ.exec_chunked()` / `exec_chunked_with(max_params)`: split large inserts/upserts into
  bind-limit chunks inside one transaction (all-or-nothing).
- `where_required(pred)` on `SelectQ`, `KeysetQ`, `UpdateQ` and `DeleteQ`: fail closed
  (`sql.Error.Usage`) on an empty/blank/errored predicate instead of dropping it; on `KeysetQ`
  applies to `query_as` and `each_batch` before any database call.
- `contains`, `starts_with`, `ends_with`: bind user text and escape `%`, `_` and `\` with
  `LIKE ? ESCAPE '\'`.

### Write builders

- `linq.sql.insert<T>()` -> `InsertQ<T>`: `set`, `set_many`, `default_values`,
  `on_conflict`, `do_nothing`, `do_update` (operand: value, `excluded(col)` or
  expression), `do_update_excluded`, `returning_star`, `with_prepare`,
  `to_query`, `to_query_for`, `build`, `to_sql`, `exec`, `returning_one`,
  `returning_opt`, `returning_all`; `ConflictMode` selects the upsert action
  (`None`, `DoNothing`, `DoUpdate`), and `excluded(col)` references the
  inserted row.
- `linq.sql.update<T>()` -> `UpdateQ<T>`: `set`, `set_expr`, `set_null`,
  `set_default`, `set_if_some`, `set_patch`, `apply_patch`, `where`,
  `where_if`, `where_eq`, `allow_unbounded`, `returning_star`, `to_query`,
  `to_query_for`, `build`, `to_sql`, `exec`, `returning_one`, `returning_opt`,
  `returning_all` (own direct renderer; no `with_prepare`, no explicit
  `returning_cols`).
- `linq.sql.delete<T>()` -> `DeleteQ<T>`: `where`, `where_if`, `where_eq`,
  `allow_unbounded`, `returning_star`, `with_prepare`, `to_query`,
  `to_query_for`, `build`, `to_sql`, `exec`, `returning_one`, `returning_opt`,
  `returning_all`.

Write builders share the deferred first-error-wins model, bind every value as
`sql.Val`, gate `RETURNING` on `has_returning`, upsert on `has_on_conflict`,
`set_default`/patch `.Default` on `has_set_default`, and reject exceedance of
`max_bind_params` on `build`/`to_query_for` and all execution paths (`SelectQ`,
`InsertQ`, `UpdateQ`, `DeleteQ`). Typed
`sql.Col` arguments to column methods must belong to `T` (`sql.Col.table(col)`
== `T.table_name()`); a foreign handle records deferred `sql.Error.Usage`.
`returning_one`/`returning_opt`/`returning_all<R: sql.Row>`
default to `RETURNING <R.columns()>` unless `returning_star()` was called. See
[docs/sql-builder.md](sql-builder.md#write-builders) and
[docs/contract.md](contract.md#typed-sql-writes-execution-and-transactions-form-s).

### Execution helpers

- `SelectQ`: `query_as`, `query_one`, `query_opt`, `scalar`, `scalar_opt`.
- Write builders: `exec` (affected rows `i64`) and `returning_one`,
  `returning_opt`, `returning_all`.
- Every helper declares `needs { sql.Db } fails { sql.Error }`, propagates with
  `?`, and fails deferred builder errors before any SQL executes. `SelectQ`
  helpers render through `to_query_for(sql.Db.dialect())`; `InsertQ`/`UpdateQ`/
  `DeleteQ` helpers render through their dialect-aware builder query paths
  (`insert_query_for`/`update_query_for`/`delete_query_for`; gates and bind
  limit enforced).
- Call with annotated bindings (`let rows: Vec<T> = q.query_as()?`,
  `let one: T = q.query_one()?`) because Blood 0.0.28 requires all type
  arguments on generic-receiver methods (`q.query_as<T>()` is invalid).
- There are no free execution functions in `linq.sql` (no free `exec`,
  `query_as`, `query_one`, `query_opt`, `scalar`, `scalar_opt`) and no
  `SelectQ.exec`.

### Transactions interop

- No implicit transaction: execution helpers outside a transaction auto-commit.
  Transactions are `pkg/sql` APIs: `sql.tx` (Deferred), `sql.tx_write`
  (Immediate), `sql.tx_with(mode, body)`, `sql.InTx(tx.id())`, `sql.Tx.*`
  (direct `exec`/`query_*`/`scalar*`/`returning_*`/`patch_one`),
  `sql.savepoint`, `sql.tx_retry` / `sql.tx_retry_write` / `sql.tx_retry_with`.
- Pattern A: `provide { sql.InTx(tx.id()) } { ... }` inside a `sql.tx` /
  `sql.tx_write` / `sql.tx_with` body rebinds `sql.Db` so ordinary
  `needs { sql.Db }` helpers (`InsertQ.exec`, `SelectQ.query_as`, ...) run in
  the transaction and may be called directly inside the `InTx` block; inline
  block-taking helpers (`sql.savepoint`, nested `sql.tx*`, `sql.tx_with`,
  `sql.tx_retry_with`) must be called from a regular `needs { sql.Db }`
  helper, not directly in a stacked stateful closure.
- Pattern B: direct `sql.Tx.*` calls take `q.to_query_for(sql.Db.dialect())`.
- Nested `sql.tx*` without `InTx` starts a second transaction (SQLite
  `sql.Error.Busy`, PostgreSQL another connection); under `InTx`, nested
  transaction calls become savepoints, and `sql.exec_script` fails
  `sql.Error.Usage`.

### Rendering

`to_query`, `to_query_for`, `with_prepare`, `build`, `to_sql`.

### Form S naming rules

- `join` is the canonical inner join and always renders `INNER JOIN`; there is
  no second inner-join alias (`inner_join`). `left_join` renders `LEFT JOIN`.
- Names mirror SQL clauses in `snake_case`: `select`, `select_as`,
  `select_query`, `distinct`, `where`, `where_if`, `order_by` (with `asc`,
  `desc`, `order`), `limit`, `offset`, `group_by`, `having`, `join`,
  `left_join`, `with`, `union` / `union_all` / `intersect` / `intersect_all` /
  `except` / `except_all`.
- `count_all()` is the `COUNT(*)` aggregate expression; `count(col)` is the
  `COUNT(col)` aggregate expression; `SelectQ.count()` projects
  `COUNT(*) AS "count"` and wraps complex queries in a subquery so it counts
  the rows the query returns.
- `first()` is the `LIMIT 1` helper; `val` / `col` / `col_as` are the typed
  expression entries.
- Write entries are free functions `insert`, `update` and `delete`; they return
  move-chain builders (`InsertQ`, `UpdateQ`, `DeleteQ`).
- Write WHERE methods are canonical `.where`, `.where_if` and `.where_eq`
  (`.where` is the `pkg/sql` `Update.where_query` analogue; there is no
  `where_query` alias).
- Upsert chain methods are `.on_conflict(col)` followed by `.do_nothing()` or
  `.do_update(col, value)` (value, `excluded(col)` or expression), with
  `.do_update_excluded(col)` and `linq.sql.excluded(col)`; upsert has no
  conflict filter/partial-index target forms.
- Locking uses `.for_update(mode)` with `LockMode` (`ForUpdate`, `SkipLocked`,
  `NoWait`); nullable comparisons use the `_opt` predicate suffix
  (`eq_opt`..`ge_opt`) separately from Option-returning `_opt` terminals.
- Write execution methods are `.exec()` and `.returning_one` /
  `.returning_opt` / `.returning_all`; `SelectQ` execution methods are
  `.query_as` / `.query_one` / `.query_opt` / `.scalar` / `.scalar_opt` only —
  there is no `SelectQ.exec` and no free `exec` / `query_*` / `scalar*`
  function in `linq.sql` (namespace shadowing).
- No aliases beyond the frozen set: no `inner_join`, `right_join`, `full_join`,
  `fetch`, `where_query` or SQL-specific suffix aliases exist; `UpdateQ` has
  no `with_prepare` and no explicit `returning_cols`, and there is no
  `SelectQ.exec`.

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

The table covers the Phase 1 and Phase 2 eager Form E surface; the Form L lazy rows
follow in [Form L mapping](#form-l-mapping), the Form Q query-DSL rows follow in
[Form Q mapping](#form-q-mapping) and the Form S typed SQL surface rows (builder,
writes, execution and transaction interop) follow in
[Form S mapping](#form-s-mapping). The `Notes` column records differences from
System.Linq; semantics are frozen in [docs/contract.md](contract.md).

| C# System.Linq | linq (Blood 0.0.28) | Notes |
|---|---|---|
| `Where` | `where` | predicate `T -> bool` (read-borrow); order preserved; accepts fallible callbacks (`fails E`, propagate via `?`) |
| `Select` | `select` | `(move T) -> U` (consumes); zero-clone; accepts fallible callbacks (`fails E`, propagate via `?`) |
| `Where` + `Select` fusion (documented addition, PKG-03) | `filter_map` | `(move T) -> Option<U>` predicate + projection in one pass (`None` skips); eager immediate; no `filter_map` alias in System.Linq |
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
| predicate search / projection lookup (no direct System.Linq name) | `find` / `find_map` | short-circuit scan returning `Option<T>` / `Option<U>`; `find_map` fuses predicate + projection; `position` returns the 0-based index |
| `Any` / `All` | `any` / `any_where` / `all_where` | no predicate-less `all()`; predicates short-circuit; empty `all_where` is `true` |
| `Count` | `count` / `count_where` | returns `u64`; empty is `0` |
| `Sum` | `sum` | `T: linq.Num`; folds with `checked_add`; integer overflow fails `std.Overflow`; empty -> `zero()`; floats follow IEEE (`NaN`/`Infinity` propagate) |
| `Average` | `average` | `T: linq.Num`; accumulates `f64` via `to_f64` and returns `f64`; empty fails `std.NotFound`; values above `2^53` lose precision; integer `sum` overflow is not inherited |
| numeric trait (no System.Linq trait) | `linq.Num.add` / `linq.Num.div` | trait methods on `linq.Num` alongside `zero`, `checked_add`, `to_f64`; `add`/`div` are plain `+`/`/` (checked-arithmetic traps) and are not used by `sum`/`average` |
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
| source conversions (no direct System.Linq constructor) | `from_vec` / `from_slice` / `from_map` / `from_set` / `from_option` / `from_str` / `from_range` / `from_range_inclusive` | native Blood source constructors (free `linq.from_*` and `Seq.from_*`): owned vec, borrowed-clone slice, map entries, set, optional 0/1, `str` chars, half-open and inclusive ranges |
| `Where`/`Select`/`Count`/`Any`/`All`/`FindIndex` over arrays | slice layer | free `where_slice_copy`, `where_slice_clone`, `select_slice`, `count_where_slice` plus scalar-only `CountExt<T>` (`count_where`, `any_where`, `all_where`, `position`); non-consuming `[T]`; arrays auto-borrow for free functions and need a `[T]` coercion for trait methods; typed literals required in trait-call closures, and non-`Copy` method-call predicates need an annotated parameter or typed local |

### Form L mapping

The lazy `linq.iter` surface mirrors the eager mapping with one-shot cursor semantics,
explicit streaming vs buffering timing, `Storable` bounds and callback/policy rules
from [docs/contract.md](contract.md). Streaming adapters are deferred and
zero-allocation; buffering adapters allocate and are noted below.

| C# System.Linq | linq Form L (`linq.iter`) | Notes |
|---|---|---|
| `AsEnumerable` | `linq.iter.from(it)` | lazy module entry wrapping any `I: std.Iter<T>`; closest analogue, no `IEnumerable` hierarchy; one-shot cursor |
| *(no direct C# analogue)* lazy sources | `from_vec` / `from_slice` / `from_map` / `from_set` / `from_option` / `from_str` / `from_chars` / `from_char_indices` | converter functions over native sources; owned/copied, streaming zero-allocation; `Chars`/`CharIndices` views require `from_str`/`from_chars`/`from_char_indices` |
| `Where` | `where` / `where_with` | `fn(T) -> bool` capture-free pointer, or `linq.Pred<T>` policy; streaming zero-allocation |
| `Select` | `select` / `select_with` | `fn(move T) -> U` or `linq.MapFn<T, U>`; streaming zero-allocation |
| `Where` + `Select` fusion (no System.Linq name) | `filter_map` / `filter_map_with` | streaming zero-allocation predicate + projection (`fn(move T) -> Option<U>` or `linq.FilterMapper<T, U>` policy); `None` drops the element |
| `SelectMany` | `select_many` | iterator callback `fn(move T) -> J` with concrete `J: std.Iter<U>`; streaming zero-allocation; flatten `Vec` via `linq.iter.from_vec` |
| *(no C# analogue)* terminal-state guard | `fuse` | streaming zero-allocation wrapper making `.None` sticky (subsequent `next` keeps returning `.None`) |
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
| predicate search / projection lookup (no direct System.Linq name) | `find` / `find_map` | short-circuit scan returning `Option<T>` / `Option<U>`; streaming terminal over the one-shot cursor |
| `Last` / `LastOrDefault` | `last` / `last_opt` | `last` fails `std.NotFound` on empty; `last_opt` returns `Option<T>` |
| `ElementAt` / `ElementAtOrDefault` | `element_at` / `element_at_opt` | 0-based `u64`; `element_at` fails `std.NotFound` out of range; `element_at_opt` returns `Option<T>`; equality-counter scan |
| `ToList` / `ToDictionary` / `ToHashSet` / `ForEach` | `to_vec` / `to_map` / `to_set` / `each` | drain the pipeline; `to_map` fails `linq.Error.DuplicateKey` before the value selector; `each` accepts `fails E`; inline closures allowed |
| `FindIndex` | `position` | returns `Option<u64>` 0-based index; short-circuits; `Option`, not `int` |
| *(no C# analogue)* | `collect_result` / `ok_values` / `err_values` | Result-item core: `collect_result` returns `Result<Vec<T>, E>` short-circuiting at the first `.Err`; `ok_values`/`err_values` stream only `.Ok`/`.Err` payloads; stored lazy callbacks stay infallible |
| *(no C# analogue)* policy traits | `linq.Pred.check` / `linq.MapFn.apply` / `linq.FilterMapper.apply` | stateful capture-free callback traits used by `_with` adapters; immutable state is read-borrowed per item and promises owned results |

### Form Q mapping

The Form Q method-chain DSL mirrors C# query-syntax clauses over in-memory collections.
Every clause evaluates eagerly/immediately at call time with no deferred plan and
delegates to the shared eager core without duplicating operator implementations;
semantic rules are frozen in [docs/contract.md](contract.md). On `OrderedQuery<T>`,
every non-ordering clause (`where`, `select`, `select_many`, `join`, `group_join`,
`distinct`, `distinct_by`, `let_`) returns a plain `Query` and drops tie metadata;
`group_by` returns `Map`. Notes below record the `let_` no `with` alias rule and the
inherited unseeded `std.Map`/`std.Set` hash/HashDoS surface and `NaN != NaN`
limitation.

| C# System.Linq query syntax / operator | linq Form Q (`linq.query`) | Notes |
|---|---|---|
| `from x in source` | `linq.query.from(...)` / `linq.query.from_vec` / `from_slice` / `from_map` / `from_set` / `from_option` / `from_str` / `from_range` / `from_range_inclusive` | entry/wrapper and eight `from_*` source builders over `Seq<T>`; eager/immediate |
| `where` | `.where(...)` | `T -> bool fails E`; delegates to `Seq.where`; implicit `?` propagation |
| `select` | `.select(...)` | `(move T) -> U fails E`; delegates to `Seq.select` |
| multiple `from` / `SelectMany` | `.select_many(...)` | `(move T) -> Vec<U>`; flattens in order; delegates to `Seq.select_many` |
| `join ... on ... equals ...` | `.join(inner, outer_key, inner_key, result)` | `inner: Query<I>`; `T: Clone + I: Clone`; outer-then-inner order, cartesian duplicate matches; infallible result selector |
| `join ... into` | `.group_join(...)` | `inner: Query<I>`; `I: Clone` only; owned `Vec<I>` bucket (empty when unmatched) |
| `group ... by ...` | `.group_by(key)` | returns `Map<K, Vec<T>>` in first-appearance key order with encounter-order buckets; eager parity |
| `group ... by ... into g` | `.group_by_into(key, f)` | single form C: `f: (move Query<(K, Vec<T>)>) -> Query<U>` invoked immediately |
| `let x = ...` | `.let_(f)` | tuple projection `(original, computed)` as `Query<(T, U)>`; canonical `let_` with no `with` alias; no `T: Clone` |
| `orderby` ascending / descending | `.order_by(...)` / `.order_by_descending(...)` | returns `OrderedQuery<T>`; stable; NaN last ascending / first descending per `std.Ord` |
| multi-key `orderby a, b descending` | `.order_by(a).then_by_descending(b)` | `OrderedQuery` tie refinement; re-sort via `order_by_descending` discards prior tie metadata |
| `into` query continuation | `.into(f)` | infallible immediate `(move Query<T>) -> Query<U>`; closure invoked at call time, never stored |
| `Distinct` / `DistinctBy` | `.distinct()` / `.distinct_by(key)` | first-occurrence order; `T`/`K: Eq + Hash`; delegates to eager `Seq.distinct*` |
| `ToList` | `.to_vec()` | materializes an owned `Vec<T>`; delegates to `Seq.to_vec` |
| `Count` | `.count()` / `.count_where(pred)` | `u64`; empty is `0`; delegates to eager `Seq.count*` |
| `Any` / `All` | `.any()` / `.any_where(pred)` / `.all_where(pred)` | short-circuit; empty `all_where` is `true`; no predicate-less `all()` |
| `First` / `FirstOrDefault` | `.first()` / `.first_opt()` / `.first_or_default()` | `first` fails `std.NotFound` on empty; `first_opt` returns `Option<T>`; `first_or_default` requires `T: std.Default` |
| `ForEach` | `.each(f)` | `(move T) -> () fails E`; zero calls on empty; delegates to `Seq.each` |
| `Aggregate` | `.aggregate(init, f)` | left fold `(move A, move T) -> A fails E`; returns `init` on empty; delegates to `Seq.aggregate` |

### Form S mapping

The Form S typed SQL surface maps C# query concepts to typed SQL constructs
over `pkg/sql` (`namespace linq.sql`), including write builders, execution
helpers and `pkg/sql` transaction interop. Notes record canonical `join` =
`INNER JOIN` with no second alias, strict `Option` typing, empty `IN`/`NOT IN`
semantics, guards/`RETURNING` and SQL `NULL` differences; semantic rules are
frozen in [docs/contract.md](contract.md#typed-sql-builder-form-s) and
[docs/contract.md](contract.md#typed-sql-writes-execution-and-transactions-form-s).

| C# System.Linq query syntax / operator | linq Form S (`linq.sql`) | Notes |
|---|---|---|
| `from x in source` | `linq.sql.from<T>()` / `from_as` / `from_query` / `from_cte` / `from_subquery` | typed `@derive(sql.Table)` source; aliases validated by `pkg/sql` |
| `Where` | `where` / `where_if` | typed predicates; strict `Option` typing (`eq(..., None)` -> `IS NULL`, `ne(..., None)` -> `IS NOT NULL`); empty `IN` -> `1 = 0`, empty `NOT IN` -> `1 = 1`; SQL `NULL` 3VL differs from in-memory `None == None`; LIKE case-sensitivity caveat |
| typed predicate handles (no direct C# System.Linq analogue) | `ColumnRef<T>` (`write_column`, `column_table`), `Operand<T>` (`write_expr`, `write_cmp`) | trait methods behind the typed predicates; `sql.Col<T>`/`Expr<T>` references render SQL, primitive/`Option`/`sql.Val` operands bind as parameters, `column_table` returns `Some(table)` for `sql.Col<T>` (`None` for computed `Expr<T>`), `CompareOp` carries the comparison operator, and `TextKind` marks text columns/operands |
| typed predicate helpers (C# `Where` predicate building blocks) | `eq` / `ne` / `lt` / `le` / `gt` / `ge` / `like` / `not_like` / `is_null` / `is_not_null` / `in_list` / `not_in_list` / `between` / `opt` / `where_if` | column/value predicates bind `sql.Val` parameters (`Option` `None` maps `eq`/`ne` to `IS NULL`/`IS NOT NULL`; ordering `None` records `sql.Error.Usage`); `opt(None, f)` drops the predicate |
| `Select` / `SelectAs` | `select` / `select_as` / `select_query` | first explicit projection replaces default columns; `select_query` is a trusted raw escape hatch |
| `Select` into a DTO / partial row (C# `Select(x => new Dto)`); related rows | `into` / `Joined` / `select_joined` / `load_by` / `load_by_opt` | `into<T, R>()` projects only `R.columns()` and rejects unknown columns before the query when the main table is known; `Joined<A, B>` (`left`, `right: Option<B>`) decodes joined pairs with `a_`/`b_` columns via `select_joined` (left join gives `Option<B>`); `load_by`/`load_by_opt` load related rows in one `IN` statement per key chunk, deduplicate keys, skip empty lists, keep filters/order, and return `Map<K, Vec<R>>` |
| query tag / log correlation (no direct C# System.Linq name) | `tag_query` | prefixes a validated fixed `/*tag*/ ` SQL comment; appears in `sql.SlowLog` output and keeps static/dynamic shape and `PrepareMode`, so prepared statements stay on; changing tags defeat the cache key |
| keyset paging (C# `Skip`/`Take` replacement for large ordered lists) | `keyset` / `KeysetQ` / `key_asc` / `key_desc` / `after` / `before` / `where_required` / `each_batch` | `KeysetQ` adds one or more key columns in mixed asc/desc order; `after`/`before` bind `[sql.Val]` cursor values using prefix-safe lexicographic predicates; nullable or non-unique last key is rejected before the DB for a known main table; `where_required` fails closed on empty/blank/errored predicates before DB and preserves paging; a `SelectQ.where_required` guard stays active through `.keyset()`; `each_batch` reads pages with bounded memory; PostgreSQL golden/EXPLAIN tests check index order |
| optimistic concurrency / versioned update (C# concurrency token) | `versioned` / `VersionedUpdateQ` / `exec_versioned` / `UpdateOutcome` | `UpdateQ.versioned(col, seen)` adds the version predicate atomically and returns `VersionedUpdateQ`; `exec_versioned()` returns `UpdateOutcome.Updated { rows }`, `Stale` (row exists, version differed) or `NotFound` (row absent); exactly one of two same-version writers succeeds |
| bulk insert / upsert chunks (C# `AddRange`/bulk) | `exec_chunked` / `exec_chunked_with` | split rows by bind limit and column count, all-or-nothing transaction, rollback on any chunk failure, returns total affected rows, rejects duplicate conflict-target keys within an upsert chunk with `sql.Error.Constraint`; no `RETURNING` on chunked execution |
| fail-closed filter guard (no direct C# name) | `where_required` | `SelectQ`/`KeysetQ`/`UpdateQ`/`DeleteQ.where_required(pred)` records `sql.Error.Usage` for empty/blank/whitespace/errored predicates instead of dropping them, so a broken access rule never returns every row; `KeysetQ.where_required` covers `query_as`/`each_batch`, and `SelectQ.where_required` stays active through `.keyset()` |
| escaped text search (C# `Contains`/`StartsWith`/`EndsWith`) | `contains` / `starts_with` / `ends_with` | bind the needle/prefix/suffix as a parameter after escaping `%`, `_` and `\`; SQL renders `LIKE ? ESCAPE '\'`; case sensitivity follows the database |
| scalar projection expressions (no direct C# query-syntax name) | `val` / `col` / `col_as` / `add` / `sub` / `mul` / `div` / `lower` / `upper` / `coalesce` / `case_of` / `case_when` / `else_` / `end` | typed `Expr<T>` builders; arithmetic/text functions render bound operands; `case_of`/`case_when` return `SimpleCase`/`SimpleCaseR`/`SearchedCase` chains whose `else_` and `end` complete the CASE expression |
| `OrderBy` / `ThenBy` | `order_by` items (`asc` / `desc` / `order`) | `asc` emits `ASC NULLS LAST`; `desc` emits plain `DESC` (PostgreSQL index-friendly, NULLs first there; SQLite NULLs last); `order` selects `sql.Dir`/`sql.Nulls`; tie stability needs a tie-breaker |
| `OrderByDescending` | `order_by(desc(...))` / `order(..., .Desc, ...)` | no implicit `NULLS LAST`; use `order(..., .Desc, .Last)` for the old placement |
| nullable column vs plain value (C# lifted nullable comparison) | `eq_opt` / `ne_opt` / `lt_opt` / `le_opt` / `gt_opt` / `ge_opt` | compare an `Option<T>` column/expression with a plain `T` value/column/expression; SQL 3VL yields UNKNOWN for NULL; `eq`/`ne` keep `IS NULL`/`IS NOT NULL` for `Option` operands |
| row locks (no direct C# System.Linq name) | `for_update` / `LockMode` | `for_update()` renders `FOR UPDATE`; `LockMode.SkipLocked`/`NoWait` add `SKIP LOCKED`/`NOWAIT`; PostgreSQL only, SQLite fails `sql.Error.Usage`; compound queries reject locking |
| `GroupBy` | `group_by` (+ `having`) | builder does not validate grouped columns; aggregate `NULL`/empty semantics documented |
| `Join` (inner) | `join` | canonical `INNER JOIN` with typed `ON` and aliases; no second inner-join alias |
| `GroupJoin` / left outer | `left_join` | approximation: flat `LEFT JOIN` rows, not in-memory grouped buckets |
| `Distinct` | `distinct` | `SELECT DISTINCT` |
| `Take` / `Skip` | `limit` / `offset` | `u64` bound parameters; offset-only dialect forms (`LIMIT -1 OFFSET ?` SQLite, `OFFSET $n` PostgreSQL) |
| `First` | `first()` | sets/overrides `LIMIT 1` as a bound parameter |
| `Count` | `count()` / `count_all()` / `count(col)` | query helper projects `COUNT(*) AS "count"`; plain queries render plain `COUNT(*)`, while `distinct`/`group_by`/`having`/`limit`/`offset`/set ops wrap the query in a subquery so it counts returned rows; aggregates are typed `Expr` values (`COUNT(*)` counts rows, `COUNT(col)` ignores NULLs) |
| `Sum` / `Average` / `Min` / `Max` | `sum` / `avg` / `min` / `max` (+ `NumericCast` `sum_cast_type` / `avg_cast_type`) | aggregate expressions; ignore NULLs and return SQL NULL on empty/all-NULL input; `sum` casts integer types to `BIGINT` and `avg` casts to `DOUBLE PRECISION` (both require `NumericCast`; overflow is a database error), so SQLite and PostgreSQL decode the documented number types; floating `sum` keeps its type; `MIN`/`MAX` preserve argument type |
| `Any` | `exists(sub)` | SQL `EXISTS` subquery (correlated via `col_as` outer alias) |
| `Contains` | `in_list` / `in_subquery` | values bind as parameters; empty `in_list` -> `1 = 0`; `NULL` elements follow 3VL |
| common table expressions (no direct C# query-syntax name) | `cte` / `with` / `Cte` | `Cte` is the owned CTE definition (name plus body query) consumed by `with`; `from_cte` consumes it as a source |
| `Concat` / `Union` | `union` / `union_all` | compound arms; outer tail applies to the whole compound; `UNION ALL` works on both dialects; `SetOp` enumerates `Union`, `UnionAll`, `Intersect`, `IntersectAll`, `Except`, `ExceptAll` |
| `Intersect` / `Except` | `intersect` / `except` (+ `intersect_all` / `except_all`) | SQLite `INTERSECT ALL`/`EXCEPT ALL` gated (`sql.Error.Usage`); PostgreSQL renders; mixed set-op precedence differs (wrap in subquery) |
| `DefaultIfEmpty` / `SelectMany` | join / subquery caveats | no direct SQL equivalent; use `left_join`, `from_subquery`, `exists`, `in_subquery` or explicit compound arms |
| `Add` / `Insert` | `insert` / `set` / `set_many` / `default_values` | typed `InsertQ<T>`; single-row `set` or multi-row `set_many` (row-major params); values bound as `sql.Val`; deferred first-error-wins; `RETURNING` gated by `has_returning` |
| `AddRange` / bulk | `set_many` / `sql.insert_many_chunked` | `set_many` is one multi-row statement (bind-limit gated); large batches use multiple statements or pkg/sql `sql.insert_many_chunked` (Db-coupled, no `RETURNING`/upsert/defaults) |
| `AddOrUpdate` / upsert | `on_conflict` / `do_nothing` / `do_update` / `do_update_excluded` / `excluded` | `ConflictMode` selects the upsert action (`None` / `DoNothing` / `DoUpdate`); conflict target required; `has_on_conflict` gate; `do_update` takes an `Operand<U>` (value, `excluded(col)` or expression) and `excluded(col)` writes each conflicting row's inserted value, including multi-row `set_many`; no conflict `WHERE`, target filter/partial index or multi-row chunking |
| `Update` / `ExecuteUpdate` | `update` / `set` / `set_expr` / `set_null` / `set_default` / `set_if_some` / `set_patch` / `apply_patch` | move-chain `UpdateQ<T>` with own direct `sql.Query` renderer (no `sql.internal`); `set_expr(col, expr)` for `age = age + 1`; unbounded guard (`allow_unbounded`); patch via `sql.FieldPatch`/`std.FieldPatch`/`@derive(sql.Patch)`; no `with_prepare`; raw `sql.frag` is trusted text |
| `ExecuteDelete` / `Remove` | `delete` / `where_eq` / `allow_unbounded` | mandatory WHERE guard (blank/empty predicate fails `Usage`); `returning_star` gated; `exec` returns affected rows |
| write execution results (no direct C# query-syntax name) | `exec` / `returning_one` / `returning_opt` / `returning_all` | `exec` returns affected rows (`i64`); `returning_*` are `needs { sql.Db } fails { sql.Error }` helpers; typed `returning_*<R>` defaults to `RETURNING <R.columns()>` unless `returning_star` was called |
| `ToList` / `ToArray` (SQL) | `query_as` | `needs { sql.Db } fails { sql.Error }`; annotated binding (`let rows: Vec<T> = q.query_as()?`); no `ToArray` and no `SelectQ.exec` |
| `First` / `Single` / `FirstOrDefault` / `SingleOrDefault` (SQL) | `query_one` / `query_opt` | `query_one` fails `NotFound` on 0 rows and `Decode` on >1; `query_opt` returns `Option` (`None` on 0 rows, `Decode` on >1) |
| `Count` / `Sum` / `Any` (scalar SQL) | `scalar` / `scalar_opt` | `FromVal` single-column decode; `scalar_opt` maps 0 rows or SQL `NULL` to `None`; `exists(sub)` covers SQL `EXISTS` |
| `SaveChanges` / transaction | `sql.tx` / `sql.tx_write` / `sql.tx_with` + `sql.InTx` | pkg/sql transactions, no implicit transaction; Pattern A `provide { sql.InTx(tx.id()) }`, Pattern B direct `sql.Tx.*(to_query_for(Db.dialect()))`; `sql.savepoint`/`sql.tx_retry*` from pkg/sql |
| `ExecuteSqlRaw` / raw SQL | not ported | typed builders only; no raw SQL entry; `sql.frag`/`sql.unsafe_raw` are fixed-fragment escape hatches, never user input |
| *(no C# analogue)* | `to_query` / `to_query_for` / `with_prepare` / `build` / `to_sql` | `to_query` preview (no dialect gates/bind limit); `to_query_for`/`build` apply dialect gates, native forms and the bind limit (`32,766` SQLite, `32,767` PostgreSQL); `with_prepare` on `SelectQ`/`InsertQ`/`DeleteQ` |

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
| DSL `with` alias for `let_` | `let_` is canonical; no with alias exists (use `let_`; `let` is a Blood keyword) |
| DSL predicate-less `all()` | Use `all_where(pred)` / `any()` / `any_where(pred)`; no meaningful generic semantics for arbitrary `T` |
| DSL `deferred in-memory plan` or lazy DSL layer | Form Q is eager/immediate over `Seq<T>` with no deferred plan; Form L covers lazy pipelines |
| compiler query syntax/macros and SQL translation from `linq.query` | Blood has no macros or syntax extension; Form Q is an in-memory method chain and generates no SQL |
| DSL `filter_map`/`index`/`take`/`skip`/`zip`/`concat`/`reverse`/set-op clauses | Not part of the frozen Form Q clause vocabulary; eager `Seq` and Form L cover them |
| DSL `to_map`/`to_lookup`/`sum`/`average`/`single*`/`contains`/`sequence_equal` terminals | Not part of the frozen Form Q terminal set; use the eager terminals on `Seq` |
| alternate `group_by_into` callback forms | Single fixed form C `f: (move Query<(K, Vec<T>)>) -> Query<U>`; form C only, no overloads |
| fallible continuation variant | `into` / `group_by_into` are infallible; forwarding failures from a continuation is rejected by the compiler |
| `Query` associated constructors | Entry is the free `linq.query.from*` function family only; there is no `q.from(...)` attached constructor |
| `then_by` after a non-ordering clause | Non-ordering `OrderedQuery` clauses return `Query` and drop tie metadata; re-order with `order_by*` first |
| Form S upsert conflict filter / partial-index target / multi-row chunking | Upsert supports `excluded(col)`/`do_update_excluded(col)`; no conflict `WHERE`, partial-index target filter or multi-row chunking (single-statement `on_conflict`; split batches at the caller) |
| Form S auto-chunked insert exec | Builders emit one statement and fail `sql.Error.Usage` above `max_bind_params`; use multiple statements or pkg/sql `sql.insert_many_chunked`; no implicit transaction around `exec` |
| Form S `UpdateQ.with_prepare` / explicit `returning_cols([str])` | Static-shape `sql.Query`s auto-cache under `PrepareMode.Auto`, so `UpdateQ` has no `with_prepare`; typed `returning_*<R>` defaults to `RETURNING <R.columns()>` (and `returning_star` emits `*`) |
| Form S `SelectQ.exec` | SELECT execution uses `query_as` / `query_one` / `query_opt` / `scalar` / `scalar_opt`; there is no `SelectQ.exec` |
| Form S free execution functions (`exec`/`query_as`/`query_one`/`query_opt`/`scalar`/`scalar_opt`) | Would shadow `pkg/sql` in `namespace linq`; only builder methods exist |
| Form S live PostgreSQL in local default suite | CI runs the shared SQLite/live PostgreSQL 18 suite, `EXPLAIN` index test, concurrent updates and lock tests when `LINQ_PG_URL` is set; locally the live tests skip unless `LINQ_PG_URL` is set; `sql.pg`/`pg`/`tls`/`tls.io` carry unaudited crypto/TLS |
| Form S right/full joins | Out of v1 (SQLX-01); only `join` (`INNER JOIN`) and `left_join` (`LEFT JOIN`) exist |
| Form S `distinct_on` / `ilike` / JSON / MySQL/DuckDB support | Out of v1 (SQLX-01, FUT-02); `for_update`/`LockMode` is supported on PostgreSQL and rejected on SQLite with `sql.Error.Usage`; MySQL/DuckDB rendering is best-effort and untested in v1 |
| Form S typed projection structs / compile-time dialect markers / `sql.Batch` / `sql.Template` | Deferred (SQLX-02) |
| Form S `WITH RECURSIVE` / CTE column lists | Not supported in v1 |
| Form S second inner-join alias | No `inner_join` alias; `join` is the single canonical inner join |
| Form S LIKE escaping helpers (`contains` / `starts_with` / `ends_with`) | Not in v1; `%`/`_` in bound patterns are not escaped; no `ilike` |
| Form S in-query IN chunking | No fake chunking; bind-limit overflow fails at build, larger sets need multiple statements or pkg/sql `sql.insert_many_chunked` |
| Form S raw-fragment column validation / conflict `WHERE` / partial index / descriptor chunks | Typed `select`/`select_as`/`group_by` columns are checked against `from`/`join`; raw `sql.Query` fragments remain trusted text; `for_update` is PostgreSQL-only and rejected on SQLite; see `docs/sql-builder.md` limits |
| Form S MySQL/DuckDB runtime testing | Untested in v1; rendering is best-effort only |
| Form S lambda-to-SQL / expression trees | Blood has no expression trees; Form S is a typed builder, not lambda translation |
