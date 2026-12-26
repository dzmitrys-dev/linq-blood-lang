# Phase 2: Eager Operator Breadth & Native Sources - Context

**Gathered:** 2026-12-26 (auto mode — `--auto`, recommended defaults)
**Status:** Ready for planning

<domain>
## Phase Boundary

Form E is feature-complete: every System.Linq-derived eager operator family works on `Seq<T>` with native Blood sources (`Vec`, `[T]`, `Map`, `Set`, `Option`, `str`, `Range`, `InclusiveRange`), tested edge-case semantics, fallible callbacks, and `[T]` helpers. Covers EAGER-06..20, EAGER-22, EAGER-23, EAGER-25, EAGER-27, EAGER-28, EAGER-30, EAGER-32, EAGER-34, EAGER-35. Lazy/DSL/SQL forms are later phases; no new Phase 1 decisions are reopened.
</domain>

<decisions>
## Implementation Decisions

### Ordering & grouping
- **D-01:** `order_by`/`order_by_descending` perform a **stable** sort by key `T -> K` (`K: std.Ord`) and return an **ordered-builder type** (wrapper around `Seq<T>`) that exposes `then_by`/`then_by_descending` (refining ties only, stable) and delegates terminals to the inner `Seq`. `reverse` reverses the order. No `order_by_with` comparator overload in v1 (v2/CONV-01). Ties on equal keys preserve original encounter order; NaN follows D-12/std.Ord. `— Reversibility: costly — public API shape (ordered-builder) and documented stability.`
- **D-02:** `group_by(key)` returns `Map<K, Vec<T>>` in **first-appearance key order**, elements in encounter order; key selector `T -> K` read-borrow; `K: std.Eq + std.Hash`. `to_lookup(key, val)` stays `Map<K, Vec<V>>` appending duplicates in encounter order. Map remove-order caveat (use no removals in these operators) documented. `— Reversibility: costly — public return type/ordering.`

### Joins, concatenation, set ops
- **D-03:** `join(inner, outer_key, inner_key, result)` is an inner join preserving outer order then inner match order; duplicate keys yield cartesian matches; keys `K: std.Eq + std.Hash`; `Option` keys compare with std `Eq` (None == None; SQL differs — documented). `group_join(inner, outer_key, inner_key, result)` yields each outer with `Vec<Inner>` of matches in inner order (empty Vec when none). `zip(other)` yields `(T, U)` pairs stopping at the shorter sequence. `default_if_empty(fallback)` uses only an explicit fallback value (no implicit `default(T)`). `— Reversibility: costly — public signatures and ordering contract.`
- **D-04:** `concat(other)`, `append(value)`, `prepend(value)` consume receiver/argument, preserve order, no aliases (`chain` is lazy-only in Phase 3). `— Reversibility: costly — API names/semantics.`
- **D-05:** Set ops `distinct`/`distinct_by`, `union`/`union_by`, `intersect`/`intersect_by`, `except`/`except_by` preserve **first-occurrence order without duplicates**, `T: std.Eq + std.Hash`, `*_by` key selector `T -> K` read-borrow. Union = first seq then unseen from second; intersect = first-occurrence order of first; except = first-occurrence order of first not in second. Unseeded `std.Map`/`Set` HashDoS and NaN-key limitations documented in `docs/contract.md`; no runtime NaN guards (D-12 Phase 1). `— Reversibility: costly — ordering/duplicate semantics.`

### Partitioning, quantifiers, element access
- **D-06:** `take_while(pred)` / `skip_while(pred)` use read-borrow `T -> bool`, preserve order and short-circuit; `chunk(size)` returns `Seq<Vec<T>>`; `chunk(0)` returns an empty `Seq` (never hangs/panics; documented). `contains(value)` uses `T: std.Eq`; `sequence_equal(other)` compares length and element order with `std.Eq`. `element_at(i) -> T fails std.NotFound` (out of range), `element_at_opt(i) -> Option<T>` (0-based `u64`, never traps). `— Reversibility: costly — public API/edge semantics.`
- **D-07:** `single()` returns `T fails { std.NotFound, linq.Error }` — empty → `std.NotFound`, more than one → new `linq.Error.MultipleMatches`; `single_opt() -> Option<T> fails linq.Error` — empty → `None`, one → `Some`, more than one → `linq.Error.MultipleMatches`; reads at most 2 elements. No silent overwrite. `— Reversibility: costly — typed error surface.`

### Numeric abstraction & generation
- **D-08:** Public trait `linq.Num` implemented for `u8`, `u16`, `u32`, `u64`, `i8`, `i16`, `i32`, `i64`, `f32`, `f64` (zero/add/checked_add/division/conversion as needed by operators; exact method set fixed in RESEARCH/planning). `sum()` accumulates with `checked_add` and fails `std.Overflow` on overflow (empty → zero). `average()` returns `f64` (integer inputs converted to `f64`), empty → `fails std.NotFound`; NaN/float follows std. `aggregate` remains a left fold (`(move A, move T) -> A`), overflow is the callback's responsibility. `— Reversibility: costly — public trait + overflow contract.`
- **D-09:** `range(start, count)` matches C# `Enumerable.Range` **count** semantics (not end), `u64` elements with checked bounds (overflow rejected/documented); `repeat(value, count)` requires `T: std.Clone`; `empty<T>() -> Seq<T>`. `default_if_empty(fallback)` only explicit fallback. `— Reversibility: costly — generation semantics.`

### Effects, slice helpers, error/docs contract
- **D-10:** Fallible eager callbacks (`fails E`) for `select`/`where`/`aggregate`/`each` propagate via `?`; no exceptions/panics; `collect_result` for `Result`-item sequences returns `Result<Vec<T>, E>` (short-circuit on first error). Function naming/shape per Blood 0.0.23 capability probes (research decides exact signatures; single canonical operator per operation, no alias sprawl). `— Reversibility: costly — public effect signatures.`
- **D-11:** Borrowed-slice layer: free functions over `[T]`/`Vec<T>` for non-consuming ops (e.g. `where_slice_copy`/`where_slice_clone`, `select_slice`, `count_where_slice`) plus a **scalar-only** extension trait (`CountExt::count_where` and similar scalar names that do NOT collide with `std` inherent `Vec`/`[T]` names `filter`/`map`/`find`/`count`); `Seq<T>` remains the primary API. `— Reversibility: costly — public helper names/bounds.`
- **D-12:** Error surface: add `linq.Error.MultipleMatches` (unit variant) to the existing non-generic `linq.Error`; reuse `std.NotFound` / `std.Overflow` where standard; all new failure modes typed; no new panics. `— Reversibility: costly — public error enum.`
- **D-13:** Naming/callback conventions carry forward from Phase 1: one canonical System.Linq snake_case name per operator (no `filter`/`map`/`fold`/`reduce` aliases), `_where` suffix for predicate variants, read-borrow `T -> bool` / `T -> K` for predicates/key selectors, `(move T) -> U` for owned transforms, consuming `move self` for `Seq` operators and terminals. `— Reversibility: costly — frozen naming contract.`
- **D-14:** Documentation & quality gates: extend `docs/contract.md`, `docs/operators.md` (C# mapping rows, omissions, laziness/ownership notes), README examples; tests must cover empty/one/many, ties, NaN, overflow (`MAX`/`MIN`, `checked_add`), ordering/stability, duplicate keys, `chunk(0)`, `element_at` out-of-range, single multi-match, fallible propagation, `[T]` helpers; `blood check`, `blood test` dev/release, `blood lint`, `blood pkg lock --offline` remain green. `— Reversibility: reversible — docs/tests can be extended.`

### Carried-forward locked decisions (Phase 1; not re-opened)
- Consuming `move self` `Seq<T>`; opaque `priv items`; `select`/`filter_map`/`find_map`/`each` take `(move T)`; predicates read-borrow; `to_map` key borrow + value move, duplicate fails before value; `min`/`max`/`min_by`/`max_by` return `Option<T>`, ties first, NaN unordered per std; `first`/`last` fail `std.NotFound`; `first_or_default` explicit `T: Default`; no `all()`, no `linq.from(...)`, no `map_ref`; `linq.Error` enum.
</decisions>

<canonical_refs>
## Canonical References

- `.planning/REQUIREMENTS.md` — Phase 2 requirements (EAGER-06..20, 22, 23, 25, 27, 28, 30, 32, 34, 35)
- `.planning/ROADMAP.md` — Phase 2 goal/success criteria
- `.planning/STATE.md` — blockers/open questions (System.Linq edge semantics, `linq.Num`, `group_by`)
- `.planning/PROJECT.md` — constraints/key decisions
- `AGENTS.md` — stack/toolchain conventions
- `.planning/phases/01-foundation-semantics-contract-eager-core/01-CONTEXT.md` — Phase 1 locked decisions D-01..D-16
- `docs/contract.md`, `docs/operators.md`, `README.md` — current implemented contract/vocabulary (must stay in sync)
- `.planning/research/FEATURES.md`, `ARCHITECTURE.md`, `PITFALLS.md`, `STACK.md`, `SUMMARY.md` — reused project research (verify against Blood 0.0.23)
</canonical_refs>

<code_context>
## Existing Code Insights

- `src/lib.blood` — `namespace linq`, `Error.DuplicateKey`, opaque `Seq<T> { priv items: Vec<T> }`, free `linq.from_*` + `Seq.from_*` constructors, `where`/`select`/`filter_map`/`index`/`take`/`skip`, terminals, materializers (34 tests across `src/*_tests.blood`).
- Established patterns: consuming move-self loops, no stored capturing closures, `for ... else` short-circuit, `std.num.min/max` + `std.Ord.unordered`/`cmp`, `linq.Error.DuplicateKey` failure, `priv` test fixtures (Entry/FKey/sorted_u64/char_texts), `blood-lint.json` `{"lexicon": true, "allow": []}`.
- Integration points: extend `src/lib.blood` (same namespace `linq`) and `src/*_tests.blood`; extend `docs/contract.md`/`docs/operators.md`/README; update `01-*` style docs only where Phase 2 requires. `package.blood`/lock unchanged except no new deps expected (verify).
</code_context>

<specifics>
## Specific Ideas

Auto-mode: all gray areas resolved using recommended defaults from Phase 1 contract and project research; exact Blood 0.0.23 signatures (ordered-builder mechanics, `linq.Num` method set, fallible callback shape) to be probe-verified in RESEARCH/planning.
</specifics>

<deferred>
## Deferred Ideas

- Comparator overload `order_by_with(cmp)` (v2/CONV-01); lazy forms/adapters (Phase 3); DSL (Phase 4); SQL (Phases 5–6); benchmarks/examples/full C# mapping table (Phase 7). None added to Phase 2 scope.
</deferred>
