# linq

LINQ-style query library for Blood 0.0.24: one idiomatic, typed interface for data,
with a feature-complete eager `Seq<T>` pipeline over native Blood collections, a lazy
`std.Iter` core, a method-chain query DSL, and the Form S typed SQL builder.

> **Status: pre-alpha (Phase 5).** Form E (the eager `Seq<T>` core) is feature-complete:
> ordering (`order_by` / `order_by_descending` / `then_by` / `then_by_descending` and the
> `Ordered<T>` builder), `group_by`, joins (`join` / `group_join`), set operations
> (`distinct*` / `union*` / `intersect*` / `except*`), partitioning and generation
> operators, `linq.Num` with `sum` / `average`, fallible callbacks and `[T]` helpers
> (`CountExt<T>`). Form L (the lazy `std.Iter` core) is also in place:
> `linq.iter.from`, streaming zero-allocation adapters, explicit buffering adapters,
> policy `_with` forms, owning sources/converters, terminals with inline closures and
> the Result-item core (`collect_result`, `ok_values`, `err_values`). Form Q (the
> method-chain query DSL) is now in place: `linq.query` exposes `Query<T>` and
> `OrderedQuery<T>`, entries `linq.query.from` / `from_vec` / `from_slice` /
> `from_map` / `from_set` / `from_option` / `from_str` / `from_range` /
> `from_range_inclusive`, clauses `where` / `select` / `select_many` / `join` /
> `group_join` / `group_by` / `group_by_into` / `into` / `let_` / `distinct` /
> `distinct_by`, ordered queries with `order_by` / `order_by_descending` / `then_by` /
> `then_by_descending`, and terminals `to_vec` / `count` / `count_where` / `any` /
> `any_where` / `all_where` / `first` / `first_opt` / `first_or_default` / `each` /
> `aggregate`. Form Q evaluates eagerly immediately with no deferred plan and delegates
> to the shared eager core. Form S (the typed SQL builder) is now in place: `linq.sql`
> provides the typed `@derive(sql.Table)` / `sql.Col<T>` model, typed predicates, the
> SELECT builder with joins, grouping and aggregates, and extended SQL (CTEs,
> subqueries, set operations, scalar expressions), rendering dialect-aware SQL for
> SQLite and PostgreSQL with bound parameters entirely without a database. Writes,
> execution and transactions arrive in Phase 6.

## Install

The package targets Blood 0.0.24 (`toolchain: "0.0.24"`). Add it to a Blood package and
grant the one capability it needs:

```text
Dep { name: "linq", caps: [.Clock] }
```

`blood pkg add` prints the exact `Dep` and `Grant` lines for your manifest. The `.Clock`
capability is required by the transitive runtime dependency `pkg/sql` (the SQL interface
package); `pkg/sql` is the only runtime dependency of `linq`.

> **Test-only dependency caveat:** `sql.pg`, `pg`, `tls` and `tls.io` are declared as
> **test-only** dependencies of this repository and are never runtime dependencies of
> `linq`. Blood's PostgreSQL/TLS stack is pre-alpha and its cryptography/TLS is
> **unaudited**; consumers do not fetch or compile it.

## Quick start

```blood
linq.from_vec(std.slice.to_vec([1u64, 2, 3]))
    .where { x => x > 1 }
    .select { move x => x * 10 }
    .count()
```

Phase 2 additions — stable ordering, the `Ordered<T>` builder and numeric/grouping
terminals:

```blood
// Stable ordering; takes the first three in order.
let top = linq.from_vec(std.slice.to_vec([3u64, 1, 4, 1, 5]))
    .order_by { x => x }
    .take(3)
    .to_vec()

// Tie refinement with Ordered.then_by.
let rows = linq.from_vec(std.slice.to_vec([(1u64, 2u64), (1, 3), (2, 4)]))
    .order_by { r => r.0 }
    .then_by { r => r.1 }
    .to_vec()

// linq.Num terminals and grouping.
let total = linq.from_vec(std.slice.to_vec([1u64, 2, 3, 4])).sum()? // 10
let mean = linq.from_vec(std.slice.to_vec([1u64, 2, 3, 4])).average()? // 2.5
let groups = linq.from_vec(std.slice.to_vec([1u64, 2, 3, 4]))
    .group_by { x => x % 2 }
```

Form L (Phase 3) — lazy single-pass pipelines over any `std.Iter<T>`:

```blood
// Deferred streaming adapters: nothing is pulled until the terminal runs.
let out = linq.iter.from(0..10)
    .where({ x => x % 2 == 0 })
    .select({ move x => x * 10 })
    .take(3)
    .to_vec() // [0, 20, 40]

// Stateful callbacks use policy structs and the _with forms.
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

let policy_out = linq.iter.from(0..10)
    .where_with(Gt { n: 5 })
    .select_with(AddN { n: 100 })
    .filter_map_with(HalfEven { add: 1 })
    .to_vec() // [54, 55]
```

Owning sources/converters stage native collections and text for lazy pipelines:
`linq.iter.from_vec`, `from_slice`, `from_map`, `from_set`, `from_option`,
`from_str`, `from_chars`, and `from_char_indices`. Streaming adapters allocate nothing;
buffering adapters (`chunk`, `distinct`, `reverse`, `order_by`, `group_by`,
`distinct_by`) are explicit and allocate. See
[docs/contract.md](docs/contract.md) for the one-shot cursor semantics.

Form Q (Phase 4) — method-chain queries over the eager core:

```blood
// Immediate chain over a Vec: filtering and projection run at call time.
let evens = linq.query.from_vec(std.slice.to_vec([1u64, 2, 3, 4]))
    .where({ x => x % 2 == 0 })
    .select({ move x => x * 10 })
    .to_vec() // [20, 40]

// Ordered queries expose then_by for multi-key tie refinement.
let ordered = linq.query.from_vec(std.slice.to_vec([(1u64, 2u64), (1, 3), (2, 4)]))
    .order_by({ p => p.0 })
    .then_by({ p => p.1 })
    .to_vec() // [(1, 2), (1, 3), (2, 4)]

// let_ preserves the original element alongside a computed value: (T, U) tuples.
let pairs = linq.query.from_vec(std.slice.to_vec([1u64, 2, 3]))
    .let_({ x => x * 10 })
    .to_vec() // [(1, 10), (2, 20), (3, 30)]

// group_by_into applies an inline continuation over the grouped (K, Vec<T>) entries.
@derive(Copy, Eq, Show)
struct QRow {
    pub id: u64,
    pub k: u64
}
let counts = linq.query.from_vec(std.slice.to_vec([
        QRow { id: 1, k: 2 },
        QRow { id: 2, k: 1 },
        QRow { id: 3, k: 2 }
    ]))
    .group_by_into({ r => r.k }, { move g =>
        g.select({ move e => (e.0, e.1.len()) })
    })
    .to_vec() // [(2, 2), (1, 1)]
```

Form Q evaluates eagerly/immediately over `Seq<T>` with no deferred plan and delegates
to the shared eager operators; `Query<T>` and `OrderedQuery<T>` are move-only,
single-use wrappers. `let_` is the canonical name (there is no `with` alias), and
`all_where` is the predicate terminal (there is no predicate-less `all`). See
[docs/contract.md](docs/contract.md) for the Form Q semantic contract.

Form S (Phase 5) — typed SQL builder build path over `pkg/sql`:

```blood
@derive(sql.Table, Eq, Show)
@sql.Table(name: "users")
pub struct User {
    pub id: i64,
    pub email: str,
    pub bio: Option<str>,
    pub age: i64
}

let q = linq.sql.from<User>()
    .select(User.c().id)
    .select_as(User.c().email, "email")
    .where(linq.sql.eq(User.c().bio, Option<str>.None))
    .order_by(linq.sql.desc(User.c().id))
    .limit(10)

let (sqlite_sql, params) = q.build(.Sqlite)?
// SELECT "id", "email" AS "email" FROM "users" WHERE "bio" IS NULL ORDER BY "id" DESC NULLS LAST LIMIT ?

let (pg_sql, pg_params) = q.build(.Postgres)?
// SELECT "id", "email" AS "email" FROM "users" WHERE "bio" IS NULL ORDER BY "id" DESC NULLS LAST LIMIT $1
```

Every value is a bound `sql.Val` parameter and no database is required to build
SQL. `join` is the canonical inner join (`INNER JOIN`) with no second inner-join
alias; `count()` projects `COUNT(*) AS "count"`; nullable columns use strict
`Option` operands (`eq(col, None)` -> `IS NULL`, `ne(col, None)` -> `IS NOT
NULL`); empty `in_list` renders `1 = 0` and empty `not_in_list` renders `1 = 1`;
identifiers are validated and quoted through `pkg/sql`, and `LIKE` patterns are
not escaped (SQLite and PostgreSQL `LIKE` case sensitivity differs). Builds
enforce the dialect bind limit (`32,766` SQLite / `32,767` PostgreSQL) and
`to_query_for(dialect)` renders the dialect-native `sql.Query` for Phase 6
execution. See [docs/sql-builder.md](docs/sql-builder.md) for the full Form S
guide.

## Documentation

- [docs/sql-builder.md](docs/sql-builder.md) — Form S typed SQL builder guide:
  typed model/identifiers, predicates and Option/3VL, SELECT builder, joins,
  grouping and aggregates, extended SQL (CTEs, subqueries, set operations,
  scalar expressions), rendering/safety/bind limits/caching, pkg/sql
  boundaries, dialect differences, worked examples and limitations.
- [docs/contract.md](docs/contract.md) — semantic contract: Form E ownership/move
  rules, empty sequences, ties/ordering/NaN, errors, overflow/numeric policy, untrusted
  keys, borrowed-slice layer, the Form L lazy one-shot cursor, streaming vs buffering,
  policy callbacks and Result-item core, the Form Q query DSL contract (immediate
  evaluation, delegation, clauses, continuations, ordering metadata drop, terminals,
  limitations), and the Form S typed SQL builder contract (deferred errors,
  Option/3VL, SQL vs in-memory divergence, join/group/set-op rules, rendering
  invariants and bind limit, to_query/to_query_for execution contract, caching,
  pkg/sql boundaries).
- [docs/operators.md](docs/operators.md) — canonical operator vocabulary (Phase 2 eager
  surface, Phase 3 Form L `linq.iter` surface, Phase 4 Form Q `linq.query` vocabulary
  and Phase 5 Form S `linq.sql` vocabulary), naming rules, C# System.Linq mapping
  tables (Form E, Form L, Form Q and Form S) and explicit omissions.

## Roadmap

- **Phase 1 (done):** package scaffold, naming/semantics contract, eager `Seq<T>` core.
- **Phase 2 (done):** eager operator breadth — ordering (`order_by` / `then_by` and the
  `Ordered<T>` builder), `group_by`, joins, set operations, partitioning, generation,
  `linq.Num` / `sum` / `average`, fallible callbacks, `[T]` helpers.
- **Phase 3 (done):** lazy `std.Iter` core (`linq.iter`) — one-shot `Lazy<I, T>` cursor,
  streaming zero-allocation adapters, explicit buffering adapters, policy `_with`
  callbacks, sources/converters, terminals and Result-item core.
- **Phase 4 (done):** method-chain query DSL (`linq.query`) — `Query<T>` and
  `OrderedQuery<T>`, entries `linq.query.from` / `from_*`, the full Form Q clause and
  terminal vocabulary with eager parity to `Seq<T>`.
- **Phase 5 (done):** typed SQL builder (`linq.sql`) — typed `@derive(sql.Table)` /
  `sql.Col<T>` model, typed predicates with Option/3VL safety, SELECT builder with
  joins/grouping/aggregates, extended SQL (CTEs, subqueries, set operations, scalar
  expressions) and dialect-aware SQLite/PostgreSQL rendering with bound parameters,
  entirely without a database.
- **Phase 6:** SQL writes, execution and transactions over `pkg/sql` (SQLite and
  PostgreSQL).
- **Phase 7:** benchmarks, docs, examples and publish readiness.

SQL writes, execution and transactions (Phase 6) and quality/publish readiness
(Phase 7) remain; see [docs/operators.md](docs/operators.md) for the explicit
omissions.

## License

MIT — see [LICENSE](LICENSE).
