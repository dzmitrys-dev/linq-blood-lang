# Project Research Summary

**Project:** `linq` — LINQ-style query library for Blood (`linq-blood-lang`)
**Domain:** Language-ecosystem library — eager/lazy query operators, method-chain query DSL, and typed SQL builder for Blood 0.0.23 (`pkg/sql`: SQLite + PostgreSQL)
**Researched:** 2026-12-26
**Confidence:** HIGH

## Executive Summary

`linq` is a public Blood package (package `linq`, namespace `linq`, MIT, Blood 0.0.23) that brings four API forms to Blood: (E) an eager/fluent pipeline over `Vec<T>`, `[T]`, `Map<K,V>`, `Set<T>`, `Option<T>`, `str`, and `Range`; (L) lazy adapters over `std.Iter<T>` and custom iterators; (Q) a method-chain query DSL (`from(...).where(...).select(...)`) that needs no compiler or syntax change; and (S) a typed SQL builder over `pkg/sql` targeting SQLite and PostgreSQL. All four forms are in v1, share one System.Linq-derived `snake_case` operator vocabulary, and ship with a documented C# name mapping, tests, clean `blood lint`, docs/examples, and eager-vs-lazy benchmarks with allocation measurements.

Blood 0.0.23 is pre-alpha and forces the architecture: no `dyn` trait objects, no stored capturing/effectful closures (`fn(..)` pointers only), no generators or macros, no blanket impls or generic trait methods, and no way to implement `std.Iter` for foreign std types. Research therefore settles on **one shared core + four thin surfaces built from wrapper types with inherent generic methods**: `Seq<T>` for the eager/fluent core and query DSL, `Lazy<I,T>` plus concrete generic adapter structs for lazy `std.Iter` pipelines (callbacks are capture-free `fn(..)` pointers or policy structs implementing `Pred<T>`/`Mapper<T,U>`/`FilterMapper<T,U>`), and `linq.sql.*` builders that emit `sql.Query` values and never hand-build SQL strings. No lazy iterator over borrowed slices is possible in 0.0.23 (a struct holding `[T]` cannot mutate), so borrowed inputs use eager `[T]` free functions/extension scalars while lazy sources are owning (`VecIter<T>`, `std.Range`/`Chars`, etc.).

The recommended stack is minimal and verified against the installed toolchain: pin `toolchain: "0.0.23"`, depend at runtime only on `pkg/sql` 0.1.0, keep `pkg/verify` and `pkg/sql.sqlite` 0.1.0 test-only (never `sql.pg`), ship no `main()` in the library package, and do not set `caps: []`. The biggest risks are API-shape traps (extension traits shadowed by `std.Vec` inherent methods, blanket impls/`dyn` refused, ownership/move friction in fluent chains), lazy-core limits (single-pass cursors, no stored captures/failures, no borrowed-slice iterators), cross-API semantic drift (eager vs lazy vs SQL for empty/tie/NULL/order behavior), and SQL correctness/safety (injection, empty `WHERE` from empty filter lists, `NULL` 3VL, SQLite-vs-PostgreSQL capability and null-ordering differences). Each has a concrete prevention strategy captured below and a phase gate in the roadmap.

## Key Findings

### Recommended Stack

Blood 0.0.23 with the installed `blood` CLI (check, test, lint, bench, profile, pkg, map) and Clang 16+ is the entire build/toolchain stack — no npm/pip/cargo. Runtime dependencies are limited to `pkg/sql` 0.1.0 (`Dep { name: "sql", source: .Blood, caps: [.Clock] }`), which already provides the typed SQL substrate; `linq` composes `sql.Query`, `sql.QueryBuilder`, `sql.Col<T>`, `sql.Table`/`sql.Row`/`sql.Patch` derives, clause helpers, `sql.Update`, and `sql.Db`/`sql.Tx`. Test-only dependencies are `pkg/verify` (property/differential tests) and `pkg/sql.sqlite` 0.1.0 (in-memory SQLite via `bsqlite`, with a `Grant` line), plus `sql.Recorder(dialect)` for exact SQL assertions. `sql.pg` stays consumer-supplied because it pulls `.Net/.Fs/.Random` caps and unaudited crypto/TLS.

**Core technologies:**
- **Blood 0.0.23** (pinned `toolchain: "0.0.23"`): compiler, type/ownership/effect checker, test runner, linter, bench, profiler, package manager — the only verified toolchain; pre-1.0 has no back-compat, so pin and re-check `std.sig`/`pkg.sig` on every bump.
- **`std` (0.0.23)**: `std.Iter<T>` (only iteration trait), `Vec<T>`/`[T]`/`buf<T>`, `Map`/`Set`/`OrderedMap`/`SecureMap`/`VecDeque`, `std.text`, `std.Range`/`InclusiveRange`, `std.num`, `std.perf`, `std.test`, `std.mem` — ships no map/filter/take adapters or `sum`/`group_by`/`reduce`; those are `linq`'s product.
- **`pkg/sql` 0.1.0** (runtime dep): `sql.Query`/`QueryBuilder`, `sql.Col<T>`, `sql.Column`, `sql.Table`/`sql.Row`/`sql.Patch` derives, `sql.ToVal`/`FromVal`/`Param`, clause helpers (`sql.eq`/`ge`/`in_list`/`where_all`/`order_by`/`opt`/…), `sql.Update`/`sql.FieldPatch`, `sql.Db`/`sql.Tx`, `sql.Dialect`+`sql.DialectCaps`, `sql.Error`, `sql.Recorder` — gives quoting, `?`↔`$1` placeholder rebasing, placeholder escaping, deferred errors and prepared caching for free.
- **`pkg/sql.sqlite` 0.1.0 (+ `bsqlite`) — test only**: `sql.sqlite.Memory` runs real SQL with no server or FFI; requires `Dep caps: [.Clock, .Fs, .Stdio]` and `Grant { via: ["sql.sqlite", "bsqlite"], caps: [.Clock, .Fs, .Stdio] }`; provide `{ std.sys.Clock.Fixed, sql.sqlite.Memory }`.
- **`pkg/verify` 0.1.0 — test only**: `verify.property(seed:, trials:)` / `verify.compare` for algebraic laws and eager↔lazy differential tests.
- **Clang 16+**: only host build prerequisite; no C sources or FFI in `linq`.
- **GitHub Actions `ubuntu-24.04`**: install exact 0.0.23 archive (+ SHA-256), `blood pkg fetch`, `blood check`, `blood test`, `blood lint` (CI runs unfiltered `blood test` because zero matches exits 2).

**Platform-defining constraints (verified by probes):**
- Wrapper types (`Seq<T>`, `Lazy<I,T>`) with **inherent generic methods** are mandatory: foreign extension methods are invisible (`dot_call: no method`), blanket impls fail `blanket_impl`, generic trait methods fail `not_built_yet: trait_call`, and `std.Vec` inherent names (`filter`, `map`, `find`, `count`, `any`, `all`, `fold`, …) silently shadow trait methods.
- Lazy callbacks can only be capture-free `fn(..)` pointers (fields) or policy structs (`Pred<T>`, `Mapper<T,U>`, `FilterMapper<T,U>`); storing capturing/effectful closures is refused (`unsupported:closure`/`second_class_closure`). A generic `fn(T)->U` map adapter fails `view_escapes`; the policy-trait `MapP` works.
- No lazy iterator over borrowed slices: a struct holding `[T]`/`view [T]` cannot be mutated (`LenderKilled` / `cannot_mutate_immutable_borrow`); only `view str` holders (like `Chars`) mutate. Lazy sources are `std.Range`/`InclusiveRange`/`Chars`/`CharIndices`, owning `VecIter<T>` (`T: std.Storable`), and adapters of those.
- No `dyn`, generators/`yield`, macros, imports, associated types, generic trait methods, or custom operator overloading; `T: ?Discard` makes containers linear (keep default `T` and document linear types as not supported in v1).
- Do not set `caps: []` (`sql`'s `.Clock` edge and SQLite grant exceed the ceiling); no `main()`/`entry` in the library package; no `dbg` in library code (`dbg_in_external`); no hand-built SQL strings, `sql.frag`/`sql.unsafe_raw` with dynamic input, or `sql.pg`/`pg`/`tls` as deps.

### Expected Features

The user constraints make all four API forms v1 deliverables; operators port System.Linq with Blood `snake_case` names and a C# mapping table.

**Must have (table stakes):**
- **Form E — eager/fluent pipeline** over `Vec<T>`, `[T]`, `Map<K,V>`, `Set<T>`, `Option<T>`, `str`, `Range`: entry `linq.from(...)` returning `Seq<T>`; full operator families — filtering (`where`, `filter_map`), projection (`select`, `select_many`, `index`), ordering (`order_by`, `order_by_descending`, `then_by`, `then_by_descending`, `reverse`), grouping (`group_by`, `to_lookup`), joins (`join`, `group_join`, `zip`, `default_if_empty`), concatenation (`concat`, `append`, `prepend`), set (`distinct`, `distinct_by`, `union*`, `intersect*`, `except*`), quantifiers (`any`, `all`, `contains`, `sequence_equal`), partitioning (`take`, `skip`, `take_while`, `skip_while`, `chunk`), element access (`first*`, `last*`, `single*`, `element_at*`, `find`, `find_map`, `position`), aggregation (`count`, `sum`, `average`, `min`, `max`, `min_by`, `max_by`, `aggregate` with `linq.Num`), generation (`range`, `repeat`, `empty`), conversion/terminals (`to_vec`, `to_map`, `to_set`, `to_lookup`, `each`); fallible eager callbacks (`fails E`).
- **Form L — lazy `std.Iter<T>` core**: `linq.iter.from(it)` + concrete generic adapter structs implementing `std.Iter<T>` for streaming ops (`where`, `select`, `filter_map`, `select_many`, `take`, `skip`, `take_while`, `skip_while`, `chain`/`concat`, `zip`, `index`, `fuse`); buffering ops explicitly documented (`chunk`, `distinct*`, `order_by`, `group_by`, `reverse`); callback strategy (`fn` pointers + policy traits/structs); terminals (`fold`/`aggregate`, `count`, `each`, `to_vec`, `to_map`, `to_set`, `any`, `all`, `find`, `find_map`, `position`, `min`/`max`/`min_by`/`max_by`, `sum`, `average`, `first*`, `last*`, `element_at`); sources (std iterables + `Vec`/`Map`/`Set`/`Option`/`str` converters); zero-allocation proof via `@budget(max_heap_allocs: 0)` + benchmarks.
- **Form Q — method-chain query DSL**: `linq.query.from(source)` clauses `from`, `where`, `select`, `select_many`, `join`, `group_join`, `group_by` (+ `group_by_into`/`into`), `order_by`/`order_by_descending`/`then_by`/`then_by_descending`, `let_`/`with`, `distinct`/`distinct_by`, `into` continuations; terminals (`to_vec`, `count`, `any`, `all`, `first`, `each`, `aggregate`); eager over the shared core, no syntax changes.
- **Form S — typed SQL builder (`linq.sql.*` over `pkg/sql`)**: typed table/column model on `@derive(sql.Table)`/`sql.Col<T>` with aliases and identifier validation; typed predicates (`eq`, `ne`, `lt`, `le`, `gt`, `ge`, `like`/`not_like`, `in_list`/`not_in_list`, `is_null`/`is_not_null`, `between`, `and`/`or`/`not`, column-to-column, `opt`/`where_if`); SELECT builder (typed projections, `from`, `distinct`, `where`, `order_by`, `limit`/`offset`, `first()`, `count()`); joins (`join`/`inner_join`, `left_join` with typed `on`); grouping/aggregates (`group_by`, `having`, `count`/`sum`/`avg`/`min`/`max` expressions); writes (`insert` + multi-row, `update` with typed set/`set_if_some`/patch, `delete` with WHERE guard, `returning_one`/`opt`/`all`, upsert `on_conflict`); render/bind (`build(dialect) -> (str, Vec<Val>)`, `to_sql(dialect)`, dialect caps, IN-list limits); execution (`exec`, `query_as<T: sql.Row>`, `query_one`, `query_opt`, `scalar`, `scalar_opt`, inside `sql.tx*`); tests on `sql.sqlite.Memory` + `sql.Recorder` + PostgreSQL golden builds.
- **Quality deliverables**: C# System.Linq → `linq` mapping table incl. omissions/semantic differences; per-operator `///` docs; four runnable examples (E/L/Q/S); `blood test` passing; `blood lint` clean; eager/lazy benchmarks with allocation numbers; MIT license; publish readiness.

**Should have (competitive):**
- One operator vocabulary across all four forms (memory → database mental model).
- Native Blood source coverage (`Option`, `Map`, `Set`, `str`, `Range`, slices) without converting to `Vec` first.
- Zero-allocation streaming lazy core (concrete adapters, no boxing), buffering ops explicitly tagged and measured separately.
- Effect-aware fallible pipelines (`fails E` eager callbacks, `Option`/`Result` surfaces, `?` propagation).
- Policy-struct callbacks (`linq.Pred<T>`, `linq.MapFn<T,U>`, …) for stateful lazy logic.
- Query DSL clause fidelity (`from`/`where`/`select`/`join … into`/`group_by … into`/`let_`/`then_by`) without compiler changes.
- Typed SQL predicates/expressions tighter than raw `sql.eq`, plus dialect capability checks (`?`/`$1`, `RETURNING`, `ON CONFLICT`, nulls placement, bind limits).
- Reuse of `pkg/sql` derives, services, safety layers (`sql.Recorder`, `sql.Batch`, `Template`, `migrate`) without a second schema world.
- `linq.Num` trait filling the gap left by Blood's lack of arithmetic operator traits.
- SQL builder ergonomics: auto-`LIMIT 1` `first()`, `count()`, optional filters (`opt`/`where_if`), `set_if_some`, patch updates, unbounded-write guard.
- C# migration docs, diagnostic transparency (`to_sql(dialect)`), deterministic ordering/testability.

**Defer (v1.x / v2+):**
- **v1.x**: modern .NET 9/10 operators (`left_join`/`right_join`/`full_join` in-memory, `count_by`, `aggregate_by`, `order`/`order_descending`, `take_last`/`skip_last`, indexed overloads, 3-way `zip`, `shuffle`); Rust/F# conveniences (`scan`, `partition`, `unzip`, `intersperse`, `step_by`, `pairwise`, `window`, `chunk_by`, `unfold`, `order_by_with(cmp)`); full fallible/Result-item lazy operator set; advanced SQL (subqueries `EXISTS`/`IN (SELECT)`, CTEs, `UNION`/`INTERSECT`/`EXCEPT`, scalar expressions, `distinct_on`, `ilike`, `for_update`, JSON ops, `Batch`/`Template`); compile-time dialect markers and typed projection structs; zero-copy lazy `Map`/`Set` sources.
- **v2+**: ORM-adjacent features (identity map, change tracking, lazy relations); schema diffing/live-DB codegen (owned by `pkg/sql`); additional SQL backends (MySQL/DuckDB — only if `pkg/sql` ships adapters); parallel/async streaming (PLINQ-like, awaits Blood/std evolution); exotic itertools combinators; `Seq.cache`/re-enumerable lazy pipelines; `EXPLAIN`/query-plan diagnostics.
- **Explicit anti-features**: compiler query syntax/macros, expression trees/`IQueryable` translation, `dyn` providers, storing capturing/effectful closures, blanket extension traits on `std.Iter`, extension methods on `Vec`/`Map`/`Set`/`str`, `Cast<T>`/`OfType<T>`, `IEqualityComparer`/`IComparer` objects, ORM/migrations, non-SQLite/PG backends, raw SQL interpolation as primary API, literal .NET plumbing (`LongCount`, `AsEnumerable`, `ToArray`, `System.Index`/`Range` types), alias sprawl (`filter`+`where`, `map`+`select`), implicit `default(T)` fallbacks.

### Architecture Approach

`linq` is **one shared core + four thin surfaces**, not four implementations. Blood's missing features decide the shape: there are no expression trees, so SQL is built from typed `sql.Query` values rather than translated from lambdas; capturing closures exist only inline at a call, so the eager/query DSL are immediate over `Seq<T>` and lazy adapters store only `fn(..)` pointers or policy structs; a struct holding a slice cannot mutate, so borrowed inputs go through eager `[T]` free functions while lazy iterators own their storage; and `std.Iter<T>` cannot fail, so lazy pipelines are infallible and fallibility lives in terminals/`Option`/`Result`/`sql.Error`. SQL runtime execution requires `needs { sql.Db } fails { sql.Error }`; pure build paths (`to_query()`, `build(dialect)`) are unit-testable without a database.

**Major components:**
1. **Eager core (`src/eager/`)** — `Seq<T> { items: Vec<T> }` with consuming inherent generic operators (`where`, `select`, `map_ref`, `order_by`, …, returning `Seq<U>`/scalars) and `from_vec`/`from_slice`/`from_map`/`from_set`/`from_option`/`from_range`/`from_str` constructors.
2. **Borrowed-slice layer (`src/eager/slice.blood`)** — free functions over `[T]`/`Vec<T>` (`where_slice_copy`, `select_slice`, `count_where`, `any`, `all`) plus a scalar-only extension trait (`CountExt::count_where`) for non-consuming operations; never reuse `std` inherent names.
3. **Query DSL surface (`src/dsl/`)** — `linq.query.from*(...)` constructors returning the shared eager pipeline plus clause vocabulary (`from`, `where`, `select`, `select_many`, `join`, `group_join`, `group_by`+`into`, `order_by`/`then_by`, `let_`/`with`, `distinct`, `into`); eager over the same core, no duplicate operator logic.
4. **Lazy core (`src/lazy/`)** — policy traits (`Pred<T>`, `Mapper<T,U>`, `FilterMapper<T,U>`), concrete generic adapter structs (`TakeIt`, `SkipIt`, `Enumerate`, `FilterFn`, `FilterP`, `MapP`, `FilterMapP`, `Zip`, `Chain`), owning sources (`VecIter<T>` with `T: std.Storable`, `OptionIter`, map/set adapters), `Lazy<I,T>` wrapper with `move`-receiver inherent chain methods, and inline-closure terminals (`map_collect`, `filter_collect`, `fold_iter`, `count_iter`, `any_iter`, `all_iter`).
5. **SQL builder (`src/sql/`)** — `SelectQ<T>` and write builders (`InsertQ`/`UpdateQ`/`DeleteQ`) holding `Vec<sql.Query>` fragments + deferred `err: Option<sql.Error>`; typed predicate helpers over `sql.Col<T>`; `to_query()` via `sql.QueryBuilder`, `build(dialect) -> (str, Vec<sql.Val>)`; execution wrappers (`query_as`, `query_one`, `query_opt`, `scalar`, `exec`) with `needs { sql.Db } fails { sql.Error }`; delegates `sql.Update`/`sql.Patch`/`sql.FieldPatch`/`sql.Recorder`.
6. **Test/bench harness** — sibling `*_tests.blood`, golden-SQL tests (`build(.Sqlite)`/`build(.Postgres)`), `sql.Recorder` call assertions, `sql.sqlite.Memory` integration with `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }`, `pkg/verify` property tests, `bench_*` functions with `@budget` wrappers.

**Suggested repo layout** (single root package, `src: "src"`, dotted sub-namespaces without child manifests): `package.blood`, `package.lock`, `blood-lint.json`, `LICENSE`, `README.md`, `AGENTS.md`, `src/lib.blood`, `src/eager/`, `src/dsl/`, `src/lazy/`, `src/sql/`, `src/*_tests.blood`, `src/bench.blood`, `docs/operators.md`, `docs/sql-builder.md`. No `main()` in the library package; runnable examples as tests/README or a separate workspace member (`workspace.blood` with `examples`).

### Critical Pitfalls

1. **Extension-trait pipelines fail or silently bind to `std` inherent methods.** Generic trait methods are `not_built_yet`, bounded trait type parameters are `unsupported construct: generic_trait`, blanket impls are `blanket_impl`, and `Vec.filter`/`count`/`find` shadow same-named trait methods with different (cloning) semantics. Avoid by making `Seq<T>`/`Lazy<I,T>` wrapper types with inherent generic methods the primary fluent API, exposing free functions as the second door, using zero extension traits in v1 (or only scalar-returning, non-colliding names like `count_where`), and compile-probing the API skeleton before writing bodies.
2. **Lazy `std.Iter` cannot store capturing/failing closures, cannot borrow slices, and is one-shot.** `next` cannot fail; capturing closures are `unsupported:closure`; generic `fn(T)->U` map triggers `view_escapes` (use `fn(move T)->U` or policy-trait `MapP`); a struct holding `view [T]` cannot mutate (`LenderKilled`); buffers (`order_by`, `group_by`, `distinct`, `reverse`, `join`) allocate and must be documented. Avoid by owning lazy sources (`VecIter<T>`, `VecDeque` for FIFO), using capture-free `fn` pointers or policy structs for stored callbacks, inline closures only in terminals, naming terminals to signal consumption, documenting single-pass semantics, and proving streaming ops with `@budget(max_heap_allocs: 0)`.
3. **Ownership/move traps in fluent chains.** Move-receiver methods can move the source (`use_after_move`), partial moves from a move param trigger `linear_not_consumed`, `T: ?Discard` turns containers linear, `mut` receivers can't chain, and `Vec.remove(0)`/cloning loops are O(n)/allocation heavy. Avoid by choosing and documenting a consuming `move self` convention (with explicit `from_ref`/clone alternatives), destructuring moved structs before moving fields, keeping default `<T>`, taking `move` where storing items, and testing input-unchanged/`use_after_move` cases.
4. **Numeric, empty, comparator, and map-ordering semantics diverge from C#.** Blood has no arithmetic operator traits (need `linq.Num` named methods + per-type impls), overflow traps are uncatchable in dev/release (`checked_add`/`wrapping_add` policy needed), conversions are unchecked (`-4.to_u64()` huge; validate/clamp signed→unsigned), `NaN` breaks `Map`/`Set` lookups, `Map.remove` reorders entries (`shift_remove`/`OrderedMap` for order), and empty/multi-element behavior (`first`/`single`/`min`/`max`/`average`) must be explicit (`Option`/typed failures). Avoid via a written semantics contract + edge-case tests (empty/one/many/ties/`MAX`/`MIN`/NaN/±0) and per-operator overflow policies.
5. **SQL builder correctness and safety traps.** Hand-built strings/`sql.frag`/`unsafe_raw` enable injection; `sql.ident` only allows `[A-Za-z_][A-Za-z0-9_]*` (≤128) and is dynamic-shape (defeats statement caching — prefer `Col<T>`/`Table`); `sql.where_all([])` emits no `WHERE`; `sql.eq(col, None)` is `= NULL` (never true — use `is_null`/`is_not_null`); `in_list` empty/NULL follows 3VL; SQLite needs `LIMIT` with `OFFSET`, defaults NULL ordering differently from PostgreSQL, and `DialectCaps` differ (`RETURNING`, `ON CONFLICT`, `SET DEFAULT`, arrays); `u64 > i64::MAX` fails at build and `f64` decoding accepts only `Real`. Avoid by composing `sql.Query`/`Col<T>`/`sql.Update` only, binding every value, validating identifiers, requiring predicates or explicit `allow_all()`, capability-checking clauses, always rendering with `Query.build(dialect)`, and testing golden SQL for both dialects + `sql.sqlite.Memory` roundtrips.

## Implications for Roadmap

Based on combined research, the roadmap should follow dependency order: freeze naming + APIs on the smallest end-to-end slice, then breadth, then the independent lazy and SQL build cores, then SQL execution/writes, then quality/publish.

### Phase 1: Foundation — Scaffold, Semantics Contract, and Eager Core (`Seq<T>`)
**Rationale:** Every form shares one operator vocabulary and the wrapper-type API shape; package manifest, toolchain pin, lint config, and caps ceiling must be right before any code. Smallest end-to-end vertical slice proves `blood check`/`blood test`/`blood lint` gates.
**Delivers:** `package.blood` (`toolchain: "0.0.23"`, `sql` runtime dep with `.Clock`, `verify` + `sql.sqlite` test deps + `bsqlite` Grant, no `caps: []`, no `main`), `package.lock`, `blood-lint.json`, MIT `LICENSE`, README skeleton; the **semantics/naming contract** (operator names, C# mapping table frame, empty/tie/error policy, clone/move conventions); `Seq<T>` with inherent generic methods (`from_vec`, `from_slice`, `from_option`, `from_range`, `from_str`; `where`, `select`, `map_ref`, `filter_map`, `take`, `skip`, `index`; terminals `to_vec`, `count`, `any`, `all`, `first`/`first_opt`/`first_or`, `fold`, `find`, `find_map`, `position`); first tests + compile probes.
**Addresses:** Form E core, naming contract, quality baseline, package scaffold.
**Avoids:** Pitfalls 1 (wrapper vs extension trait), 3 (ownership conventions), 4 (syntax traps), 10 (caps ceiling/toolchain pin), 15 (lint/naming).

### Phase 2: Eager Operator Breadth & Native Sources
**Rationale:** Completes Form E and supplies the operator vocabulary the DSL delegates to. Semantics (overflow, NaN, ordering, duplicates, empty) must be settled and tested here before SQL/lazy reuse the names.
**Delivers:** Ordering (`order_by`, `order_by_descending`, `then_by`, `then_by_descending` via an ordered-builder type, `reverse`); grouping (`group_by`, `to_lookup`); joins (`join`, `group_join`, `zip`, `default_if_empty`); concatenation; set ops (`distinct*`, `union*`, `intersect*`, `except*`); partitioning (`take_while`, `skip_while`, `chunk`); `linq.Num` trait + impls and aggregations (`sum`, `average`, `min`, `max`, `min_by`, `max_by`, `aggregate`); generation (`range`, `repeat`, `empty`); conversions (`to_map`, `to_set`, `to_lookup`, `each`); fallible eager callbacks (`fails E`); `[T]` free operators + scalar extension trait (`CountExt`); `Map`/`Set`/`str`/`Option` source handling; edge-case and parity tests.
**Uses:** `std.Vec`/`std.slice`/`Map`/`Set`/`VecDeque`/`std.num`/`std.text`, `linq.Num`.
**Addresses:** Full table-stakes Form E operator families, native Blood source coverage, numeric abstraction, fallible eager callbacks.
**Avoids:** Pitfalls 5 (numeric/overflow/comparator/empty), 6 (semantics contract), 3, 12 (hidden clones), 13 (`str` UTF-8), 14 (Map/Set ordering/hash/NaN).

### Phase 3: Lazy `std.Iter` Core (Form L)
**Rationale:** Depends only on std and the frozen naming; independent of eager breadth and SQL, so it can run in parallel with Phases 2/4 once names are fixed. Lazy language constraints were probe-verified, making this a self-contained core.
**Delivers:** Policy traits (`Pred<T>`, `Mapper<T,U>`, `FilterMapper<T,U>`); pass-through and callback adapters (`TakeIt`, `SkipIt`, `Enumerate`, `FilterFn`, `FilterP`, `MapP`, `FilterMapP`, `Zip`, `Chain`); owning sources (`VecIter<T>` with `T: std.Storable`, `OptionIter`, `Map`/`Set` adapters, std `Range`/`Chars` wrappers); `Lazy<I,T>` wrapper with `move`-receiver inherent methods; inline-closure terminals (`map_collect`, `filter_collect`, `fold_iter`, `count_iter`, `any_iter`, `all_iter`); documented one-shot/buffering semantics; `@budget(max_heap_allocs: 0)` tests + first lazy benchmarks.
**Uses:** `std.Iter<T>`, `std.Vec.extend`, `std.VecDeque`, `std.Range`/`InclusiveRange`/`Chars`, `std.perf`.
**Addresses:** Form L table stakes, lazy callback strategy, zero-allocation streaming claims.
**Avoids:** Pitfalls 2 (lazy limits), 1 (no blanket impls), 3, 12 (hidden clones), 14, 16 (benchmark validity).

### Phase 4: Method-Chain Query DSL (Form Q)
**Rationale:** Depends on Phase 2's operator breadth (joins, grouping, continuations); constructed as thin constructors/clauses over the shared core rather than a second implementation, so it must follow the semantics contract.
**Delivers:** `linq.query.from*(...)` entry points; clause vocabulary `from`, `where`, `select`, `select_many`, `join`, `group_join`, `group_by` + `group_by_into`/`into`, `order_by`/`order_by_descending`/`then_by`/`then_by_descending`, `let_`/`with`, `distinct`/`distinct_by`, `into` continuation wrappers; terminals (`to_vec`, `count`, `any`, `all`, `first`, `each`, `aggregate`); docs that evaluation is eager/immediate (no deferred in-memory plan), parity tests against eager results.
**Uses:** `Seq<T>` eager core.
**Addresses:** Form Q table stakes and clause fidelity without syntax changes.
**Avoids:** Pitfalls 1 (wrapper methods only), 4 (`let` keyword → `let_`/`with`, no `test` method names), 6 (no duplicated operator logic → no semantic drift).

### Phase 5: Typed SQL Builder Core — SELECT, Predicates, Rendering (Form S, pure build)
**Rationale:** Depends only on `pkg/sql` + frozen naming; can start as soon as naming is settled (parallel with Phases 3/4). Pure build work is highest-value/lowest-risk: golden SQL is the contract and needs no database.
**Delivers:** `linq.sql` typed table/column model over `@derive(sql.Table)`/`sql.Col<T>` with aliases/identifier validation; typed predicate helpers (`eq`/`ne`/`lt`/`le`/`gt`/`ge`, `like`/`not_like`, `in_list`/`not_in_list`, `is_null`/`is_not_null`, `between`, `and`/`or`/`not`, column-to-column, `opt`/`where_if`); `SelectQ<T>` (typed projections, `from`, `distinct`, `where`, `order_by` with explicit nulls placement, `limit`/`offset`, `first()`, `count()`); `join`/`inner_join`, `left_join` with typed `on`; `group_by`/`having`/aggregates (`count`/`sum`/`avg`/`min`/`max`); `to_query()` via `sql.QueryBuilder`, `build(dialect) -> (str, Vec<sql.Val>)`, `to_sql(dialect)`; `DialectCaps` checks (incl. SQLite `LIMIT -1 OFFSET n`).
**Uses:** `pkg/sql` (`sql.Query`, `sql.QueryBuilder`, `sql.Col<T>`, `sql.Table`, `sql.Column`, `sql.Dialect`/`DialectCaps`, `sql.Error`, `sql.ident`).
**Addresses:** Form S typed model, predicates, SELECT/joins/grouping, rendering.
**Avoids:** Pitfalls 7 (injection/identifiers/empty WHERE/NULL), 8 (SQLite vs PG dialect/null ordering), 9 (type mapping), 11 (prepared-statement shape/caching), 6.

### Phase 6: SQL Writes, Execution & Transactions (Form S)
**Rationale:** Depends on Phase 5: SQL text is the contract; execution and write semantics are verified against it and SQLite `Memory`.
**Delivers:** Write builders `InsertQ` (+ multi-row), `UpdateQ` (typed set, `set_if_some`, `null` set, patch via `sql.Patch`/`sql.FieldPatch`, unbounded guard mirroring `sql.Update`), `DeleteQ` (WHERE guard), `returning_one`/`returning_opt`/`returning_all`, upsert `on_conflict` (do nothing / do update, capability-gated); execution wrappers `exec`, `query_as<T: sql.Row>`, `query_one`, `query_opt`, `scalar`, `scalar_opt` with `needs { sql.Db } fails { sql.Error }`; transaction usage via `sql.tx*`; `sql.Recorder` assertions; SQLite `Memory` integration roundtrips (insert→select→update→delete) + PostgreSQL golden builds.
**Uses:** `pkg/sql` `sql.Update`, `sql.Patch`/`FieldPatch`, `sql.Db`, `sql.Tx`, `sql.DialectCaps`, `sql.Row`; test-only `sql.sqlite.Memory` + `sql.Recorder`.
**Addresses:** Form S writes, execution, transactions, returning/upsert, SQL interop.
**Avoids:** Pitfalls 7, 8, 9 (u64/`f64`/bool/decode/duplicate columns), 11 (bind limits/IN chunking), 10 (keep `sql.pg` out of deps).

### Phase 7: Quality Gates — Benchmarks, Docs, Examples, Publish Readiness
**Rationale:** Depends on all implemented surfaces; documentation/mapping table and benchmarks must reflect frozen names and real performance. Explicit-project quality bar is a v1 deliverable, not post-launch polish.
**Delivers:** `bench_*` functions comparing eager vs lazy chains vs direct loops (with allocation deltas via `blood bench --json`, `std.perf.heap_allocs`/`buffer_copies`, `--save`/`--compare`); `@budget` zero-alloc proofs on private wrappers; per-operator `///` docs + C# System.Linq mapping table (`docs/operators.md`, `docs/sql-builder.md`); four runnable examples (E/L/Q/S); README (install, manifest `Dep`/`Grant` lines, both dialects, limitations); `blood lint` 0 findings, `blood check`/`blood test` (incl. `--release` spot-check); version tag + `blood-resource.json`/HOL + awesome-blood update; fresh-consumer `blood pkg add github:...@v0.1.0` smoke test.
**Uses:** `std.perf`, `blood bench`/`profile`, `pkg/verify`, HOL guides.
**Addresses:** Benchmarks + allocation measurements, docs/mapping, examples, lint/test gates, publish readiness.
**Avoids:** Pitfalls 16 (benchmark validity), 15 (lint/naming/test harness), 4/13 (docs examples compile, UTF-8), 10 (publish/capability/consumer verification).

### Phase Ordering Rationale

- **Phase 1 → 2 are sequential:** naming, manifest/caps, wrapper API shape, and the eager core are prerequisites for everything; breadth then builds on the same `Seq<T>`.
- **Phases 3 and 5 can overlap with Phases 2/4 after Phase 1/2 naming is frozen:** lazy core depends only on `std.Iter`; SQL build core depends only on `pkg/sql`; DSL depends on Phase 2. The roadmap can parallelize wave 2 = {Phase 3, Phase 4, Phase 5} with care for shared docs/naming.
- **Phase 6 strictly follows Phase 5:** golden SQL (pure build) must exist before execution/writes; execution on SQLite `Memory` is the semantic check.
- **Phase 7 is last:** benchmarks/docs/examples/publish must measure and document the finished surfaces.
- **Grouping avoids drift:** one semantics contract + one shared core behind all four surfaces prevents four different LINQ dialects (Pitfall 6); SQL remains an independent layer that shares only the naming/semantics table.

### Research Flags

Phases likely needing deeper research during planning (`/gsd-plan-phase --research-phase`):
- **Phase 5 (SQL builder core):** `pkg/sql` details were partly read from `dev`-branch README/AGENTS; re-verify signatures and concrete `sql.DialectCaps` values per dialect against local 0.0.23 `blood show --docs`/`pkg.sig` and a probe (e.g., SQLite bundled `bsqlite` version for RIGHT/FULL JOIN, null placement capabilities, `in_list` behavior).
- **Phase 6 (SQL writes/execution):** verify `sql.Update`/`sql.Patch`/`FieldPatch` guards, `sql.Recorder` control API, `sql.tx*`/`InTx`, and exact encode/decode failure modes against local `pkg/sql` docs before planning; confirm PostgreSQL execution is out of CI.
- **Phase 2 (eager breadth, light):** System.Linq edge-case semantics (ties, `MinBy`/`MaxBy` tie-breaking, `Average` integer result, `GroupBy` ordering, `Join` null-key rules) were not web-verified during pitfall research; confirm against Microsoft Learn while writing the semantics table.

Phases with standard patterns (skip research-phase):
- **Phase 1:** scaffold, toolchain pin, manifest/caps/lint config and wrapper-type API were all probe-verified on 0.0.23.
- **Phase 3 (lazy core):** adapter shapes, `fn` pointer fields, policy traits, `VecIter<T>` via `std.mem.take`, `Lazy<I,T>` chaining, and terminals were compiled/tested probes; plan directly (small compile spike in execution).
- **Phase 4 (query DSL):** thin constructors/clauses over the eager core; only naming/design decisions remain.
- **Phase 7:** benchmark harness, `@budget`, lint config and HOL guide were verified; follow captured guides.

## Confidence Assessment

| Area | Confidence | Notes |
|------|------------|-------|
| Stack | HIGH | Every element checked against installed Blood 0.0.23 (`blood guide`, local `std.sig`/`pkg.sig`) and exercised in compile/test probes; HOL/registry corroborates. `pkg/sql` dev-branch docs and Context7 v0.0.19 snapshots are MEDIUM and cross-checked against local signatures. |
| Features | HIGH (Blood constraints/pkg/sql API) / MEDIUM (ecosystem comparison) | Language constraints and `pkg/sql` API verified by local docs and probes; System.Linq/F#/Rust/SQL-builder inventories from official/secondary web docs (web search unavailable in some pitfall checks). |
| Architecture | HIGH (constraints & `pkg/sql` integration) / MEDIUM (overall shape) | Every constraint verified by probes; no prior Blood LINQ library exists, `rvcas/spatter` is the only precedent for typed SQL builder shape. |
| Pitfalls | HIGH (Blood/pkg/sql behavior) / MEDIUM (unverified LINQ/SQL semantics) | Verified against 0.0.23 toolchain and cached `pkg/sql` sources; non-verified semantics claims (3VL, ordering defaults) are standard SQL knowledge but need primary-doc confirmation during planning. |

**Overall confidence:** HIGH

### Gaps to Address

- **`group_by` return type and ordering:** `Map<K, Vec<T>>` vs `Vec<(K, Vec<T>)>`; `Map.remove` reorders so insertion-order promises need `Vec` pairs or `OrderedMap`/`shift_remove`. Decide in Phase 1/2 semantics contract.
- **`linq.Num` shape & numeric policy:** exact trait methods, `average` result type (likely `f64`), integer overflow policy (`checked_add` + `fails { std.Overflow }` vs wrapping), supported numeric list; NaN keys and float ordering rules.
- **Lazy `select_many` and generic map adapter:** per-element iterator source from `fn` pointer/policy struct; `fn(T)->U` generic map fails `view_escapes` in 0.0.23 so only policy-trait `MapP` works; confirm `select_many` design with a spike.
- **Borrowed-slice lazy iterators impossible in 0.0.23:** re-test on each toolchain bump; lazy sources stay owning (`VecIter<T>`, `VecDeque`, std iterators) or eager slice functions.
- **Error surface conventions:** duplicate-key policy in `to_map`, multi-match error for `single` (typed `linq.Error` vs `std.NotFound`), `_opt` vs `_or` naming.
- **`then_by` builder type & stability/null ordering:** ordered-builder design; SQL explicit null placement default vs in-memory `Option` ordering; deterministic tie-breaker for SQL pagination.
- **SQL dialect specifics:** concrete `DialectCaps` per dialect, bundled SQLite version (RIGHT/FULL JOIN), `sql.pg` live integration is out of scope (golden builds only); `pkg/sql` docs drift vs 0.0.23 local docs must be checked before Phase 5/6.
- **Packaging/publish specifics:** `blood-resource.json` schema validation/checksum expectations and HOL/awesome-blood scan were not tested; fresh-consumer `blood pkg add` smoke test in Phase 7.
- **Query DSL namespace/entry shape:** `linq.query.from` vs `linq.from_vec` single-name; whether DSL returns `Seq<T>` directly or a distinct wrapper type.
- **`str` source semantics:** chars vs lines vs bytes; UTF-8 boundary handling; document byte-vs-char length.
- **Linear types (`T: ?Discard`)** not supported/claimed in v1; document limitation.
- **Benchmark automation threshold:** whether `blood bench`/`profile` run in CI and what allocation numbers to publish.

## Sources

### Primary (HIGH confidence)
- Installed Blood 0.0.23 toolchain (`blood 0.0.23 #304e45c1, store vintage #ce5d0f30`): `blood guide language|ownership|effects|std|packages|style|naming|traps|perf|testing`; local skill files `~/.blood/toolchains/v0.0.23/share/skill/{SKILL.md,references/{language,traps,errors}.md}`, `std.sig`, `pkg.sig`.
- Throwaway compiler/test probes in `/tmp/opencode/{linq-probe,probe,linq-exp,layoutexp,sqlexp,exp1..exp12,sqlprobe}`: verified wrappers/inherent generic methods, `fn` pointer vs policy-trait adapters, `LenderKilled`/`view_escapes`/`blanket_impl` refusals, SQL derives/`sql.sqlite.Memory`/`sql.Recorder`, `pkg/verify`, `@budget`, `blood bench`, `blood lint`.
- `pkg/sql` 0.1.0 source and README (`query.blood`, `clause.blood`, `table.blood`, `derive/{row,table,patch,params}.blood`, `README.md` from local cache; `https://raw.githubusercontent.com/anomalyco/blood/dev/pkg/sql/README.md`).
- HOL Blood guides ("Checked with Blood 0.0.23", 2026-12-25): publish-a-package, list-a-project, test-in-github-actions; `https://hol.org/blood-lang/guides/...`.
- Local `awesome-blood` README (`/home/dzmitry/Coding/awesome-blood/README.md`) — `linq-blood-lang` WIP entry, Spatter precedent.
- Blood website `https://blood-lang.org/llms.txt`.

### Secondary (MEDIUM confidence)
- `rvcas/spatter` (GitHub, MIT) — only comparable typed SQL builder on Blood (`src/{expr,select,table,dialect}.blood`, sqlite module) — precedent for typed SQL builder over `pkg/sql`.
- Context7 `/anomalyco/blood` docs (v0.0.19 snapshot) — corroborates language constraints, `std.Storable`, `std.Iter<T>`; stale vs 0.0.23.
- Microsoft Learn System.Linq standard query operators / `Enumerable` API (.NET 10) — operator inventory, laziness/streaming notes.
- F# query expressions docs, Rust `Iterator`/`itertools` docs, Kysely/Drizzle comparisons, jOOQ SQL building manual — feature landscape comparisons.

### Tertiary (LOW confidence)
- Microsoft LINQ cheat-sheet/secondary blogs and `FSharpParis/SeqAndLinq` mapping — cross-check of operator semantics/laziness.
- Non-verified System.Linq/SQL semantics claims (SQL 3VL, null-ordering defaults, `Average` typing) — treated as domain knowledge; confirm against primary docs during planning (see Research Flags).

---

*Research completed: 2026-12-26*
*Ready for roadmap: yes*
