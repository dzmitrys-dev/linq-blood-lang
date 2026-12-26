# linq

LINQ-style query library for Blood 0.0.23: one idiomatic, typed interface for data,
with a feature-complete eager `Seq<T>` pipeline over native Blood collections, a lazy
`std.Iter` core, and later phases adding a query DSL and a typed SQL builder.

> **Status: pre-alpha (Phase 3).** Form E (the eager `Seq<T>` core) is feature-complete:
> ordering (`order_by` / `order_by_descending` / `then_by` / `then_by_descending` and the
> `Ordered<T>` builder), `group_by`, joins (`join` / `group_join`), set operations
> (`distinct*` / `union*` / `intersect*` / `except*`), partitioning and generation
> operators, `linq.Num` with `sum` / `average`, fallible callbacks and `[T]` helpers
> (`CountExt<T>`). Form L (the lazy `std.Iter` core) is also in place:
> `linq.iter.from`, streaming zero-allocation adapters, explicit buffering adapters,
> policy `_with` forms, owning sources/converters, terminals with inline closures and
> the Result-item core (`collect_result`, `ok_values`, `err_values`). The method-chain
> query DSL `linq.query` and SQL builder `linq.sql` forms are later roadmap phases.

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

## Documentation

- [docs/contract.md](docs/contract.md) — semantic contract: Form E ownership/move
  rules, empty sequences, ties/ordering/NaN, errors, overflow/numeric policy, untrusted
  keys, borrowed-slice layer, and the Form L lazy one-shot cursor, streaming vs
  buffering, policy callbacks and Result-item core.
- [docs/operators.md](docs/operators.md) — canonical operator vocabulary (Phase 2 eager
  surface and Phase 3 Form L `linq.iter` surface), naming rules, C# System.Linq
  mapping tables (Form E and Form L) and explicit omissions.

## Roadmap

- **Phase 1 (done):** package scaffold, naming/semantics contract, eager `Seq<T>` core.
- **Phase 2 (done):** eager operator breadth — ordering (`order_by` / `then_by` and the
  `Ordered<T>` builder), `group_by`, joins, set operations, partitioning, generation,
  `linq.Num` / `sum` / `average`, fallible callbacks, `[T]` helpers.
- **Phase 3 (done):** lazy `std.Iter` core (`linq.iter`) — one-shot `Lazy<I, T>` cursor,
  streaming zero-allocation adapters, explicit buffering adapters, policy `_with`
  callbacks, sources/converters, terminals and Result-item core.
- **Phase 4:** method-chain query DSL (`linq.query`).
- **Phases 5–6:** typed SQL builder and execution over `pkg/sql` (`linq.sql`), SQLite and
  PostgreSQL.
- **Phase 7:** benchmarks, docs, examples and publish readiness.

Only the query DSL (`linq.query`) and SQL (`linq.sql`) forms remain later phases; see
[docs/operators.md](docs/operators.md) for the explicit omissions.

## License

MIT — see [LICENSE](LICENSE).
