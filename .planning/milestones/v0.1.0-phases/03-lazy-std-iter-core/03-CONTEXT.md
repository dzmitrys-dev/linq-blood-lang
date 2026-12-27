# Phase 3: Lazy `std.Iter` Core - Context

**Gathered:** 2026-12-26 (auto mode — `--auto`, recommended defaults)
**Status:** Ready for planning

<domain>
## Phase Boundary

Form L: developers build lazy, single-pass pipelines over any `I: std.Iter<T>` via `linq.iter.from(it)` returning `Lazy<I, T>` with `move self` chain methods; streaming adapters allocate nothing (proven by `@budget(max_heap_allocs: 0)`), buffering adapters are explicit; terminals accept inline closures (including capturing); policy structs/fn pointers cover stored callbacks; sources include std iterators and native converters; one-shot semantics documented/tested; base `Result`-item core incl. `collect_result`. Covers LAZY-01..LAZY-10. Eager/DSL/SQL forms and Phase 1/2 decisions unchanged.
</domain>

<decisions>
## Implementation Decisions

### Lazy API shape & callback strategy
- **D-01:** Entry `linq.iter.from<I: std.Iter<T>, T>(move it: I) -> Lazy<I, T>`; `Lazy<I,T>` is a concrete newtype wrapper with inherent generic `move self` chain methods (no blanket impls/extension traits; `std.Iter` foreign impls forbidden). `Lazy` itself implements `std::Iter<T>` so `for x in lazy` works. `— Reversibility: costly — public API shape.`
- **D-02:** Callback strategy: capture-free `fn(T) -> R` pointer stores for stateless callbacks; policy traits/structs `linq.Pred<T>`, `linq.MapFn<T, U>`, `linq.FilterMapper<T, U>` (public traits + concrete policy structs) for stateful/generic transforms; no stored capturing/effectful closures (`needs`/`fails` not storable; lazy pipelines are infallible). Inline capturing closures only in terminals. Policy structs documented with examples. `— Reversibility: costly — public trait/name contract.`
- **D-03:** Adapter naming mirrors eager vocabulary: streaming adapters `where` (fn pointer or `Pred<T>` policy overload naming per probe — one canonical name), `select`, `filter_map`, `select_many`, `take`, `skip`, `take_while`, `skip_while`, `chain`, `zip`, `index`, `fuse`. Use `chain` as the lazy concatenation canonical name (no `concat` alias; C# `Concat` maps to `chain`, as D-04 Phase 2 noted). No `map`/`filter` aliases. `— Reversibility: costly — frozen naming contract.`
- **D-04:** Buffering adapters `chunk`, `distinct`, `distinct_by`, `order_by` (+ then_by if provided; order_by stable), `group_by`, `reverse` are implemented and explicitly documented as buffering/allocating; they may allocate buffers/Vec/VecDeque/Map/Set; no hidden buffering in streaming adapters. `— Reversibility: costly — documented allocation contract.`

### Terminals, sources, one-shot & Result items
- **D-05:** Terminals consume `Lazy`: `fold`/`aggregate`, `count`/`count_where`, `each`, `to_vec`, `to_map`, `to_set`, `any`/`any_where`, `all_where`, `find`, `find_map`, `position`, `min`, `max`, `min_by`, `max_by`, `sum`, `average`, `first`/`first_opt`/`first_or_default`, `last`/`last_opt`, `element_at`/`element_at_opt`. Inline closures (capturing allowed) are parameters; predicate naming keeps `_where` convention (`any_where`/`all_where`/`count_where`); empty/error/ties/NaN/overflow semantics follow Phase 1/2 contract (`std.NotFound`, `linq.Error.DuplicateKey/MultipleMatches`, `std.Overflow`, min/max Option, ties first, average f64 empty NotFound). `— Reversibility: costly — public terminal contract.`
- **D-06:** Sources: `linq.iter.from` accepts any `I: std.Iter<T>` (`std.Range`, `InclusiveRange`, `Chars`, `CharIndices`, custom). Converters: `linq.iter.from_vec` (owning `VecIter<T>`, `T: std.Storable` per probe), `from_slice` (clones into owned storage, `T: Clone` — borrowed-slice iterator impossible in 0.0.23), `from_map` (entries `(K,V)` via `into_entries`), `from_set` (`move Set` + items order), `from_option` (0/1), `from_str` (`Chars` / `std.text.Char`). Document ownership/clone per source. `— Reversibility: costly — source API/ownership.`
- **D-07:** One-shot semantics: `std.Iter::next(mut s: Self)` consumes; pipelines are single-pass cursors, not re-enumerable; no caching/reset in v1; consuming a terminal or `for` exhausts it; document explicitly and test double-consumption behavior. `— Reversibility: costly — documented semantic contract.`
- **D-08:** Zero-allocation proof: streaming chains (`from` Range → where → select/filter_map → take/skip → count/to_vec-free fold etc.) verified with `@budget(max_heap_allocs: 0)` tests on private wrappers; buffering adapters measured/documented separately; no boxing/dyn; generic concrete adapter structs. `— Reversibility: reversible — tests/perf verification.`

### Result-item core, docs & quality
- **D-09:** Base `Result`-item core: adapters/terminals operating on `Result<T, E>` items, including `collect_result` (short-circuit on first `Err` -> `Result<Vec<T>, E>`) and lightweight ok/err-aware projection/filtering as probed; lazy stored callbacks remain infallible (`std.Iter::next` cannot fail). `— Reversibility: costly — public API.`
- **D-10:** Documentation & gates: extend `docs/contract.md` (lazy one-shot/buffering/ownership/callback rules), `docs/operators.md` (Form L rows + C# mapping), README (Form L example + sources); tests cover adapters, terminals, sources, callbacks/policies, one-shot, Result items, zero-alloc budgets, edge cases; `blood check`, `blood test` dev/release, `blood lint`, `blood pkg lock --offline` stay green; no new deps. `— Reversibility: reversible — docs/tests.`

### Carried-forward locked decisions
- Blood 0.0.23 constraints: no `dyn`, blanket impls, stored capturing closures, generators/macros/imports, generic trait methods; wrapper types with inherent methods; `Seq` consuming move-self; one canonical snake_case name per op; `linq.Error` non-generic enum; `std.NotFound`/`std.Overflow` for standard cases; no `main()`, no `caps: []`.
</decisions>

<canonical_refs>
## Canonical References

- `.planning/REQUIREMENTS.md` — Phase 3 requirements LAZY-01..LAZY-10
- `.planning/ROADMAP.md` — Phase 3 goal/success criteria
- `.planning/STATE.md`, `.planning/PROJECT.md`, `AGENTS.md`
- `.planning/phases/01-foundation-semantics-contract-eager-core/01-CONTEXT.md` and `01-RESEARCH.md` — Phase 1 decisions/verified patterns
- `.planning/phases/02-eager-operator-breadth-native-sources/02-CONTEXT.md`, `02-RESEARCH.md` — Phase 2 decisions/verified patterns
- `docs/contract.md`, `docs/operators.md`, `README.md`, `src/lib.blood` and Phase 2 `src/*.blood` — current implemented contract/code
- `.planning/research/{ARCHITECTURE,FEATURES,PITFALLS,STACK}.md` — prior research (lazy patterns, pitfalls; verify on Blood 0.0.23)
</canonical_refs>

<code_context>
## Existing Code Insights

- `namespace linq` sources split across `src/*.blood` (`lib.blood`, `access.blood`, `group.blood`, `set_ops.blood`, `num.blood`, `generate.blood`, `ops_more.blood`, `slice.blood`, `ordered.blood`); sibling `*_tests.blood` share fixtures; 73 tests green at Phase 2 end.
- Patterns to reuse: consuming `move self`, `for ... else`, explicit type annotations where inference fails, `priv` helpers/fixtures, no colliding std names, `@derive(Copy)`/linear policy structs as needed, `blood-lint.json` lexicon.
- Integration: new `src/lazy.blood` (+ optional `src/lazy/*` files in same namespace `linq`) or `linq.iter` dotted namespace; ensure existing `Seq`/free function namespace visibility constraints from Phase 1 (sub-namespace cannot see bare `Seq` unless qualified; lazy module is independent). `package.blood`/lock unchanged.
</code_context>

<specifics>
## Specific Ideas

Auto mode selected recommended defaults; exact Blood 0.0.23 adapter/policy signatures, `select_many` inner-iterator strategy, converter bounds (`VecIter<T>` `T: std.Storable` vs alternate), and `Result`-item API set to be probe-verified in `03-RESEARCH.md` and fixed by planner.
</specifics>

<deferred>
## Deferred Ideas

- Full fallible/effect-aware lazy operator set (EFF-01), caching/re-enumerable lazy pipelines (FUT-05), `left_join`/`right_join` lazy (NETM-03) — later milestones. None added to Phase 3.
</deferred>
