# Architecture Research: `linq` (Blood)

**Domain:** LINQ-style query library + typed SQL query builder for the Blood programming language (package `linq`, namespace `linq`, MIT, Blood 0.0.23)
**Project:** `linq` — `/home/dzmitry/Coding/linq-blood-lang`
**Researched:** 2026-12-26
**Confidence:** HIGH for Blood 0.0.23 language constraints and `pkg/sql` integration (every claim below was compiled/run against the installed toolchain in throwaway packages under `/tmp/opencode/`); MEDIUM for the recommended shape of the whole library (no prior Blood LINQ library exists; `rvcas/spatter` is the only comparable Blood SQL builder and was read as a precedent)

---

## Executive Summary

Blood 0.0.23 is a zero-RC, move-based language with **no `dyn` trait objects, no stored capturing closures, no generators/`yield`, no macros, no associated types and no generic trait methods**. Those five absences decide the architecture more than any LINQ tradition does:

1. **There is no expression tree and no `IQueryable`/`IQueryProvider`.** SQL is not translated from lambdas; it is assembled from typed builder values (like Spatter and `pkg/sql`'s own `sql.Query` clauses).
2. **Capturing closures only exist inline at a call.** Any operator that receives a closure applies it **during the call**. Therefore:
   - The eager/fluent surface and the method-chain query DSL are **eager** (they share one `Seq<T>` core); "deferred execution" exists only in the SQL layer, where predicates are data (`sql.Query` values).
   - Stored lazy adapters over `std.Iter<T>` take either a **capture-free `fn(T) -> R` pointer** or a **user-defined policy struct implementing a library trait** (`Pred<T>`, `Mapper<T,U>`, `FilterMapper<T,U>`). Both were verified to compile and run; generic `fn(T) -> U` map adapters fail `view_escapes` in 0.0.23, while a policy-trait map adapter works generically.
3. **A struct that holds `[T]` or `view [T]` cannot be mutated** (`LenderKilled` at lowering / `cannot_mutate_immutable_borrow` at check), so an iterator cursor over a borrowed slice is impossible in 0.0.23. Lazy sources are: `std.Range`, `std.InclusiveRange`, `std.text.Chars`, `std.text.CharIndices` (all std), an **owning** `Vec<T>` iterator (move the vector in), and adapters of those. The `view str` cursor pattern (`Chars`) does work; slice cursors do not.
4. **`std.Iter<T>` requires `T: Discard` and `next` cannot fail** (`fn std.Iter.next(mut s: Self) -> Option<T> from {}`): lazy pipelines carry non-linear items and are infallible. Fallible terminals and SQL use `Option`/`Result`/`fails { sql.Error }` at the surface.
5. **SQL should compose `pkg/sql` values, not strings.** `sql.Query` (holes/params), `sql.QueryBuilder`, `sql.Col<T>`, `sql.Table`/`sql.Row` derives and `sql.Query.build(dialect)` already give quoting, `?` → `$1` rebasing, deferred errors and static-shape caching. `linq.sql` is a typed statement builder that emits `sql.Query` and executes through `sql.Db` (`needs { sql.Db } fails { sql.Error }`).

The result is **one shared core + four thin surfaces**; the four API forms are not four implementations.

---

## Standard Architecture

### System Overview

```
┌───────────────────────────────────────────────────────────────────────────────┐
│  API SURFACES (4 forms — thin)                                               │
│                                                                               │
│  (E) Eager/fluent                    (L) Lazy std.Iter                       │
│  ┌────────────────────────────┐     ┌────────────────────────────────────┐    │
│  │ linq.Seq<T>  +  [T] free   │     │ linq.lazy.*                        │    │
│  │ where/select/order_by/...  │     │ passthrough adapters (TakeIt...)   │    │
│  │ free slice ops + ext trait │     │ fn-pointer + policy adapters       │    │
│  │ (scalar terminals)         │     │ Lazy<I,T> chain wrapper            │    │
│  └────────────┬───────────────┘     │ inline-closure terminals           │    │
│               │                     └─────────────────┬──────────────────┘    │
│  (Q) Method-chain query DSL                          │                       │
│  ┌────────────▼───────────────┐                      │                       │
│  │ linq.from_vec / from_slice │  (same Seq<T> core)  │                       │
│  │ from_map/from_set/from_opt │                      │                       │
│  │ from_range/from_str        │                      │                       │
│  └────────────┬───────────────┘                      │                       │
│               │                                      │                       │
│  (S) Typed SQL builder                               │                       │
│  ┌────────────▼──────────────────────────────────────▼───────────────────┐    │
│  │ linq.sql.*                                                            │    │
│  │ SelectQ<T>  (from/where/select/order_by/limit/...)                    │    │
│  │ InsertQ / UpdateQ / DeleteQ  +  column predicate helpers              │    │
│  │ to_query() → sql.Query ; build(dialect) → (str, Vec<sql.Val>)         │    │
│  └────────────┬──────────────────────────────────────────────────────────┘    │
└───────────────┼───────────────────────────────────────────────────────────────┘
                │
┌───────────────▼───────────────────────────────────────────────────────────────┐
│  SHARED CORE (no fourth runtime copy)                                         │
│  • operator naming & semantics table (C# System.Linq ↔ snake_case)            │
│  • Sq/Seq<T> ownership conventions, source constructors                       │
│  • generic terminals over std.Iter (fold/collect/map_collect)                 │
│  • predicate/order/aggregate helpers shared by eager + SQL surfaces           │
├───────────────────────────────────────────────────────────────────────────────┤
│  FOUNDATION                                                                   │
│  std: Vec, Map, Set, Option, str/Chars, std.Iter, Range, Ordering, mem.take   │
│  pkg/sql: sql.Query, QueryBuilder, Col<T>, Column, Table, Row, ToVal/FromVal  │
│           sql.Error, sql.Db, sql.Dialect, sql.Recorder, sql.sqlite.Memory     │
└───────────────────────────────────────────────────────────────────────────────┘
```

### Component Responsibilities

| Component | Responsibility | Typical Implementation |
|---|---|---|
| **Eager core** (`linq`, `src/eager`) | Owned `Seq<T>` over `Vec<T>`; consuming operators; terminal ops; source constructors for `Vec`, `[T]`, `Map`, `Set`, `Option`, `str`, `Range` | `pub struct Seq<T> { pub items: Vec<T> }`; `pub fn Seq.<op><T>(move s: Seq<T>, ...)` returning `Seq<T>`/`Seq<U>`/scalar; `for x in move s.items` to transfer items |
| **Borrowed-slice layer** (`linq`, `src/eager/slice.blood`) | Operators over `[T]`/`Vec<T>` that do **not** consume the source (`where_slice_copy`, `select_slice`, `count_where`, `any`, `all`) and an extension trait for scalar terminals | Free functions take `xs: [T]` (Vec auto-borrows); callbacks declare `from { xs, f }`; `Vec<T>` extension trait methods return scalars only (`u64`/`bool`) |
| **Query DSL surface** (`linq`, `src/dsl`) | `from_*` constructor names and a method-chain shape mirroring `from(...).where(...).select(...)` | `linq.from_vec(xs) -> Seq<T>`, `linq.from_map(m)`, … returning the eager `Seq<T>`; the methods are the eager core methods (eager, not deferred) |
| **Lazy adapters** (`linq.lazy`, `src/lazy`) | `std.Iter<T>` adapter structs + sources + `Lazy<I,T>` chain wrapper | Concrete generic structs implementing `std.Iter`; fn-pointer fields (`fn(T) -> R`) and/or policy-trait bounds (`P: Pred<T>`, `P: Mapper<T,U>`, `P: FilterMapper<T,U>`); `move`-receiver chain methods |
| **Lazy terminals** (`linq.lazy`, `src/lazy/terminals.blood`) | Apply **capturing** inline closures immediately to any `std.Iter` | Generic free fns: `map_collect`, `filter_collect`, `fold_iter`, `collect_vec`, `count_iter`, `any_iter`, `all_iter` |
| **SQL builder** (`linq.sql`, `src/sql`) | `SelectQ<T>` and write builders; typed predicates over `sql.Col<T>`; compile clauses into `sql.Query`; render via `sql.Query.build(dialect)`; execute via `sql.Db` | Phantom-typed structs holding `Vec<sql.Query>` fragments + `err: Option<sql.Error>` (deferred errors, like Spatter); terminal fns `needs { sql.Db } fails { sql.Error }`; reuse `@derive(sql.Table)` / `@derive(sql.Row)` |
| **Test/bench harness** | `*_tests.blood`, golden-SQL tests, `sql.sqlite.Memory` integration, `bench_*` functions | Sibling test files; `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }`; `blood bench` functions `pub fn bench_x(mut b: std.perf.Bencher) -> u64` |

---

## Recommended Project Structure

Verified layout rules: one root `package.blood` with `src: "src"`; subfolders carry dotted sub-namespaces without a child manifest (`src/sql/select.blood` → `namespace linq.sql`) — this is exactly how `spatter` (`src/pg`, `src/sqlite`) and `pkg/sql` are laid out, and was verified in `/tmp/opencode/layout2`.

```
linq-blood-lang/
├── package.blood          # Package { name: "linq", version, src: "src", deps, grants, test_deps }
├── package.lock
├── blood-lint.json        # e.g. {"lexicon": true, "affine": [...]} for lint-advised iterator structs
├── LICENSE                # MIT
├── README.md
├── AGENTS.md              # generated by `blood new --lib`
├── src/
│   ├── lib.blood          # namespace linq — crate doc + root re-export points
│   ├── eager/
│   │   ├── seq.blood      # Seq<T>, from_* constructors, consuming operators
│   │   ├── slice.blood    # [T] free operators + extension trait scalar terminals
│   │   ├── sources.blood  # from_vec/from_slice/from_map/from_set/from_option/from_range/from_str
│   │   └── ops/           # order_by, group_by, set ops, aggregates when ≥3 files
│   ├── dsl/
│   │   └── from.blood     # linq.from_vec / from_slice / from_map / ... method-chain entry points
│   ├── lazy/
│   │   ├── traits.blood   # Pred<T>, Mapper<T,U>, FilterMapper<T,U> policy traits
│   │   ├── adapters.blood # TakeIt, SkipIt, Enumerate, FilterFn, FilterP, MapP, FilterMapP, Zip, Chain
│   │   ├── source.blood   # VecIter<T> (owning), OptionIter, MapEntriesIter, ... + lazy_range/chars wrappers
│   │   ├── wrapper.blood  # Lazy<I,T> newtype + move-receiver chain methods
│   │   └── terminals.blood# map_collect, filter_collect, fold_iter, count_iter, any_iter, all_iter
│   └── sql/
│       ├── select.blood   # SelectQ<T> builder
│       ├── predicate.blood# typed predicate helpers (wrapping sql.eq/..., sql.Col<T> methods)
│       ├── write.blood    # InsertQ / UpdateQ / DeleteQ (UpdateQ may delegate to sql.Update)
│       ├── compile.blood  # clauses → sql.Query via sql.QueryBuilder; build(dialect)
│       └── exec.blood     # query_as/one/opt/first/exec wrappers needs { sql.Db } fails { sql.Error }
├── src/*_tests.blood      # eager_tests, lazy_tests, dsl_tests, sql_build_tests, sql_sqlite_tests
├── src/bench.blood        # pub fn bench_* (blood bench)
└── docs/
    ├── operators.md       # C# System.Linq ↔ linq snake_case mapping table
    └── sql-builder.md
```

### Structure Rationale

- **`src/eager/` + `src/dsl/` share `Seq<T>`.** A deferred in-memory plan would need to store closures or a field-access reflection system; Blood has neither. Keeping the DSL as `from_*` constructors over the eager core avoids a "fake lazy" layer.
- **`src/lazy/` is independent of `src/eager/`.** It depends only on `std.Iter`; `Seq<T>` bridges to it only through an owning `VecIter<T>` (no borrowed-slice iterator exists).
- **`src/sql/` depends on `pkg/sql`, not on `src/eager/`.** It reuses SQL primitives (`sql.Query`, `sql.Col<T>`, `sql.Table` derives) and only shares the operator naming/semantics documentation with the eager core. It can be built in parallel once naming is fixed.
- **No `main()` in the library package.** A library `main` forces every consumer to grant its capabilities; examples should live in tests/README, or in a workspace member (`workspace.blood` with `members: ["linq", "examples"]`).
- **Lint config file (`blood-lint.json`)** is needed because `blood lint` emits `unmarked_copy` advice for structs holding only copyable fields (seen on `Take<I>` in a probe). Declare `@derive(Copy)` where justified, or list iterator/affine structs under `"affine"`.

---

## Data Flow

### Flow 1 — Eager / fluent (and method-chain DSL)

```
Vec<T> / [T] / Map<K,V> / Set<T> / Option<T> / str / Range
        │
        │ from_vec / from_slice / from_map / from_set / from_option / from_range / from_str
        ▼
   Seq<T> { items: Vec<T> }                      ← owns items (moved in) or clones from borrow
        │
        ├─ .where { x => cond }        T -> bool                  ──▶ Seq<T>   (inline closure, applied now)
        ├─ .select { move x => f(x) }  (move T) -> U              ──▶ Seq<U>
        ├─ .map_ref { x => f(x) }      T -> U (T non-linear)      ──▶ Seq<U>
        ├─ .order_by { x => key }      T -> K (K: Ord)            ──▶ Seq<T>   (stable sort)
        ├─ .take(n) / .skip(n) / .distinct() / .reverse()         ──▶ Seq<T>
        └─ terminal: .to_vec() .to_map(k, v) .to_set() .count() .first() .any(p) .all(p) .fold(init, f) .sum_u64()
                                                                    ──▶ value
```

- Each operator returns a **new concrete value**; there is no hidden state between calls.
- Terminal `Option<view T>` (`first`) borrows the `Seq`; `Option<T>` variants (`get_cloned`) own.
- Borrowing sources (`[T]`, `Map`, `Set`, `str`) go through the free-function slice layer: `select_slice(xs, { x => ... }) -> Vec<U>`, `count_where(xs, { x => ... }) -> u64`, or the extension trait for scalar terminals (`xs.count_where { ... }`).

### Flow 2 — Lazy `std.Iter` pipeline

```
std.Range / InclusiveRange / Chars / CharIndices / VecIter<T> (owned) / OptionIter<T>
        │
        │ linq.lazy.iter(it) → Lazy<I, T>
        ▼
   .take(n)  .skip(n)  .enumerate()        (pass-through adapters, generic over I, T)
   .filter(policy)     P: Pred<T>          (stateful struct)   | .filter_fn(is_even)  (fn(T) -> bool)
   .map(policy)        P: Mapper<T, U>                         (generic T→U only via policy)
   .filter_map(policy) P: FilterMapper<T, U>
        │  (a lazy chain stores no captures; each step returns a new nested type)
        ▼
   terminal:
     • for x in lazy { ... }                    (implements std.Iter<T>)
     • Lazy.to_vec()  /  Vec.extend(move it)   (collect)
     • map_collect(it, { x => ... })           (capturing inline closure, applied now)
     • filter_collect(it, { x => ... })
     • fold_iter(it, init, { acc, x => ... })
```

- **Capturing closure at the source?** Not possible in a stored adapter; either use a policy struct for state, or move the capturing closure into a terminal (`map_collect(it, { x => x + offset })`).
- `map_collect` / `filter_collect` / `fold_iter` take `mut it: I` (pass `mut` at the call site, e.g. `map_collect(mut std.iter.range(0, 4), ...)` — verified).

### Flow 3 — SQL builder

```
@derive(sql.Table) struct User { id: i64, email: str, views: i64 }
        │ derive emits: User.c() -> User.Cols { id: sql.Col<i64>, email: sql.Col<str>, ... }
        │               User.table() -> sql.Query, User.cols() -> sql.Query, User.create_table_sql(dialect)
        ▼
linq.sql.from(User)                       SelectQ<User>
        .where(User.c().views.ge(1))       Vec<sql.Query>   (sql.Query fragments w/ holes, bound values)
        .order_by(User.c().views.desc())   Vec<sql.Query>
        .limit(10)
        │
        │ .to_query()  →  sql.Query              (sql.QueryBuilder: lit + col + push_query + push_val)
        │ .build(dialect) → (str, Vec<sql.Val>)  (dialect quoting; ? for SQLite, $1 for Postgres)
        ▼
   needs { sql.Db } fails { sql.Error }:
        .all()  → Vec<T: sql.Row>        .one()/ .opt() / .first()
        .scalar::<FromVal>()             .exec() → i64
        ▼
   sql.sqlite.Memory  |  sql.sqlite.Open(path, opts)  |  sql.pg.Pool
```

Verified build output without a database (unit-testable):

```blood
let c = Item.c()
let q = sql.where_all([sql.ge(c.qty, 4i64), sql.is_not_null(c.name)])
let (t, params) = q.build(sql.Dialect.Sqlite)?     // WHERE ("qty" >= ?) AND ("name" IS NOT NULL)
let (t2, params2) = q.build(sql.Dialect.Postgres)? // WHERE ("qty" >= $1) AND ("name" IS NOT NULL)
```

---

## Ownership, Borrowing, and Effects Model (decisions and consequences)

Everything in this table was verified by compiling/running probes in Blood 0.0.23.

| Decision | Verified constraint / evidence | Consequence for the architecture |
|---|---|---|
| **Eager core consumes an owned `Seq<T>`** | `for x in move s.items` transfers items; `for x in xs` only borrows; `move` at call sites/dot calls moves the receiver | Operators take `move s: Seq<T>` and return new `Seq`; no source mutation; `from_vec` moves, `from_slice` clones (`T: Clone`) |
| **Slice ops are free functions / extension trait, not `Seq`** | A struct holding `[T]`/`view [T]` cannot mutate another field (`LenderKilled` at lower / `cannot_mutate_immutable_borrow` at check); enum/`Option` wrapping does not help; only `view str` holders mutate (Chars pattern) | No `SeqRef<T>` over borrowed slices; borrowed inputs use `xs: [T]` functions or `xs.view_of()`; lazy adapters never hold slices |
| **Stored callbacks: `fn(T) -> R` only** | Generic `F` field call fails `unsupported:closure`; `let f = s.f; f(x)` works; `s.f(x)` is parsed as a method call and fails | Lazy adapters use `fn` pointer fields or policy structs; capturing closures are inline-only (eager ops + lazy terminals) |
| **Callback conventions are in the type** | `T -> U` = read-borrow parameter; `(move T) -> U` = owned parameter; `(move T, move Acc)` etc.; `A -> B from { x }` declares borrow provenance | Generic owned `select` takes `f: (move T) -> U from { s, f }`, callers write `{ move x => ... }`; `map_ref` takes `T -> U from { s, f }` for non-linear `T`; map/select terminals carry `from { xs, f }` |
| **Generic traits: no generic methods, bounded type params limited** | `fn select_to<U>` in a trait → `not_built_yet: trait_call`; trait method returning `Vec<T>` failed `view_escapes` until `from {}`/`from { s, keep }` | Do not build the core on traits with generic methods; use generic **free functions** or inherent methods on `Seq<T>`/`Lazy<I,T>`; extension trait only for scalar-returning terminals (`count_where`, `any`, `all`) |
| **Extension trait collisions** | `std.Vec` inherent methods shadow extension names (`filter`, `count`, `find`, `map`, …) | Use LINQ names (`where`, `select`, `count_where`, `to_vec`) and/or `Seq<T>` methods; never try to reuse std names on `Vec`/`[T]` |
| **`std.Iter<T>` bounds** | `trait std.Iter<T>` → `T: Discard`; `next` has no `fails` row; generic `impl<T> std.Iter<T>` cannot return a generic `T` read from a field (`view_escapes`); pass-through `TakeIt`, `FilterFn`, `Enumerate` compile; policy `MapP`/`FilterMapP` compile; `fn(T)->U` `MapFn2` fails | Lazy items are non-linear; lazy pipelines are infallible; generic map/filter_map require policy traits; `fn(T)->U` map only for concrete instantiations; consuming Vec iterator needs `T: Storable` + `take`/`pop`/put-back, or `for x in move xs` inline |
| **Returning owned items** | `for x in xs` borrows → `out.push(x)` needs `move x` (Copy) or `x.clone()` (Clone); `view` clones are borrows; `std.Storable` excludes views/slices/fn/closure/unbounded T | Consumers choose: `(move T) -> U` closures own items; borrowed `T -> U` must `clone()`/`to_owned()`; bounds on owned outputs use `T: Clone`/`Storable` |
| **Trait ops returning collections are borrow-tainted** | Trait op `fn filter_vec(s: Self, keep: T -> bool) -> Vec<T> from { s, keep }` compiles, but mutating the source while result lives is `live_view` | Prefer `Seq<T>` for owned results; use extension trait only for scalars (`u64`/`bool`), which compiled cleanly with `from {}` |
| **No `dyn`, no associated types, no blanket impls** | `blood guide traps` + Context7 docs; `blanket_impl` / `unsupported_type` probes from Stack research | Use generics + concrete nested adapter types + `enum` for closed alternatives; use `Lazy<I,T>` newtype wrapper (a blanket trait over `I: std.Iter` is refused) |
| **Effects** | Pure operators: no `needs`/`fails`. SQL execution: `needs { sql.Db } fails { sql.Error }`; tests `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }`; `sql"..."` literal and `sql.Query.build(dialect)` verified | Keep capability/effect rows at the SQL execution boundary only; in-memory API stays pure/total with `Option` for absence |
| **`@derive(sql.Table)` / `sql.Row`** | Verified: `User.c().qty` is `sql.Col<i64>`; `User.table()`, `User.cols()`, `User.create_table_sql(dialect)` work; `sql"INSERT INTO ${User.table()}(${User.cols()}) VALUES (...)"` works; `query_as::<Item>()` decodes | SQL builder reuses `sql.Col<T>` for typed columns and `sql.Row` for row decoding; no custom row codec needed |
| **Errors** | `sql.Query` construction is infallible; first error stored in `Query` (`is_ok()`, `param_count()`) and surfaces on `build`/run; `sql.Error` enum | Mirror Spatter: builders store `err: Option<sql.Error>`; `to_query()`/`build(dialect)` return `fails { sql.Error }`; terminal fns propagate `sql.Error` |

---

## Architectural Patterns (verified code sketches)

### Pattern 1 — Owned consuming `Seq<T>` (eager core)

```blood
namespace linq

pub struct Seq<T> { pub items: Vec<T> }

pub fn Seq.from_vec<T>(move items: Vec<T>) -> Seq<T> {
    Seq { items: items }
}

pub fn Seq.where<T>(move s: Seq<T>, keep: T -> bool) -> Seq<T> {
    let out: Vec<T> = []
    for x in move s.items {
        if keep(x) { out.push(x) }
    }
    Seq { items: out }
}

// Generic owned map: closure takes ownership; `from { s, f }` declares the
// borrow provenance the checker needs for generic U.
pub fn Seq.select<T: ?Discard, U: ?Discard>(move s: Seq<T>, f: (move T) -> U from { s, f }) -> Seq<U> {
    let out: Vec<U> = []
    for x in move s.items { out.push(f(x)) }
    Seq { items: out }
}

// Borrowing map for non-linear T
pub fn Seq.map_ref<T, U>(move s: Seq<T>, f: T -> U from { s, f }) -> Seq<U> {
    let out: Vec<U> = []
    for x in move s.items { out.push(f(x)) }
    Seq { items: out }
}
```

Call sites (both patterns verified compiling and passing tests):

```blood
let q = Seq.from_vec(v).where { x => x > threshold }.select { move x => x * 10 }.count()
let m = Seq.from_vec(v).map_ref { x => x + 100 }
```

**Trade-off:** consuming chain means the source is gone after the pipeline (good: no clones, no aliasing); users who need the source afterwards call the `[T]` functions or `.where_cloned` (`T: Clone`).

### Pattern 2 — Borrowed-slice eager operators (`[T]` source)

```blood
pub fn select_slice<T, U>(xs: [T], f: T -> U from { xs, f }) -> Vec<U> {
    let out: Vec<U> = []
    for x in xs { out.push(f(x)) }
    out
}

pub fn where_slice_copy<T: std.Copy>(xs: [T], keep: T -> bool) -> Vec<T> {
    let out: Vec<T> = []
    for x in xs {
        if keep(x) { out.push(move x) }
    }
    out
}

pub fn where_slice_clone<T: std.Clone>(xs: [T], keep: T -> bool) -> Vec<T> {
    let out: Vec<T> = []
    for x in xs {
        if keep(x) { out.push(x.clone()) }
    }
    out
}

pub fn count_where_slice<T>(xs: [T], keep: T -> bool) -> u64 { /* loop, count */ }
```

`Vec<T>`, arrays, `str` auto-borrow to `[T]`, so users call `where_slice_copy(xs.view_of(), { x => ... })` without consuming `xs`. The `from { xs, f }` callback row is **required** for generic `U`; without it the compiler rejects `f(x)` as `view_escapes`.

### Pattern 3 — Lazy pass-through adapter + fn-pointer predicate

```blood
pub struct TakeIt<I, T> { pub inner: I, pub left: u64 }

impl<I: std.Iter<T>, T> std.Iter<T> for TakeIt<I, T> {
    fn next(mut s: TakeIt<I, T>) -> Option<T> {
        if s.left == 0 { return .None }
        let x = std.Iter.next(mut s.inner)?
        s.left -= 1
        .Some(x)
    }
}

pub struct FilterFn<I, T> { pub inner: I, pub keep: fn(T) -> bool }

impl<I: std.Iter<T>, T> std.Iter<T> for FilterFn<I, T> {
    fn next(mut s: FilterFn<I, T>) -> Option<T> {
        loop {
            let x = std.Iter.next(mut s.inner)?
            let keep = s.keep          // bind first: `s.keep(x)` parses as a method call
            if keep(x) { break .Some(x) }
        }
    }
}
```

Chaining works because `TakeIt`/`FilterFn`/`Enumerate` are pure pass-throughs: `Enumerate { inner: FilterFn { inner: std.iter.range(0, 10), keep: is_even }, at: 0 }` compiled and `out.extend(move it)` produced the expected 5 pairs. **Limitation:** `fn(T)->U` generic map adapters fail `view_escapes`; do not promise a generic `MapFn<I,T,U>`.

### Pattern 4 — Policy-trait adapters (stateful, generic T→U)

```blood
pub trait Pred<T>          { fn check(p: Self, x: T) -> bool from {} }
pub trait Mapper<T, U>     { fn apply(m: Self, x: T) -> U from {} }
pub trait FilterMapper<T,U>{ fn apply(m: Self, x: T) -> Option<U> from {} }

pub struct AddN { pub n: u64 }
impl Mapper<u64, u64> for AddN {
    fn apply(m: AddN, x: u64) -> u64 { x + m.n }
}

pub struct MapP<I, P, T, U> { pub inner: I, pub f: P }

impl<I: std.Iter<T>, P: Mapper<T, U>, T, U> std.Iter<U> for MapP<I, P, T, U> {
    fn next(mut s: MapP<I, P, T, U>) -> Option<U> {
        let x = std.Iter.next(mut s.inner)?
        .Some(Mapper.apply(s.f, x))
    }
}

pub struct FilterMapP<I, P, T, U> { pub inner: I, pub f: P }

impl<I: std.Iter<T>, P: FilterMapper<T, U>, T, U> std.Iter<U> for FilterMapP<I, P, T, U> {
    fn next(mut s: FilterMapP<I, P, T, U>) -> Option<U> {
        loop {
            let x = std.Iter.next(mut s.inner)?
            let r: Option<U> = FilterMapper.apply(s.f, x)
            match move r {
                .Some(v) => break .Some(v),
                .None => {}
            }
        }
    }
}
```

All three compiled and ran. This is the **only verified way to get a generic `T -> U` lazy adapter** in 0.0.23. Note: `fn` types cannot implement these traits (`impl target cannot be a function type`), so fn pointers and policy structs have separate adapter types/entry methods.

### Pattern 5 — Owning `Vec<T>` iterator (`std.Iter` source over owned data)

```blood
fn pop_last<T>(mut v: Vec<T>) -> Option<T> {
    if v.len() == 0 { return .None }
    let r = try v.pop()
    r.ok()
}

pub struct VecIter<T> { pub v: Vec<T>, pub at: u64 }

impl<T: std.Storable> std.Iter<T> for VecIter<T> {
    fn next(mut s: VecIter<T>) -> Option<T> {
        if s.at >= s.v.len() { return .None }
        s.at += 1
        let moved = std.mem.take(mut s.v)   // take whole Vec out
        let out = pop_last(mut moved)       // pop from a local -> no borrow of `s`
        s.v = moved                         // put it back before returning
        out
    }
}
```

Verified with `Vec<str>` items (`for s in it { total += s.len() } == 6`). The naive variants (`s.v.get_cloned(at)`, `s.v.pop()`, `s.v.swap_remove(at)`, calling a helper with `mut s.v`) all fail `view_escapes` for a generic `T`; they only work for concrete item types (`OwnU64`, `OwnStr`). The `T: std.Storable` bound is what excludes view-shaped items; a `for`-loop over owned `Vec` should use `for x in move v` directly instead of this iterator when possible.

### Pattern 6 — `Lazy<I,T>` chain wrapper (method-chain over `std.Iter`)

```blood
pub struct Lazy<I, T> { pub inner: I }

impl<I: std.Iter<T>, T> std.Iter<T> for Lazy<I, T> {
    fn next(mut s: Lazy<I, T>) -> Option<T> { std.Iter.next(mut s.inner) }
}

pub fn Lazy.filter<I: std.Iter<T>, P: Pred<T>, T>(move s: Lazy<I, T>, move p: P) -> Lazy<FilterP<I, P, T>, T> {
    Lazy { inner: FilterP { inner: s.inner, p: p } }
}

pub fn Lazy.map<I: std.Iter<T>, P: Mapper<T, U>, T, U>(move s: Lazy<I, T>, move f: P) -> Lazy<MapP<I, P, T, U>, U> {
    Lazy { inner: MapP { inner: s.inner, f: f } }
}

pub fn Lazy.to_vec<I: std.Iter<T>, T>(move s: Lazy<I, T>) -> Vec<T> {
    let out: Vec<T> = []
    out.extend(move s.inner)
    out
}
```

Verified chain: `l.filter(IsEven {}).map(Inc {}).to_vec()` and `l.filter(IsEven {}).to_vec()`. The wrapper is needed because a blanket impl `impl<I: std.Iter<T>> Ext for I` is refused (`blanket_impl`). Because methods take `move s`, chaining on temporaries works; pass `move` when the receiver is a named local.

### Pattern 7 — Lazy terminals with capturing inline closures

```blood
pub fn map_collect<I: std.Iter<T>, T, U>(mut it: I, f: T -> U from { f }) -> Vec<U> {
    let out: Vec<U> = []
    while (std.Iter.next(mut it)) is .Some(x) {
        out.push(f(x))
    }
    out
}

pub fn filter_collect<I: std.Iter<T>, T>(mut it: I, keep: T -> bool from { keep }) -> Vec<T> { /* ... */ }

pub fn fold_iter<I: std.Iter<T>, T, Acc>(
    mut it: I,
    move init: Acc,
    step: (move Acc, T) -> Acc from { init, step },
) -> Acc { /* while ... acc = step(move acc, x) */ }
```

Verified with capturing closures: `map_collect(mut std.iter.range(0, 4), { x => x + threshold })`, `filter_collect(mut it, { x => x > t })`, `fold_iter(mut it, 0u64, { acc, x => acc + x + bias })`. Note: `for x in it` over a **generic** `I: std.Iter<T>` is refused (`unsupported trait_call`); use `while (std.Iter.next(mut it)) is .Some(x)` or `Vec.extend`.

### Pattern 8 — Typed SQL `SelectQ<T>` over `sql.Query` / `sql.Col<T>`

```blood
@derive(sql.Table, Eq, Show)
@sql.Table(name: "items")
pub struct Item { pub id: i64, pub name: str, pub qty: i64 }

pub struct SelectQ<T> {
    pub cols: Vec<sql.Query>
    pub from: sql.Query
    pub wheres: Vec<sql.Query>
    pub order: Vec<sql.Query>
    pub limit: Option<u64>
}

fn select_from<T: sql.Row>(move tbl: sql.Query, move cols: Vec<sql.Query>) -> SelectQ<T> {
    SelectQ { cols: cols, from: tbl, wheres: [], order: [], limit: .None }
}

pub fn SelectQ.where<T>(move q: SelectQ<T>, move pred: sql.Query) -> SelectQ<T> {
    let out = move q
    out.wheres.push(pred)
    out
}

pub fn SelectQ.order_by<T>(move q: SelectQ<T>, move ord: sql.Query) -> SelectQ<T> {
    let out = move q
    out.order.push(ord)
    out
}

pub fn SelectQ.to_query<T>(q: SelectQ<T>) -> sql.Query {
    let b = sql.begin(0u64, 64u64)
    b.lit("SELECT ")
    // push cols separated by ", "
    b.lit(" FROM ")
    b.push_query(q.from)
    let w = sql.where_all(q.wheres)
    if !w.is_empty() { b.lit(" "); b.push_query(w) }
    // ORDER BY ..., then " LIMIT " + b.push_val(sql.int(n.to_i64()))
    b.finish()
}
```

Verified use end-to-end against `sql.sqlite.Memory`:

```blood
let c = Item.c()                                         // derived Cols struct of sql.Col<FieldTy>
let q: SelectQ<Item> = select_from<Item>(Item.table(), [Item.cols()])
let q = q.where(sql.ge(c.qty, 4i64)).order_by(sql.desc(c.qty))
let rows = q.to_query().query_as<Item>()?                 // needs { sql.Db } fails { sql.Error }
```

Builders hold `sql.Query` fragments (never string-concatenated user values); `sql.QueryBuilder.push_to_val` / `sql.bind` bind values; `sql.ident`/`Col` validate identifiers; `Query.build(dialect)` renders `?` vs `$1`.

### Pattern 9 — Extension trait for scalar terminals on `Vec`/`[T]`

```blood
pub trait CountExt<T> {
    fn count_where(s: Self, keep: T -> bool) -> u64 from {}
}

impl<T> CountExt<T> for Vec<T> {
    fn count_where(s: Vec<T>, keep: T -> bool) -> u64 { /* loop */ }
}

impl<T> CountExt<T> for [T] {
    fn count_where(s: [T], keep: T -> bool) -> u64 { /* loop */ }
}
```

Verified: `xs.count_where { x => x > t }` and `xs.view_of().count_where { ... }`. Scalar returns compile because the result cannot borrow the source; collection returns (`Vec<T>`) only compile with `from { s, keep }` and then taint the result as borrowing the source (see decisions table). **Never name an extension method `filter`, `count`, `find`, `map`** — std's inherent `Vec` methods shadow them.

---

## Anti-Patterns

### Anti-Pattern 1 — Storing capturing closures or generic callables

**What people do:** `struct Map<I, F> { iter: I, f: F }`, or store `{ x => x + offset }` in a field.
**Why it's wrong:** refused at compile time (`unsupported:closure`; a type parameter is not callable — no `Fn` trait exists).
**Do this instead:** eager operators take closures inline; lazy adapters store `fn(T) -> R` pointers or policy structs; lazy terminals (`map_collect`, `fold_iter`) take capturing closures.

### Anti-Pattern 2 — Lazy iterator owning a slice field

**What people do:** `struct SliceIter { xs: [u64], at: u64 }` with `impl std.Iter<u64>`, or wrapping the slice in an `enum`/`Option` to "trick" the checker.
**Why it's wrong:** `LenderKilled` / `cannot_mutate_immutable_borrow` — a holder of a slice view cannot be mutated (`next(mut s: Self)` needs that), cannot be passed by `mut` to a generic `fn`, and `for x in it` fails; enum wrapping does not avoid it.
**Do this instead:** eager `[T]` free functions (`select_slice`, `where_slice_copy`, `count_where_slice`) for borrowed inputs; owning `VecIter<T>` or `for x in move xs` for lazy; `Chars` for strings.

### Anti-Pattern 3 — Generic `MapFn<I,T,U>` over `fn(T) -> U`

**What people do:** `pub struct MapFn2<I,T,U> { inner: I, f: fn(T)->U }` + `impl std.Iter<U>`.
**Why it's wrong:** `view_escapes` — the compiler can't prove a generic `U` doesn't borrow the generic `T` input.
**Do this instead:** policy trait `Mapper<T,U>` (`MapP`), or concrete-type adapters, or terminal `map_collect` with inline closure.

### Anti-Pattern 4 — Trait-centric core / generic trait methods

**What people do:** a `Queryable<T>` trait with `select<U>`, blanket impls over `I: std.Iter<T>`, or extension traits returning `Vec<T>`.
**Why it's wrong:** generic trait methods are `not_built_yet`; blanket impls are refused (`blanket_impl`); trait ops returning owned collections need `from { ... }` rows and produce borrow-tainted results; extension names collide with std inherent methods.
**Do this instead:** generic free functions + inherent methods on `Seq<T>`/`Lazy<I,T>`; extension trait only for scalar terminals; policy traits only for single-typed callback slots (`Pred`, `Mapper`).

### Anti-Pattern 5 — "Deferred" in-memory query objects

**What people do:** promise `from(xs).where(pred)` stores `pred` for later execution.
**Why it's wrong:** closures cannot be stored; field access is not reflective without a derive; the only deferred data language is SQL.
**Do this instead:** eager method chain on `Seq<T>` (the DSL form); deferral lives in `linq.sql` where predicates are `sql.Query` values.

### Anti-Pattern 6 — Hand-built SQL strings

**What people do:** `"SELECT * FROM " + table + " WHERE id = " + id`.
**Why it's wrong:** `str` has no `+`; quoting/placeholder dialect differences (`?` vs `$n`), SQL injection, prepared-statement cache churn (`sql.ident` marks dynamic shape; `Col<T>` static shape), loss of `sql.Error` deferred reporting.
**Do this instead:** compose `sql.Query` via `sql.QueryBuilder` and `sql.eq/ge/...`; bind values with `push_to_val`/`sql.bind`; validate identifiers via `Col<T>` / `sql.ident`; render with `Query.build(dialect)`.

### Anti-Pattern 7 — SQL 3-valued-logic traps

**What people do:** `sql.eq(col, Option.None)` expecting `IS NULL`; `sql.where_all([])` expecting `WHERE true`; assuming `NULLS FIRST` defaults; `IN` over empty list.
**Why it's wrong:** `eq(col, None)` binds SQL `NULL` and is never true; empty `where_all` emits no `WHERE`; `sql.list([])` errors while `in_list(col, [])` becomes `1 = 0`; SQLite needs `LIMIT` with `OFFSET`; SQLite and Postgres differ on NULL ordering and `LIKE` case.
**Do this instead:** use `sql.is_null`/`is_not_null`, `sql.opt(x, |v| ...)`, explicit `sql.order(col, dir, nulls)`, check predicates before emitting `IN`.

---

## Scaling / Performance Considerations

A library does not scale by user count; it scales by **input size, pipeline length, and allocation count**. Performance facts verified/available in 0.0.23:

| Concern | Small inputs (≤1k items) | Larger inputs | Mechanism |
|---|---|---|---|
| Eager pipeline | Per-operator `Vec` allocation is fine and predictable | Prefer `std.iter.filter_map_fold` or index loops in hot paths; avoid intermediate `Vec`s | `blood bench --json` reports `allocs_per_iter`, `heap_bytes_per_iter`, `buffer_copies_per_iter` |
| Lazy pipeline | Struct adapters inline; no intermediate `Vec` | Compose adapters; use `Vec.extend(move it)` for final collect | `std.Iter` next-dispatch is static (generic/monomorphised) |
| Borrowed vs owned source | `[T]` functions avoid a clone; `Seq` consumes | Use `move` chains; avoid `get_cloned`/`slice` clones | `v.get_view(i)` → `Option<view T>`; `for x in move v`; `std.mem.take` |
| SQL | Golden-SQL tests via `build(dialect)` (no DB) | Static-shape queries (`Col<T>`, literal SQL text) keep prepared-statement cache hits; `PrepareMode`; `sql.Query.static_shape` | `sql.Query.build` + `sql.sqlite.Memory` integration tests |
| Hidden clones | `std.Vec.filter` clones; `Vec.get` clones; `Map.entries` clones | Use `retain`, `get_view`, `into_entries`, `for_each`, `view_of` | `blood guide perf`, `references/traps.md` clone ladder |

**First bottleneck:** eager operator chains allocating a fresh `Vec` per step — mitigate with `std.iter.filter_map_fold`/in-place `retain`/`sort` and benchmarks; **second:** lazy generic map/filter_map forcing policy structs vs inline terminals, and borrowed-slice pipelines forcing clones when a `Seq` is needed.

---

## Integration Points

### External services / packages

| Package / service | Integration pattern | Notes |
|---|---|---|
| `pkg/sql` (`namespace sql`, v0.1.0) | `Dep { name: "sql", source: .Blood, caps: [.Clock] }` | Pure std, no host I/O. Supplies `sql.Query`, `sql.QueryBuilder`, `sql.Col<T>`, `sql.Column`, `sql.Table`, `sql.Row`, `sql.ToVal`/`FromVal`, `sql.Param`, clause helpers, `sql.Update`, `sql.Template<P>`, `sql.Dialect`, `sql.Error` |
| `sql.Db` service | Functions declare `needs { sql.Db } fails { sql.Error }` | Implemented by `sql.sqlite.Memory` / `sql.sqlite.Open` / `sql.pg.Pool` / `sql.Recorder(dialect)` layers provided by caller or tests |
| `sql.sqlite` (test) | `test_deps: [Dep { name: "sql.sqlite", source: .Blood, caps: [.Clock, .Fs, .Stdio] }]` + `Grant { via: ["sql.sqlite", "bsqlite"], caps: [.Clock, .Fs, .Stdio] }` | Verified manifest and `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }` test flow |
| `sql.pg` | Consumer-provided only; never a dependency of `linq` | Golden-SQL tests use `Query.build(sql.Dialect.Postgres)`; no server needed |
| `pkg/verify` (test, optional) | `test_deps` | Property tests / differential eager↔lazy equivalence (`verify.compare`) |
| `sql"..."` literal | Compiler-provided SQL interpolation with bound values | Verified in tests; useful in docs/examples, not needed to implement the builder |
| `@derive(sql.Table)` / `@derive(sql.Row)` | User table structs | `T.table()`, `T.cols()`, `T.cols_as(alias)`, `T.c()`, `T.pk()`, `T.table_name()`, `T.column_defs()`, `T.create_table_sql(dialect)`, `T.find/insert/update/delete` |

### Internal boundaries

| Boundary | Communication | Notes |
|---|---|---|
| `linq` eager core ↔ `linq.dsl` | Direct call of the same `Seq<T>` methods | `from_*` constructors return `Seq<T>` |
| `linq` eager ↔ `linq.lazy` | `VecIter<T>` from `Seq.into_vec`/`move seq.items`; `lazy.to_vec` → `Seq` | No shared iterator over borrowed slices |
| `linq` eager ↔ `linq.sql` | None at runtime; shared operator-name table/docs | Independent layers; SQL uses `sql` types |
| `linq.lazy` ↔ std iterators | `std.Iter<T>` impls; `std.Vec.extend`; `std.iter.filter_map_fold` | `for x in lazy` works; generic terminals use `while (std.Iter.next(...)) is .Some(x)` |
| `linq.sql` ↔ `pkg/sql` | `sql.Query` fragments in; `sql.Query.build` / `sql.Query.query_as` out | `sql.QueryBuilder` public API (`begin`, `lit`, `col`, `push_query`, `push_val`, `push_to_val`, `push_ident`, `finish`) verified usable from user packages |

---

## Suggested Build Order (dependency-driven)

| Phase | Build | Why now | Barrier / verified gate |
|---|---|---|---|
| **1. Scaffold + eager core** | `package.blood` (deps `sql`, test dep `sql.sqlite`), `Seq<T>`, `from_vec/from_slice/from_option/from_range/from_str`, `where`, `select`, `map_ref`, `take/skip/enumerate`, terminals (`to_vec`, `count`, `any`, `all`, `first`, `fold`) | Smallest end-to-end vertical slice across all source types in the eager requirement; locks naming table | `blood check`, `blood test`, `blood lint` clean on `Seq` + tests |
| **2. Eager breadth + slice layer** | `order_by/order_by_descending/then_by`, `group_by`, `distinct`, `select_many`, `zip`, `concat`, `reverse`, `union/intersect/except`, `sum_*/min_*/max_*/average_*` (per numeric type — no numeric traits), `to_map/to_set`; `[T]` free ops + `CountExt` scalar extension trait; `Map`/`Set` sources (`for_each`, `items_view`, `into_entries`) | Completes Form E + method-chain DSL breadth; exercises ownership decisions (Storable/Clone bounds) | Doctrine tests for each operator; no trait-generic-method use |
| **3. Lazy layer** | `Pred/Mapper/FilterMapper` traits; pass-through adapters (`TakeIt`, `SkipIt`, `Enumerate`, `Zip`, `Chain`); `FilterFn`; `FilterP/MapP/FilterMapP`; `VecIter<T>` (`T: Storable`); `OptionIter`; `Lazy<I,T>` wrapper + `move`-receiver methods; terminals (`map_collect`, `filter_collect`, `fold_iter`, `count_iter`) | Form L; independent of SQL; builds on `std.Iter` only | `for x in lazy`, `Vec.extend(move it)`, chain of policy adapters; `blood test` |
| **4. SQL builder core (pure build)** | `linq.sql.from(table)`, `SelectQ<T>`, predicate helpers over `sql.Col<T>` (eq/ne/lt/le/gt/ge/like/is_null/in_list/and/or), `order_by/limit/offset/distinct`, `to_query()` via `sql.QueryBuilder`, `build(dialect)` | Form S core; testes without any DB — highest-value/lowest-risk SQL work | Golden SQL tests: `Query.build(.Sqlite)` → `?`, `.Postgres` → `$1`; `sql.sqlite.Memory` integration; `@derive(sql.Table)` structs |
| **5. SQL execution + writes** | Execution wrappers `all/one/opt/first/scalar/exec` (`needs { sql.Db } fails { sql.Error }`); `InsertQ`/`UpdateQ`/`DeleteQ` (optionally delegate `UpdateQ` to `sql.Update`/`sql.patch_*`/`sql.FieldPatch`), projection rows via `@derive(sql.Row)` | Completion of Form S; depends on phase 4 and `sql.sqlite.Memory` test plumbing | Live SQLite tests for insert→select→update→delete; Postgres golden build; `sql.Recorder` call assertions |
| **6. Benchmarks, docs, publish readiness** | `bench_*` (eager vs lazy vs direct loop; allocation deltas via `blood bench --json` and `std.perf.heap_allocs`/`buffer_copies`), operator C# mapping doc, examples for four forms, `blood lint` cleanup, `README`, version/tag | Quality gates from PROJECT.md; depends on phases 1–5 | `blood bench` output + `blood profile --alloc`; `blood lint` zero findings; docs cover all four forms |

**Dependency notes:**
- Phases 1→2→4/5 are sequential; **phase 3 (lazy) can run in parallel with 2 or 4** once shared naming is fixed (it shares only std).
- Phase 4 depends on `sql` package only — start it as soon as phase 1 naming is settled; it does not depend on `Seq<T>`.
- Do not start phase 5 execution wrappers before golden-SQL tests (phase 4) exist: SQL text is the contract; execution on SQLite is the semantic check.

---

## Open Questions / Gaps

- **API surface naming for DSL vs eager**: whether `linq.from_vec(xs)` and `Seq.from_vec(xs)` are the same function (recommended) or `linq.dsl` wrappers; whether `from(...)`-style single-name construction should use `linq.from_vec/from_slice/...` (no overloading in Blood).
- **`std.Iter` generic map adapter**: whether a future Blood release lifts the `view_escapes` limitation for `fn(T) -> U`; policy traits cover the gap for now (track on every toolchain bump).
- **Borrowed-slice lazy iterator**: currently impossible (slice-holder mutation); re-test on each Blood update in case ownership lowering relaxes.
- **`sql.pg` live integration**: only golden `Query.build(.Postgres)` tests are planned; live PostgreSQL tests would need `sql.pg`/`tls` in test deps (out of scope for v1 CI).
- **Numeric generics**: no operator/num traits in Blood → `sum/min/max/average` must be implemented per numeric type (`u64`, `i64`, `f64`, …); decide exact supported list in planning.

---

## Sources

- **Primary (verified locally, Blood 0.0.23 toolchain):** `blood guide language|ownership|effects|std|packages|style|naming|traps|perf|testing`; `~/.blood/toolchains/v0.0.23/share/skill/{SKILL.md,references/language.md,references/traps.md,std.sig,pkg.sig}`.
- **Empirical probes** (`/tmp/opencode/linq-exp`, `/tmp/opencode/layoutexp`, `/tmp/opencode/sqlexp`, `/tmp/opencode/try*.blood`, `m*.blood`, `policy*.blood`, `lazy_wrap.blood`): all facts tagged "verified" were compiled with `blood check` and passed with `blood test`; negative results are exact compiler diagnostics (`unsupported:closure`, `LenderKilled`, `cannot_mutate_immutable_borrow`, `view_escapes`, `not_built_yet:trait_call`, `blanket_impl`, `unsupported_type`).
- **`pkg/sql` source and README** (`~/.cache/blood/v1/pkgs/4629c754…/`): `query.blood`, `clause.blood`, `table.blood`, `derive/{row,table,patch,params}.blood`, `README.md`.
- **Spatter (`rvcas/spatter`, `main` branch, read 2026-12-26):** `README.md`, `AGENTS.md`, `package.blood`, `src/{expr,select,table,derive_common,sql_ast,dialect}.blood`, `src/sqlite/*` — precedent for typed SQL builder over `pkg/sql` in Blood (MIT).
- **`awesome-blood` README:** linq entry as WIP; Spatter listed under typed SQL builders.
- **Web:** `https://blood-lang.org/llms.txt`; Context7 `/anomalyco/blood` docs (v0.0.19 snapshot: "No `dyn`, associated types or generic trait methods"; `std.Storable` semantics; `std.Iter<T>` topic); general LINQ architecture articles (IEnumerable lazy chaining, IQueryable/IQueryProvider/expression trees — not applicable to Blood).
- **GSD cache:** research-store entries for Blood iterator traps, LINQ semantics pitfalls, SQL builder pitfalls from sibling researchers (used as cross-check; all contradicted only where noted by direct probe: generic `fn(T)->U` map adapter fails `view_escapes` in 0.0.23).

---

*Architecture research for: `linq` — LINQ-style query library for Blood*
*Researched: 2026-12-26*
