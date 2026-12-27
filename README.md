# linq

LINQ-style query library for Blood 0.0.24: one idiomatic, typed interface for data,
with a feature-complete eager `Seq<T>` pipeline over native Blood collections, a lazy
`std.Iter` core, a method-chain query DSL, and the complete Form S typed SQL surface
(builder, write builders, execution helpers and transactions).

> **Status: v0.1.0 — Phase 7 (done).** All four API forms are complete in one package:
> Form E (`linq`, eager `Seq<T>`), Form L (`linq.iter`, lazy `std.Iter` adapters),
> Form Q (`linq.query`, method-chain query DSL) and Form S (`linq.sql`, typed SQL over
> `pkg/sql`). The project ships four runnable examples, 29 private benchmarks with a
> committed same-host baseline, an automated `///` doc-coverage audit, complete C#
> System.Linq mapping docs, and release packaging (`blood-resource.json`, MIT
> `LICENSE`, annotated tag `v0.1.0`). Blood 0.0.24 is pre-alpha; see
> [Limitations](#limitations).

Form E (the eager `Seq<T>` core) is feature-complete: ordering (`order_by` /
`order_by_descending` / `then_by` / `then_by_descending` and the `Ordered<T>`
builder), `group_by`, joins (`join` / `group_join`), set operations
(`distinct*` / `union*` / `intersect*` / `except*`), partitioning and generation
operators, `linq.Num` with `sum` / `average`, fallible callbacks and `[T]` helpers
(`CountExt<T>`). Form L (the lazy `std.Iter` core) provides `linq.iter.from`,
streaming zero-allocation adapters, explicit buffering adapters, policy `_with`
forms, owning sources/converters, terminals with inline closures and the
Result-item core (`collect_result`, `ok_values`, `err_values`). Form Q (the
method-chain query DSL) provides `linq.query` with `Query<T>` / `OrderedQuery<T>`,
the `from_*` entries, clauses (`where` / `select` / `select_many` / `join` /
`group_join` / `group_by` / `group_by_into` / `into` / `let_` / `distinct*`),
ordered queries and terminals, evaluating eagerly with no deferred plan. Form S
(the typed SQL surface) is complete: `linq.sql` provides the typed
`@derive(sql.Table)` / `sql.Col<T>` model and builder, typed predicates, the
SELECT builder with joins, grouping and aggregates, extended SQL (CTEs,
subqueries, set operations, scalar expressions), typed INSERT/upsert/UPDATE/DELETE
builders with guards and `RETURNING`, execution helpers (`exec`, `query_as`,
`query_one`, `query_opt`, `scalar`, `scalar_opt`) and transaction interop through
`pkg/sql`, rendering safe dialect-aware SQL for SQLite and PostgreSQL with bound
parameters.

## Install

The package targets Blood 0.0.24 (the root workspace pins
`toolchain: "0.0.24"`). Add it to a Blood package with:

```bash
blood pkg add github:dzmitrys-dev/linq-blood-lang@v0.1.0 --name linq --caps Clock
```

On a fresh package the first run without a matching grant prints:

```text
Grant { via: ["linq", "sql"], caps: [.Clock] }
```

and reports `authority approval required (no files modified)`. Add that `Grant`
line to your `package.blood` `grants:` (or add it up front) and re-run the command.
Always pass `--caps Clock`; without it the generated dependency entry omits the
capability. The resulting manifest lines are a complete `.Git` dependency pinned
to the release tag plus the transitive grant:

```text
Dep { name: "linq", source: .Git { url: "https://github.com/dzmitrys-dev/linq-blood-lang.git", tag: "v0.1.0" }, caps: [.Clock] }
Grant { via: ["linq", "sql"], caps: [.Clock] }
```

Keep the full `source: .Git { ... }` entry: a dependency line without a source
does not pass `blood pkg lock` for a fresh consumer. The `.Clock` capability is
required by the transitive runtime dependency `pkg/sql` (the SQL interface
package); `pkg/sql` is the only runtime dependency of `linq`. `package.blood`
deliberately omits a `caps` ceiling, so a consumer requests only `.Clock`
instead of all five test capabilities.

**Execution adapter manifest.** The build path (`build` / `to_sql` / `to_query` /
`to_query_for`) needs only the `linq` `Dep`/`Grant` above. Execution helpers
(`exec` / `query_*` / `scalar*` / `returning_*`) need an ambient `sql.Db`; a
consumer adds one adapter:

- SQLite (`sql.sqlite` is test-only in this repository; consumers add the adapter
  for runtime SQLite):

  ```text
  Dep { name: "sql.sqlite", source: .Blood, caps: [.Clock, .Fs, .Stdio] }
  Grant { via: ["sql.sqlite", "bsqlite"], caps: [.Clock, .Fs, .Stdio] }
  ```

  and provides `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }` when running
  the in-memory SQLite layer.

- PostgreSQL (`sql.pg` is consumer-supplied and test-only in this repository):

  ```text
  Dep { name: "sql.pg", source: .Blood, caps: [.Clock, .Fs, .Net, .Random] }
  Grant { via: ["sql.pg", "pg"], caps: [.Clock, .Fs, .Net, .Random] }
  Grant { via: ["sql.pg", "tls"], caps: [.Fs] }
  Grant { via: ["sql.pg", "pg", "tls.io"], caps: [.Fs, .Net] }
  ```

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

Eager operator breadth — stable ordering, the `Ordered<T>` builder and
numeric/grouping terminals:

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

Form L — lazy single-pass pipelines over any `std.Iter<T>`:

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

Form Q — method-chain queries over the eager core:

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

Form S — typed SQL builder, writes, execution and transactions over `pkg/sql`:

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
// (PostgreSQL uses $1 placeholders: ... LIMIT $1)
```

Every value is a bound `sql.Val` parameter and no database is required to build
SQL. `join` is the canonical inner join (`INNER JOIN`) with no second inner-join
alias; `count()` projects `COUNT(*) AS "count"`; nullable columns use strict
`Option` operands (`eq(col, None)` -> `IS NULL`, `ne(col, None)` -> `IS NOT
NULL`); empty `in_list` renders `1 = 0` and empty `not_in_list` renders `1 = 1`;
identifiers are validated and quoted through `pkg/sql`, and `LIKE` patterns are
not escaped (SQLite and PostgreSQL `LIKE` case sensitivity differs). Builds
enforce the dialect bind limit (`32,766` SQLite / `32,767` PostgreSQL) and
`to_query_for(dialect)` renders the dialect-native `sql.Query` for execution.
See [docs/sql-builder.md](docs/sql-builder.md) for the full Form S guide.

Typed writes, execution and transactions:

```blood
// Multi-row INSERT returning all rows (annotated binding).
let rows: Vec<User> = linq.sql.insert<User>()
    .set_many(User.c().id, [1i64, 2i64])
    .set_many(User.c().email, ["a@example.com", "b@example.com"])
    .set_many(User.c().bio, [Option<str>.None, Option<str>.None])
    .set_many(User.c().age, [30i64, 31i64])
    .returning_all()?;

// Upsert: conflict target + DO UPDATE assignment returning one row.
let upserted: User = linq.sql.insert<User>()
    .set(User.c().id, 1i64)
    .set(User.c().email, "a@example.com")
    .set(User.c().age, 31i64)
    .on_conflict(User.c().email)
    .do_update(User.c().age, 31i64)
    .returning_one()?;

// UPDATE with typed set/where_eq and RETURNING; DELETE with guard + RETURNING.
let updated: User = linq.sql.update<User>()
    .set(User.c().age, 32i64)
    .where_eq(User.c().id, 1i64)
    .returning_one()?;
let deleted: Vec<User> = linq.sql.delete<User>()
    .where_eq(User.c().id, 2i64)
    .returning_all()?;

// SELECT execution helpers with annotated bindings.
let found: Option<User> = linq.sql.from<User>()
    .where(linq.sql.eq(User.c().email, "a@example.com"))
    .query_opt()?;
let total: i64 = linq.sql.from<User>().count().scalar()?;

// Transactions are explicit pkg/sql transactions (no implicit transaction).
let inserted = sql.tx_write(|mut tx: sql.Tx| -> i64 {
    provide { sql.InTx(tx.id()) } {
        linq.sql.insert<User>()
            .set(User.c().id, 3i64)
            .set(User.c().email, "c@example.com")
            .exec()?
    }
})?;
```

The same builders render both dialects: SQLite uses `?` placeholders and PostgreSQL
`$1`, `$2`, ...; `InsertQ`/`UpdateQ`/`DeleteQ` default `RETURNING <R.columns()>` for
`returning_*<R>` unless `returning_star()` is called. `build`/`to_query_for` enforce
`DialectCaps` gates (`has_returning`, `has_on_conflict`, `has_set_default`) and the
bind limit (`32,766` SQLite / `32,767` PostgreSQL); there is no auto-chunking (split
batches or use `pkg/sql` `sql.insert_many_chunked`). `UpdateQ.to_query()` is a preview
that re-encodes rendered SQL (skipping quoted/commented literals and dollar-quotes)
with an unquoted raw-`sql.frag` placeholder caveat; execute with
`exec`/`returning_*`/`build`. There is no `SelectQ.exec` and no free execution
function in `linq.sql`; bind results to annotated locals because Blood 0.0.24 requires
all type arguments on generic-receiver methods. Upsert v1 has no `excluded` references,
conflict `WHERE`/target filters/partial indexes or multi-row chunking. PostgreSQL is
covered in tests by golden `.Postgres` SQL, `sql.Recorder(.Postgres)` and a test-only
`sql.pg` compile smoke — live PostgreSQL is optional/CI only (no server in the default
suite); MySQL/DuckDB runtime support is untested in v1. Use
`PoolConfig { stmt_cache: .Off }` with PgBouncer.

## Examples

Four runnable examples live outside the library package in the workspace member
`examples` (`examples/package.blood`, path dependency on `linq` and a runtime
`sql.sqlite` dependency for the SQL example). The root `workspace.blood` lists
`members: [".", "examples"]`; the library package itself keeps no `entry` or
`main()`. Run them from the repository root:

```bash
blood run examples.eager.main   # eager sum: 6
blood run examples.lazy.main    # lazy total: 60
blood run examples.query.main   # query evens: 2
blood run examples.sql.main     # sql rows: 1
```

- `examples/src/eager.blood` — Form E: `from_vec` / `where` / `sum`.
- `examples/src/lazy.blood` — Form L: `linq.iter.from` / `where` / `select` / `take` / `aggregate`.
- `examples/src/query.blood` — Form Q: `linq.query.from_vec` / `where` / `select` / `to_vec`.
- `examples/src/sql.blood` — Form S: typed `@derive(sql.Table)` model, `sql.sqlite.Memory`
  (`provide { std.sys.Clock.Fixed, sql.sqlite.Memory }`), `linq.sql.insert`, `linq.sql.from`,
  `where` and `query_as`.

Example assertion tests live in `examples/src/example_tests.blood` and run as part of
the workspace `blood test` suite.

## Benchmarks

The benchmark suite compares direct loops, eager `Seq<T>` pipelines and lazy
`linq.iter` pipelines, and measures buffering adapter allocations separately from
streaming zero-allocation proofs. Full methodology, environment, tables and
limitations are in [docs/benchmarks.md](docs/benchmarks.md), with a committed
same-host baseline at `benchmarks/baseline.json`:

```bash
blood bench -k bench_ --json
blood bench -k bench_ --samples 5 --save benchmarks/baseline.json
blood bench -k bench_ --samples 5 --compare benchmarks/baseline.json
blood test -k "lazy zero allocation"
blood test -k "lazy buffering allocates"
blood profile examples.eager.main --alloc
```

The 29 private `bench_*` functions live in the workspace member at
`examples/src/bench.blood` (outside the library package, so downstream consumers
do not compile benchmark-only `std.perf` host code). The baseline is
machine-dependent: use same-host comparisons only, not as a cross-machine or CI
performance gate.

## Development and quality gates

Run from the repository root (workspace root) on Blood 0.0.24:

```bash
blood check
blood test
blood test --release
blood lint
blood pkg lock --offline
python3 scripts/doc_audit.py
```

Expected results in this repository:

- `blood check` — `ok: check`
- `blood test` and `blood test --release` — all tests pass (`failed=0`)
- `blood lint` — `ok: 0 lint findings`
- `blood pkg lock --offline` — `pkg: 9 verified dependencies`
- `python3 scripts/doc_audit.py` — exit 0 (zero undocumented public items, C# analogues,
  failure/laziness notes and examples; mapping verified)

`scripts/doc_audit.py` is a dev-only Python 3 script (stdlib only) over non-test
`src/*.blood` and `docs/operators.md`; Python 3 is not a runtime or build dependency
of the package. Its unit tests run with
`python3 -m unittest discover -s scripts -p 'test_*.py'`. Also run the four examples
and benchmark commands listed above.

## Documentation

- [docs/operators.md](docs/operators.md) — canonical operator vocabulary for all four
  forms (eager surface, Form L `linq.iter` surface, Form Q `linq.query` vocabulary and
  Form S `linq.sql` vocabulary including write builders, execution helpers and
  transactions interop), naming rules, the complete C# System.Linq mapping tables
  (Forms E/L/Q/S including Form S type names `CompareOp`, `TextKind`, `ConflictMode`,
  `Cte`, `SetOp`) and explicit omissions.
- [docs/contract.md](docs/contract.md) — semantic contract: Form E ownership/move
  rules, empty sequences, ties/ordering/NaN, errors, overflow/numeric policy, untrusted
  keys, borrowed-slice layer, the Form L lazy one-shot cursor, streaming vs buffering,
  policy callbacks and Result-item core, the Form Q query DSL contract (immediate
  evaluation, delegation, clauses, continuations, ordering metadata drop, terminals,
  limitations), and the Form S typed SQL contract (deferred errors, Option/3VL,
  SQL vs in-memory divergence, join/group/set-op rules, write/upsert/update/patch/
  delete rules and guards, execution contract, transactions/`sql.InTx`, dialects/
  bind limits/caps, pkg/sql interop, consumer manifest, rendering invariants and
  to_query/to_query_for execution contract, caching).
- [docs/sql-builder.md](docs/sql-builder.md) — Form S typed SQL guide: typed
  model/identifiers, predicates and Option/3VL, SELECT builder, joins, grouping
  and aggregates, extended SQL (CTEs, subqueries, set operations, scalar
  expressions), write builders (INSERT/upsert, UPDATE/patch, DELETE with guards
  and `RETURNING`), execution helpers, transactions, PostgreSQL/live integration,
  pkg/sql interop boundaries, consumer manifest/grants, rendering/safety/bind
  limits/caching, dialect differences, worked examples and limitations.
- [docs/benchmarks.md](docs/benchmarks.md) — benchmark methodology, environment,
  reproducing commands, latency/allocation results, buffering measurements, streaming
  `@budget` proofs, baseline caveat and profile notes.
- [blood-resource.json](blood-resource.json) — validated HOL Blood resource manifest
  (spec 1.1.0) describing the package URL, version, license, tested toolchain,
  maintainers and usage.
- [LICENSE](LICENSE) — MIT license.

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
- **Phase 6 (done):** SQL writes, execution and transactions (`linq.sql`) —
  typed INSERT/upsert/UPDATE/patch/DELETE builders with guards and `RETURNING`,
  execution helpers (`exec` / `query_as` / `query_one` / `query_opt` / `scalar` /
  `scalar_opt`), explicit `pkg/sql` transaction interop (`sql.tx` / `tx_write` /
  `tx_with` / `InTx` / `savepoint` / `tx_retry*`), SQLite Memory integration and
  PostgreSQL golden/`sql.Recorder` coverage with test-only `sql.pg`; all four API
  forms exposed from one package.
- **Phase 7 (done):** quality gates, docs/examples/benchmarks and publish readiness —
  `///` docs and automated doc audit, complete C# mapping, four workspace examples,
  29 allocation benchmarks with `docs/benchmarks.md` and same-host baseline,
  `blood-resource.json`, final README, annotated tag `v0.1.0` and fresh-consumer
  install smoke, plus a read-only prepared `awesome-blood` listing diff.

## Limitations

- **Pre-alpha toolchain:** Blood 0.0.24 and this package are pre-alpha with no
  backward-compatibility guarantee before 1.0; pin the toolchain and re-check on each
  compiler bump.
- **PostgreSQL:** live PostgreSQL is optional/CI only (the default suite has no
  server); coverage uses golden `.Postgres` SQL, `sql.Recorder(.Postgres)` and a
  test-only `sql.pg` compile smoke. `sql.pg`/`pg`/`tls`/`tls.io` are test-only in this
  repository and carry **unaudited** crypto/TLS — consumers supply them explicitly and
  must not treat them as production-ready. MySQL/DuckDB runtime support is untested in
  v1.
- **SQL bind limits:** no automatic chunking; split batches or use
  `sql.insert_many_chunked` when approaching the dialect bind limit (`32,766` SQLite /
  `32,767` PostgreSQL). Empty IN lists render `1 = 0` / `1 = 1`, and `LIKE` patterns
  are not escaped (dialect case sensitivity differs).
- **Writes:** upsert v1 has no `excluded` references, conflict `WHERE`/target filters,
  partial indexes or multi-row chunking. `UpdateQ.to_query()` is a preview and carries
  the raw `sql.frag` placeholder caveat; execute with `exec`/`returning_*`/`build`.
  There is no `SelectQ.exec` and no free execution function in `linq.sql`; bind
  results to annotated locals because Blood 0.0.24 requires all type arguments on
  generic-receiver methods.
- **Benchmarks:** `benchmarks/baseline.json` is machine-dependent and same-host only;
  there is no CI benchmark gate, hardware counters were not collected, and latency
  varies with host load/frequency.
- **Examples layout:** the `examples` workspace member declares `sql.sqlite` as a
  runtime dependency for the SQL example; the library package's runtime dependency
  remains only `pkg/sql`.
- **Docs examples:** snippets assume an ambient database only where execution helpers
  are shown; build-only examples need no database and no extra capability.

## License

MIT — see [LICENSE](LICENSE).
