# Feature Research: `linq` (Blood)

**Domain:** LINQ-style query library for the Blood programming language — eager/fluent pipeline over in-memory collections, lazy `std.Iter` adapters, method-chain query DSL, and typed SQL builder over `pkg/sql` (`sql.sqlite` + `sql.pg`)
**Researched:** 2026-12-26
**Confidence:** HIGH for Blood language constraints and `pkg/sql` API (official v0.0.23 local docs, `pkg/sig`, and compiler probes); MEDIUM for external ecosystem comparison (official docs + secondary sources via web search)

---

## Research Framing: What "v1" Means

The user constraints fix the scope:

1. **All four API forms are in v1** — (E) eager/fluent pipeline over `Vec<T>`, `[T]`, `Map<K,V>`, `Set<T>`, `Option<T>`, `str`, `Range`; (L) lazy adapters over `std.Iter<T>` and custom iterators; (Q) method-chain query DSL `from(...).where(...).select(...)` with no language syntax changes; (S) typed SQL builder over `pkg/sql` (`sql.sqlite` + `sql.pg`) that generates and executes SQL.
2. Public package `linq` (namespace `linq`, MIT) for Blood 0.0.23.
3. System.Linq operator port with Blood `snake_case` names plus a documented C# mapping table.
4. Tests (`blood test`), clean `blood lint`, docs, examples for each form, and eager/lazy benchmarks with allocation measurements are v1 deliverables.

### Blood ground truth that shapes the feature set

These were verified against the local v0.0.23 toolchain docs (SKILL / language / traps / `pkg.sig`) and throwaway probes compiled in `/tmp/opencode/probe` (`blood check`, `blood test` — 4 tests passed):

| Constraint | Evidence | Feature consequence |
|---|---|---|
| No extension methods on foreign types (`std.Vec`, `std.Iter`) | Probe: `fn Vec.linq_probe_len` compiled as a free fn, but `xs.linq_probe_len()` failed with `dot_call: no method .linq_probe_len on std.Vec<u64>` | Eager and lazy forms need **local wrapper types** (`linq.from(xs)`, `linq.iter.from(it)`) plus free functions; no `xs.where(...)` on raw `Vec` |
| No blanket impls / overlapping impls | Probe: `impl<I: std.Iter<T>, T> LazyExt<T> for I` failed `blanket_impl` | No Rust-`Itertools`-style blanket trait over all iterators; lazy chaining goes through a `Lazy<I, T>` wrapper struct with `move` self methods |
| Fluent methods must consume or borrow a **place**, not a call result | Probe: `Pipe.from(xs).where(...)` failed `invalid_inout_argument` when `where` took `mut p`; switching to `move p` made chaining compile | Fluent ops take `move self` (consuming) and return the next wrapper; `mut` receivers are avoided on chainable methods |
| Stored closures cannot capture, use `needs`, or `fails` | Probe: `fn_filter(move r, { x => x > cutoff })` failed `unsupported closure ... only if it captures nothing`; captureless `fn(u64) -> bool` stored in an adapter worked | Lazy adapter callbacks are `fn(T) -> R` pointers (fast, no capture) **or** user-defined policy structs implementing local traits (works for state: probe `Pred<T>` + `Gt` + `PolicyFilter` passed); capturing closures are usable inline for eager ops and terminals only |
| No `dyn` / trait objects, no associated types, no generic trait methods | `blood guide traps` ("Not here yet") | No `Box<dyn Iterator>`, no virtual providers; adapters are concrete generic structs; SQL layer is a concrete typed wrapper, not a provider abstraction |
| No `yield`/generators, no macros | SKILL + traps | Every lazy adapter is a hand-written state-machine struct; query DSL and SQL builder are ordinary types/functions; no syntax extension |
| Generic `for x in move it` over `I: std.Iter<T>` is refused (`unsupported trait_call`) | Probe: `collect_vec` over generic `I` failed until rewritten with `loop { let x = it.next() ... }`; concrete iterator `for` worked; `std.Vec.extend<T, I: std.Iter<T>>` exists | Terminals in generic code iterate via `next()` loops or `Vec.extend`; `for` loops are for concrete iterators |
| `Map` / `Set` do not implement `std.Iter`; `Vec` / `Map` have no `.iter()`; can't add impls (orphan) | `std.sig`, traps, probe (`impl std.Iter for Vec` refused `orphan_impl`) | Sources need dedicated adapters: `Map.into_entries` / `for_each` / views, `Set.items_view` / `for_each` / `items`, `Vec` via owned move staging (`VecDeque` exists) or slice/Clone paths |
| No arithmetic operator traits / no operator overloading; `as` absent; only `std.Eq` / `std.Ord` dispatch | `blood guide language`, language.md | `sum` / `average` need a small `linq.Num` trait of named methods (or per-type helpers); ordering uses `std.Ord` key selectors or comparator closures |
| Names: `where`, `select`, `from`, `index` are valid method names; `let`, `test` are keywords | Probe: `Pipe.from`, `Pipe.where`, `Pipe.select` compiled; `fn test` was rejected as keyword (`r#test` suggested); `let` is core syntax | Query DSL uses `where`/`select`/`from`; the C# `let` clause becomes `let_`/`with`/`bind`; avoid `test` as method name |
| `blood lint` flags `unmarked_copy` on structs holding only copyable values | Probe: `blood lint` emitted advice lints for iterator structs | v1 "clean lint" requires `@derive(Copy)` where valid or an `affine` list / lint config; decide per adapter |
| `pkg/sql` already owns query primitives, derives, transactions, migrations, dialect caps | Local `pkg.sig` + `pkg/sql` README | The typed SQL layer must **compose** `sql.Query` / `sql.QueryBuilder` / `sql.Col<T>` / `sql.Table` / `sql.Row` / `sql.Update` rather than invent a parallel schema or SQL engine |

---

## Feature Landscape

### Table Stakes (Users Expect These)

#### A. Four-form API foundation

| Feature | Why Expected | Complexity | Notes |
|---|---|---|---|
| Eager/fluent entry `linq.from(source)` over `Vec<T>`, `[T]`, `Map<K,V>`, `Set<T>`, `Option<T>`, `str`, `Range` | Core form 1; users expect method chaining over native collections | HIGH | Wrapper type (foreign extension methods refused). Ownership branches: owned `Vec`/`Map`/`Option` move items; borrowed `[T]`/`str` views need Clone/borrow handling; `Map` via `into_entries`/`for_each`, `Set` via `items_view`/`items`/`for_each`; `Option` is 0/1; `str` chars/lines; `Range` reuses `std.Iter` |
| Lazy adapter core over `std.Iter<T>` + custom iterators | Core form 2; pull-based pipelines over std and user iterators | HIGH | Concrete generic adapter structs implementing `std.Iter<T>`; `linq.iter.from(it)` wrapper with `move` self methods; fused-after-None contract; no blanket impl, no `dyn`; generic terminals use `next()` loop / `Vec.extend` |
| Lazy callback strategy: captureless `fn(T) -> R` + policy structs (`linq.Pred<T>`, `linq.MapFn<T,U>`, …) | Every lazy adapter needs a predicate/mapper; Blood forbids stored capturing/effectful closures | MEDIUM | `fn` pointer fast path for captureless functions; policy structs for stateful logic (probe-confirmed); capturing closures remain inline-only (eager ops/terminals); document that lazy adapters cannot carry `needs`/`fails` callbacks |
| Method-chain query DSL `linq.query.from(xs).where(...).select(...)` | Core form 3; C# query-syntax / F# query-expression surrogate without language changes | MEDIUM | Clause vocabulary: `from`, `where`, `select`, `select_many`, `join`, `group_join`, `group_by` + `into`, `order_by`/`then_by`, `let_`/`with`, `distinct`, `into` continuations; deferred single-pass query over the lazy core; no macros/compiler changes; `from`/`where`/`select` method names verified |
| Typed SQL builder core over `pkg/sql` (SQLite + PostgreSQL) | Core form 4; typed, parameterized SQL generation and execution | HIGH | Depends on `pkg/sql` public API: `sql.Col<T>`, `sql.Table`, `sql.Query`/`sql.QueryBuilder`, `sql.Val`/`sql.Param`/`sql.Column`, `sql.Db`, `sql.Tx`, `sql.Dialect`/`sql.DialectCaps`, `sql.Error`; namespace `linq.sql`; typed predicates keep column value type; reuse `sql.Row` decode and `sql.Patch`; `build(dialect) -> (str, Vec<Val>)` + execution helpers |
| Cross-form naming contract (System.Linq `snake_case`) + C# mapping | Explicit requirement; one vocabulary across forms | LOW | Canonical names are snake_case C# operator names (`order_by`, `group_by`, `select_many`, `element_at`, `default_if_empty`); `filter_map` documented as C# `Where`+`Select` / F# `choose` / Rust `filter_map`; one canonical name per op (no `map`/`filter` aliases); avoid `try_*` prefix (Blood naming guide reserves it for non-blocking calls) |
| Package deliverables: README + per-op docs with C# mapping + one runnable example per form + `blood test` + clean `blood lint` + benchmarks | Explicit v1 quality gate | MEDIUM | Benchmarks must measure eager and lazy chains and allocation counts (e.g. `@budget(max_heap_allocs: 0)` wrappers for streaming lazy ops); lint advice (`unmarked_copy`) must be resolved via `@derive(Copy)` or documented `affine` config; examples for E/L/Q/S |

#### B. In-memory operator landscape (forms: E = eager, L = lazy, Q = query DSL)

| Family | C# System.Linq | `linq` name(s) | Forms | Complexity | Notes |
|---|---|---|---|---|---|
| Filtering | `Where` | `where` | E/L/Q | LOW | Predicate `T -> bool`; lazy streaming, short-circuits per item; optional index overload `where_indexed` is v1.x; SQL analogue is a typed predicate |
| Filtering (Blood idiom) | `Where` + `Select` (no direct C# op; F# `choose`, Rust `filter_map`) | `filter_map` | E/L/Q | LOW | Option-returning selector `T -> Option<U>`; eager pushes only `Some`; lazy skips `None`; documented in C# mapping table; essential for `Option`-heavy Blood code |
| Filtering | `OfType<T>` | — (anti-feature) | — | — | No subtyping/`object`/runtime type identity in Blood; use enum `match`, explicit conversion `select`, or `filter_map` |
| Projection | `Select` | `select` | E/L/Q/S | LOW | Mapper `T -> U`; SQL builder selects typed columns/expressions; index overload `select_indexed` v1.x |
| Projection | `SelectMany` | `select_many` | E/L/Q | MEDIUM | Eager flat-map is straightforward; lazy needs per-element iterator creation from a stored `fn`/policy and a concrete inner iterator type; SQL relational flattening is expressed by joins instead |
| Projection | `Index` (.NET 9; Rust `enumerate`) | `index` | E/L/Q | LOW | Yields `(u64, T)`; useful for indexed filters/selects and debugging; no System.Index type |
| Projection | `Zip` (2 sequences) | `zip` | E/L/Q | MEDIUM | Lockstep, stops at shorter; tuple result plus mapper overload; 3-sequence and selector overloads v1.x |
| Projection | `Cast<T>` | — (anti-feature) | — | — | No runtime cast; use `select` with explicit conversion or `filter_map` |
| Ordering | `OrderBy`, `OrderByDescending` | `order_by`, `order_by_descending` | E/L/Q/S | MEDIUM | Key selector `T -> K` with `K: std.Ord`; eager uses stable `Vec.sort_by`/`sort_by_key` (not `sort_unstable_*`); lazy buffers whole source; SQL renders `ORDER BY ... ASC/DESC` |
| Ordering | `ThenBy`, `ThenByDescending` | `then_by`, `then_by_descending` | E/L/Q/S | MEDIUM | Requires an ordered-builder type returned by `order_by` (not plain pipeline); chained comparator or stable re-sort; SQL appends `, col ASC/DESC` |
| Ordering | `Order`, `OrderDescending` (.NET 7) | `order`, `order_descending` | E/L/Q | LOW | Natural `std.Ord` order without key selector; v1.x |
| Ordering | `Reverse` | `reverse` | E/L/Q | LOW–MEDIUM | Eager: in-place reverse of owned `Vec` or index-reverse new `Vec`; lazy must buffer (documented allocation); no SQL operator (use `order_by_descending`) |
| Ordering | F# `sortWith`, Rust `sort_by` | `order_by_with` | E/L/Q | MEDIUM | Comparator `(T, T) -> std.Ordering`; covers custom/mixed-direction ordering without key trait; v1.x |
| Grouping | `GroupBy` | `group_by` | E/L/Q/S | MEDIUM | Eager returns insertion-ordered `Map<K, Vec<V>>` (`K: Eq + Hash`; first-occurrence group order); lazy buffers all items; SQL `GROUP BY` with aggregate select expressions; element/result selector variants via composition or v1.x overload |
| Grouping | `ToLookup` | `to_lookup` | E | LOW | Reuses `group_by`; returns `Map<K, Vec<V>>` (no separate `Lookup` class needed); duplicate keys append |
| Grouping | C# `group … by … into g`, F# `groupBy … into` | `group_by_into` / `group_by` + `into` in Q | Q | MEDIUM | Query-DSL continuation over generated groups; depends on `group_by` + continuation wrapper types |
| Grouping | `CountBy` (.NET 9) | `count_by` | E/L/Q/S | LOW–MEDIUM | Key selector → `Map<K, u64>`; SQL `GROUP BY key` + `COUNT(*)`; v1.x |
| Grouping | `AggregateBy` (.NET 9) | `aggregate_by` | E/Q/S | MEDIUM | Key selector + seed/accumulator per group; depends on grouping + `linq.Num`/accumulator generics; SQL `GROUP BY` + aggregate; v1.x |
| Joins | `Join` (inner) | `join` | E/L/Q/S | HIGH | Key selectors for outer/inner + result selector; key `K: Eq + Hash`; eager builds `Map<K, Vec<Inner>>`; lazy buffers the inner sequence; SQL `INNER JOIN ... ON <typed predicate>` |
| Joins | `GroupJoin` | `group_join` | E/L/Q | HIGH | Each outer paired with `Vec<Inner>` (or buffered iterator) of matches; lazy buffers inner; SQL left-join-with-grouping or explicit left join |
| Joins | `LeftJoin`, `RightJoin`, `FullJoin` (.NET 10) | `left_join`, `right_join`, `full_join` | E/L/Q/S (partial) | MEDIUM–HIGH | Built from `group_join` + `default_if_empty` + unwrap for eager/lazy; SQL `LEFT JOIN` v1; SQL `RIGHT`/`FULL JOIN` dialect-gated (SQLite version risk) → v1.x/PG only; in-memory right/full v1.x |
| Joins | `DefaultIfEmpty` | `default_if_empty` | E/L/Q | LOW | Supplies one explicit fallback element when sequence is empty; needed for outer-join semantics; anti-feature to rely on implicit `Default` zero values |
| Concatenation | `Concat` | `concat` | E/L/Q | LOW | Lazy two-iterator chain; eager `append_move` for owned `Vec` or clone for borrowed |
| Concatenation | `Append`, `Prepend` | `append`, `prepend` | E/L/Q | LOW | Single element at end/front |
| Set | `Distinct` | `distinct` | E/L/Q/S | MEDIUM | Lazy: seen `Set<T>` (`Eq + Hash`), streaming; eager preserves first-occurrence order; SQL `SELECT DISTINCT` |
| Set | `DistinctBy` | `distinct_by` | E/L/Q | MEDIUM | Key selector + seen `Set<K>`; keeps first item per key |
| Set | `Union`, `UnionBy` | `union`, `union_by` | E/L/Q (SQL v1.x) | MEDIUM | Lazy: `concat` + seen set (or first sequence set + filter second); eager `Set.union` semantics; SQL `UNION` v1.x |
| Set | `Intersect`, `IntersectBy` | `intersect`, `intersect_by` | E/L/Q (SQL v1.x) | MEDIUM | Buffers second sequence/keys in a `Set`; emits first occurrences; SQL `INTERSECT` v1.x |
| Set | `Except`, `ExceptBy` | `except`, `except_by` | E/L/Q (SQL v1.x) | MEDIUM | Difference with seen-set; SQL `EXCEPT` v1.x |
| Quantifiers | `Any` | `any` | E/L/Q/S | LOW | Short-circuits; predicate overload; SQL `EXISTS` / `LIMIT 1` |
| Quantifiers | `All` | `all` | E/L/Q/S | LOW | Short-circuits on first false; SQL `NOT EXISTS` counterexample |
| Quantifiers | `Contains` | `contains` | E/L/Q/S | LOW | `T: Eq` scan; SQL `IN` list |
| Quantifiers | `SequenceEqual` | `sequence_equal` | E/L | LOW | Pairwise compare + length; consumes two iterators; SQL not applicable |
| Partitioning | `Take`, `Skip` | `take`, `skip` | E/L/Q/S | LOW | Lazy counters; SQL `LIMIT`/`OFFSET` (offset without order is nondeterministic — document) |
| Partitioning | `TakeWhile`, `SkipWhile` | `take_while`, `skip_while` | E/L/Q | LOW | Predicate state; lazy streaming |
| Partitioning | `TakeLast`, `SkipLast` | `take_last`, `skip_last` | E/L | MEDIUM | Ring-buffer via `std.VecDeque` (exists); `skip_last(n)` streams with n-element lag buffer; v1.x |
| Partitioning | `Chunk` (.NET 6) | `chunk` | E/L | MEDIUM | Fixed-size `Vec<T>` batches; lazy buffers at most one chunk; element type `Vec<T>`; SQL not applicable |
| Quantifier/partition extras | F# `pairwise`, `windowed`, `chunkBySize`; Rust `step_by` | `pairwise`, `window`, `step_by` | E/L | MEDIUM | Streaming look-behind/window buffer; v1.x/v2 |
| Element access | `First`, `FirstOrDefault` | `first`, `first_opt`, `first_or_default` | E/L/Q/S | LOW | `first` fails `std.NotFound` (or `Option` via `first_opt`; `first_or_default` needs `T: Default`); lazy one `next()`; SQL `LIMIT 1`; predicate forms via `where` + first (or overload) |
| Element access | `Last`, `LastOrDefault` | `last`, `last_opt`, `last_or_default` | E/L/Q | LOW–MEDIUM | Eager indexes `Vec`; lazy consumes all retaining last; SQL requires reversed `ORDER BY` + `LIMIT 1` (not automatic) |
| Element access | `Single`, `SingleOrDefault` | `single`, `single_opt`, `single_or_default` | E/L/Q/S | LOW | Fails when zero or >1; define error surface (`std.NotFound` for empty, a linq error for multiple); lazy reads at most 2; SQL `LIMIT 2` |
| Element access | `ElementAt`, `ElementAtOrDefault` | `element_at`, `element_at_opt` | E/L/Q | LOW | `u64` index; lazy consumes n+1; System.Index from-end (`^1`) is anti-feature (use `last`/`element_at(len-1)`); SQL `OFFSET n LIMIT 1` v1.x |
| Element access (Blood/std idiom) | C# `First(pred)`/`Where`; F# `find`/`tryFind`/`pick`; Rust `find`/`position` | `find`, `find_map`, `position` | E/L/Q | LOW | Option-returning search (`find -> Option<T>`, `find_map -> Option<U>`, `position -> Option<u64>`); aligns with `Vec.find`/`Vec.find_index` conventions; in mapping table |
| Aggregation | `Count` (covers `LongCount`) | `count` | E/L/Q/S | LOW | Returns `u64`; optional predicate; SQL `COUNT(*)`; `long_count` is redundant anti-feature |
| Aggregation | `Sum` | `sum` | E/L/S | MEDIUM | No operator traits in Blood → `linq.Num` trait (`zero`, `add`, plus conversion helpers) implemented for `u8..u64`, `i8..i64`, `f32`, `f64`; generic `sum<T: Num>`; SQL `SUM`; integer overflow is checked/traps (document) |
| Aggregation | `Average` | `average` | E/L/S | MEDIUM | `Num` needs division/conversion; decide `average -> f64` (via `T -> f64`) or `Num` average semantics; document integer behavior (C# integer average returns double); SQL `AVG` |
| Aggregation | `Min`, `Max` | `min`, `max` | E/L/Q/S | LOW | `T: std.Ord`; Option on empty (define: `min` fails `NotFound` or returns `Option`; recommend `_opt` naming); SQL `MIN`/`MAX` |
| Aggregation | `MinBy`, `MaxBy` | `min_by`, `max_by` | E/L/Q | LOW | Key selector `T -> K` with `K: Ord`; returns winning element; SQL needs `ORDER BY key LIMIT 1` (v1.x helper) |
| Aggregation | `Aggregate` | `aggregate` | E/L/Q | LOW | Seed + `(Acc, T) -> Acc`; optional result projection via `select`; lazy terminal; SQL aggregates handled by SQL builder instead of folding |
| Generation | `Range` | `range(start, count)` | E/L | LOW | Matches C# `Enumerable.Range(start, count)` semantics (count, not exclusive end); Blood `std.iter.range(start, end)` is end-exclusive — document the difference; lazy wraps `std.Range` |
| Generation | `Repeat` | `repeat(value, count)` | E/L | LOW | Needs `Clone`/`Copy` for repeated values; lazy yields clones |
| Generation | `Empty` | `empty<T>()` | E/L | LOW | Empty pipeline/iterator; also serves as typed seed for generic code |
| Conversion | `ToList` | `to_vec` | E/L/Q | LOW | Collect via `Vec.extend` (generic iterator-safe) or loop+push; eager identity for owned `Vec` |
| Conversion | `ToDictionary` | `to_map` | E/L/Q | LOW | Key + value selectors (or `(K,V)` items); `K: Eq + Hash`; decide duplicate-key behavior (C# throws; document whether fail or last-wins) |
| Conversion | `ToHashSet` | `to_set` | E/L/Q | LOW | `T: Eq + Hash`; eager/lazy collect |
| Conversion | `ToLookup` | `to_lookup` | E/L/Q | LOW | Multimap `Map<K, Vec<V>>`; order-preserving |
| Conversion/terminal | C# `foreach`; Rust/F# `for_each`/`iter` | `each` | E/L/Q | LOW–MEDIUM | Side-effect terminal; callback is inline (may use `fails E`); lazy version must be a terminal taking inline closure, not a stored adapter |
| Conversion | `ToArray` | — (deferred) | — | — | Blood fixed arrays need const generics (`[T; N]`); use `to_vec`; record as anti-feature/omission in mapping |
| Conversion | `AsEnumerable`, `AsQueryable` | — (anti-feature) | — | — | No `IEnumerable`/`IQueryable` hierarchy or query providers; `linq.from`/`linq.iter.from` are the entry points |

#### C. Typed SQL builder landscape (form S, on `pkg/sql`)

| Feature | C# / SQL analogue | Complexity | Notes |
|---|---|---|---|
| Typed table + column model | EF `DbSet`/Kysely schema/Spatter table | MEDIUM–HIGH | Reuse `@derive(sql.Table)` / `@derive(sql.Row)` and `sql.Col<T>` (value-typed columns); add linq-level typed column handles with table/alias/qualification (`sql.Col.new`, `Col.of`, `sql.ident`, identifier validation via `sql.validate_ident` / `MAX_IDENT_LEN`); no new schema derive required (thin wrappers or type aliases over pkg/sql types) |
| Typed predicate expressions | LINQ `Where`/operators | MEDIUM | `eq`, `ne`, `lt`, `le`, `gt`, `ge` type-checked against `Col<T>` and operand `T` (tighter than raw `sql.eq<C: Column, T: ToVal>`); `like`/`not_like`, `in_list`/`not_in_list`, `is_null`/`is_not_null`, `between`, column-to-column comparisons, `and`/`or`/`not`; `opt`/`where_if` optional filters that drop out on `None`; built on `sql.Query` fragments and `sql.where_all`/`where_any`/`and_all`/`or_all` |
| SELECT builder + clauses | `Select`, `Where`, `OrderBy`, `Take`, `Skip` | MEDIUM–HIGH | Projection of typed columns/expressions with aliases, `from(table/alias)`, `distinct`, `where`, `order_by` (asc/desc + nulls placement), `limit`/`offset`, `first()` (auto `LIMIT 1`), `count()` helper; output type is a `linq.sql.Query` executing to `T: sql.Row` |
| Joins (SQL) | `Join` / `LeftJoin` | HIGH | `join`/`inner_join`, `left_join` with typed `on` predicate and table aliases; `right_join`/`full_join` dialect-gated (SQLite limitation) → PG/v1.x; column references resolve to table aliases |
| Grouping + aggregates (SQL) | `GroupBy`, `Sum`/`Average`/`Min`/`Max`/`Count` | MEDIUM–HIGH | `group_by(cols)`, `having(pred)`, aggregate select expressions (`count`, `sum`, `avg`, `min`, `max`) typed on column/expression type; produces typed result rows; pairs with `sql.GroupBy` SQL rendering |
| INSERT | EF `Add`/Drizzle insert | MEDIUM | Typed row insert (`sql.Table` derive columns), selectable columns/defaults, multi-row insert, `returning`; reuse or wrap `sql.insert_many`? (pkg/sql has `sql.insert_many`/`insert_many_chunked` helpers); SQLite/PG parameter limits handled |
| UPDATE + patch | EF `ExecuteUpdate`, Drizzle update, Spatter `.set/.set_expr` | MEDIUM | Typed `set(col, value)`, `set_null`/`set_default`, `set_if_some`, patch via `sql.Patch`/`sql.FieldPatch` (`sql.patch_one`/`patch_opt` interop), guard against unbounded updates (`allow_unbounded` precedent in `sql.Update`), `returning` |
| DELETE | EF `ExecuteDelete` | LOW–MEDIUM | Typed `where` required before execution unless explicitly unbounded; `returning` where dialect allows |
| Upsert | `ON CONFLICT DO NOTHING / DO UPDATE` (Spatter/Kysely) | MEDIUM | Both SQLite and PostgreSQL support `ON CONFLICT` (`sql.DialectCaps.has_on_conflict`); compile/runtime capability check; conflict target + set expressions + returning |
| RETURNING | PostgreSQL/SQLite `RETURNING` | LOW–MEDIUM | `returning_one`/`returning_opt`/`returning_all` mapped to `sql.Row` decode; gate on `DialectCaps.has_returning`; `INSERT`/`UPDATE`/`DELETE` support |
| Parameter binding + SQL rendering | Drizzle/Kysely bound params, EF parameterization | MEDIUM | Every value goes through `sql.Val`/`sql.Param` holes (never interpolation); `.build(dialect) -> (str, Vec<Val>)` and `.to_sql(dialect)` for inspection/tests; identifiers quoted via pkg/sql; `sql.frag`/`sql.unsafe_raw` only as explicit escape hatches; `sql.DialectCaps.dollar_params` drives `?` vs `$1` |
| Execution | EF `ToList`/`First` | MEDIUM | `exec`, `query_as::<T: sql.Row>`, `query_one`, `query_opt`, `scalar`, `scalar_opt`, `returning_one/opt/all`; needs `{ sql.Db }`; `first`, `count` builder helpers; `sql.Error` propagated |
| Transactions | EF `SaveChanges`/tx, Drizzle tx | LOW–MEDIUM | Queries execute inside `sql.tx`/`sql.tx_write`/`sql.tx_with` via `sql.Tx` execution methods (`Tx.query_as`, `Tx.exec`, `Tx.returning_*`), `InTx` wrapping for helpers; no implicit transaction magic |
| Dialect support: SQLite + PostgreSQL | Kysely/Drizzle dialect modules; Spatter compile-time dialect checks | HIGH | Runtime `sql.Dialect` (`Sqlite`, `Postgres`) + `sql.DialectCaps` capability checks (`has_returning`, `has_on_conflict`, `has_any_array`, `has_set_default`, `nulls_first_on_asc`, `max_bind_params`, `quote_byte`, `dollar_params`); integration tests on `sql.sqlite.Memory` and `sql.pg` (or `sql.Recorder` for SQL text/params); handle `IN`-list bind-limit chunking; document dialect-specific gaps |
| pkg/sql interop | reuse pkg/sql layers | LOW | `sql.Recorder(dialect)` test double for SQL assertions, `sql.Batch` compatibility (optional v1.x), `sql.Template`/`Stmt` prepared statements (v1.x), `sql.migrate` + `Table.create_table_sql` untouched; `sql.InTx`/`ReadOnly`/`QueryBudget`/`SlowLog` layers compose with `needs { sql.Db }` automatically |
| Typed row decode / projections | Spatter typed projections, Kysely inferred result | MEDIUM | `query_as::<T: sql.Row>()` uses `sql.Row` column mapping (names/aliases, `@sql.Row(column: ...)`, extra columns ignored, missing fails `Decode`); compile-time projection structs (Spatter-style `@derive(Projection)`) are v1.x; document runtime decode semantics |

#### D. Quality bar as features (v1 deliverables)

| Deliverable | Why Expected | Complexity | Notes |
|---|---|---|---|
| C# System.Linq → `linq` mapping table | Explicit requirement; migration aid | LOW | Include operator name, overload differences, semantics notes, omissions (`Cast`, `OfType`, `LongCount`, `Index`/`Range` types, `AsQueryable`), and laziness notes; lives in README/docs; tests can assert mapping coverage |
| Docs/comments per operator | Public library standard | LOW–MEDIUM | `///` doc per `pub fn` with C# counterpart, form(s), laziness/buffering, allocation notes, failures, example; `blood map --sig`/`--docs` discoverability |
| Four runnable examples (E/L/Q/S) | Explicit requirement | LOW | One file/example per API form incl. SQL on `sql.sqlite.Memory` via `sql.Recorder` or Memory layer |
| Tests: `blood test` + `blood lint` clean | Explicit requirement | MEDIUM | Semantic tests per operator (eager vs lazy parity), SQL build/params snapshots via `sql.Recorder`, integration SQLite in-memory, dialect capability tests; `@budget(max_heap_allocs: 0)` on streaming lazy tests; lint `unmarked_copy` strategy |
| Benchmarks + allocation measurements | Explicit requirement | MEDIUM | Benchmark eager chains vs lazy chains, `where`/`select`/`take`/`zip`/`to_vec`; record heap allocations (and steps) using Blood bench/profile tooling; include baseline naive `for` loops; document buffering operators separately |

### Differentiators (Competitive Advantage)

| Feature | Value Proposition | Complexity | Notes |
|---|---|---|---|
| One operator vocabulary across eager, lazy, query DSL, and SQL | Blood developer learns one set of snake_case names and one mental model from memory to database; C# expats map directly | MEDIUM | Same names (`where`, `select`, `order_by`, `group_by`, …) on four distinct typed entry points; semantics documented per form; avoids inventing a Blood-specific vocabulary |
| Native Blood source coverage (`Option`, `Map`, `Set`, `str`, `Range`, slices) | Queries start from the collections Blood developers actually have, without converting to a `Vec` first | LOW–MEDIUM | `Option` as 0/1; `Map` via `into_entries`/views; `Set` via `items_view`/`items`/`for_each`; `str` chars/lines; `Range` via `std.Iter`; document ownership mode (`move` vs view/Clone) per source |
| Zero-allocation streaming lazy core (concrete adapters, no boxing) | Predictable performance on par with hand-written loops for `where`/`select`/`filter_map`/`take`/`skip`/`zip`/`chain`/`index`/`take_while`/`skip_while`; no hidden `Vec` or `dyn` boxes | MEDIUM–HIGH | Adapters are generic structs storing iterator + `fn`/policy; buffering ops explicitly tagged (`order_by`, `group_by`, `distinct`, `chunk`, `reverse`, `take_last`, `skip_last`); prove with benchmarks and `@budget(max_heap_allocs: 0)` tests; depends on callback strategy |
| Effect-aware fallible pipelines (`fails E` propagation, Option results) | Idiomatic Blood error handling (`?`) replaces C# exceptions; pipelines can validate/parse/query without awkward Result juggling | MEDIUM–HIGH | Eager operators accept `fails E` callbacks and propagate; `filter_map` handles Option; lazy stored callbacks cannot carry `fails` → provide `Result<T, E>`-item adapters or policy structures; `aggregate`/fold fallible variant; F# `fold_ok`, Rust `try_fold`/`collect<Result>` as models; document scope (v1 core: fallible select/where/fold + `collect_result`; more v1.x) |
| Policy-struct callbacks for stateful lazy logic (`linq.Pred<T>`, `linq.MapFn<T,U>`, …) | Lets lazy pipelines carry captured state even though Blood forbids stored capturing closures; small structs with `@derive(Copy)` are zero-cost | MEDIUM | Trait + struct pattern probe-verified (`Pred<T>` + `Gt` + `PolicyFilter` compiled and ran); captureless `fn` remains the ergonomic default; document both styles with examples |
| Query DSL clause fidelity without syntax changes (`from`/`where`/`select`/`join ... into`/`group_by ... into`/`let_`/`then_by`) | Closest possible experience to C# query syntax / F# query expressions in a pure library on Blood; no compiler fork | MEDIUM | Clause names mirror C# query keywords where Blood allows (`let` is a keyword → `let_`/`with`/`bind`); `into` continuations modeled with wrapper types; deferred single-pass documented; built on lazy core to avoid duplicate semantics |
| Typed SQL predicates, expressions, and writes over `pkg/sql` | Stronger type safety than raw `sql.eq` (which accepts any `ToVal`): operand type tied to `Col<T>`; typed aggregates, projections, patches, returning; parameterized by construction | MEDIUM–HIGH | Built on `sql.Query`/`QueryBuilder`/`Col<T>`/`Val`/`Param`; must not duplicate pkg/sql; optional compile-time dialect markers (Spatter approach) as v1.x enhancement over runtime capability checks |
| Dialect-aware SQLite + PostgreSQL builder with `to_sql(dialect)` and capability checks | One builder, two backends; testable SQL text/params; explicit failures for unsupported clauses instead of silent SQL errors | MEDIUM–HIGH | Uses `sql.Dialect.caps`: `?`/`$1`, `RETURNING`, `ON CONFLICT`, `NULLS FIRST/LAST` differences, identifier quoting, bind limits; `sql.Recorder` layer makes SQL assertions easy in tests and user code |
| Reuse of `pkg/sql` derives, services, and safety layers | Drop-in for existing pkg/sql users; no second schema/migration world; `sql.Table`/`sql.Row`/`sql.Patch`/`sql.migrate`/`ReadOnly`/`QueryBudget`/`SlowLog`/`Batch`/`Template` keep working | LOW | Depends on `pkg/sql`; coexistence with Spatter (same `sql` service, different table derives) documented; linq does not reimplement migrations or schema diffing |
| Blood numeric abstraction `linq.Num` for `sum`/`average` | Fills the gap left by Blood's lack of arithmetic operator traits; consistent generic aggregation | MEDIUM | Named-method trait (`zero`, `add`, `div`, conversion) implemented for integer and float primitives; document overflow (checked arithmetic traps) and integer-average-to-`f64`; shared by eager/lazy; SQL builder uses SQL aggregates directly |
| SQL builder ergonomics: `.first()` auto `LIMIT 1`, `.count()` helper, `opt`/`where_if` optional filters, `set_if_some`, unbounded-write guard, patch updates | Matches Spatter/Drizzle-level ergonomics that Blood users can see in the ecosystem; reduces boilerplate and footguns | MEDIUM | Ergonomics proven by Spatter and by pkg/sql's `Update.allow_unbounded` and `sql.opt`; typed patches integrate `sql.Patch`/`FieldPatch` |
| C# migration documentation + diagnostic transparency | Lowers adoption barrier for C# developers; sets expectations honestly (`Cast`/`OfType` omissions, single-pass lazy, Option vs null, `u64` counts, `fails` errors) | LOW | Required v1 deliverable; per-op doc comments with C# name; README table; examples contrasting C# and Blood |
| Testability & determinism features | `to_sql(dialect)`, `sql.Recorder` compatibility, insertion-ordered `group_by`/`to_map`, deterministic error variants, documented buffering/allocation | LOW–MEDIUM | Helps users trust query shape and results; pairs with benchmarks |

### Anti-Features (Commonly Requested, Often Problematic)

| Feature | Why Requested | Why Problematic | Alternative |
|---|---|---|---|
| Compiler query syntax keywords (`from ... where ... select`), macros, language changes | C# / F# parity; prettier queries | `linq` is a pure package; Blood has no macros or syntax extension; would require forking the compiler, violating the project constraints; pre-alpha language changes would break it | Method-chain query DSL (`linq.query.from(...)`) + documented C# mapping |
| Expression trees / lambda-to-SQL translation (`IQueryable`, EF-style) | One API for in-memory and DB | Blood has no expression trees, reflection, or lambda inspection; closures cannot be stored/captured; SQL semantics (nulls, collation, joins) diverge from in-memory semantics; would be a compiler project | Explicit typed SQL builder over `pkg/sql` with typed expressions and predicates |
| Trait objects / `Box<dyn Iterator>` / dynamic query providers | Plug-in providers, `AsQueryable`, runtime dispatch | `dyn` is unsupported (`unsupported_type`); monomorphization is Blood's model; boxing allocates per adapter and defeats zero-alloc pipelines; provider abstraction hides SQL generation | Generics + concrete adapter structs + `enum`/wrapper dispatch; concrete SQL layer |
| Storing capturing or effectful closures in lazy adapters (`needs`, `fails`, captures) | Rust-like closures in iterator adapters | Blood refuses to store closures that capture, need services, or fail (`second_class_closure` / `unsupported:closure`); effect rows cannot be named in `fn` pointer types | Captureless `fn(T) -> R` fast path or policy structs implementing local traits; inline closures for eager ops and terminals; `Result` items for fallible lazy chains |
| Blanket extension trait on `std.Iter<T>` (Rust `Itertools`-style) | `.map(...)` on any iterator | `blanket_impl` is refused; overlap rules forbid `impl<I: std.Iter<T>> Ext for I`; only concrete impls are allowed; std cannot be changed | `linq.iter.from(it)` wrapper with `move` self methods + free functions in `linq.iter` |
| Extension methods directly on `Vec`/`Option`/`str`/`Map`/`Set` (`xs.where(...)`) | C# extension-method fluency | Foreign-type methods are invisible (`dot_call: no method .linq_probe_len on std.Vec`); orphan rules forbid adding impls; modifying std is out of scope | Wrapper entry `linq.from(...)` producing an eager pipeline value; wrapper `linq.iter.from(...)` for iterators |
| `Cast<T>` / `OfType<T>` runtime type filters | C# inheritance query parity | Blood has no subtyping, `object`, or runtime type identity; impossible in general | Explicit enum `match`, conversion via `select`/`select_many`, or `filter_map` |
| `IEqualityComparer` / `IComparer` trait-object overloads | C# API parity; custom hashing/order | No trait objects or dynamic interfaces; closures cannot be stored in lazy adapters; doubles the API surface; hash-based ops rely on `std.Hash`/`std.Eq` | `*_by` key-selector operators using `std.Eq`/`std.Hash`/`std.Ord`; `order_by_with(cmp)` closure for custom ordering (eager; v1.x); document equivalence |
| ORM features: identity map, change tracking, lazy relation loading, nested/relational query API | Drizzle/EF Core convenience | Contradicts explicit SQL builder scope; hidden queries/N+1 traps; lifetimes and ownership complexity; Blood pre-alpha type system; huge scope | Explicit typed selects/joins/inserts with `RETURNING`; `sql.Tx`/`sql.tx_with`; join helpers for related data |
| Schema migrations, schema diffing, codegen from live DB (Spatter/jOOQ-like) | Drizzle/jOOQ/Spatter ship them | `pkg/sql` already owns `sql.migrate`, `sql.Table.create_table_sql`, and `@derive(sql.Table)`; a second migration world causes drift and duplicate state | Use `pkg/sql` migrations and derives; `linq.sql` only consumes typed tables; optional codegen v2 |
| SQL backends beyond SQLite + PostgreSQL (MySQL, DuckDB) | `pkg/sql.Dialect` enum lists `Mysql`, `Duckdb` | `pkg/sql` has adapters only for `sql.sqlite` and `sql.pg`; cannot be integration-tested; explicit constraint says `sqlite` + `pg` only | Keep runtime `Dialect` rendering/caps; reject unsupported adapters; revisit in v2 if pkg/sql adds them |
| Raw SQL string interpolation / raw-only primary API | Quick queries, flexibility | SQL injection; bypasses typing and parameter binding; `sql.frag`/`sql.unsafe_raw` paste text verbatim | Parameterized `Val`/`Param` holes in every builder op; `unsafe_raw`/`frag` exposed as documented escape hatch for fixed SQL fragments only |
| Literal .NET plumbing: `LongCount`, `AsEnumerable`, `AsQueryable`, `ElementAt(Index)`, `Take(Range)`, `TryGetNonEnumeratedCount`, `ToArray` | "Port System.Linq literally" | No `IEnumerable`/`IQueryable` hierarchy, no `System.Index`/`Range` types, `count()` returns `u64`, arrays need const generics, no count hint in `std.Iter` | `count() -> u64`; `linq.from` as entry; `element_at(u64)`/`last`/`take_last`; `to_vec`; omissions documented in C# mapping table |
| Parallel query (`AsParallel`, PLINQ) and async/streaming iterators in v1 | Performance; async DB | `std.Iter` is synchronous by-value; no async iterator trait; trait-object schedulers unsupported; large scope | Sync streaming core; callers can use std `fork`/tasks around pipelines; revisit v2 |
| Full itertools combinator zoo (permutations, combinations, cartesian products, kmerge, merge_join_by, diff_with, rciter, put_back, …) | Rust ecosystem parity | Huge API surface and scope creep; not System.Linq table stakes; complex ownership and allocation semantics | Ship common streaming/windowing subset (`chunk`, `window`, `pairwise`, `scan`, `step_by`) in v1.x; defer exotic combinators to v2 if demanded |
| Duplicate aliases for every operator (`filter` + `where`, `map` + `select`, `iter`/`into_iter`, `fold`/`reduce`/`aggregate`) | Rust/C#/F# users each want their name | Doubles docs/tests/API surface; ambiguity about canonical names; contradicts the "System.Linq port with documented C# mapping" constraint | One canonical System.Linq snake_case name per operator; `filter_map` is the single documented extra; C# mapping table bridges names; no alias sprawl |
| Caching/re-enumeration lazy wrappers (`Seq.cache`, reset, `Clone`-based re-iteration) in v1 | C# `IEnumerable` is re-enumerable | `std.Iter::next(mut s: Self)` consumes by value; caching requires storage/Clone and hidden memory; surprising lifetime; users may expect C# semantics | Document single-pass deferred queries; caller materializes `to_vec` (or re-runs the builder) to re-iterate; explicit `clone`/materialize later if needed |
| Implicit `default(T)` for `DefaultIfEmpty()` / `OrDefault` | C# `default(T)` parity | Silent zero/empty fallbacks hide missing data; Blood `Option` expresses absence; `Default` requires extra bounds on every op | Explicit fallback value (`default_if_empty(value)`, `first_or(fallback)`) or `_opt` variants returning `Option<T>`; keep `_or_default` only where `T: Default` is explicit |

---

## Feature Dependencies

```
std.Iter<T> (std)                     pkg/sql (external dep)
   │                                     │  sql.Query / QueryBuilder / Col<T> / Val
   │                                     │  sql.Table / sql.Row / sql.Db / sql.Tx / DialectCaps
   ▼                                     ▼
lazy adapter structs                 linq.sql typed model
(filter/select/filter_map/           (typed table+column handles, aliases)
 take/skip/take_while/skip_while/        │
 chain/zip/index/scan/...)               ├── typed predicates (eq/ne/lt/le/gt/ge,
   │                                     │     like, in_list, is_null, between, and/or/not, opt)
   ├── Lazy<I,T> wrapper                 │        │
   │      └── terminals: fold, count,    │        ▼
   │          each, to_vec, to_map,      │   select builder (projection, from, distinct,
   │          to_set, any, all, find,    │     where, order_by, limit/offset, first)
   │          position, min/max, ...     │        ├── joins (inner, left; right/full dialect-gated)
   │                                     │        ├── group_by/having + aggregates
   └── buffering adapters depend on      │        ├── write builders (insert, update/patch,
       Vec / VecDeque / Set / Map /      │        │     delete, upsert, returning)
       terminals (order_by, reverse,     │        └── execution (needs sql.Db) ── transactions (sql.Tx)
       distinct*, chunk, group_by,       │              └── dialect render + capability checks
       take_last/skip_last, join,        │                    (build(dialect), to_sql, bind limits)
       group_join)                       │
                                         ▼
linq.from(source) eager pipeline      pkg/sql interop: Recorder, Batch, Template, migrate/derives
   ├── streaming ops (may share lazy core, or direct loops)
   ├── ordering/grouping/set ops → std.Ord, std.Eq+Hash, Vec.sort_by/sort_key, Map, Set, VecDeque
   ├── linq.Num (zero/add/div/from) → sum, average, product
   └── linq.query.from(...) query DSL ── clauses: where, select, select_many, join,
         group_join, group_by+into, let_/with, order_by/then_by, distinct, into
            └── query terminals reuse lazy/eager core (single-pass deferred)
```

### Dependency Notes

- **Lazy adapter core requires `std.Iter<T>` + callback strategy:** every adapter struct implements `std.Iter<T>`; callback-bearing adapters require either a captureless `fn` pointer or a policy trait (`Pred<T>`, `MapFn<T,U>`, …). Without the policy trait, stateful lazy predicates are impossible in Blood.
- **`then_by` requires `order_by`'s ordered-builder type:** `order_by` must return a distinct ordered type (not the plain pipeline) that records key selectors; `then_by`/`then_by_descending` exist only there (and in query DSL/SQL builder). Ordering requires `K: std.Ord` (or comparator closure via `order_by_with`, v1.x).
- **Buffering adapters require collection primitives + terminals:** `order_by`, `reverse`, `group_by`, `distinct*`, `chunk`, `take_last`, `skip_last`, `join`, `group_join` depend on `to_vec`/`Vec`/`VecDeque`/`Set`/`Map` and on materialization; they allocate and must be documented as buffering. `VecDeque` exists in std for ring buffers.
- **Set ops require `std.Eq + std.Hash`:** `distinct`/`union`/`intersect`/`except` and `to_map`/`to_set`/`to_lookup` depend on hash collections (`Set`, `Map`) and key selectors for `*_by` variants; base variants are the identity-key case.
- **`join` / `group_join` require keyed lookup + buffering:** depend on `Map<K, Vec<Inner>>` or buffered inner iterator, `Eq + Hash`, and result-selector callbacks; `left_join` depends on `group_join` + `default_if_empty`; SQL joins depend on typed predicates + table aliases (separate, form S).
- **`group_by` → `to_lookup`, `count_by`, `aggregate_by`:** `to_lookup` is materialized `group_by`; `count_by` = `group_by` + `count`; `aggregate_by` requires per-key accumulator + `linq.Num`/fold; `group_by_into` (query DSL) depends on group continuations.
- **Numeric aggregations require `linq.Num`:** `sum`, `average`, `product` depend on it; `min`/`max`/`min_by`/`max_by` require `std.Ord`; `order_by` requires `std.Ord` on key; `linq.Num` implementations for all integer widths and `f32`/`f64` are a prerequisite for v1 aggregation parity.
- **Query DSL requires lazy core + continuation types:** `linq.query.from` needs source wrappers, all clause operators, and `let_`/`into` continuation wrapper types; it should delegate semantics to eager/lazy core (not duplicate them) and document single-pass deferred evaluation.
- **Typed SQL model requires `pkg/sql` public API:** `linq.sql` depends on `pkg/sql` package dependency and, at runtime, `sql.Db`; it must build on `sql.Query`/`QueryBuilder`/`Col<T>`/`Val`/`Param`/`Column`; typed predicates precede select/write builders; execution depends on select/write builders + `sql.Row` decode; transactions depend on `sql.Tx` execution methods; dialect rendering depends on `sql.Dialect.caps`; upsert/returning/ilike/nulls-placement depend on capability flags; patch updates depend on `sql.Patch`/`FieldPatch`; SQL tests depend on `sql.Recorder` and `sql.sqlite.Memory`.
- **Docs/mapping table depends on the naming freeze:** the C# mapping must be generated/verified after final operator names and per-form availability are fixed; treat it as an acceptance gate for each operator PR.
- **Benchmarks depend on implementations + `@budget` harness:** allocation measurements for streaming lazy ops depend on the adapter core; buffering ops get separate benchmark rows and are excluded from zero-alloc claims.

### Conflicts

- **Same operator names across forms conflict in one namespace:** `where`/`select`/`order_by` must live on distinct wrapper types in distinct namespaces (`linq` eager, `linq.iter` lazy, `linq.query` DSL, `linq.sql` SQL). Free functions with the same name in one namespace would collide (`duplicate_definition`); wrapper methods keep names available across forms.
- **Eager vs lazy semantic drift:** duplicating operator logic risks divergent behavior (short-circuiting, ordering, empty results). Mitigate with shared parity test fixtures and by implementing streaming eager ops via the lazy core where benchmarks allow (measure the overhead; otherwise direct loops plus shared test vectors).
- **`pkg/sql` naming overlap:** `sql.eq`, `sql.where_all`, `sql.where_any`, `sql.order_by`, `sql.Update`, `sql.opt` already exist. `linq.sql` must compose/wrap them (not shadow or re-export colliding bare names), and coexist with Spatter table derives; namespaces prevent most collisions but docs must clarify which layer is used.
- **Raw escape hatches vs parameterization invariant:** `sql.frag`/`sql.unsafe_raw` intentionally paste text; exposing them in `linq.sql` weakens the "all values bound" guarantee. Keep them as explicitly named escape hatches, document "never pass user input", and test that normal builder paths never concatenate user values.
- **Single-pass lazy vs C# re-enumeration expectations:** C# `IEnumerable` re-runs on each enumeration; Blood `std.Iter` is consume-once. Do not silently buffer to fake repeatability; document single-pass on lazy adapters and query DSL; provide explicit `to_vec` for reuse.
- **Lazy callbacks cannot capture/fail vs user expectation from eager ops:** `where { x => x > cutoff }` works eagerly but cannot be stored lazily. API signatures must make this visible (constructor takes `fn` or policy struct) and docs must explain the migration path; don't attempt to hide it behind a capturing-looking closure type.
- **`linq.Num` average semantics vs C#:** C# integer `Average` returns `double`; Blood's `Num` trait must decide whether `average` returns `f64` (requires `T -> f64` conversion in the trait) or stays in `T`; document and test to avoid surprise.
- **Linear types (`T: ?Discard`):** plain generic parameters require `Discard`; pipelines over linear values (`Option<Fd>`, linear structs) are a distinct generic relaxation. Do not claim linear-support in v1; document as limitation/v1.x.

---

## MVP Definition

### Launch With (v1)

All four API forms are in v1 by constraint. Launch set:

**Form 1 — Eager/fluent pipeline (`linq.from(...)`)**
- [ ] Entry sources: `Vec<T>` (owned), `[T]` (slice/view), `Map<K,V>`, `Set<T>`, `Option<T>`, `str` (chars; lines helper), `Range` (`std.iter.range`/`range_inclusive`).
- [ ] Filtering/projection: `where`, `filter_map`, `select`, `select_many`, `index`.
- [ ] Ordering: `order_by`, `order_by_descending`, `then_by`, `then_by_descending`, `reverse`.
- [ ] Grouping: `group_by`, `to_lookup`.
- [ ] Joins: `join`, `group_join`, `zip`, `default_if_empty`.
- [ ] Concatenation: `concat`, `append`, `prepend`.
- [ ] Set: `distinct`, `distinct_by`, `union`, `union_by`, `intersect`, `intersect_by`, `except`, `except_by`.
- [ ] Partitioning: `take`, `skip`, `take_while`, `skip_while`, `chunk`.
- [ ] Quantifiers: `any`, `all`, `contains`, `sequence_equal`.
- [ ] Element: `first`/`first_opt`/`first_or_default`, `last`/`last_opt`, `single`/`single_opt`, `element_at`/`element_at_opt`, `find`, `find_map`, `position`.
- [ ] Aggregation: `count`, `sum`, `average`, `min`, `max`, `min_by`, `max_by`, `aggregate` (with `linq.Num` trait + impls).
- [ ] Generation: `range`, `repeat`, `empty`.
- [ ] Conversion/terminal: `to_vec`, `to_map`, `to_set`, `to_lookup`, `each`.
- [ ] Fallible eager callbacks (`fails E`) for `select`/`where`/`aggregate`/`each`; `collect_result` (or equivalent) for `Result` items is v1 core if fixture scope allows, otherwise v1.x.

**Form 2 — Lazy adapters over `std.Iter<T>` and custom iterators**
- [ ] `linq.iter.from(it)` wrapper + concrete generic adapter structs implementing `std.Iter<T>` for streaming ops: `where`, `select`, `filter_map`, `select_many`, `take`, `skip`, `take_while`, `skip_while`, `chain`/`concat`, `zip`, `index`, `fuse`; buffering ops `chunk`, `distinct`, `distinct_by`, `order_by`, `group_by`, `reverse` where v1 scope allows (at minimum core streaming set + `chunk`, `distinct`, `order_by`).
- [ ] Callback strategy: captureless `fn(T) -> R` fields + policy traits/structs (`Pred<T>`, `MapFn<T,U>`) with docs/examples.
- [ ] Terminals: `fold`/`aggregate`, `count`, `each`, `to_vec`, `to_map`, `to_set`, `any`, `all`, `find`, `find_map`, `position`, `min`, `max`, `min_by`, `max_by`, `sum`, `average`, `first`/`first_opt`, `last`/`last_opt`, `nth`/`element_at`, `take`/`skip` via wrapper.
- [ ] `std.Iter` sources: `std.Range`, `std.InclusiveRange`, `std.text.Chars`, `std.text.CharIndices`; custom user iterators via generic `I: std.Iter<T>`.
- [ ] Source converters for `Vec`/`[T]`/`Map`/`Set`/`Option`/`str` into lazy pipelines (owned move staging via `VecDeque`/reverse-pop; document clone/borrow paths).
- [ ] Zero-allocation proof: `@budget(max_heap_allocs: 0)` tests for streaming chains + benchmarks.

**Form 3 — Method-chain query DSL (`linq.query.from(...)`)**
- [ ] `from(source)`, `where`, `select`, `select_many`, `join`, `group_join`, `group_by` + `group_by_into`/`into`, `order_by`/`order_by_descending`/`then_by`/`then_by_descending`, `let_`/`with`, `distinct`, `distinct_by`, `into` continuation; terminals (`to_vec`, `count`, `any`, `all`, `first`, `each`, `aggregate`).
- [ ] Deferred single-pass semantics documented; built on lazy/eager core with parity tests.

**Form 4 — Typed SQL builder (`linq.sql.*` over `pkg/sql`)**
- [ ] Typed table/column model on `@derive(sql.Table)`/`sql.Col<T>` with aliases and identifier validation.
- [ ] Predicates: `eq`, `ne`, `lt`, `le`, `gt`, `ge`, `like`, `not_like`, `in_list`, `not_in_list`, `is_null`, `is_not_null`, `between`, `and`, `or`, `not`, column-to-column comparisons, `opt`/`where_if`.
- [ ] SELECT builder: typed projections/aliases, `from`, `distinct`, `where`, `order_by` asc/desc, `limit`/`offset`, `first()` (auto LIMIT 1), `count()`.
- [ ] Joins: `join`/`inner_join`, `left_join` with typed `on` + aliases.
- [ ] Grouping/aggregates: `group_by`, `having`, `count`/`sum`/`avg`/`min`/`max` expressions.
- [ ] Writes: `insert` (+ multi-row), `update` (typed set, `set_if_some`, patch via `sql.Patch`/`FieldPatch`, unbounded guard), `delete` (where guard), `returning_one`/`returning_opt`/`returning_all`, upsert `on_conflict` (do nothing / do update).
- [ ] Render/bind: `.build(dialect) -> (str, Vec<Val>)`, `.to_sql(dialect)`, `DialectCaps` checks; `?`/`$1` handled via pkg/sql; `IN`-list bind-limit handling.
- [ ] Execution: `exec`, `query_as::<T: sql.Row>`, `query_one`, `query_opt`, `scalar`, `scalar_opt`; works inside `sql.tx`/`sql.tx_write`/`sql.tx_with`; `needs { sql.Db }`.
- [ ] Tests on `sql.sqlite.Memory` + `sql.Recorder` (SQL text + params) and PostgreSQL build/caps tests (plus `sql.pg` integration where environment permits); dialect gaps documented.

**Quality deliverables**
- [ ] C# System.Linq → `linq` mapping table (README/docs), including omissions and semantic differences.
- [ ] Per-operator `///` docs (C# name, form, laziness/buffering, failures, example).
- [ ] Four runnable examples (eager, lazy, query DSL, SQL).
- [ ] `blood test` passing; `blood lint` clean; benchmarks + allocation numbers; MIT license; package `linq` (namespace `linq`).

### Add After Validation (v1.x)

- [ ] Modern .NET 9/10 operators: `left_join`/`right_join`/`full_join` in-memory, `count_by`, `aggregate_by`, `order`/`order_descending`, `take_last`/`skip_last`, `shuffle`, indexed overloads (`where_indexed`, `select_indexed`, `select_many_indexed`), 3-way `zip`, `element_at` from-end helper, `min_by`/`max_by` SQL helpers — trigger: v1 API feedback and C# parity requests.
- [ ] Rust/F# conveniences: `scan`, `partition`, `unzip`, `intersperse`, `step_by`, `pairwise`, `window`, `chunk_by` (lazy groups), `unfold`/`iterate`, `peekable`, `cycle`, `order_by_with(cmp)`, `group_by` element selector, `take_while_ref` — trigger: user requests; keep System.Linq names canonical.
- [ ] Full fallible/effect-aware operators across lazy core (`Result`-item adapters, `try_fold`/`collect_result`/`each_result`, policy traits for fallible callbacks) — trigger: real-world validation/parsing usage.
- [ ] SQL advanced builder: subqueries (`EXISTS`, `IN (SELECT)`), CTEs (`WITH`), `UNION`/`INTERSECT`/`EXCEPT`, scalar expressions (arithmetic, `lower`/`upper`, `coalesce`, `CASE`, `between`), `distinct_on`, `ilike`, `for_update`, JSON ops; `first()`/`count()` polish; `sql.Batch` integration; `sql.Template`/`Stmt` prepared-statement reuse; typed projection structs (`@derive(Projection)`-like) — trigger: user demand and dialect coverage.
- [ ] SQL dialect compile-time markers (Spatter-style `linq.sql.sqlite` / `linq.sql.pg` modules) or capability-specific APIs — trigger: if runtime `DialectCaps` failures prove too late; measure compile-time cost first.
- [ ] Lazy sources for `Map`/`Set` with zero-copy views (where ownership allows), zero-alloc `to_map`/`to_set` preallocation helpers; `Vec`/slice iterator ergonomics — trigger: benchmarks show gaps.
- [ ] `blood lint`/`@budget` hardening, expanded benchmarks (buffering vs streaming allocation matrix), examples gallery — trigger: v1 validation.

### Future Consideration (v2+)

- [ ] ORM-adjacent features: relational/nested loading, identity map, change tracking, lazy relations — high complexity, conflicts with explicit-builder value proposition; only if ecosystem demands it.
- [ ] Schema diffing / live-DB codegen / migration tooling in linq — defer permanently to `pkg/sql` and external tools (Spatter-style) unless pkg/sql changes.
- [ ] Additional SQL backends (MySQL, DuckDB) — only if `pkg/sql` ships adapters; render/caps exist today but untestable.
- [ ] Parallel pipelines (PLINQ-like) and async/streaming iterators — depends on Blood language/std evolution (async iterator traits, dyn alternatives).
- [ ] Exotic itertools combinators (`combinations`, `permutations`, `cartesian_product`, `kmerge`, `merge_join_by`, `diff_with`, `rciter`, `put_back`, `multiunzip`) — demand-driven.
- [ ] `Seq.cache`/memoized or repeatable lazy pipelines — only with an explicit ownership/Clone design.
- [ ] Query plan diagnostics (`EXPLAIN` integration), compiled query caches, compile-time table-scope checking (Kysely-like) if Blood's type system gains needed features.

---

## Feature Prioritization Matrix

| Feature | User Value | Implementation Cost | Priority |
|---|---|---|---|
| Eager pipeline over all 7 source kinds | HIGH | HIGH | P1 |
| Lazy `std.Iter` adapter core + custom iterators + callback strategy | HIGH | HIGH | P1 |
| Query DSL (`from/where/select/join/group/into/let_`) | HIGH | MEDIUM | P1 |
| Typed SQL SELECT builder (typed columns, predicates, joins, grouping, order/limit) | HIGH | HIGH | P1 |
| Typed SQL writes (insert/update/delete/upsert/returning/patch) | HIGH | MEDIUM | P1 |
| SQLite + PostgreSQL rendering, capability checks, parameter binding, execution/transactions | HIGH | HIGH | P1 |
| Classic operator families (full list in MVP v1) | HIGH | MEDIUM | P1 |
| `linq.Num` trait for `sum`/`average` | HIGH | MEDIUM | P1 |
| Fallible eager callbacks (`fails E`) + `filter_map` + Result-item core | MEDIUM | MEDIUM | P1 |
| Policy traits for stateful lazy callbacks | MEDIUM | MEDIUM | P1 (enables lazy filter/map with state) |
| Zero-alloc `@budget` tests + benchmarks + allocation numbers | HIGH (proof) | LOW–MEDIUM | P1 |
| C# mapping docs, per-op docs, 4 examples, tests, lint clean | HIGH | MEDIUM | P1 |
| pkg/sql derives/services interop (`sql.Table`/`Row`/`Patch`/`Recorder`/`Tx`) | HIGH | LOW | P1 |
| Modern .NET 9/10 operators (`count_by`, `aggregate_by`, `order`, `take_last`/`skip_last`, indexed overloads, `left_join`/`right_join`/`full_join`, `shuffle`) | MEDIUM | LOW–MEDIUM | P2 |
| Rust/F# conveniences (`scan`, `partition`, `pairwise`, `window`, `chunk_by`, `unfold`, `step_by`, `order_by_with`) | MEDIUM | MEDIUM | P2 |
| SQL advanced (subqueries, CTEs, set ops, scalar expressions, `ilike`, `for_update`, `Batch`/`Template`) | MEDIUM–HIGH | HIGH | P2 |
| Typed projection structs / compile-time dialect markers | MEDIUM | MEDIUM | P2 |
| Zero-copy lazy `Map`/`Set` sources; preallocating `to_map`/`to_set` | MEDIUM | MEDIUM | P2 |
| ORM-adjacent features, schema diffing/codegen | LOW–MEDIUM | HIGH | P3 |
| Additional SQL backends, PLINQ/parallel, async streaming | LOW | HIGH | P3 |
| Exotic itertools combinators, lazy caching/re-enumeration | LOW | MEDIUM–HIGH | P3 |

**Priority key:** P1 = must have for v1 launch; P2 = add after validation; P3 = future consideration.

---

## Competitor Feature Analysis

| Feature | C# System.Linq | F# Seq / query expressions | Rust Iterator / itertools | SQL builders (Kysely / Drizzle / jOOQ / Spatter) + Blood `pkg/sql` | Our approach (`linq`) |
|---|---|---|---|---|---|
| Core model | Extension methods on `IEnumerable<T>` / `IQueryable<T>`; deferred vs immediate | `Seq` functions (piping) + `query { }` computation expression | Pull `Iterator::next() -> Option<T>`; lazy adapters + consumers | Fluent typed AST → SQL string + bound params; `pkg/sql` `Query`/`QueryBuilder` + `sql"..."` | Four explicit wrappers: `linq.from` (eager), `linq.iter` (lazy `std.Iter`), `linq.query` (DSL), `linq.sql` (typed SQL) |
| Method-chaining mechanism | Extension methods | `|>` piping | Trait methods on `Iterator` | Fluent methods per builder | Wrapper types with `move` self methods (foreign extension methods and blanket impls refused in Blood) |
| Query syntax | `from ... where ... select` compiler sugar | `query { for ... where ... select ... }` | None | SQL-like clause order; Spatter adds `.filter/.order/.first` | Method-chain query DSL with clause names; no language changes |
| Laziness | `IEnumerable` deferred, re-enumerable | `seq` lazy, re-enumerable | Lazy adapters, single-pass | Builders defer execution until `execute`/`run` | Lazy adapters single-pass; buffering ops documented; `to_vec` to materialize |
| Callback constraints | Delegates + expression trees (SQL translation) | Functions, quotation for SQL | `Fn`/`FnMut`/`FnOnce` closures | TS/Java lambdas; Blood closures inline | Inline closures for eager; stored `fn(T)->R` or policy structs for lazy; no lambda→SQL |
| Grouping | `GroupBy` (deferred, buffers), `ToLookup` | `Seq.groupBy`, `countBy`, query `groupBy ... into` | itertools `chunk_by`/`group_by` (lazy), `counts` | SQL `GROUP BY` + aggregates | `group_by -> Map<K, Vec<V>>` (insertion order); `to_lookup`; SQL builder `group_by`/`having`/aggregates |
| Joins | `Join`, `GroupJoin`, `LeftJoin`/`RightJoin`/`FullJoin` (.NET 10), `Zip`, `DefaultIfEmpty` | query `join ... in ... on ... equals ... into`, `Seq.zip` | no joins; itertools `merge_join_by`, `zip` | inner/left/right/full joins, aliases, `on` predicates | `join`, `group_join`, `zip`, `default_if_empty`; SQL inner/left joins, right/full dialect-gated |
| Aggregation | `Sum`/`Average`/`Min`/`Max`/`Aggregate` (generic over numeric) | `Seq.fold`/`reduce`/`sumBy`/`averageBy`/`minBy`/`maxBy` | `fold`/`reduce`/`sum`/`product` (traits) | SQL aggregates `SUM/AVG/MIN/MAX/COUNT` | `aggregate`; `sum`/`average` via `linq.Num` (no operator traits); SQL aggregate expressions |
| Set ops | `Distinct`/`Union`/`Intersect`/`Except` + `By` variants | `Seq.distinct`/`except`/`distinctBy` | itertools `unique`/`duplicates`/`counts`; no built-in set ops | SQL `DISTINCT`, `UNION`/`INTERSECT`/`EXCEPT` (not in pkg/sql helpers) | Hash-based (`Eq+Hash`) streaming `distinct`, `_by` variants; SQL set ops v1.x |
| Numeric abstraction | C# static typing + `INumber` interfaces | Statically resolved numeric types | `Sum`/`Product` traits | SQL engine typing | `linq.Num` trait (named methods) — Blood lacks overloaded operators |
| Error handling | Exceptions (`InvalidOperationException` etc.) | `Option`/`Result`, `tryFind`/`pick` | `Option`/`Result`, `try_fold` | Typed DB errors, exceptions/Results | `fails { std.NotFound }` + `Option` variants + `sql.Error`; fallible callbacks `fails E` |
| Null / absence | `null`, `Nullable<T>`, `DefaultIfEmpty`/`OrDefault` | `Option<T>` | `Option<T>` | SQL `NULL`, `Option<T>` in pkg/sql (`impl FromVal for Option<T>`) | `Option<T>` source/variants, explicit fallbacks, SQL `is_null`/`is_not_null` |
| SQL typing / safety | EF expression trees + IQueryable translation | Type providers + quotations | N/A | Typed columns; Drizzle/Kysely bind params; Spatter compile-time dialect checks; pkg/sql `sql.Val` holes + `DialectCaps` | Typed `Col<T>` predicates/expressions/writes over `pkg/sql` `QueryBuilder`; every value bound; `to_sql(dialect)` + caps |
| Schema / migrations | EF migrations/model | Type providers | N/A | Drizzle/jOOQ/Spatter schema & migrations; `pkg/sql` `sql.migrate` + `@derive(sql.Table)` | Reuse `pkg/sql` derives + migrations; no duplicate schema tooling |
| Dialect handling | EF providers | Type providers | N/A | Drizzle/Kysely dialect modules; Spatter separate pg/mysql/sqlite modules with compile-time rejection; pkg/sql runtime `Dialect`/`DialectCaps` | Runtime `DialectCaps` checks for SQLite + PG; compile-time dialect markers v1.x |
| Diagnostics / testability | Rich exceptions, `AsEnumerable` escape hatch | Seq introspection / FSI | `Debug`, `inspect`, `try_fold` | `toSQL()`/`sql`+params logging; `sql.Recorder` layer | `to_sql(dialect)`, `sql.Recorder` tests, deterministic ordering, allocation benchmarks |

---

## Confidence, Gaps & Verification

| Area | Confidence | Basis |
|---|---|---|
| Blood language constraints (closures, no dyn/blanket impl/foreign extensions, `move` self chaining, generic iterator loop restriction) | HIGH | Official local v0.0.23 skill/guide/references + compiler probes (`blood check`/`blood test`) in `/tmp/opencode/probe` |
| `pkg/sql` API surface and semantics | HIGH | Local `pkg.sig` (v0.0.23) + official `pkg/sql` README fetched from anomalyco/blood |
| System.Linq operator inventory and semantics (.NET 9/10 additions, deferred/immediate, buffering) | MEDIUM | Microsoft Learn official pages + secondary LINQ cheat sheet (cross-checked) |
| F# Seq/query and Rust Iterator/itertools feature landscape | MEDIUM | Official docs snippets via search + mapping sources |
| Typed SQL builder landscape (Kysely/Drizzle/jOOQ/Spatter) | MEDIUM | Comparison/docs pages + Spatter README (secondary sources; specific version details may drift) |
| Blood `pkg/sql` integration details for typed builder (e.g., SQLite bundled version for RIGHT/FULL JOIN, exact `DialectCaps` values per dialect) | LOW–MEDIUM | `DialectCaps` shape confirmed in `pkg.sig`; concrete values per dialect must be verified in `pkg/sql` source or by probe during architecture/planning |
| Lazy `Vec`/`[T]` source iteration and borrowing feasibility (zero-copy slice iterators returning views) | MEDIUM | Constraints confirmed; exact ownership design for borrowed slice sources is an architecture question (note for ARCHITECTURE/PITFALLS research) |
| Linear-type (`?Discard`) pipeline support | LOW | Not probed; plan as v1 limitation |

**Gaps / open questions for downstream planning:**
- Exact `GroupBy` return type: `Map<K, Vec<V>>` vs `Vec<Grouping<K,V>>`; insertion-ordered `Map` supports first-occurrence group order, but API ergonomics (iteration/destructuring) may prefer `Vec<Grouping>` or both.
- Blanket policy: `linq.Num` trait method set and integer `average` result type; overflow policy for `sum` on integers (checked trap vs wrapping).
- Lazy `select_many` design: per-element iterator source must come from an `fn` pointer or policy struct; confirm the exact generic bound and whether `Vec<U>` results are accepted as inner iterables (allocating) vs only `std.Iter`.
- Duplicate-key behavior for `to_map` (fail vs last-wins) and multiple-match error type for `single`.
- SQL typed-projection ergonomics: reuse `sql.Row` column mapping only (runtime decode errors) vs add compile-time projection structs (Spatter-like) in v1 or v1.x.
- Whether `linq` should split into subpackages or keep one package with sub-namespaces; package `linq` depends on `sql` (`pkg/sql` requests `.Clock` cap in manifest); confirm capability/grant implications for consumers.
- Concrete SQLite version bundled with `bsqlite` (RIGHT/FULL JOIN support) and exact `DialectCaps` per dialect; affects whether SQL right/full joins are v1 or v1.x.
- Whether benchmarks can be fully automated in CI (`blood bench` / `blood profile --alloc`) and what allocation threshold to report.

---

## Sources

- Local Blood v0.0.23 toolchain: `blood guide language`, `blood guide ownership`, `blood guide effects`, `blood guide std`, `blood guide style`, `blood guide naming`, `blood guide traps` (HIGH).
- Local skill docs: `/home/dzmitry/.blood/toolchains/v0.0.23/share/skill/SKILL.md`, `references/language.md`, `references/traps.md`, `std.sig`, `pkg.sig` (SQL, `std.Iter`, `std.Vec`, `std.Map`, `std.Set`, `std.VecDeque`) (HIGH).
- Blood `pkg/sql` README: https://raw.githubusercontent.com/anomalyco/blood/dev/pkg/sql/README.md (HIGH, official; fetched 2026-12-26).
- Blood website llms.txt: https://blood-lang.org/llms.txt (HIGH for language status; fetched 2026-12-26).
- `awesome-blood` README (local clone): includes `linq-blood-lang` WIP entry, `Spatter` (typed SQL query builder for Blood), `pkg/sql`, `pkg/verify`, etc. (HIGH for ecosystem context).
- Spatter README: https://raw.githubusercontent.com/rvcas/spatter/main/README.md (MEDIUM; fetched 2026-12-26).
- Microsoft Learn — Standard query operators overview: https://learn.microsoft.com/en-us/dotnet/csharp/linq/standard-query-operators/ (updated 2026-04-13; fetched 2026-12-26).
- Microsoft Learn — Enumerable Class (.NET 10/11 API list): https://learn.microsoft.com/en-us/dotnet/api/system.linq.enumerable?view=net-10.0 (fetched 2026-12-26).
- LINQ Operator Cheat Sheet (execution/streaming/buffering, .NET additions): https://dotnetcoding.dev/tools/linq-operators-cheat-sheet (secondary; 2026; fetched 2026-12-26).
- Microsoft Learn — F# Query Expressions: https://learn.microsoft.com/en-us/dotnet/fsharp/language-reference/query-expressions (fetched via search 2026-12-26).
- FSharpParis/SeqAndLinq mapping: https://github.com/FSharpParis/SeqAndLinq (secondary; via search).
- Rust `std::iter::Iterator` docs and `itertools` docs.rs: https://doc.rust-lang.org/std/iter/trait.Iterator.html , https://docs.rs/itertools/latest/itertools/trait.Itertools.html (fetched via search 2026-12-26).
- Kysely vs Drizzle comparison: https://kysely.dev/docs/comparisons/kysely-vs-drizzle (2026; fetched via search).
- jOOQ SQL building manual: https://www.jooq.org/doc/latest/manual/sql-building/ (via search).
- Local throwaway probes compiled with Blood 0.0.23 in `/tmp/opencode/probe`: `blood check` OK; `blood test` 4 passed — validated wrapper fluent chaining (`move` self), captureless `fn` adapter, policy-trait adapter, foreign-extension and blanket-impl refusals, generic-`for` restriction.

---

*Feature research for: LINQ-style query library for Blood (`linq`)*
*Researched: 2026-12-26*
