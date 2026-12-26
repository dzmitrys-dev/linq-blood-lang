# Pitfalls Research

**Domain:** LINQ-style query library for Blood 0.0.23 (package `linq`) — eager/fluent operators, lazy `std.Iter` adapters, method-chain query DSL, typed SQL builder over `pkg/sql`.
**Researched:** 2026-12-26
**Confidence:** HIGH for Blood 0.0.23 and `pkg/sql` behavior (verified against the installed toolchain, local guides, cached package sources, and throwaway compiler probes); MEDIUM for System.Linq / SQL-builder semantic expectations (established domain knowledge; web search was unavailable in this environment).

**How findings were verified:** `blood guide traps|language|ownership|effects|testing|perf|packages|std|naming|style`; local skill references (`~/.blood/toolchains/v0.0.23/share/skill/`); Context7 `/anomalyco/blood`; cached `pkg/sql`, `pkg/sql.sqlite`, `pkg/pg` sources; and small `blood check`/`blood test` experiments in `/tmp/opencode/exp1..12`, `/tmp/opencode/sqlprobe`. Every claim marked *verified* below was reproduced against Blood 0.0.23.

## Critical Pitfalls

### Pitfall 1: Extension-trait pipelines either fail to compile or silently bind to `std` inherent methods

**What goes wrong:**
The obvious design for "fluent operators on `Vec<T>`, `[T]`, `Map`, `Set`, `Option`, `str`, `Range`" is an extension trait (`trait Linq<T>` implemented for each source). In Blood 0.0.23 this breaks in four independent ways (all verified):

1. **Generic trait methods are not built yet.** `fn select<U>(v: Self, f: T -> U) -> Vec<U>` in a trait is rejected with `not_built_yet: trait_call`. A `Linq<T>` trait cannot contain `select`, `select_many`, `to_vec`, `join` (second sequence generic), etc.
2. **Bounded trait type parameters are unsupported.** `trait Linq<T: std.Storable>` fails with `unsupported construct: generic_trait`.
3. **Trait return ownership rows are hard for generic collection ops.** A trait op returning `Vec<T>` from `Self` needs `from {}` (owned) or callers get `view_escapes` returning from a function whose source is a local; with `from {}`, some impl bodies are rejected (`view_escapes`) unless the impl adds `std.Storable`, and some still fail even then (e.g. extracting a generic payload from `Option<T>`); `from { v }` instead makes every caller's returned `Vec<T>` borrow the source, so `let ys = xs.where(...); return ys` fails `view_escapes`.
4. **Inherent `std` methods win silently.** A trait method named `filter`, `count`, or `find` on `Vec<T>` compiles, but `xs.filter { ... }` / `xs.count { ... }` / `xs.find { ... }` dispatch to `std.Vec.filter` / `std.Vec.count` / `std.Vec.find` — no warning, no error, different semantics (`filter`/`find` clone, trait implementations are ignored). Verified with a trait returning reversed results; the test observed the `std` results.

`std.Vec` already defines inherent methods that collide with intuitive LINQ names: `map`, `filter`, `fold`, `find`, `find_index`, `any`, `all`, `count`, `contains`, `for_each`, `retain`, `sort_by`, `sort_by_key`, `reverse`, `slice`, `get`, `get_view`, `get_cloned`, `insert`, `remove`, `swap_remove`, `dedup`, `extend`, `index_of`, `binary_search`. `Map` has `filter`, `map_values`, `for_each`, `retain`, `get`, `lookup`, `keys`, `values`, `entries`; `Set` has `for_each`, `retain`, `items`, `union`/`intersection`/`difference`; `Option` has `map`, `filter`, `and_then`, `map_or`, `ok_or`, `unwrap_or`, `get`, `take`; `str` has `chars`, `split`, `lines`, `contains`, `find`, `replace`, `trim`.

Closure-binder inference through trait methods also proved inconsistent: trait calls on `[T]` and `Option<T>` receivers rejected `{ x => x > 1 }` with `untyped_literal` (the literal had no inferred type), while an inherent method on a local wrapper type and a simple `Vec<T>` trait call inferred fine.

**Why it happens:**
Blood's trait system is deliberately limited in 0.0.23 (no `dyn`, no associated types, no generic trait methods, no blanket impls, strict ownership rows on traits), and extension methods are resolved against the type's own namespace before foreign traits. Developers port the C# `IEnumerable<T>` extension-method mental model directly.

**How to avoid:**
- Make the **method-chain wrapper type the primary fluent API**: a local generic struct (e.g. `linq.Query<T>` / `Chain<T>`) with **inherent** companion methods (`pub fn Query.where<T>(q: Query<T>, ...) -> Query<T>`, `pub fn Query.select<T, U>(...) -> Query<U>`, `pub fn Query.into_vec<T>(...) -> Vec<T>`). Verified: wrapper chaining compiles, generic methods work, unannotated closures infer, and there is no collision with `std.Vec`.
- Expose free functions in namespace `linq` as the second door (`linq.where(xs, pred)`, `linq.select(xs, f)`). Do not rely on dot-call for free functions — `exp4.select` was not callable as `xs.select` (`dot_call: no method .select on std.Vec<u64>`).
- If extension traits are offered at all, limit them to names with no `std` inherent twin (`where`, `select`, `order_by`, `group_by`, …) and non-generic result types; never name them `filter`, `map`, `find`, `count`, `any`, `all`, `fold`, `contains`, `sort_by`, `for_each`. Prefer zero extension traits in v1.
- If trait impls are used, add `T: std.Clone + std.Storable` and understand the `from {}`/`from { v }` trade-off, or return views deliberately.

**Warning signs:**
- `not_built_yet: trait_call`, `unsupported construct: generic_trait`, `view_escapes` in a trait impl or at a caller returning `Vec<T>`.
- `untyped_literal` on `x > 1` or `x + 1` inside a closure passed to a trait method.
- A test expecting `linq` semantics but getting `std` results (e.g. reversed filter returns `[2, 3]` instead of `[3, 2]`).
- `blood map --sig 'linq.*'` lists no methods on `Query`/`Chain`.

**Phase to address:** Phase 1 (API skeleton decision) and Phase 4 (query DSL); sign off with a compile probe before writing operator bodies.

---

### Pitfall 2: Lazy `std.Iter` adapters cannot do what C# iterators do

**What goes wrong:**
`std.Iter<T>` is `fn next(mut s: Self) -> Option<T> from {}`. In Blood 0.0.23 this makes several "obvious" lazy operators impossible (all verified):

- **No failing `next`.** An impl method with `fails { ... }` is rejected: "impl method's `fails` row must match its trait's". A lazy `filter`/`select` cannot take fallible callbacks, and `std.Iter` has no error channel.
- **No stored capturing closures.** Struct fields may hold only capture-free, non-failing `fn(...) -> ...`. A lazy adapter parameterised by a predicate (`filter { x => x > k }`) cannot store the capturing closure; `let f: fn(u64) -> u64 = { x => x + k }` is refused with `unsupported closure`. Fields can hold `fn(u64) -> bool` only for named functions / non-capturing literals; bare function names need matching parameter conventions (a read-borrow `fn double(x: u64)` does **not** fit a `fn(move u64) -> u64` field).
- **Generic `fn(T) -> U` callbacks can dangle.** Storing `f: fn(T) -> U` and returning `.Some(f(v))` from `next` triggers `view_escapes` because `U` may be a view into the borrowed argument. The working shape is `f: fn(move T) -> U` with `f(move v)`; callers must supply `move`-taking functions, not ordinary read-borrow functions.
- **Borrowed-slice iterators cannot yield owned `T` generically.** Indexing a `view [T]` field produces a `view T`; `.clone()` on it clones the view handle, not the referent, so `impl std.Iter<T> for SliceIter<T>` still fails `view_escapes` (`next borrows param 0`). `.to_owned()` on generic `T` does not exist (`no method .to_owned on T`). An iterator over owned `Vec<T>` works by cloning the element (requires `T: Clone + Storable`) or by draining owned storage (`VecDeque.pop_front`, or `Vec.reverse()` + `pop`) with zero element clones.
- **No re-enumeration.** `std.Iter` is a mutable cursor, not an `IEnumerable`. `next(mut s)` borrows mutably; `for x in it` moves the iterator (a `move` parameter required when `it` is a parameter); `Vec.extend(move it)` consumes it. Two terminal calls (`count()` then `collect()`) exhaust the first pass. `std.Iter` also has no `size_hint`, no associated item/lifetime, and is implemented in `std` only for `Range`, `InclusiveRange`, `Chars`, `CharIndices` (plus some package iterators). Orphan rules prevent `linq` from implementing `std.Iter` for `Vec`, `Map`, `Set`, or `str`.
- **`if`/`for` headers reject bare trailing closures**, so user examples like `if it.filter { x => ... }.any() { ... }` need parentheses.

**Why it happens:**
C# `IEnumerable<T>`/`yield return` rely on compiler-generated state machines, interfaces with reference semantics, and delegates that capture and throw. Blood has none of those: closures are second-class, iterations are value cursors, and the `Iter` trait is minimal.

**How to avoid:**
- Decide and document early what "lazy" means in `linq`: **single-pass, owned-item streams** over `std.Iter`, not re-enumerable LINQ queries. Name terminal ops to signal consumption (`into_vec`, `collect`, `each`, `fold`, `count`) and take `move it`.
- Split the operator set:
  - *Streaming adapters*: `where`/`filter` (capture-free `fn(T)->bool`), `map` (capture-free `fn(move T)->U`), `take`, `skip`, `take_while`, `skip_while`, `zip`, `enumerate`, `chain`, `take_while`.
  - *Capture-friendly streaming*: callback drivers `each`/`fold`/`for_each` / `filter_map_fold` (capturing closures are legal inline), or built-in predicate/selector enums (`Predicate` variants) if a lazy object must carry state.
  - *Buffering operators* (`order_by`, `group_by`, `join`, `distinct`, `reverse`, `last`, `min_by`): collect into `Vec`/`Map` inside an eager function or a buffering adapter that owns the buffer; never pretend they stream.
- For borrowed slices, either clone the slice once into owned storage or use eager `for`/callback streaming; do not build a generic `std.Iter` over `view [T]` expecting zero-clone yields.
- For owned `Vec` iterators, use `std.VecDeque` (`pop_front`) or `reverse()` + `pop()` to yield owned items without per-item clone (`Vec` forbids `move v[i]`: `move_from_index`).
- Implement `convert`/`extend` boundaries with `std.Vec.extend<T, I: std.Iter<T>>`; test `for x in it` and `while it.next() is .Some(x)` forms.

**Warning signs:**
- An attempt to store `|x| ...` or a `fails` closure in an iterator struct.
- `view_escapes` in `next`; `unsupported closure`; `type_mismatch` on `fails` in an `impl std.Iter` block.
- A test that calls `collect` twice on the same iterator and expects both results.
- Iterator structs holding `view [T]` and calling `.clone()` to produce owned elements.

**Phase to address:** Phase 2 (lazy core design) and Phase 3 (lazy adapters); validate with a spike before promising the lazy API shape in docs.

---

### Pitfall 3: Ownership and state mutation in fluent chains

**What goes wrong:**
Blood's move semantics make "just return `self`" builders subtle:

- **Consuming chain methods move the source.** `Chain.from(xs)` with `xs` used afterwards failed `use_after_move` (message names `xs` moved at the call). Passing an owned local to a `move` receiver can transfer ownership without an explicit `move` keyword at the call site; users will be surprised if they expect C#-style non-destructive queries.
- **Partial moves from a move parameter leave a shell.** `pub fn Chain.select(move c: Chain<T>, f)` with `Chain { items: c.items.map(f) }` is rejected (`linear_not_consumed` on `c`: move the whole value or destructure first). Destructure `let Chain { items } = c` then build the result.
- **`?Discard` turns a container into a linear value.** `select<T: ?Discard, U: ?Discard>` with `move c` and `items.map(f)` (which borrows `items`) failed `linear_not_consumed: linear value items`. Plain `<T>` (implicit `Discard`) works; supporting linear elements requires an explicit consuming design (`drain_with`, `Vec.take`/`replace`), not `map`/`filter`.
- **`mut` builder/receiver cannot be chained as an expression.** `sql.Update` style `mut u` methods return `()` and fail; passing a temporary to a `mut` parameter fails `convention_mismatch` ("this argument is view; callee writes it") — bind it to a local and pass `mut local`.
- **Mutating in place vs returning new.** `Vec.sort_by`, `Vec.retain` mutate; C# LINQ never mutates the source. A `linq.order_by` that calls `sort_by` on the caller's `Vec` breaks expectation; conversely, a chain that always clones is accused of hidden clones.
- **Mutating while iterating.** `for x in mut xs` forbids aliasing `xs` (`aliased_loop_source`); `for x in vec` inside `defer` with `.push` can trigger the same. `Vec.remove(0)` loops are O(n²); `for x in move xs` is needed to transfer elements.

**Why it happens:**
Blood has no reference-counted iterators and no lifetime syntax; operators must choose borrow vs move per receiver and per element, and source collections are plain owned buffers.

**How to avoid:**
- Pick one convention and write it down:
  - *Wrapper/DSL*: value-returning consuming methods (`move c -> C<T>`) so chains are zero-clone and ownership is explicit; document that `from(xs)` consumes `xs` (or provide `from_view(&xs)`/`from_ref` that borrows and clones where needed).
  - *Eager functions on `Vec`/`[T]`*: take read borrows and return new `Vec` (requires `T: Clone + Storable`), plus explicit `_in_place`/`retain`-style variants; never mutate the input implicitly.
- Destructure moved wrapper structs before moving fields; keep `T` default-`Discard` unless linear support is actually funded.
- Provide `to_vec`/`to_owned` for copying terminals and `into_vec`/`collect` for consuming terminals; document clone cost.
- Guard numeric slicing (`skip`, `take`, `page`): compute `if n >= len { 0 } else { len - n }` to avoid underflow traps.
- Test with `use_after_move` and linear-ish cases; assert input unchanged after non-mutating ops.

**Warning signs:**
- `use_after_move`, `linear_not_consumed`, `moved_read_param`, `convention_mismatch` in chain/adaptor code.
- Clone counts in benchmarks that grow linearly with chain length.
- Users writing `let c = from(xs); ... xs ...` and getting compiler errors.
- Source `Vec` changed after `order_by`.

**Phase to address:** Phase 2 (eager core ownership model) and Phase 4 (DSL receiver style).

---

### Pitfall 4: Blood 0.0.23 compiler traps that hit library code and every README example

**What goes wrong:**
Verified traps that will otherwise surface as bugs or unusable examples:

- **Trailing closures in headers need parentheses.** `if xs.any { x => x > 1 } { ... }` and `for x in xs.filter { x => x > 1 } { ... }` are syntax errors; write `if xs.any({ x => x > 1 })` / `if (xs.any { x => x > 1 })` and `for x in (xs.filter { x => x > 1 })`. Same rule for `while` and `match` headers; zero-arg closure is `retry() { ... }` / `{ => ... }`.
- **`match` does not handle `fails`.** `match q.build(d)` on a fallible call is `unhandled_failure`; use `try q.build(d)` (returns `Result`) with `.is_err()`, `?`, `??`, or `try { ... } catch { ... }`. Catch must cover every failure or end `_ => ?` / `_ => v`; swallows trigger `SilentCatch` / `EmptyCatchSwallow`.
- **Fallback closure failure syntax is special.** A closure type may only forward a failure-set variable (`pred: (T) -> bool fails E`); writing a concrete error (`fails Bad`) is `syntax_error: a closure type forwards fails E`. A function using its own error plus the callback declares `fails { Bad, E }`; a bare call to a forwarding callback may need handling or a `fails` row as appropriate. `fails { E }` for failure sets, `fails E` for forwarding.
- **`let` is mutable; `let mut` is `old_syntax`.** `let mut i = 0` is refused. Params/call sites still use `mut`/`move`; `let` bindings are writable until borrowed.
- **Untyped literals.** `let x = 0.0` or `x > 1` where `x`'s type is not propagated (e.g. through some trait-call closures) fails `untyped_literal`; suffix `0.0f64` or annotate the slot. Empty `[]` passed to a generic function (e.g. `sql.not_in_list(col, [])`) fails `type_argument`; bind `let empty: Vec<i64> = []` first.
- **Pattern/move semantics.** `match` borrows the scrutinee; `match move` is needed to move `Option`/`Result`/enum payloads out. `let .Items { vals } = w else` borrows the payload (returning `vals` fails `view_escapes`; `move` the scrutinee or `match move`). `let .Some(v) = local_option else` kept the local usable in our test (borrow-like for affine payloads), contrary to a stricter reading of the docs — do not rely on implicit consumption; use `move`/`match move` explicitly. `match` copies enum payloads (documented trap for `volatile_zero`/secrets; a `Vec` payload did not allocate in our heap-delta probe, so treat this as a value-copy/secret-hygiene rule rather than a clone). For `Option<linear T>`, `if x is .Some(v)` borrows locals unless `move x`.
- **No `dyn` / trait objects.** `dyn` is `unsupported_type`; source abstraction must use generics, enums, wrappers, or `service`/`layer`. Do not design an `Iterator`/`Queryable` trait-object layer.
- **`is` binds tighter than `??`.** Write `(a ?? .None) is .Some(_)`; `if x is .Some(v) && cond` requires `is` on the left; negated `||` with bindings is rejected; `if mut ... is ...` unsupported.
- **No imports.** Only `@prelude` items are bare (`Vec`, `Option`, `Map`, `Set`, `Range`, `Ordering`, …); everything else is fully qualified (`std.Iter`, `std.text`, `sql.Query`). No `/* */` comments; one statement per line; no trailing semicolons.
- **Test titles are symbols.** `test "demo"` alongside `pub fn demo` fails `duplicate_definition`. Name tests descriptively with spaces.
- **No guaranteed tail-call elimination.** Recursive adapters/parsers in `next`/helpers can overflow the stack; use `loop`/`while` with `continue(...)`.
- **`std.Iter` loops:** `while it.next() is .Some(x)` works on a mutable local; a function taking `mut it: Countdown` needs `sum(mut local)` at the call site (a temporary fails `convention_mismatch`).
- **`pub`/`priv`:** bare top-level items are still public today; write `pub` on exports and `priv` on internals. `priv fn Type.method` is visible only in its own file — use free `priv fn` helpers for sibling files in the same package/namespace.
- **`dbg` in an external dependency is refused** (`dbg_in_external`), and `dbg` is stripped in release; do not ship `dbg` calls in `linq` source.

**Why it happens:**
Blood 0.0.23 is pre-alpha; the parser/checker intentionally enforce uniform forms (closures, ownership rows, no imports) and several features are partial.

**How to avoid:**
- Put the canonical syntax rules in `docs/style.md`/contributor guide and test every README snippet in a compile-checked example or test.
- Always parenthesize callback calls inside `if`/`while`/`for`/`match` headers in docs/examples.
- Prefer `Result`/`Option` + `?`/`??` and `try ... catch` over `match` on fallible expressions; never swallow errors; add explicit variants to catch arms.
- Use explicit type annotations/suffixes at inference boundaries (`0.0f64`, `let empty: Vec<i64> = []`, closure binder `{ x: u64 => ... }` only where inference is known to fail).
- Run `blood check` + `blood lint` on the whole package, and compile-check examples in CI.

**Warning signs:**
- `syntax_error` pointing at `{` after a closure in a header.
- `untyped_literal` / `type_argument` in generic wrappers or docs.
- `duplicate_definition` between a test title and a function.
- `linear_not_consumed`, `view_escapes`, `use_after_move` in chain bodies.

**Phase to address:** Phase 1 (style/lint baseline) and Phase 6 (docs/examples CI), with checks throughout.

---

### Pitfall 5: Numeric genericity, overflow traps, comparators, and empty-sequence semantics

**What goes wrong:**
C# `Sum`, `Average`, `Min`, `Max`, `Aggregate`, `OrderBy` assume overloaded arithmetic, exceptions, `null`, and `default(T)`. Blood has different primitives:

- **No numeric traits / operator overloading.** `+`, `-`, `*` are built-in only, not overloadable (`std.Ord`/`std.Eq` are the only operator traits). You cannot write one generic `sum<T: Num>(xs: Vec<T>)` using `+`; `std.num` has no `Add` trait. Options are per-type functions (`sum_u64`, `sum_i64`, `sum_f64`) or a `fold` with a callback, or a hand-written trait with `add` implemented per numeric type (but trait limits from Pitfall 1 apply).
- **Overflow traps are on in dev and release** and are uncatchable (`integer_overflow` trap, program exits 101); `@overflow(wrap)` is per-function and still traps `MIN / -1`. `checked_add`/`checked_sub`/`checked_mul` return `fails { std.Overflow }`; `wrapping_add` wraps deliberately. A `sum` implemented with `+` can therefore crash a server on overflow; choose `checked_add` + `fails { std.Overflow }` or `wrapping_add` and document it.
- **Conversions are unchecked.** `to_u64()` of `-4` yields `18446744073709551612`; narrow to destination bits; float→int saturates and `NaN` becomes `0`. Any signed input from SQL/user data must be validated/clamped (`std.num.max(n, 0).to_u64()`) before becoming a length/index. Blood has no `usize`; lengths/indices are `u64` (`len()` returns `u64`), while SQL/Blood signed values are `i64`.
- **Integer range edges.** `Range` is `u64` only; introspect `std.InclusiveRange` uses a `done` flag and `inclusive_bound` so `0..=u64.MAX` does not overflow. A naive inclusive range, `take`/`skip`, `enumerate` index, `chunks` math, or `page` calculation can trap on `+ 1`/`len - n`.
- **Empty and multi-element semantics need explicit choices.** C# `First`/`Single`/`Min`/`Max`/`Average` throw; `Sum` returns 0; `FirstOrDefault`/`SingleOrDefault` return `default(T)`. In Blood, the idiomatic surface is `Option<T>` (`first() -> Option<T>`, `last()`, `min()`, `max()`, `average()`, `single() -> Result/Option or fails`) or explicit `fails` for `single()` >1; `min`/`max` ties, NaN handling, and empty behavior must be documented. `std.num.min`/`max` skip NaN (return the other operand); `Ord` marks NaN `unordered`; sorting floats needs a defined total order.
- **Comparator contracts.** `Vec.sort_by` expects `(T, T) -> Ordering`; `@derive(Ord)` compares variants by tag then fields lexicographically; floats compare NaN as unordered. An inconsistent comparator (e.g. always `Less`, or comparing with `partial_cmp` semantics that break transitivity) violates the total-order contract and gives unspecified order. `sort_by` is stable and preserves equal-item order; `sort_unstable_by` is not; `sort_by_key` is stable and calls the key once per item. Verified docs: a failing comparator stops `sort_by` with `xs` untouched for `len <= std.u32.MAX`. For `then_by`, compose comparators so stability is preserved and document tie order.
- **NaN keyed equality.** Verified: `f64` satisfies `Eq + Hash` structurally, but `NaN != NaN`, so `Map<f64, _>` cannot find a NaN key after insert (`m.contains(nan)` is false) and repeated NaN inserts create new entries. `+0.0`/`-0.0` are equal and hash-compatible (verified). `distinct`, `group_by`, `join`, and `Set<f64>` therefore behave incoherently for NaN; document or reject NaN keys (`is_nan`).
- **Float sum/average.** Sequential left fold is order-dependent and loses precision; integer average can overflow unless computed carefully; `u64` sum can overflow far earlier than `f64`.

**Why it happens:**
Blood's safety model makes arithmetic traps and ownership explicit instead of exceptions/hidden checks; generics have no numeric trait hierarchy.

**How to avoid:**
- Decide overflow policy per operator and test it: `sum` → `fails { std.Overflow }` using `checked_add` (or `wrapping` documented); counts/lengths use checked `u64` math; `take`/`skip` saturate at `len`; inclusive ranges use `std.InclusiveRange`/`done` patterns.
- Provide explicit per-type numeric terminals or `fold` for custom accumulators; avoid pretending one generic `sum` works.
- Make empty/multi behavior explicit and tested: `first`/`last`/`min`/`max`/`average` return `Option` (with `*_or` convenience), `single` fails on >1 with a typed error, `sum` returns zero for empty.
- Document comparator contract (`Ord`/`Ordering`), stability, NaN, tie-breaking, and failure-atomicity; offer `then_by` in addition to reversed single-key sorts.
- Add tests for: empty, one, many, duplicates, ties, `u64.MAX`, `i64.MIN`, NaN, ±0, negative-to-unsigned conversions.

**Warning signs:**
- `integer_overflow` traps in fuzz/property tests; `overflow` tests missing.
- `type_mismatch`/`trait_impl: no impl of std.Clone` on generic operators; attempts to use `+` generically.
- `sort_by` comparator returning `Equal` for non-equal items or ignoring `unordered`.
- A `group_by`/`distinct` test with NaN keys.

**Phase to address:** Phase 2 (eager core semantics); Phase 5/6 for SQL-side numeric mapping and property tests.

---

### Pitfall 6: Four APIs drift into four different LINQ semantics

**What goes wrong:**
The milestone specifies four forms (eager/fluent, lazy `std.Iter`, method-chain DSL, SQL builder). Without a single semantics contract:

- **Eager vs lazy surprises.** Eager operators return snapshots (`Vec<T>`, cloned) and can be iterated repeatedly; lazy adapters are one-shot cursors and may clone per element. C# users expect `var q = xs.Where(...);` to re-run on every enumeration and to observe later variable mutations; Blood queries capture values immediately and `std.Iter` cannot re-run at all. Users may call `count()`, then `collect()` and silently get empty results, or assume `order_by` in a lazy chain is free (it must buffer).
- **C# method names mapped to snake_case hide semantic changes.** `First` → `first()` returning `Option<T>` (or failing?) vs `first_or`; `FirstOrDefault` has no generic `default(T)` without a `Default` bound; `Single` → multiple-row failure; `ToList` → `to_vec` (copies/clones) vs `into_vec`/`collect` (consumes); `Cast`/`OfType` have no runtime type tests without `dyn`/reflection (use enum variants + pattern matching); `AsEnumerable` is meaningless in Blood; `Aggregate` arg order `(acc, x)`; `OrderByDescending`/`ThenBy`; `MinBy`/`MaxBy` tie-breaking; .NET 9 `CountBy`/`AggregateBy`/`Index`.
- **Grouping/joining semantics.** In-memory `GroupBy` preserves first-seen key order and source order within groups; C# `Join` preserves outer order and inner match order and treats null keys as equal. SQL `GROUP BY`/`JOIN` have no implicit output order, group NULLs together, and `JOIN` never matches NULL = NULL. A `Map`-backed group_by preserves insertion order only until a `.remove()` (which swap-removes, verified `["a","b","c"]` minus `"a"` → `["c","b"]`); `OrderedMap`/`shift_remove` preserve order. Inner/left join with duplicate keys produces cartesian matches; join with `Option` keys requires deciding whether `None` joins.
- **Set operators.** `Distinct`/`Union`/`Intersect`/`Except` require `Eq + Hash`; result order and duplicate policy differ from SQL (`DISTINCT`/`UNION` sort/eliminate NULLs differently; SQL `UNION` deduplicates across NULLs). `Map`/`Set` are unseeded hashes (HashDoS risk for untrusted keys; `std.SecureMap` exists). `Set` preserves entry order; `Map` `remove` may reorder.
- **SQL vs in-memory divergence.** `Contains` vs SQL `LIKE` (case sensitivity, wildcard metacharacters), string comparison/collation, integer vs float division, `count(*)` (includes NULLs) vs `count(col)` (ignores NULLs), `average`/`sum` typing, null ordering (SQLite vs PostgreSQL), SQL `ORDER BY` instability vs C# stable `OrderBy`.
- **Deferred execution / repeated work.** C# queries re-execute database round-trips on every enumeration; Blood's method-chain wrapper may be value-based (safe to reuse if not consuming) or consuming (single use); document which. Avoid accidentally caching stale data or repeating side effects.

**Why it happens:**
Porting System.Linq appeal leads to copying names and doc phrases without matching execution, ordering, null, failure, or evaluation semantics; Blood's language differences remove features that make C# semantics possible.

**How to avoid:**
- Write one **semantics table** as a project artifact before coding: operator, eager result type, lazy availability, error mode, empty behavior, ordering guarantee, tie-breaking, null/Option behavior, clone/move behavior, C# mapping, SQL equivalent/compatibility note. Publish it in README and `docs/operators.md`.
- Use consistent vocabulary: `to_vec` = copy (borrow), `into_vec`/`collect` = consume; `first` returns `Option`, `first_or` takes fallback; `single` fails with a typed error; `order_by`/`then_by` stable; `group_by` returns `Vec<(K, Vec<T>)>` (ordered) or `Map` with order caveat; `join`/`left_join` documented ordering; `distinct` first-occurrence order.
- Give SQL builder its own dialect/semantics note and do not claim 1:1 equivalence for `group_by`/`join`/`contains`/`order_by`; link each operator to its SQL differences.
- Test cross-API conformance on shared small datasets (`where`, `select`, `order_by` with nulls/duplicates, empty, null).
- Prefer one core implementation per semantic operator (e.g. eager over slices built on shared helpers; DSL wrapper delegates to eager/lazy core) rather than four reimplementations.

**Warning signs:**
- Same operator name behaves differently in two APIs without a documented reason.
- Missing empty/duplicate/tie/null tests in any API.
- `group_by` tests that assert order after `.remove()`; `join` tests without null-key case; `order_by` pagination tests without tie-breaker.
- Docs say "deferred" or "lazy" without defining single-pass/buffering behavior.

**Phase to address:** Phase 2 (semantics contract), Phase 4 (DSL), Phase 5 (SQL), Phase 6 (docs tests).

---

### Pitfall 7: SQL builder mistakes — injection, identifiers, empty filters, NULL equality

**What goes wrong:**
Verified from `pkg/sql` source/docs and sqlite probes:

- **String-built SQL is an injection hole.** `sql.frag` and `sql.unsafe_raw` paste text without escaping/validation; user values or identifiers concatenated into SQL enable injection. Values must be bound parameters (`sql.bind`, interpolation holes in `sql"..."`, `sql.Val`), never interpolated into text. `sql.Query` construction is infallible and stores deferred errors; `build()`/execution surfaces them.
- **Identifiers cannot be parameters and need strict validation.** `sql.ident`/`validate_ident` accepts only `^[A-Za-z_][A-Za-z0-9_]*$`, length ≤128, rejecting dots, quotes, whitespace, semicolons, comment markers, NUL, and non-ASCII (`Error.Usage`). `sql.ident` quotes names (double quotes on SQLite/PostgreSQL; backticks on MySQL). Dotted names must use `Col.of(c, alias)` or table+column helpers (`Table.table()`, `Table.cols()`); `Col.new(table, name)` validates both. `sql.ident` is **dynamic-shape** and disables prepared-statement caching; `Col<T>`/`Table` helpers are static-shape (see Pitfall 11). Identifier validation failing deferred means `build()`/exec fails, not construction time.
- **Empty predicate lists silently vanish.** `sql.where_all([])`, `and_all([])`, `where_any([])`, `or_all([])` return an empty `Query`. Splicing `sql.where_all(optional_filters)` into `SELECT ...` yields no `WHERE` at all (verified: `empty_filter_sql()` produced `SELECT id FROM items ` with no `WHERE`). A required tenant filter accidentally built from optional inputs becomes a full-table query. `sql.opt(None, f)` is the explicit omission helper; `where_all`/`where_any` are for already-built predicate lists — linq's builder must distinguish required predicates and reject/require explicit opt-in when none are present.
- **`sql.eq(col, None)` is not `IS NULL`.** Passing `Option<T>.None` binds SQL `NULL`, producing `col = ?` with `NULL` (never true under SQL 3VL). Verified SQL: `"note" = ?` with `Val.Null`. Use `is_null`/`is_not_null`; typed equality helpers for `Option<T>` must translate `None` to `IS NULL` or refuse it. Similarly `ne(col, None)` / `ne` excludes NULL rows; `not_in_list` with a NULL element yields UNKNOWN (no rows). `in_list` on empty emits `1 = 0`, `not_in_list` empty emits `1 = 1` (verified source); `sql.list([])` is an error when built. `IN` with any NULL element follows 3VL.
- **`LIKE` patterns.** `sql.like(col, pat)` binds `pat` as a text parameter but does not escape `%`/`_`; user input containing wildcards changes semantics. SQLite `LIKE` is ASCII case-insensitive (verified: `"%a%"` matched `"Alpha"` and `"beta"`); PostgreSQL `LIKE` is case-sensitive (no portable `ILIKE`; `LOWER(col) LIKE LOWER(?)` hurts indexes). linq should provide documented `contains`/`starts_with`/`ends_with` helpers with wildcard escaping or require raw `like` with explicit escape semantics.
- **Unbounded DML.** `sql.Update.build` refuses an `UPDATE` with zero `WHERE` clauses unless `allow_unbounded()` is called (verified). A linq SQL DML builder should mirror this guard and name it explicitly (`allow_all`), and never let an empty filter list turn a write into a full-table update/delete.

**Why it happens:**
Builders make SQL assembly convenient; empty combinator results, deferred errors, NULL three-valued logic, and identifier quoting have non-obvious corner cases.

**How to avoid:**
- Build linq SQL strictly on `sql.QueryBuilder`/`Query`/`Col<T>`/`Table`/`clause` helpers (or `sql.Query` values) — never concatenate raw SQL strings in `linq`. Defer to `pkg/sql` for placeholder numbering, identifier quoting, lexical guards, deferred errors.
- Accept typed column handles in the public SQL API; if strings are accepted, route through `validate_ident`/`Col.new` and document enum allowlists for directions/null placement.
- Require predicate presence for `where` calls in the linq builder (or type states: query without where vs filtered); expose `allow_all()` only for explicit full-table operations; provide `opt`-style optional filters explicitly.
- Provide `is_null`/`is_not_null`, `eq_option`, `ne_or_null` helpers with clear names; document that `ne` and `not_in_list` are SQL 3VL-excluding-NULL, and that `in_list` with empty input is false/true as implemented.
- Escape LIKE wildcards in high-level helpers and document dialect case behavior; test both.
- Test malicious identifiers (`"x; DROP TABLE"`, dots, spaces, quotes, non-ASCII) and values (`'; --`, `%`, `_`, NUL) through the public builder.

**Warning signs:**
- `sql.unsafe_raw`/`frag` calls with non-literal strings or in the public API.
- SQL builder tests that string-interpolate values or columns.
- A query generated from zero optional filters that lacks `WHERE`.
- `= NULL` in generated SQL snapshots; `NOT IN` with NULL in parameter lists.

**Phase to address:** Phase 5 (SQL builder); design review before implementation.

---

### Pitfall 8: SQL dialect and null-ordering traps — SQLite vs PostgreSQL

**What goes wrong:**
`pkg/sql` supports both adapters; a builder that generates one SQL shape will silently diverge (verified/source-backed):

- **Placeholders:** SQLite `?`, PostgreSQL `$1, $2, …`. Splicing pre-rendered SQL strings breaks `$n` numbering; `QueryBuilder.push_query` rebases holes/placeholder indices when embedding fragments, and scans for delimiter/quote/comment hazards. `sql"..."` interpolation and `sql.bind` bind values correctly.
- **NULL sort order defaults differ.** SQLite sorts NULLs first for `ASC`, last for `DESC`; PostgreSQL defaults to NULLs last for `ASC`, first for `DESC` (standard SQL). `sql.order` emits explicit `NULLS FIRST`/`NULLS LAST`; `sql.asc`/`sql.desc` deliberately default to `NULLS LAST` for both directions (verified), which differs from C# `OrderBy` in-memory null-first ascending and from SQLite's native ascending. Explicit `NULLS FIRST/LAST` requires SQLite 3.30+ (bsqlite handles it — verified with an in-memory query) and is unsupported on MySQL. `Nulls` is part of the `DialectCaps` (`nulls_first_on_asc`).
- **`OFFSET` needs `LIMIT` on SQLite.** Bare `SELECT ... OFFSET 1` fails on SQLite (verified `is_err()`); `LIMIT -1 OFFSET 1` works. PostgreSQL accepts bare `OFFSET`. Standard `OFFSET n ROWS FETCH NEXT m ROWS ONLY` is not SQLite syntax. A linq `skip(5)`/`page()` builder must emit dialect-correct SQL (`LIMIT -1 OFFSET n` on SQLite when no limit; `LIMIT n OFFSET m` works on both) and test it against both generated SQL and SQLite execution.
- **`RETURNING`, `SET DEFAULT`, `ON CONFLICT`, arrays:** `DialectCaps` exposes `has_returning`, `has_set_default`, `has_any_array`, `has_on_conflict`, `dollar_params`, `quote_byte`, `max_bind_params`. SQLite supports `RETURNING` in current versions (verified) but not `SET DEFAULT`; PostgreSQL supports arrays/ANY; MySQL renders backticks and lacks `RETURNING`. `Update.build` fails when `RETURNING` or `SET DEFAULT` is requested for a dialect lacking the capability, and SQLite refuses two `SET` columns differing only by ASCII case (source docs). linq must check caps or delegate.
- **Identifier case/quoting:** `sql.ident` always quotes; PostgreSQL folds unquoted DDL identifiers to lowercase, so `"Users"` does not match a table created as `CREATE TABLE Users` (stored `users`) — mixed-case identifiers must be quoted consistently in DDL and builder. SQLite is case-insensitive for identifiers. `@derive(sql.Table)`'s `create_table_sql(dialect)` and builder column helpers should use consistent quoting.
- **Parameter/type strictness and boolean encoding:** SQLite is dynamically typed and stores `bool` as `1`/`0`; PostgreSQL is strict about parameter/column types. `u64 > i64::MAX` fails `Error.Usage` at build (`ToVal for u64`); decode rejects negatives for unsigned. `sql.Val.Bool` reads as bool from Int 0/1 on SQLite (`Val.as_bool` accepts 0/1).
- **LIKE/collation:** SQLite `LIKE` case-insensitive ASCII; PostgreSQL `LIKE` case-sensitive, `ILIKE` PG-only; collations differ; `=` string comparison is binary/collation-sensitive.
- **No ORDER BY ⇒ no order:** SQL result order is undefined without `ORDER BY`; pagination without a deterministic total order (append primary key tie-breaker) can repeat/skip rows. C# `OrderBy` is stable; SQL is not stable without tie-breaker.
- **NULL/3VL vs in-memory:** SQL `JOIN` on NULL keys never matches; in-memory `Option`/null join may match `None` (C# LINQ to Objects matches null keys). SQL `GROUP BY` groups all NULLs; in-memory `Map<Option<K>, _>` separates `None` naturally (it's one key) but NaN keys fail. SQL `SELECT DISTINCT` treats NULLs as equal; in-memory `Set<Option<K>>` treats `None` equal, `NaN` not equal. SQL `COUNT(*)` counts NULL rows; `COUNT(col)` does not; `SUM` ignores NULL; `AVG` ignores NULL; empty `SUM` is NULL in SQL, 0 in C# LINQ; empty `AVG` NULL vs exception.
- **SQLite `Memory`/`Open` layers:** `Memory` requires `std.sys.Clock` (provide `Clock.Fixed` in tests); `Open` requires `Clock` + `Fs`, enables WAL/foreign_keys, and can lose last commits on power loss unless `synchronous = FULL`; `trusted: true` is opt-in for vetted local files; `Memory`/`Open` shard/group with fixed hash keys (crafted data can slow queries — README limit).

**Why it happens:**
SQL dialects agree on surface syntax but differ in defaults and capabilities; LINQ-to-Objects semantics are not SQL semantics.

**How to avoid:**
- Always render for an explicit `sql.Dialect` via `sql.Query.build(dialect)`; expose `build(dialect)` on linq SQL queries for golden tests; execute with `Db.dialect()`.
- Use `sql.QueryBuilder.push_query` (or `sql.Query` composition) for fragments instead of concatenating strings; never hand-roll placeholder numbering.
- Make null placement explicit in every `ORDER BY` generated by linq (or delegate to `sql.order` with a documented default aligned to in-memory `Option` ordering: `None` first ASC / last DESC per C# default, versus `sql.asc`'s NULLS LAST; pick one and document differences from `sql.asc`/`desc`).
- Emit `LIMIT -1 OFFSET n` on SQLite when skipping without a limit; test `limit`/`offset`/`skip`/`take` in both generated SQL and SQLite execution.
- Add a deterministic tie-breaker (primary key) for paginated ordering; document that `order_by` without unique keys is nondeterministic in SQL.
- Check `sql.Dialect.caps()` before emitting dialect-specific clauses; fail early with a clear error for unsupported combinations.
- Write a dialect difference table in docs and golden tests for both SQLite and PostgreSQL strings/params (tests don't need a PG server), plus SQLite `Memory` integration tests (provide `std.sys.Clock.Fixed, sql.sqlite.Memory`). Do not make PostgreSQL a CI requirement; `sql.pg` uses unaudited TLS/crypto and needs network capabilities.

**Warning signs:**
- Generated SQL tests only assert one dialect or normalize `$1` to `?` manually.
- `OFFSET` without `LIMIT` in generated SQL; missing `NULLS` clause.
- `box`/`json`/arrays tests expecting SQLite behavior; boolean handled as `true`/`false` literal.
- A query test against a PostgreSQL server in the default unit suite.

**Phase to address:** Phase 5 (SQL builder), with tests in Phase 6.

---

### Pitfall 9: SQL type mapping and row decoding surprises

**What goes wrong:**
Verified against `pkg/sql` and SQLite `Memory`:

- `sql.Val` has only `Null`, `Bool`, `Int(i64)`, `Real(f64)`, `Text(str)`, `Bytes(Vec<u8>)`, `Ext`.
- **`u64` values above `i64::MAX` fail at build** with `Error.Usage` (`ToVal for u64` checks `I64_MAX`); reading a negative integer into `u64` fails `Error.Decode`. `i8`–`i32`/`u8`–`u32` are range-checked on decode (`int_in_range`), rejecting out-of-range DB values.
- **`f64` decoding only accepts `Val.Real`.** Verified in SQLite: `SELECT 1` into `f64` fails `Decode`; `SELECT 1.5` into `i64` fails; `SELECT 1` into `str` fails; `SELECT 1` into `bool` succeeds; `SELECT 42` into `u64` succeeds. `f32` encodes to `f64` and decodes with `to_f32` (truncation/precision).
- **Decode errors for row shape:** `query_one`/`returning_one` fail `Error.NotFound` for zero rows and `Error.Decode` for more than one; `query_opt` returns `None` for zero and `Decode` for >1; `scalar` requires exactly one row and exactly one column. `@derive(sql.Row)` matches columns by name; missing translations fail `Decode`; extra columns are ignored; **duplicate column names in the result fail `Decode`** (verified `SELECT 1 AS id, 2 AS id`), and `SELECT *` joins commonly produce duplicate `id` names — use explicit column lists/aliases (`Table.cols_as`, `Col.of`) or rename. `Option<T>` decodes SQL `NULL`, not a missing column (missing column still `Decode`).
- **Table derives:** `@derive(sql.Table)` requires `@sql.Table(name: ...)` and a primary key (`id` or `@sql.Table(pk: true)`), adds `Row`, and generates `create_table_sql(dialect)`. Renaming columns requires `@sql.Row(column: ...)`/`@sql.Table(column: ...)`. Schema changes and `sql.migrate` are forward-only; changing an applied migration fails `MigrationMismatch` via checksum.
- **Other mapping edges:** `bool` in SQLite is integer 0/1; `str` is UTF-8 and non-UTF-8 text fails `Decode`; `Vec<u8>` is BLOB (not `str`); PG dates/UUID/JSONB/arrays exist via `pg.*` constants/types and `sql.Val.Ext`, not all as first-class `ToVal`/`FromVal`; PG `numeric`/`decimal` is not a native Blood type (`pkg/decimal` may be needed); timezones/timestamps are strings/i64 by convention.
- **`in_list`/`in` typing:** `Vec<u8>` passed to `eq` is a single BLOB parameter, while `in_list` takes `[T]` explicitly to avoid that confusion; a `[u8]` list means a list of integers, not bytes.

**Why it happens:**
A single typed `Val` enum maps to both SQLite's dynamic type system and PostgreSQL's strict server types; decoding checks Blood's narrower numeric/UTF-8 invariants at the boundary.

**How to avoid:**
- Publish a type-mapping table (Blood type ↔ SQL storage ↔ encode/decode failure modes) and test each type roundtrip against SQLite `Memory`.
- Choose `i64` for SQL IDs/counters (or validate `u64 <= i64::MAX`); keep lengths/counts `u64` in memory and convert with checked narrowing before binding.
- Always select explicit, uniquely named columns (aliases for joins); avoid `SELECT *` with derived rows; test duplicate/missing column errors.
- Document that `Option<T>` means nullable column, not optional column; missing columns are schema drift and fail `Decode`.
- Treat `sql.Val` as the boundary type; add `linq` helpers for conversions where needed rather than hidden casts.

**Warning signs:**
- Passing `u64` directly to SQL parameters without a range check.
- `SELECT *` in builder tests; joins without aliases.
- A test reading SQL `INTEGER` into `f64` succeeds only on one backend.
- `Decode` failures in integration tests from renamed columns or missing `Option`.

**Phase to address:** Phase 5 (SQL builder/row helpers) and Phase 6 (roundtrip tests).

---

### Pitfall 10: Capability manifests, dependency grants, external-dependency bans, and pre-alpha toolchain churn

**What goes wrong:**
Verified from `blood guide packages`, `blood pkg add` output, and a caps probe:

- **Dependencies bring capability requirements consumers must approve.** `blood pkg add sql` printed `Dep { name: "sql", caps: [.Clock] }`; `sql.sqlite` needs `caps: [.Clock, .Fs, .Stdio]` plus `Grant { via: ["sql.sqlite", "bsqlite"], caps: [.Clock, .Fs, .Stdio] }`; `pg` needs `[.Clock, .Fs, .Net, .Random]` plus grants for `tls` (`.Fs`) and `tls.io` (`.Fs, .Net`). `blood pkg add` changes nothing until the printed lines are pasted and `blood pkg lock` is run.
- **A package's own `caps` ceiling must cover what it grants.** With `caps: []`, adding `sql` (which requires `.Clock`) fails: `cannot grant 'sql' capability .Clock: exceeds own caps ceiling`. So a library depending on `sql` must declare a ceiling including `.Clock`, and consumers adding `linq` will face `Dep caps`/`Grant` lines too.
- **`pkg/sql` ships adapters separately**, but `linq`'s requirement includes sqlite + pg. Depending on `sql.pg`/`pg` in the library drags network/TLS capabilities, grants, and the "cryptography/TLS is early pre-alpha and unaudited, not for production" caveat into every consumer, even one using only in-memory linq or SQLite.
- **Programs in a library package are fetched with it.** `blood guide packages`: a `main` in the library's package must be granted access wherever fetched, and one providing a host layer is refused; examples belong in a workspace member of their own. Benchmarks/SQL demo binaries placed in the package can break consumers.
- **`dbg` in external dependencies fails** (`dbg_in_external`); `dbg` is stripped in release (`warning[dbg_in_release]`). Logging should use `std.Log` (`needs { std.Log }`) only where appropriate, not `dbg`.
- **No central registry.** Publishing = push to Git and tag (`v0.1.0`); consumers `blood pkg add github:owner/linq-blood-lang@v0.1.0` (plus `--path` for subfolders). `package.blood` needs valid `name`, `version`; tag matching compiler version tags; `blood pkg lock`. HOL / awesome-blood entries must be updated when actually consumable.
- **Pre-alpha API churn.** Blood 0.0.23 has no backward-compat before 1.0; syntax/API changes happen between 0.0.x (e.g. `let mut` removed, brace closures in v0.0.17, `region`→`provide`, retired `.copy()`). Pin `toolchain: "0.0.23"` in `package.blood`/`workspace.blood`; monitor `blood update --check`; test against the next release before bumping; avoid `sql.internal.*` helpers and unstable `std` internals.
- **Platform/build requirements:** Clang 16+ (`$BLOOD_CC`), macOS 15+ arm64, Linux x86-64-v3 (AVX2) or Linux arm64 (Armv8.2 dot-product; `BLOOD_CPU=generic`), Windows experimental; toolchain downloads need network/approval (CI: `BLOOD_TOOLCHAIN`/`BLOOD_TOOLCHAIN_AUTO=1`). Compiler pin auto-switching can prompt or fail in non-TTY/agents.
- **`blood test` exits 2 on zero matches**; test files are sibling `*_tests.blood`; `blood test` default is `--dev` (-O0) while release builds keep overflow checks; `--frozen` needs an accepted head.

**Why it happens:**
Blood's capability model is explicit in manifests; packages are distributed by Git/source; the toolchain and standard library evolve quickly pre-1.0.

**How to avoid:**
- Split packaging: keep the core (`linq` eager/lazy/DSL) **dependency-free**; put SQL support in a separate package or make only `sql` (interface, caps `.Clock`) a dependency, with `sql.sqlite`/`sql.pg` as optional adapters documented (or separate `linq.sql.sqlite`/`linq.sql.pg` packages). At minimum, do not make `pg` a transitive dependency of the core.
- Put examples/demo binaries in a separate workspace member (e.g. `examples/`) so the library package has no `main` and consumers can fetch it cleanly.
- Document the exact `Dep`/`Grant` manifest lines for every consumer configuration (SQLite, PostgreSQL, core-only) in README; test adding the tagged package from a fresh consumer project and running `blood check`.
- Never call `dbg` in library code or reachable helpers; use `std.Log` with explicit `needs` only if logging is a feature, or return diagnostics.
- Pin `toolchain: "0.0.23"`; keep CI matrix with Clang and a smoke test on next toolchain; avoid unstable/internal APIs; track `blood update --check` and `blood-compat`-style checks.
- Include MIT license, README, version, changelog, `sql` adapter notes, and known differences/limitations; update awesome-blood status when tags are available and HOL entry when scanned.

**Warning signs:**
- `blood pkg add linq` in a consumer asks for `.Net`/`.Fs`/TLS grants for a core-only use.
- `cannot grant ... exceeds own caps ceiling` when adding deps.
- `dbg_in_external` errors in downstream projects.
- `package.blood` has `main`/example files in root; `blood pkg add github:...@tag` fails on fresh project.
- Toolchain pin missing; `old_syntax`/`syntax_error` after a compiler update.

**Phase to address:** Phase 1 (manifest/caps/toolchain), Phase 5 (SQL dependency boundary), Phase 6 (publish/consumer verification).

---

## Moderate Pitfalls

### Pitfall 11: Prepared-statement caching and SQL-building performance

**What goes wrong:** `sql.ident`, `sql.list`, `sql.in_list`, `unsafe_raw`, and anything splicing them mark a `Query` **dynamic-shape**; under `PrepareMode.Auto` these resolve `stmt_id = 0` and skip prepared-statement caching (verified source). A builder that renders every table/column through `sql.ident` makes even static queries uncached. `sql.Col<T>` and `@derive(sql.Table)` helpers use static-shape identifiers (`builder_push_static_ident`) and stay cacheable. `in_list` is dynamic-shape on purpose (variable length); `PrepareMode.Always` forces caching but can churn caches for many distinct list lengths. `sql.pg.Pool` defaults to `StmtCache.Lru { cap: 64 }`; PgBouncer transaction-pooling needs `StmtCache.Off`. `IN` lists exceeding `DialectCaps.max_bind_params` (SQLite 32,766; PostgreSQL 65,535) fail `Error.Usage`; chunk with `load_many_chunked`/`insert_many_chunked`. SQL string building via repeated `str` concatenation is O(n²) (no `+` on `str`; use `std.bytes.Bytes`/`QueryBuilder`, which pre-sizes).

**How to avoid:** Prefer typed `Col<T>`/Table metadata (static shape) in the linq SQL builder; use `sql.ident` only for genuinely dynamic/admin identifiers and document cache loss; expose `with_prepare(PrepareMode)`; chunk large `IN` lists and document max params; use `Query.build` golden tests to assert shapes; avoid building SQL per row in loops (N+1) and use `sql.batch()`/`load_many` where possible. In tests, check `Query.prepare_mode`/static shape and parameter count limits. **Phase:** Phase 5/6.

### Pitfall 12: Hidden clone defaults and view lifetimes

**What goes wrong:** Several `std` methods default to cloning and will surprise a LINQ library built on them: `Vec.get(i)` clones and fails `NotFound` (use `get_view`/`get_cloned`/`v[i]`); `Vec.find` clones first match (`find_index` borrows); `Vec.filter` clones every kept item (use `retain` in place); `Vec.slice` allocates (view slices with `view_of()[a..b]`); `Map.get`/`lookup`/`keys`/`values`/`entries`, `OrderedMap.get`/`*_at`, `Set.items` clone; `std.json.Value.get` clones whole subtrees; `to_str()` already returns owned, so `.clone()` is redundant. Conversely, indexing a `view [T]` or `for x in xs` gives borrows, and `.clone()` on a `view` copies the view handle (not the referent). Returning a view requires `-> view T from { xs }` or `-> view T from { <param> }`; `view str` slice bindings need `let tail: view str = s[a..b]` to stay zero-copy; temporary `xs.view_of()` bindings must keep the owner alive (bind the `Vec` to a `let` first).

**How to avoid:** Follow the std clone ladder (`view`/`get_view`/`items_view` → `move` → `.to_owned()`/`.to_vec()`/`.clone()`); choose per operator whether to expose borrowing views (`first_view`/`get_view`) or owned clones (`first`/`to_vec`); document clone cost; avoid binding views to temporaries; measure with `heap_allocs()`/`buffer_copies()` deltas. **Phase:** Phase 2/3 and benchmarks.

### Pitfall 13: `str` semantics are byte/UTF-8 based, not C# UTF-16

**What goes wrong:** `str.len()` counts bytes, not chars/UTF-16 code units; `s[i]`/`s[a..b]` indexes bytes and traps `utf8_boundary` when splitting a scalar (`is_char_boundary`/`floor_char_boundary` exist); `.chars()` yields `std.text.Char` (a refined `u32` scalar, not `u8`) and `CharIndices` yields `(u64, Char)`; `s.split(sep)`/`.lines()` allocate `Vec<str>` while `std.text.split_views` returns `Vec<view str>`; `.trim()` returns an owned copy; there is no `+` on `str` and no `String`/`Substring` (use `std.bytes.Bytes` for building, `to_str()` for UTF-8 validation); string interpolation `"$name"`/`"${expr}"` semantics (`$$`, keywords need `${r#if}`) differ; non-UTF-8 bytes require `std.text.from_utf8_lossy`.

**How to avoid:** Define what `str` LINQ sources iterate: chars (`std.text.Chars`) vs lines (`lines()` allocates) vs byte slices; document byte-vs-char length differences; never slice without boundary checks; prefer `split_views`/views when zero-copy matters and `Bytes` for output building; test multi-byte UTF-8 inputs (emoji, combining marks, invalid bytes at SQL boundary). **Phase:** Phase 2 (str source) and docs.

### Pitfall 14: Map/Set ordering, equality/hash keys, and adversarial inputs

**What goes wrong:** `Map` preserves insertion order until any `.remove(K)`, which swaps the last entry into the hole (verified: `["a","b","c"]` after remove `"a"` iterates `["c","b"]`); use `.shift_remove` or `std.OrderedMap` for order-preserving removal, and never document `Map` as stable after arbitrary removals. `Set` preserves entry order (`items_view` verified); `Set.remove` vs `shift_remove` likewise. `Map`/`Set` are unseeded (deterministic FNV hash; HashDoS: adversarial keys degrade lookups to O(n)); `std.SecureMap`/`SipHash`/`sql.load_many_with_key` are the mitigation for untrusted keys. `K: Eq + Hash` is required; structs need `@derive(Eq)`/`@derive(Hash)` for equality/hash; `f64` keys compile but NaN lookup fails (verified) while ±0 are equal; `Hash` for `str` is FNV-1a. `Map.insert` moves key/value; `Map.update_or_insert`/`ensure` avoid double lookup; `Map.sort` doesn't exist (collect `Vec` pairs and sort).

**How to avoid:** For `group_by`, build groups by insertion (first-seen key order) and return either a `Vec<(K, Vec<T>)>` or document the Map removal caveat; use `shift_remove`/`OrderedMap` when order matters; document deterministic-but-unseeded hashing and provide secure hashing option for untrusted input; reject/document NaN keys; test order preservation after insert/update/remove. **Phase:** Phase 2/4.

### Pitfall 15: Lint, visibility, naming, and test-harness friction

**What goes wrong:** `blood lint` flags `unused_closure_param` (use `_`/`_v`), `assertless_test`, `SilentCatch`/`EmptyCatchSwallow`, `unwired_export` in binaries (pub fns reachable only by tests), `reserved_copy` (defining `.copy()`), `dbg_in_release`; `--dead` reports dead-only-tests definitions; assertion helper names should start with `assert`/`expect`/`check`/`verify` for cross-file `assertless_test` recognition. Naming: `snake_case`; UpperCamel types/variants; `Owner.Companion` helpers; `Error`/`Options`/`Config` (not `Err`/`Opts`/`Cfg`); `as_*` borrows/reads, `to_*` owns, `into_*` consumes, `from_*` constructs; `with_*`; builders end with `finish`; no stutter (`linq.where` not `linq.linq_where`); `try_*` reserved for non-blocking; `get_view`/`get_cloned` pattern. Test titles become symbols (collide with functions); zero-match `blood test` exits 2; `priv fn Type.method` only visible in its file; duplicate `p.helper` across files is `duplicate_definition`; `pub` exports vs `priv` internals (bare will become package-private); `blood-lint.json {"lexicon": true}` opt-in.

**How to avoid:** Reserve `linq.Error` for library failures, map std errors where possible, write doc comments `///` on every public item, run `blood check && blood lint` (and `--dead` review) in CI, keep test titles descriptive and unique, name operator methods by the semantics table, and add a C# name mapping table in docs rather than C# aliases. **Phase:** Phase 1/6.

### Pitfall 16: Benchmarks and zero-allocation claims that measure nothing

**What goes wrong:** `blood bench` only runs public `bench_*` functions with signature `fn bench_x(mut b: std.perf.Bencher) -> u64` and no `needs`, `fails`, `requires`, or type parameters (`unsupported_service_needs` exits 1). Therefore SQL execution and anything needing `Db`/clock/files cannot be benchmarked directly — only pure query building/lazy/eager data pipelines can. `std.perf.heap_allocs()`/`heap_bytes()`/`buffer_copies()` are monotonic cumulative counters; comparing totals instead of deltas, or not warming up, gives false numbers. `@budget(max_heap_allocs: 0)` is a runtime check and stops inlining — put it on a private test wrapper, not a hot cross-unit leaf; cross-unit helpers may charge heap even if allocation-free in a leaf. Microbenchmarks can be optimized away unless the result is kept (`black_box`). Release builds keep overflow checks, so rivals must be compiled with overflow checks for fair comparisons; default CPU target is `x86-64-v3`; heterogeneous CI timing is noisy (`--samples`, `--compare`, `--hw`). `blood bench` runs all public benchmark symbols; they are exported API.

**How to avoid:** Write benchmarks that consume/black-box results and vary sizes; measure allocation deltas after warmup with `heap_allocs()`/`buffer_copies()`; prove zero-allocation claims with `@budget` test wrappers at a fixed input size; benchmark lazy vs eager pipelines with realistic sizes (including empty/small/large); document hardware, CPU target, compiler flags, and overflow-check parity; use `--save`/`--compare` and interleaved runs; use `blood profile ENTRY --alloc` on a separate example for SQL end-to-end; put SQL query-building benchmarks in a pure package, not requiring `Db`. **Phase:** Phase 6.

## Minor Pitfalls

- `is` binds tighter than `??`; `a ?? b ?? c` is right-associative; `??` fallback is short-circuited (verified: a side-effect helper was not called when the value was `Some`).
- No `/* */` block comments; `///` docs only; one statement per line; `;` is optional in the grammar, while the style skill says no trailing `;` — omit it.
- `if x is .Some(v) && cond` requires `is` on the left; negated `||` bindings rejected; `if mut ... is ...` unsupported.
- `Vec.remove(0)` is O(n); use cursor/`VecDeque.pop_front`/`reverse`+`pop`; `Vec.pop` returns `T fails NotFound`, not `Option`.
- `str.clear()` taints `Pure` tests to `HostEffectful` (cache loss); prefer a fresh local `let s = ""` or `Bytes.clear()`.
- `blood test` default `--dev` (-O0) vs release; optimize-sensitive behavior should be tested with `--release` too; test verdict cache can mask reruns (`BLOOD_NO_VERDICT_CACHE=1`).
- `std.Iter` on `Map`/`Set` doesn't exist (`for x in m` rejected); use `for_each`/`items_view`/`into_entries`.
- `Option<linear T>` / linear collections: default `<T>` excludes linear arguments (`type_argument`); decide scope explicitly.
- `range` is `u64`; `for 0..n` / `..=n` need parenthesized closures in headers; `InclusiveRange` safe at `u64::MAX`.
- `sql.Query` derived `Eq`/`Show` includes private fields (guard markers, prepare mode, static shape); assert on `build()` output, not `Query ==`.
- `sql.Query.build` errors include `Error.Syntax { at }` (0-based byte offset) for unclosed literals/comments; test messages/offsets if exposing raw fragments.
- `blood pkg add` does not modify manifests when authority approval is needed; CI must commit `package.lock` and verify `blood check --frozen` after an accepted head.

## Technical Debt Patterns

| Shortcut | Immediate Benefit | Long-term Cost | When Acceptable |
|----------|-------------------|----------------|-----------------|
| Extension trait on `Vec`/`Option` named like std inherent methods | Looks like C# extension methods; no wrapper type | Silent shadowing: `filter`/`count`/`find` call `std` (clone semantics), generic `select` impossible; API rewrite later | Never for public API; only throwaway prototypes |
| Store `fn(T) -> U` instead of `fn(move T) -> U` in lazy adapters | Matches ordinary function signatures | `view_escapes` in `next`; callers forced to write `move`-parameter functions; can't yield owned values | Only for predicates `fn(T) -> bool` that are read-borrow and never return views |
| Implement lazy operators over `view [T]` by cloning each element | Zero source ownership | Per-item clones, breaks zero-allocation claims; generic `view [T]` clone yields views (doesn't even compile) | Only small inputs or documented copy-on-iterate variant |
| `sum`/`avg` with `+` under default overflow checks | Simplest code | Uncatchable `integer_overflow` trap on release servers; API cannot report overflow | Never for public aggregate APIs; use checked_* + fails or wrapping documented |
| Return `Map<K, Vec<T>>` from `group_by` while promising order after mutations | Uses std Map directly | `remove` reorders; users see nondeterministic output; tests flaky | Acceptable if docs restrict no mutations or return ordered Vec pairs |
| Build SQL with string concatenation / `unsafe_raw` | Fast to write, no pkg/sql dependency | SQL injection, dialect differences, cache loss, escaping bugs | Never for user input or identifiers; raw only for static enum keywords |
| Depend on `sql.pg`/`sql.sqlite` from the core library | One package does everything | Consumers inherit net/TLS/Fs/Clock grants, unaudited TLS warning, manifest friction | Only behind an explicit optional adapter package/feature, not core |
| Put examples/bench binaries in the library package | Single folder | Consumer fetch requires grants or refuses host layers; API surface noise | Never; use a workspace `examples` member |
| Use `sql.ident` for all columns | Avoids Col metadata | Every query becomes dynamic-shape/uncached; prepared statement cache defeated | Only for genuinely dynamic identifiers; prefer `Col<T>`/Table |
| `@budget(max_heap_allocs: 0)` on shared hot helper | Instant zero-alloc proof | Disables inlining, cross-unit calls charge heap; false failures/perf changes | Only on private test wrappers |
| Pin no `toolchain` and chase latest | No upgrade friction | Pre-alpha renames break builds for users silently; breakage discovered late | Never for a published package; pin and test upgrades explicitly |
| Keep `dbg` in library helpers | Easy debugging | `dbg_in_external` fails downstream builds; release strips output | Never ship; remove before publish |

## Integration Gotchas

| Integration | Common Mistake | Correct Approach |
|-------------|----------------|------------------|
| `pkg/sql` `Query`/`QueryBuilder` | Concatenating `?` SQL fragments and passing to pg | Compose with `push_query` or `sql"..."`; test both dialect builds |
| `pkg/sql` `Col<T>`/`Table` | Passing bare `str` column names (not `Column`) or dotted names to `sql.ident` | Use `Col<T>`/`Table` metadata or `Col.of`; `ident` rejects dots/spaces/quotes |
| `sql.eq` + `Option` | Expecting `None` to mean `IS NULL` | Use `sql.is_null`/`is_not_null` or a linq `eq_option` helper; `eq(..., None)` binds NULL and is never true |
| `sql.where_all`/`and_all` | Passing an empty list of filters | Empty query splices as no `WHERE`; ensure required predicates and validate before executing |
| `sql.sqlite.Memory` | Forgetting `std.sys.Clock` layer | `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }` in tests; `Open` also needs `Fs` |
| `sql.sqlite.Open` | Assuming commits survive power loss, or `trusted: true` on untrusted files | Document `synchronous = FULL`, WAL/readers; never set `trusted` for user-supplied DBs; use `Memory`/`TempDir` in tests |
| `sql.pg`/`pg` | Making PostgreSQL a default test requirement or core dependency | Golden SQL + optional integration; `pg` pulls TLS (unaudited), Net/Dns/Poll/Clock/Random/TlsRoots capabilities |
| `sql.Recorder` / `RecorderCtrl` | Hitting real DB to assert calls | `provide { sql.Recorder(dialect) }`, `RecorderCtrl.push_*` and `calls()` for unit tests |
| `std.Iter` + `Vec.extend` | Calling `next` on a moved/consumed iterator twice | Take `move it`, collect once; use `VecDeque`/reverse+pop for owned consumption |
| `std.Vec.sort_by` | Comparator that fails after partial ordering or violates total order | Stable `sort_by`, failure leaves input untouched (≤u32::MAX) per docs; validate comparator contract, test ties/NaN |
| `std.sys.Clock`/`Log` in external deps | Calling `dbg` or requiring host services in library code | Return values/errors; use `std.Log` only via explicit `needs`, document capabilities |
| Git package fetch | Putting `main` examples in library root or forgetting tag/version | Library package only; workspace member for examples; push `vX.Y.Z` tag; test `blood pkg add github:...@tag` in clean project |

## Performance Traps

| Trap | Symptoms | Prevention | When It Breaks |
|------|----------|------------|----------------|
| Per-element clones in eager/lazy chains | `heap_allocs()` grows with input; benchmark slower than plain `for` | Borrow views/`get_view`, use `retain`/`VecDeque.pop_front`/`reverse`+`pop`, consuming chain, document clone terminals | Any non-trivial collection (>hundreds) |
| Dynamic-shape SQL from `sql.ident`/`list`/`unsafe_raw` | Prepared-statement cache miss (`stmt_id=0`), repeated parse/plan | `Col<T>`/`Table` static shape; `PrepareMode.Always` only for bounded shapes; check `static_shape` | Repeated queries on SQLite/PG |
| Unbounded `IN` lists | `Error.Usage` at max binds; huge SQL text; cache churn | Chunk at `DialectCaps.max_bind_params`; `PrepareMode.Never` for highly variable lists; `load_many_chunked` | ~100s–32k values depending on backend |
| N+1 SQL queries / per-row `Query.build` | `QueryBudget` alarms, slow requests | `sql.batch()`, `load_many`, fragment reuse; build once, bind many; transaction where atomicity needed | When row count grows |
| `OFFSET` pagination with no ORDER BY/tie-breaker | Duplicated/skipped rows; slow deep offsets | Deterministic `ORDER BY ... , pk`; keyset pagination for deep pages | Large tables / concurrent writes |
| `Vec.remove(0)` FIFO loops | O(n²) shifts | `VecDeque.pop_front`, cursor, or `reverse`+`pop` | >10k elements |
| Map/Set under adversarial keys | O(n) lookups; CPU spike on crafted input | `std.SecureMap`/SipHash for untrusted keys; cap group cardinality | Attacker-controlled keys |
| `str` concatenation building SQL/output | O(n²) copies/allocations | `std.bytes.Bytes`/`QueryBuilder`/`Sql.Query` pre-sizing; `push_str` | Large queries/results |
| Naive sort allocations | >256 items allocates index planes; fallible comparator | Use `sort_by`/`sort_by_key` once, not repeated sorts; cache keys; `sort_unstable` only when ties irrelevant | >256 items |
| Benchmarking debug allocations / cumulative counters | Flaky or misleading numbers | Delta `heap_allocs()` after warmup; `BLOOD_NO_VERDICT_CACHE=1`; release vs dev; `--compare`; `black_box` | Any benchmark claim |
| `@budget` on hot shared leaf | Inlining disabled; cross-unit heap charges; false failures | Put on private test wrappers; keep hot path inline-friendly | Hot loops / cross-package calls |

## Security Mistakes

| Mistake | Risk | Prevention |
|---------|------|------------|
| Concatenating values/identifiers into SQL text (including `sql.frag`/`unsafe_raw`) | SQL injection, data loss | Bind values via `sql.Val`/`sql.bind`; validate identifiers with `validate_ident`/`Col`; raw only for static allowlisted keywords |
| Dynamic `ORDER BY`/table/column names from request | Injection / information disclosure | Typed column handles + enum directions; allowlist runtime identifiers; never accept arbitrary strings |
| Empty `WHERE` from optional filter list | Full-table read/write leak | Require predicate presence; explicit `allow_all`; mirror `sql.Update` unbounded guard |
| Empty/NULL `IN` and `NOT IN` with NULL | Wrong rows returned; logic bugs | Use library `in_list`/`not_in_list` semantics; document 3VL; filter NULLs or use `IS NULL` |
| LIKE wildcard input not escaped | Pattern injection (matches more than intended) | Escape `%`/`_` in contains/starts/ends helpers; explicit `like` for raw patterns; document case behavior |
| Unseeded `Map`/`Set` with untrusted keys | HashDoS / algorithmic complexity | `std.SecureMap`/`SipHash` for untrusted grouping/distinct keys; cap input sizes |
| `sql.sqlite.Open(trusted: true)` on untrusted files | Bypasses admission checks / unsafe fast paths | Only opt-in for caller-vouched local DBs; default false |
| `sql.pg`/TLS in production without warning | Unaudited crypto/TLS (explicit warning in docs) | Document early pre-alpha/unaudited; keep optional; don't bundle in core |
| Logging secrets/queries with values (`dbg`, `SlowLog`, `std.Log`) | Credential/PII leak | Never `dbg` in library; redact parameters in logs; use `std.Log` explicitly |
| Making `linq` depend on host capabilities unnecessarily | Consumer grants overbroad `.Net`/`.Fs`/`.Clock` | Core dependency-free; SQL interface-only dep; separate adapter packages; minimal caps ceiling |

## UX Pitfalls

| Pitfall | User Impact | Better Approach |
|---------|-------------|-----------------|
| Extension methods named `filter`/`find`/`count`/`map` | Unexpected std semantics, clones, compile errors, confusion | Wrapper type + free functions; avoid colliding names; document why |
| Fluent chain silently consumes source | `use_after_move` errors or surprising source invalidation | Explicit `from(xs)` consuming contract + `from_ref`/`clone` alternative; docs and compiler errors show move site |
| Chain stops returning wrapper after `select` | Can't chain `.where(...).select(...).take(...)` | All operators return wrapper; terminal ops (`to_vec`/`collect`/`count`) end chain |
| Four APIs with same names, different behavior | Users can't predict results across eager/lazy/SQL | Single semantics table; per-API differences documented; shared conformance tests |
| `first()` throws vs returns Option; `single()` hides multiple rows | Ported C# expectations fail silently or trap | Option-returning `first`/`last`/`min`/`max`/`average`; `first_or` fallback; `single` fails with typed error; mapping table |
| Trailing closures in `if`/`for` headers in docs | Copy-paste examples don't compile | Parenthesized examples everywhere; compile-check docs snippets |
| Clone vs view terminology unclear (`get` vs `get_view` vs `get_cloned`) | Hidden allocation or unexpected borrow/move errors | Follow std naming; document clone ladder; `to_vec` vs `into_vec` clear |
| SQL null ordering differs from in-memory `Option` ordering | Same query sorted differently in memory vs SQL; SQLite vs PG differ | Explicit `NULLS FIRST/LAST` with documented default; tests across both |
| SQL `WHERE` silently missing when all filters `None` | Full-table result / data leak surprise | Explicit optional filters; error if required predicate absent; docs |
| Generic errors (`sql.Error.Decode`, `Error.Usage`) leaking low-level causes | Hard to fix user mistakes (wrong type, duplicate column) | Wrap/augment errors in linq helpers with context; document common decode causes; test error messages |
| `blood pkg add linq` asks for capability grants | Friction/abandonment for simple in-memory usage | Core dependency-free; optional SQL package; README one-liners with manifest lines |
| `blood test` zero-match exits 2 / test title collisions | Confusing CI failures | Document target filters; descriptive unique test titles; CI checks exit codes |

## "Looks Done But Isn't" Checklist

- [ ] **All sources covered:** `Vec<T>`, `[T]`, `Map<K,V>`, `Set<T>`, `Option<T>`, `str`, `Range`/`InclusiveRange` — each has empty, single, many, duplicate tests.
- [ ] **Eager vs lazy:** eager operators return reusable owned results; lazy adapters documented one-shot; `collect` twice behavior tested; no latent capturing/failing closure storage.
- [ ] **Ownership:** moving a chain doesn't leave partial-move bugs; `use_after_move` tested; input collections unchanged unless documented `*_in_place`; linear types rejected or explicitly supported.
- [ ] **Empty/multi semantics:** `first`/`last`/`min`/`max`/`average`/`single`/`element_at`/`default_if_empty` each tested on empty, one, many, ties.
- [ ] **Numeric edges:** `u64.MAX`/`i64.MIN` overflow, `checked` vs wrapping policy, `-` to unsigned conversion, NaN/±0, signed division, inclusive range at `MAX`.
- [ ] **Ordering:** stability, tie-breakers, `Option` None ordering, null placement in SQL, deterministic pagination ORDER BY.
- [ ] **Group/join:** first-seen key order, duplicate keys, empty groups, unmatched left join, `None` keys, Map removal reorder caveat, NaN keys.
- [ ] **SQL safety:** all values parameterized; identifiers validated/quoted; dynamic identifiers allowlisted; `unsafe_raw` only static; malicious identifier/value tests pass.
- [ ] **SQL nulls/combinators:** empty `where_all`/`and_all` doesn't drop required filter; `eq(None)` not used; `is_null`; `IN` empty/NULL; `ne`/`not_in_list` NULL semantics documented.
- [ ] **Dialect:** golden `build(Sqlite)` and `build(Postgres)` strings + params; `?`/`$n`; OFFSET/LIMIT; NULLS FIRST/LAST; RETURNING; LIKE case; identifier quoting/case; caps checks.
- [ ] **Type mapping:** roundtrip every supported `Val`/`FromVal` type in SQLite Memory; oversized u64, negative-to-u64, float/int mismatch, bool, Option/null, missing/duplicate columns fail as documented.
- [ ] **Caching/performance:** static-shape vs dynamic-shape queries asserted; `IN` chunking/max binds tested; no hidden per-element clone in claimed fast path.
- [ ] **Capabilities/packaging:** `linq` core has no host caps; consumer fetch of tagged package in a clean project succeeds; examples are outside library package; `dbg` absent from library code.
- [ ] **Lint/check/tests/docs:** `blood check`, `blood lint` (0 findings), `blood test` (with `--release` spot-check), doc comments on all `pub` items, README snippets compile, C# mapping table complete.
- [ ] **Benchmarks:** `bench_*` signatures valid (no needs/fails/requires/type params), black_box/consumed results, warmup + delta allocation counters, documented CPU/flags/overflow parity; zero-alloc budget tests on private wrappers.
- [ ] **Toolchain/publish:** `toolchain: "0.0.23"` pinned; MIT license, version, changelog; Git tag; HOL/awesome-blood entry accurate; `package.lock` committed; CI runs required gates.

## Recovery Strategies

| Pitfall | Recovery Cost | Recovery Steps |
|---------|---------------|----------------|
| Extension trait shadowed by std / generic trait method refused | MEDIUM (API rewrite) | Replace trait extension API with wrapper type + free functions; keep deprecated thin wrappers only if no collision; re-run compile probes and conformance tests |
| Lazy adapter needs capture/fails/borrowed yields | MEDIUM–HIGH (redesign lazy core) | Split streaming/infallible vs buffering/fallible ops; switch callback fields to `fn(move T)->U` or enum predicates; collect owned storage; document one-shot model; update docs/examples |
| Chain ownership/partial-move error | LOW–MEDIUM | Destructure wrapper structs before field moves; replace `?Discard` with default `Discard` or add consuming helpers; add `use_after_move` tests; choose consuming vs borrowing convention consistently |
| Trailing-closure header / untyped literal / match-fails errors | LOW | Parenthesize callback in header; annotate literal/empty collection; replace `match` with `try`/`?`/`??`; use closure binders; rerun check |
| Overflow trap in sum/count/skip | MEDIUM (behavior change) | Switch to `checked_add` + `fails { std.Overflow }` or documented wrapping; saturate skip/take; add edge-case tests; release note about trap-to-failure API change |
| SQL injection/empty filter/NULL equality bug | HIGH if shipped | Emergency patch to validate/require predicates and route through `sql.Query`/`sql.ident`/`Col`; add adversarial tests; audit generated SQL snapshots; document `is_null`/3VL; bump version |
| SQL dialect failure (OFFSET, NULLS, placeholders) | LOW–MEDIUM | Add dialect-specific rendering via caps; fix with tests/goldens; run SQLite Memory integration; add PG golden tests; document remaining differences |
| SQL decode failures in production | MEDIUM | Explicit column lists/aliases; fix schema/type mapping; improve error context; add roundtrip tests for affected types; check migration checksums |
| Capability grant friction / consumer breakage | MEDIUM | Split SQL adapters out of core; adjust `caps` ceiling/manifest; document Dep/Grant lines; test fresh `blood pkg add` consumer; update README/HOL/awesome-blood |
| Benchmark claims invalid | LOW–MEDIUM | Rewrite benches with Bencher/black_box/deltas; add `@budget` wrapper tests; document flags/CPU; rerun `--save`/`--compare`; correct docs |
| Toolchain pre-alpha breakage | LOW–MEDIUM | Pin `toolchain`; fix `old_syntax`/API churn behind compatibility helpers; test next toolchain; publish migration note |

## Pitfall-to-Phase Mapping

Proposed phases (names approximate; adjust to final ROADMAP):

| Pitfall | Prevention Phase | Verification |
|---------|------------------|--------------|
| 1 Extension-trait / std shadowing | Phase 1 (API skeleton), Phase 4 (DSL) | Compile probe: wrapper generic `select` + no-collision dispatch; `blood map --sig` shows intended API; tests distinguish std vs linq results |
| 2 Lazy `std.Iter` limits (closures/fails/borrow/one-shot) | Phase 2 (core design), Phase 3 (lazy) | Spike: capture-free adapters, `fn(move T)->U`, owned storage; tests for single-pass, `for`/`extend`, view-escape absence |
| 3 Fluent ownership/moves/state mutation | Phase 2, Phase 4 | Tests for use-after-move, input unchanged, partial-move-free chain, linear rejection; `?Discard` decision documented |
| 4 Blood compiler/syntax traps in code & examples | Phase 1 (style), Phase 6 (docs CI) | `blood check` + `blood lint` clean; every README example compiled; no trailing-closure header errors; test titles unique |
| 5 Numeric genericity/overflow/comparators/empty | Phase 2 | Edge-case/property tests (overflow, `MAX`, NaN, ties, empty, single); per-type sum policy; comparator tests |
| 6 Cross-API semantic drift / LINQ contracts | Phase 2 (semantics table), Phase 4, Phase 5, Phase 6 | Semantics table reviewed; cross-API conformance dataset tests; docs C# mapping table; null/order/group/join tests |
| 7 SQL injection/identifiers/empty WHERE/NULL | Phase 5 | Adversarial identifier/value tests; no raw concatenation in code review; `where_all([])` test; `eq(None)` lint/test; `allow_all` guard test |
| 8 SQL dialect & null ordering (sqlite vs pg) | Phase 5 | Golden `build(Sqlite)`/`build(Postgres)` tests; SQLite Memory integration for OFFSET/NULLS/RETURNING/LIKE; dialect docs table |
| 9 SQL type mapping & row decoding | Phase 5, Phase 6 | Roundtrip test matrix per type; decode-failure tests (u64 overflow, int→f64, missing/duplicate columns); schema derive tests |
| 10 Caps/grants/external-deps/toolchain/publish | Phase 1 (manifest), Phase 5 (SQL boundary), Phase 6 (publish) | Fresh consumer `blood pkg add github:...@tag` + `blood check`; caps ceiling test; no `dbg`; toolchain pin; HOL/awesome-blood update |
| 11 Prepared-statement cache/SQL performance | Phase 5, Phase 6 | Shape assertions (`ident` dynamic vs `Col` static); bind-limit/chunk tests; bench build-only; `blood profile --alloc` example |
| 12 Hidden clones/views | Phase 2, Phase 3, Phase 6 | Allocation delta tests; no per-item clone in fast path; clone ladder review |
| 13 `str`/UTF-8 semantics | Phase 2, Phase 6 | Multi-byte/boundary/emoji/invalid-UTF-8 tests; str source semantics docs |
| 14 Map/Set ordering/hash/adversarial | Phase 2, Phase 4 | Order-after-insert/remove tests; NaN/±0 key tests; SecureMap option documented |
| 15 Lint/visibility/naming/test harness | Phase 1, Phase 6 | `blood lint` 0 findings; `blood test` exit codes; naming/doc checklist; `--dead` reviewed |
| 16 Benchmark validity | Phase 6 | `blood bench` runs valid `bench_*`; zero-alloc `@budget` wrapper test; saved/compared results; documented flags |

## Sources

- Blood 0.0.23 local toolchain guides (`blood guide traps`, `language`, `ownership`, `effects`, `testing`, `perf`, `packages`, `std`, `naming`, `style`) and `~/.blood/toolchains/v0.0.23/share/skill/SKILL.md`, `references/{traps,language,errors}.md` — verified against installed `blood 0.0.23 (#304e45c1, store vintage #ce5d0f30)`.
- Blood website / repo references: https://blood-lang.org/llms.txt, https://github.com/anomalyco/blood (docs/guide, pkg/sql README; `pkg/sql`, `pkg/sql/sqlite`, `pkg/pg` cached sources read from `~/.cache/blood/v1/pkgs/`).
- Context7 library `/anomalyco/blood` (official Blood docs snapshots via `ctx7 docs`), queried 2026-12-26.
- `awesome-blood` README at `/home/dzmitry/Coding/awesome-blood/README.md` (ecosystem listing, `linq-blood-lang` WIP entry, `Spatter` typed SQL builder precedent, `blood-compat`/`blood-apidiff` tooling).
- Throwaway compiler verification probes in `/tmp/opencode/exp1..exp12`, `/tmp/opencode/sqlprobe`, `/tmp/opencode/captest` (not committed; all run with Blood 0.0.23).
- System.Linq/SQL-builder semantics: established domain knowledge (Microsoft LINQ documentation patterns, SQL:2023 NULL/ORDER BY behavior, SQLite/PostgreSQL documentation defaults) — web search was unavailable during this research; treat non-verified LINQ/SQL claims as MEDIUM confidence and confirm against primary docs during phase research.

---
*Pitfalls research for: LINQ-style query library for Blood*
*Researched: 2026-12-26*
