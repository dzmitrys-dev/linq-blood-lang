# Roadmap: linq

## Overview

`linq` is built as one shared operator core with four thin API surfaces on Blood 0.0.23. Phase 1 locks the package manifest, lint/toolchain gates, naming/semantics contract, and the eager `Seq<T>` core. Phase 2 completes the eager operator breadth, Phase 3 adds the lazy `std.Iter<T>` pipeline (depends only on Phase 1 naming/contract freeze), Phase 4 adds the method-chain query DSL over the eager core, and Phase 5 builds the typed SQL builder core over `pkg/sql` (also depends only on Phase 1, so Phases 3–5 can run in parallel waves after prerequisites). Phase 6 adds SQL writes, execution, and transactions so all four API forms are complete in one package, and Phase 7 closes the quality bar: tests, docs, examples, benchmarks, and publish readiness.

## Phases

**Phase Numbering:**
- Integer phases (1, 2, 3): Planned milestone work
- Decimal phases (2.1, 2.2): Urgent insertions (marked with INSERTED)

Decimal phases appear between their surrounding integers in numeric order.

- [x] **Phase 1: Foundation, Semantics Contract & Eager Core** - Package scaffold, naming/semantics contract, and minimal end-to-end `Seq<T>` pipeline (completed 2026-12-26)
- [x] **Phase 2: Eager Operator Breadth & Native Sources** - Complete Form E operator families, `linq.Num`, fallible callbacks, and `[T]` helpers (completed 2026-12-26)
- [x] **Phase 3: Lazy `std.Iter` Core** - Form L: lazy adapters, policy callbacks, terminals, sources, and zero-allocation proofs (completed 2026-12-26)
- [x] **Phase 4: Method-Chain Query DSL** - Form Q: `linq.query.from(...)` clauses and parity with eager results (completed 2026-12-26)
- [x] **Phase 5: Typed SQL Builder Core** - Form S build path: typed model, predicates, SELECT/joins/grouping, extended SQL, dialect rendering (completed 2026-12-27)
- [x] **Phase 6: SQL Writes, Execution & Transactions** - Form S writes, execution, SQLite/PostgreSQL dialects, SQL test harness, and all four forms exposed (completed 2026-12-27)
- [x] **Phase 7: Quality Gates, Docs & Publish Readiness** - Benchmark suite, operator docs and C# mapping, examples, full test/lint gates, release packaging (plans 6/6 complete; awaiting 07-VERIFICATION.md and milestone closure) (completed 2026-12-27)

## Phase Details

### Phase 1: Foundation, Semantics Contract & Eager Core
**Goal**: A Blood 0.0.23 developer can install the `linq` package and run an eager `Seq<T>` pipeline over any native Blood source, with a frozen naming/semantics contract and clean check/test/lint gates.
**Mode:** mvp
**Depends on**: Nothing (first phase)
**Requirements**: PKG-01, PKG-02, PKG-03, PKG-04, EAGER-01, EAGER-02, EAGER-03, EAGER-04, EAGER-05, EAGER-21, EAGER-24, EAGER-26, EAGER-29, EAGER-31, EAGER-33
**Success Criteria** (what must be TRUE):
  1. A fresh consumer can depend on `linq` built for Blood 0.0.23 (runtime dependency only `pkg/sql`; test-only `pkg/verify`, `pkg/sql.sqlite`, `pkg/sql.pg` with grants; no `main()` in the library package), and `blood check`, `blood test`, and `blood lint` pass with the lint config (including `unmarked_copy`).
  2. `linq.from(...)` and all seven constructors (`from_vec`, `from_slice`, `from_map`, `from_set`, `from_option`, `from_str`, `from_range`) accept their native Blood sources and return a `Seq<T>`.
  3. A `Seq<T>` pipeline of `where`, `filter_map`, `select`, `index`, and `take`/`skip` produces the expected elements in documented order, and `any`/`all` short-circuit.
  4. Element access and scalar terminals behave per the contract: `first*`/`last*` fail `std.NotFound` on empty, `find`/`find_map`/`position` return `Option`, `min`/`max`/`min_by`/`max_by`/`aggregate`/`count` follow documented empty/ties rules, and `to_vec`/`to_map`/`to_set`/`to_lookup`/`each` materialize results.
  5. The naming and semantic contract is documented in the repo: canonical `snake_case` operator vocabulary (one canonical operator per operation, `filter_map` the only addition), the C# mapping table frame, and rules for empty sequences, ties, errors, overflow/NaN, ordering, and ownership/move conventions.
**Plans:** 5/5 plans complete
- [x] 01-01-PLAN.md
- [x] 01-02-PLAN.md
- [x] 01-03-PLAN.md
- [x] 01-04-PLAN.md
- [x] 01-05-PLAN.md
- [ ] `01-01-PLAN.md` — Walking skeleton: package manifest/lock/lint config, minimal `Seq<T>` pipeline, all 8 source constructors
- [ ] `01-02-PLAN.md` — Naming/semantics contract docs (`docs/operators.md`, `docs/contract.md`), README skeleton, MIT LICENSE
- [ ] `01-03-PLAN.md` — Pipeline operators (`filter_map`/`index`/`take`/`skip`) + predicate/count terminals
- [ ] `01-04-PLAN.md` — Element access/search terminals + ordering/reduction terminals (ties/NaN/aggregate)
- [ ] `01-05-PLAN.md` — Materializers (`to_map`/`to_set`/`to_lookup`/`each`) + edge coverage + full phase gate

### Phase 2: Eager Operator Breadth & Native Sources
**Goal**: Form E is feature-complete: every System.Linq-derived eager operator family works on `Seq<T>` with native Blood sources, tested edge-case semantics, fallible callbacks, and `[T]` helpers.
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: EAGER-06, EAGER-07, EAGER-08, EAGER-09, EAGER-10, EAGER-11, EAGER-12, EAGER-13, EAGER-14, EAGER-15, EAGER-16, EAGER-17, EAGER-18, EAGER-19, EAGER-20, EAGER-22, EAGER-23, EAGER-25, EAGER-27, EAGER-28, EAGER-30, EAGER-32, EAGER-34, EAGER-35
**Success Criteria** (what must be TRUE):
  1. `order_by`/`order_by_descending` with `then_by`/`then_by_descending` (stable, via an ordered-builder type) and `reverse` sort as specified; `group_by` and `to_lookup` return `Map<K, Vec<V>>` in first-appearance order with duplicate keys appended.
  2. `join`, `group_join`, `zip`, `default_if_empty(fallback)`, `concat`/`append`/`prepend`, `select_many`, and `chunk` return System.Linq-equivalent results, including for empty and different-length inputs.
  3. `distinct`/`distinct_by`, `union`/`union_by`, `intersect`/`intersect_by`, and `except`/`except_by` keep first-occurrence order without duplicates; `contains`/`sequence_equal`, `single`/`single_opt` (typed error for 0 or more than 1 match), `element_at`/`element_at_opt`, and `take_while`/`skip_while` behave per contract.
  4. `linq.Num` is implemented for `u8..u64`, `i8..i64`, `f32`, and `f64`; `sum` uses `checked_add` and fails `std.Overflow`; `average` returns `f64`; `range(start, count)` uses C# count semantics (not end), and `repeat(value, count)`/`empty<T>()` generate sequences.
  5. Fallible eager callbacks (`fails E`) propagate via `?` for `select`/`where`/`aggregate`/`each` plus `collect_result`; free functions over `[T]` and a scalar-only extension trait (e.g. `count_where`) work without colliding with `std` inherent names.
**Plans**: 6/6 plans complete
- [x] 02-01-PLAN.md
- [x] 02-02-PLAN.md
- [x] 02-03-PLAN.md
- [x] 02-04-PLAN.md
- [x] 02-05-PLAN.md
- [x] 02-06-PLAN.md
- [ ] `02-01-PLAN.md` — Access terminals and typed error (`element_at*`, `single*`, `contains`, `sequence_equal`, `Error.MultipleMatches`) + tracer
- [ ] `02-02-PLAN.md` — Grouping, joins and set operations (`group_by`, `join`, `group_join`, `distinct*`/`union*`/`intersect*`/`except*`, `to_lookup` re-verify)
- [ ] `02-03-PLAN.md` — Numeric abstraction, generation and combining operators (`linq.Num`, `sum`, `average`, `range`, `repeat`, `empty`, `select_many`, `reverse`, `take_while`/`skip_while`, `chunk`, `zip`, `default_if_empty`, `concat`/`append`/`prepend`)
- [ ] `02-04-PLAN.md` — Fallible callbacks (`fails E`), `collect_result`, borrowed-slice helpers and `CountExt<T>`
- [ ] `02-05-PLAN.md` — Ordered builder (`Ordered<T>`, `order_by`/`order_by_descending`/`then_by`/`then_by_descending`) and full delegation
- [ ] `02-06-PLAN.md` — Phase 2 docs sync (`docs/contract.md`, `docs/operators.md`, `README.md`) and full phase gate

### Phase 3: Lazy `std.Iter` Core
**Goal**: Developers can build lazy, single-pass pipelines over any `I: std.Iter<T>` with `linq.iter.from(it)` — streaming adapters allocate nothing, buffering adapters are explicit, and terminals accept inline closures.
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: LAZY-01, LAZY-02, LAZY-03, LAZY-04, LAZY-05, LAZY-06, LAZY-07, LAZY-08, LAZY-09, LAZY-10
**Success Criteria** (what must be TRUE):
  1. `linq.iter.from(it)` accepts std iterators (`Range`, `InclusiveRange`, `Chars`, `CharIndices`), custom `I: std.Iter<T>`, and `Vec`/`[T]`/`Map`/`Set`/`Option`/`str` converters, returning `Lazy<I,T>` with `move`-receiver chain methods.
  2. Streaming adapters `where`, `select`, `filter_map`, `select_many`, `take`, `skip`, `take_while`, `skip_while`, `chain`/`concat`, `zip`, `index`, and `fuse` are lazy and proven zero-allocation by `@budget(max_heap_allocs: 0)` tests.
  3. Buffering adapters `chunk`, `distinct`, `distinct_by`, `order_by`, `group_by`, and `reverse` are implemented and explicitly documented as buffering/allocating.
  4. Terminals (`fold`/`aggregate`, `count`, `each`, `to_vec`, `to_map`, `to_set`, `any`, `all`, `find`, `find_map`, `position`, `min`/`max`/`min_by`/`max_by`, `sum`, `average`, `first*`/`last*`, `element_at`) work with inline closures (including capturing) while stored callbacks use capture-free `fn` pointers or `Pred`/`MapFn`/`FilterMapper` policy structs documented with examples.
  5. One-shot single-pass semantics are documented and tested, and `Result`-item core adapters/terminals including `collect_result` work.
**Plans**: 6/6 plans complete
- [x] 03-01-PLAN.md
- [x] 03-02-PLAN.md
- [x] 03-03-PLAN.md
- [x] 03-04-PLAN.md
- [x] 03-05-PLAN.md
- [x] 03-06-PLAN.md
- [ ] `03-01-PLAN.md` — Lazy `Lazy<I,T>` newtype + `linq.iter.from` tracer, streaming adapters (`where`, `select`, `filter_map`, `select_many`, `take`, `skip`, `take_while`, `skip_while`, `chain`, `zip`, `index`, `fuse`) and streaming `@budget(max_heap_allocs: 0)` wrappers; `blood-lint.json` affine list
- [ ] `03-02-PLAN.md` — Policy traits `Pred`/`MapFn`/`FilterMapper`, `_with` streaming adapters, copy/non-Copy policy tests, consumer-namespace qualification and policy budget wrapper
- [ ] `03-03-PLAN.md` — Lazy sources/converters (`VecIter`, `OptionIter`, `from_vec`, `from_slice`, `from_map`, `from_set`, `from_option`, `from_str`, `from_chars`, `from_char_indices`) + std/custom iterator tests
- [ ] `03-04-PLAN.md` — Lazy terminals (D-05 list) with inline closures plus Result-item core (`collect_result`, `ok_values`, `err_values`)
- [ ] `03-05-PLAN.md` — Buffering adapters (`chunk`, `distinct`, `reverse` deferred; `order_by`, `group_by`, `distinct_by` + `_with` eager-buffered) + `heap_allocs` measurement
- [ ] `03-06-PLAN.md` — Form L docs sync (`docs/contract.md`, `docs/operators.md`, `README.md`) and full Phase 3 gate (dev + release)

### Phase 4: Method-Chain Query DSL
**Goal**: Developers can express LINQ-style queries through the `linq.query.from(...)` method-chain DSL with the full clause vocabulary and eager parity to `Seq<T>`, without compiler or syntax changes.
**Mode:** mvp
**Depends on**: Phase 2
**Requirements**: DSL-01, DSL-02, DSL-03, DSL-04
**Success Criteria** (what must be TRUE):
  1. `linq.query.from(...)` supports `from`, `where`, `select`, and `select_many` clauses over the shared eager core with no Blood syntax changes.
  2. The clause set `join`, `group_join`, `group_by` + `group_by_into`/`into`, `order_by`/`order_by_descending`/`then_by`/`then_by_descending`, `let_`/`with`, `distinct`/`distinct_by`, and `into` composes and produces the expected results.
  3. Terminals `to_vec`, `count`, `any`, `all`, `first`, `each`, and `aggregate` work, and parity tests show identical results to equivalent `Seq<T>` pipelines.
  4. Documentation states that the DSL evaluates eagerly/immediately over `Seq<T>` (no deferred in-memory plan) and delegates to the shared operators without duplicating implementation.
**Plans**: 3/3 plans complete
- [x] 04-01-PLAN.md
- [x] 04-02-PLAN.md
- [x] 04-03-PLAN.md
- [ ] `04-01-PLAN.md` — Tracer `Query<T>` + `linq.query.from`/`from_*` entries, `where`/`select`/`select_many`, Query terminals, fallible propagation and consumer namespace tests
- [ ] `04-02-PLAN.md` — `join`/`group_join`/`distinct`/`distinct_by`/`let_`, `group_by`/`group_by_into`/`into`, `OrderedQuery<T>` ordering + full ordered delegates
- [ ] `04-03-PLAN.md` — Form Q docs sync (`docs/contract.md`, `docs/operators.md`, `README.md`) and full Phase 4 gate (dev + release)

### Phase 5: Typed SQL Builder Core
**Goal**: Developers can model typed tables/columns and build complete SELECT queries — predicates, joins, grouping/aggregates, subqueries, CTEs, set operations, scalar expressions — rendering safe dialect-aware SQL with bound parameters, entirely without a database.
**Mode:** mvp
**Depends on**: Phase 1
**Requirements**: SQL-01, SQL-02, SQL-03, SQL-04, SQL-05, SQL-10, SQL-13
**Success Criteria** (what must be TRUE):
  1. The typed table/column model over `@derive(sql.Table)`/`sql.Col<T>` supports aliases and identifier validation; typed predicates (`eq`..`between`, `like`/`not_like`, `in_list`/`not_in_list`, `is_null`/`is_not_null`, `and`/`or`/`not`, column-to-column, `opt`/`where_if`) bind operand types to `Col<T>` and render every value as a bind parameter.
  2. The SELECT builder supports typed projections/aliases, `from`, `distinct`, `where`, `order_by` (asc/desc + nulls placement), `limit`/`offset`, `first()`, and `count()`, plus inner/left joins with typed `on` predicates and grouping/aggregates (`group_by`, `having`, `count`/`sum`/`avg`/`min`/`max` expressions).
  3. Extended SQL in v1 builds correctly: subqueries (`EXISTS`, `IN (SELECT)`), CTEs (`WITH`), set operations (`UNION`/`INTERSECT`/`EXCEPT`), and scalar expressions (arithmetic, `lower`/`upper`, `coalesce`, `CASE`).
  4. `build(dialect) -> (str, Vec<sql.Val>)` and `to_sql(dialect)` render dialect-correct SQLite and PostgreSQL SQL with `?`/`$1` placeholders, identifier quoting, `DialectCaps` checks, and IN-list bind-limit chunking, with no literal values leaking into SQL text.
  5. Golden SQL tests cover the core query shapes for both `.Sqlite` and `.Postgres` and run through the pure build path with no database.
**Plans**: 6/6 plans complete
- [x] 05-01-PLAN.md
- [x] 05-02-PLAN.md
- [x] 05-03-PLAN.md
- [x] 05-04-PLAN.md
- [x] 05-05-PLAN.md
- [x] 05-06-PLAN.md
- [ ] `05-01-PLAN.md` — Tracer: typed column model, minimal `SelectQ<T>` from/select/where and golden SQLite/PostgreSQL build; full predicate/3VL/Option layer
- [ ] `05-02-PLAN.md` — Scalar expressions (`add`/`sub`/`mul`/`div`, `lower`/`upper`/`coalesce`), typed aggregates (`count_all`/`count`/`sum`/`avg`/`min`/`max`) and simple/searched CASE builders
- [ ] `05-03-PLAN.md` — SELECT builder core: aliases/identifier validation, projections/distinct, ordering/nulls, `limit`/`offset`/`first`/`count`, offset-only dialects, `with_prepare`/`to_query_for`, bind-limit gate
- [ ] `05-04-PLAN.md` — Typed inner/left joins (`join`/`left_join`) and grouping/aggregates (`group_by`/`having`, aggregate projections/ordering, count-with-groups)
- [ ] `05-05-PLAN.md` — Extended SQL: CTEs, derived sources, `EXISTS`/`IN (SELECT)` subqueries, set operations, compound restrictions/mutator guards and SQLite ALL gates
- [ ] `05-06-PLAN.md` — SQLite Memory/Recorder/consumer integration tests, Form S docs (`docs/sql-builder.md`, contract/operators) and README + full Phase 5 gate

### Phase 6: SQL Writes, Execution & Transactions
**Goal**: Developers can execute the full SQL lifecycle — typed insert/update/delete/upsert with guards and returning, plus `exec`/`query_as`/`query_one`/`query_opt`/`scalar`/`scalar_opt` inside transactions — on SQLite in-memory and PostgreSQL via `pkg/sql`, with all four API forms exposed from the one package.
**Mode:** mvp
**Depends on**: Phase 5
**Requirements**: PKG-05, SQL-06, SQL-07, SQL-08, SQL-09, SQL-11, SQL-12, SQL-14, SQL-15
**Success Criteria** (what must be TRUE):
  1. A developer can write typed INSERT (single/multi-row, default columns, capability-gated `returning*`), UPDATE (typed `set`, `set_null`/`set_default`, `set_if_some`, `sql.Patch`/`FieldPatch`, unbounded guard, `returning*`), DELETE (mandatory WHERE guard unless explicitly unbounded, `returning*`), and upsert `on_conflict` (do nothing/do update) with `DialectCaps` validation.
  2. Execution helpers `exec`, `query_as<T: sql.Row>`, `query_one`, `query_opt`, `scalar`, and `scalar_opt` work with `needs { sql.Db } fails { sql.Error }`, including inside `sql.tx`/`sql.tx_write`/`sql.tx_with`.
  3. Both dialects are supported at runtime: SQLite roundtrips (insert→select→update→delete) run in `sql.sqlite.Memory`, while PostgreSQL works as a supported backend with golden SQL and live integration when a server/CI is available.
  4. SQL tests cover `sql.Recorder(dialect)` assertions for SQL text/params, golden SQL for `.Sqlite` and `.Postgres`, roundtrip integration in `sql.sqlite.Memory`, and dialect capability behavior; `sql.Row` decode, `sql.Patch`, `sql.Tx` interop, and boundaries with `sql.migrate`/`@derive(sql.Table)` are documented.
  5. All four API forms are importable from one package in modules `linq`, `linq.iter`, `linq.query`, and `linq.sql`.
**Plans**: 6/6 plans complete
- [x] 06-01-PLAN.md
- [x] 06-02-PLAN.md
- [x] 06-03-PLAN.md
- [x] 06-04-PLAN.md
- [x] 06-05-PLAN.md
- [x] 06-06-PLAN.md
- [ ] `06-01-PLAN.md` — Tracer: `InsertQ<T>` single-row/default/returning, golden SQLite/PostgreSQL build and SQLite Memory returning; multi-row `set_many`, error edges and bind-limit gate
- [ ] `06-02-PLAN.md` — Upsert `on_conflict` (`do_nothing`/`do_update`, `has_on_conflict` gate, SQLite roundtrip) and `DeleteQ<T>` with mandatory WHERE guard, typed predicates, returning and dialect gates
- [ ] `06-03-PLAN.md` — `UpdateQ<T>` over `sql.Update`: typed set/null/default/if_some, WHERE guards, returning, patch interop (`FieldPatch`/`@derive(sql.Patch)`), `to_query` re-encoding and bind-limit
- [ ] `06-04-PLAN.md` — `SelectQ` execution helpers (`query_as`/`query_one`/`query_opt`/`scalar`/`scalar_opt`), Row decode matrix, deferred errors and transaction interop (`tx`/`tx_write`/`tx_with`/`InTx`)
- [ ] `06-05-PLAN.md` — SQLite Memory roundtrip/transactions/migrations/CRUD boundary, `sql.Recorder` call-sequence/patch/injection/`sql.pg`/DialectCaps tests and all-four-forms consumer test
- [ ] `06-06-PLAN.md` — Form S write/execution/transaction docs (`docs/sql-builder.md`, contract, operators), README Phase 6 with Dep/Grant + adapter manifest, full gate and fresh Git consumer smoke

### Phase 7: Quality Gates, Docs & Publish Readiness
**Goal**: `linq` is documented, benchmarked, verified, and publish-ready as the standard Blood LINQ library: C# mapping docs, per-operator docs, examples, test/lint gates, allocation benchmarks, and release packaging.
**Mode:** mvp
**Depends on**: Phase 3, Phase 4, Phase 6
**Requirements**: QUAL-01, QUAL-02, QUAL-03, QUAL-04, QUAL-05, QUAL-06
**Success Criteria** (what must be TRUE):
  1. `blood test` passes across all four forms (including eager-vs-lazy/DSL parity and edge cases: empty/one/many/ties/NaN/overflow/ordering), `blood lint` reports zero findings, and `blood check` passes.
  2. Every public operator has `///` documentation (C# analogue, forms, laziness/buffering, failures, example), and a C# System.Linq → `linq` mapping table documents overload differences, semantic notes, and omissions (`Cast`, `OfType`, `LongCount`, `AsEnumerable`/`AsQueryable`, `ToArray`, `Index`/`Range`).
  3. Four runnable examples (E/L/Q/S) live outside the library package, compile, and pass.
  4. Benchmarks compare eager vs lazy vs direct loops with allocation measurements via `blood bench`/`profile`, streaming operations are confirmed with `@budget`, buffering operations are measured separately, and results are reproducible.
  5. Publish readiness is complete: README (installation, manifest `Dep`/`Grant`, both dialects, limitations), `blood-resource.json`, MIT `LICENSE`, version tag, HOL/awesome-blood update, and a fresh-consumer `blood pkg add` smoke test all succeed.
**Plans**: 6/6 plans complete (awaiting `07-VERIFICATION.md`; milestone closure/audit happens after verification)
- [x] 07-01-PLAN.md
- [x] 07-02-PLAN.md
- [x] 07-03-PLAN.md
- [x] 07-04-PLAN.md
- [x] 07-05-PLAN.md
- [x] 07-06-PLAN.md
- [ ] `07-01-PLAN.md` — Tracer: `scripts/doc_audit.py` doc-coverage gates, trait-method docs, Form S type names and root `linq` `///` docs
- [ ] `07-02-PLAN.md` — Form L/Q/S `///` docs, complete C# System.Linq mapping/omissions and full doc-audit gate
- [ ] `07-03-PLAN.md` — Root workspace + `examples` member with four runnable examples (E/L/Q/S), example tests and lock disclosure
- [ ] `07-04-PLAN.md` — Eager↔lazy↔DSL parity tests and `pkg/verify` property tests
- [ ] `07-05-PLAN.md` — Private `bench_*` suite, allocation benchmarks, `docs/benchmarks.md` and baseline JSON
- [ ] `07-06-PLAN.md` — README final + `blood-resource.json`, tag v0.1.0/push/fresh-consumer smoke, awesome-blood prep and milestone closure

## Progress

**Execution Order:**
Phases execute in numeric order: 1 → 2 → 3 → 4 → 5 → 6 → 7

| Phase | Plans Complete | Status | Completed |
|-------|----------------|--------|-----------|
| 1. Foundation, Semantics Contract & Eager Core | 5/5 | Complete    | 2026-12-26 |
| 2. Eager Operator Breadth & Native Sources | 6/6 | Complete    | 2026-12-26 |
| 3. Lazy `std.Iter` Core | 6/6 | Complete    | 2026-12-26 |
| 4. Method-Chain Query DSL | 3/3 | Complete    | 2026-12-26 |
| 5. Typed SQL Builder Core | 6/6 | Complete    | 2026-12-27 |
| 6. SQL Writes, Execution & Transactions | 6/6 | Complete    | 2026-12-27 |
| 7. Quality Gates, Docs & Publish Readiness | 6/6 | Complete (verifying; closure awaits 07-VERIFICATION.md) | 2026-12-27 |
