# Phase 4: Method-Chain Query DSL - Context

**Gathered:** 2026-12-26 (auto mode — `--auto`, recommended defaults)
**Status:** Ready for planning

<domain>
## Phase Boundary

Form Q: developers express LINQ-style queries through the `linq.query.from(...)` method-chain DSL with the full clause vocabulary and eager parity to `Seq<T>`, without compiler or syntax changes. Clauses delegate to the shared eager core (`Seq`/`Ordered`), evaluate eagerly/immediately (no deferred in-memory plan), and never duplicate operator implementations. Covers DSL-01..DSL-04. Lazy/SQL forms and Phase 1–3 decisions unchanged.
</domain>

<decisions>
## Implementation Decisions

### Entry & query type
- **D-01:** Entry: `linq.query.from(move s: Seq<T>) -> Query<T>` plus source-building conveniences `linq.query.from_vec`, `from_slice`, `from_map`, `from_set`, `from_option`, `from_str`, `from_range`, `from_range_inclusive` delegating to the eager `linq.from_*` constructors. `Query<T>` is a thin newtype wrapper holding an owned `Seq<T>` (eager value, not a deferred plan); every clause executes immediately and returns a new `Query`/ordered-query wrapper. Namespace `linq.query`; no separate lazy plan layer. `— Reversibility: costly — public entry type/name.`
- **D-02:** `where(pred)`, `select(f)`, `select_many(f)` clauses delegate directly to `Seq.where`/`Seq.select`/`Seq.select_many` with the same callback conventions (`T -> bool` read-borrow; `(move T) -> U`; `(move T) -> Vec<U>`), preserving order and Phase 1/2 semantics. `— Reversibility: costly — clause signatures.`
- **D-03:** `join(inner, outer_key, inner_key, result)` and `group_join(inner, outer_key, inner_key, result)` clauses mirror eager D-03 semantics (outer-then-inner order, cartesian duplicate-key matches, owned selectors/Clone bounds, `None == None` documented), delegating to the eager operators; no duplicate join logic. `— Reversibility: costly — clause signatures.`
- **D-04:** Grouping/continuations: `group_by(key)` returns groups matching eager `group_by` (`Map<K, Vec<T>>`, first-appearance key order / encounter order) surfaced through the query builder; `group_by_into(key, f)` applies an inline continuation over the grouped entries; `into(f)` applies an inline continuation `Query<T> -> Query<U>` (immediate, no stored capturing closure). Exact continuation wrapper shapes probe-verified in RESEARCH; all must yield results identical to equivalent eager composition. `— Reversibility: costly — clause API.`
- **D-05:** Ordering clauses: `order_by(key)`, `order_by_descending(key)` return an ordered-query wrapper exposing `then_by(key)`/`then_by_descending(key)` and delegating terminals; stable multi-key ordering delegates to eager `Ordered<T>` (ties preserve encounter order; NaN ordering per Phase 2 D-01/std.Ord). `— Reversibility: costly — ordered query API.`
- **D-06:** `let_(f)` computes an intermediate value while preserving the original element, yielding `Query<(T, U)>` (tuple projection `(original, computed)`, because Blood has no query-range variable binding); canonical name `let_` (`let` is a keyword), C# query `let` maps to it; no `with` alias. `distinct()`/`distinct_by(key)` delegate to eager set operators (first-occurrence order). `— Reversibility: costly — clause shape/name.`
- **D-07:** Terminals: `to_vec()`, `count()`/`count_where(pred)`, `any()`/`any_where(pred)`, `all_where(pred)`, `first()`/`first_opt()`/`first_or_default()`, `each(f)`, `aggregate(init, f)` delegate to the eager terminals (same empty/error/overflow/ties semantics; `_where` predicate naming per D-15 Phase 1). `— Reversibility: costly — terminal surface.`
- **D-08:** Parity & semantics: for every clause family, tests construct the equivalent eager `Seq` pipeline and the DSL query over the same data and assert identical results, ordering, duplicates, and failure behavior. Documentation (`DSL-04`) states evaluation is eager/immediate over `Seq<T>` (no deferred in-memory plan), that clauses delegate to shared operators without reimplementation, and lists clause ↔ System.Linq query-syntax mappings. `— Reversibility: reversible — tests/docs.`
- **D-09:** Docs & gates: extend `docs/contract.md`, `docs/operators.md` (Form Q vocabulary, C# query-syntax mapping, omissions), README (Form Q example); keep all 102 existing tests green plus new DSL tests; `blood check`, `blood test` dev/release, `blood lint`, `blood pkg lock --offline` green; no new deps; single-digit/namespace visibility as probe-verified. `— Reversibility: reversible — docs/tests.`

### Carried-forward locked decisions
- Phase 1: consuming `move self` `Seq`, opaque items, one canonical snake_case name per op, `_where` suffix, `filter_map` sole addition, `linq.Error` non-generic (`DuplicateKey`, `MultipleMatches`), `std.NotFound`/`std.Overflow`, no `all()`/`from(...)` eager aliases, `first_or_default` explicit `T: Default`.
- Phase 2: `Ordered<T>` stable ordered-builder, `linq.Num` + `sum` checked_add/std.Overflow + `average -> f64` empty std.NotFound, fallible callbacks with implicit `fails E`, `[T]` helpers + scalar `CountExt`, group_by/join/set-op semantics, `chunk(0)` empty, `range` count semantics.
- Phase 3: lazy core is independent Form L; DSL is eager and does not reuse/store lazy callbacks; no deferred plan.
- Blood 0.0.23: no dyn/macros/overloads/imports/stored capturing closures/generic trait methods; no `main()`; no `caps: []`.
</decisions>

<canonical_refs>
## Canonical References

- `.planning/REQUIREMENTS.md` — DSL-01..DSL-04
- `.planning/ROADMAP.md` — Phase 4 goal/success criteria
- `.planning/STATE.md`, `.planning/PROJECT.md`, `AGENTS.md`
- `.planning/phases/01-foundation-semantics-contract-eager-core/01-CONTEXT.md`, `01-RESEARCH.md`
- `.planning/phases/02-eager-operator-breadth-native-sources/02-CONTEXT.md`, `02-RESEARCH.md`
- `.planning/phases/03-lazy-std-iter-core/03-CONTEXT.md`, `03-RESEARCH.md`
- `docs/contract.md`, `docs/operators.md`, `README.md`, `src/*.blood` (eager core + Ordered + Num + slice helpers)
- `.planning/research/FEATURES.md`, `ARCHITECTURE.md`, `PITFALLS.md` (DSL clause vocabulary, anti-patterns)
</canonical_refs>

<code_context>
## Existing Code Insights

- `namespace linq` files: `src/lib.blood`, `src/access.blood`, `src/group.blood`, `src/set_ops.blood`, `src/num.blood`, `src/generate.blood`, `src/ops_more.blood`, `src/ordered.blood`, `src/slice.blood`, lazy files (`src/lazy*.blood` in `linq.iter`); 102 tests green at Phase 3 end.
- Eager operators available to delegate: `where`, `select`, `select_many`, `filter_map`, `index`, `take`, `skip`, `concat`, `append`, `prepend`, `join`, `group_join`, `zip`, `group_by`, `to_lookup`, `distinct*`/`union*`/`intersect*`/`except*`, `Ordered<T>` (`order_by`/`then_by`), `aggregate`, `each`, `count*`, `any*`, `all_where`, `first*`, `to_vec`, `sum`/`average`, `min*`/`max*`, fallible callbacks via implicit `fails E`.
- Integration: add `src/query*.blood` in `namespace linq.query` (verify visibility of root `linq.Seq`/`linq.Ordered`/`linq.Error` names; qualify as needed); sibling tests; update docs/README. `blood-lint.json` affine list may need `Query`/ordered-query/continuation types (verify); no new deps.
</code_context>

<specifics>
## Specific Ideas

Auto mode selected recommended defaults; exact Query/ordered-query/group/continuation wrapper shapes and compile-feasible `into`/`group_by_into`/`let_` signatures probe-verified in `04-RESEARCH.md` and fixed by planner.
</specifics>

<deferred>
## Deferred Ideas

- Compiler query syntax/macros (out of scope forever); lazy adapters/DSL deferred object (not in v1 — DSL is eager); SQL translation from DSL (never); full C# mapping table/benchmarks (Phase 7). None added to Phase 4.
</deferred>
