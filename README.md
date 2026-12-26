# linq

LINQ-style query library for Blood 0.0.23: one idiomatic, typed interface for data,
starting with an eager `Seq<T>` pipeline over native Blood collections and growing
toward lazy iteration, a query DSL and a typed SQL builder.

> **Status: pre-alpha (Phase 1).** The eager `Seq<T>` core is being built first:
> source constructors, the `where` / `filter_map` / `select` / `index` / `take` / `skip`
> pipeline, and the scalar/terminal surface. The lazy `linq.iter`, method-chain query
> DSL `linq.query` and SQL builder `linq.sql` forms are on the roadmap.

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

## Documentation

- [docs/contract.md](docs/contract.md) — semantic contract: ownership/move rules, empty
  sequences, ties/ordering/NaN, errors, overflow/numeric policy, untrusted keys.
- [docs/operators.md](docs/operators.md) — frozen canonical operator vocabulary,
  naming rules, C# System.Linq mapping frame and explicit omissions.

## Roadmap

- **Phase 1:** package scaffold, naming/semantics contract, eager `Seq<T>` core.
- **Phase 2:** eager operator breadth (`order_by`, `group_by`, joins, set operations),
  `linq.Num`, fallible callbacks, `[T]` helpers.
- **Phase 3:** lazy `std.Iter` core (`linq.iter`).
- **Phase 4:** method-chain query DSL (`linq.query`).
- **Phases 5–6:** typed SQL builder and execution over `pkg/sql` (`linq.sql`), SQLite and
  PostgreSQL.
- **Phase 7:** benchmarks, docs, examples and publish readiness.

Later-phase APIs are not part of the Phase 1 surface; see
[docs/operators.md](docs/operators.md) for the explicit omissions.

## License

MIT — see [LICENSE](LICENSE).
