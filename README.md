# linq

LINQ-style query library for Blood 0.0.23: one idiomatic, typed interface for data,
with a feature-complete eager `Seq<T>` pipeline over native Blood collections and
later phases adding lazy iteration, a query DSL and a typed SQL builder.

> **Status: pre-alpha (Phase 2).** Form E (the eager `Seq<T>` core) is feature-complete:
> ordering (`order_by` / `order_by_descending` / `then_by` / `then_by_descending` and the
> `Ordered<T>` builder), `group_by`, joins (`join` / `group_join`), set operations
> (`distinct*` / `union*` / `intersect*` / `except*`), partitioning and generation
> operators, `linq.Num` with `sum` / `average`, fallible callbacks and `[T]` helpers
> (`CountExt<T>`). The lazy `linq.iter`, method-chain query DSL `linq.query` and SQL
> builder `linq.sql` forms are later roadmap phases.

## Install

The package targets Blood 0.0.23 (`toolchain: "0.0.23"`). Add it to a Blood package and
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

## Documentation

- [docs/contract.md](docs/contract.md) — semantic contract: ownership/move rules, empty
  sequences, ties/ordering/NaN, errors, overflow/numeric policy, untrusted keys,
  borrowed-slice layer.
- [docs/operators.md](docs/operators.md) — canonical operator vocabulary (complete
  Phase 2 eager surface), naming rules, C# System.Linq mapping table and explicit
  omissions.

## Roadmap

- **Phase 1 (done):** package scaffold, naming/semantics contract, eager `Seq<T>` core.
- **Phase 2 (done):** eager operator breadth — ordering (`order_by` / `then_by` and the
  `Ordered<T>` builder), `group_by`, joins, set operations, partitioning, generation,
  `linq.Num` / `sum` / `average`, fallible callbacks, `[T]` helpers.
- **Phase 3:** lazy `std.Iter` core (`linq.iter`).
- **Phase 4:** method-chain query DSL (`linq.query`).
- **Phases 5–6:** typed SQL builder and execution over `pkg/sql` (`linq.sql`), SQLite and
  PostgreSQL.
- **Phase 7:** benchmarks, docs, examples and publish readiness.

Later-phase APIs (lazy `linq.iter`, query DSL `linq.query`, SQL `linq.sql`) are not part
of the Phase 2 surface; see [docs/operators.md](docs/operators.md) for the explicit
omissions.

## License

MIT — see [LICENSE](LICENSE).
