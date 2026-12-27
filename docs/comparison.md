# How `linq` compares with `pkg/sql` and Spatter

Comparison checked on 2026-12-27 against `pkg/sql` 0.1.0 (Blood 0.0.24) and
[`rvcas/spatter`](https://github.com/rvcas/spatter) as described in its public repository.
All three are tools for writing SQL in Blood; they aim at different layers. Use this page to
choose, not as a scoreboard: the best pick depends on how much of your query is static and
which database you run.

## At a glance

| | `pkg/sql` | `linq.sql` | Spatter |
|---|---|---|---|
| Built into Blood | Yes, ships with Blood 0.0.24 | A package depending only on `pkg/sql` | Third-party package |
| What it is | Query fragments, binding, `Db`/transactions, derives for tables/rows/patches, migrations | Typed SQL builder plus in-memory eager/lazy/query-chain forms | Typed SQL builder with derive-based schema and query building |
| Databases | SQLite, PostgreSQL (and adapter interfaces) | Same `sql.Db` dialects; SQLite and PostgreSQL are tested | MySQL also supported per its README; SQLite and PostgreSQL supported |
| Dialect checking | Runtime capabilities via `DialectCaps` and deferred `sql.Error` | Same, with `build(dialect)`/`to_query_for(dialect)` gates | Compile-time dialect checks and separate dialect modules per its README |
| Migrations | `sql.migrate` | Not included; use `pkg/sql`/Kardio | Its own migration/schema tooling per its README |
| In-memory queries | None | Eager `Seq`, lazy `std.Iter`, query chain | None |
| Where it is stronger | The foundation: raw SQL fragments, bulk helpers, transactions, migrations, `Batch` and `Template` | One typed LINQ-style vocabulary across lists and SQL; optional-key comparisons; `for_update`; `excluded` upserts; live PostgreSQL test suite | MySQL, compile-time dialect rejection, and its own migration/query workflow |
| Where it is weaker / limits | No typed SELECT builder or LINQ operators | No migrations; no right/full joins, `distinct_on`, `ilike`, JSON operators, recursive CTEs or in-query IN chunking; SQL writes are single-statement unless split | No in-memory query forms; not the built-in Blood layer |

## What `pkg/sql` does better

- It is the runtime every other Blood SQL tool builds on: `sql.Query`, `sql.Db`, `sql.Recorder`,
  `sql.QueryBudget`/`SlowLog`, transactions and savepoints, `sql.batch`, `sql.migrate`, and the
  derive/row/patch system live there and work without `linq`.
- It exposes low-level escape hatches (`sql.frag`, `sql.Template`, raw `sql.exec`/`query_as`,
  `sql.insert_many_chunked`, `sql.load_many`) when a generated query is not the right shape.
- It owns schema/migrations, which `linq` deliberately does not duplicate.

## What `linq.sql` adds

- A typed builder over `pkg/sql` for `SELECT`, `INSERT`/upsert, `UPDATE` and `DELETE`: `count()`
  counts the rows the query returns, `desc()` matches PostgreSQL index order, integer
  `sum`/`avg` cast to the documented type, and typed foreign columns fail before the database.
- Typed `set_expr` updates (`age = age + 1`), `excluded(col)`/`do_update_excluded`, nullable
  comparisons (`eq_opt`...), `for_update` with `SKIP LOCKED`/`NOWAIT`, patch interop with
  `sql.Patch`/`sql.FieldPatch`, and `sql.Row` decoding on SQLite and live PostgreSQL.
- The same project also supplies the eager, lazy and query-chain forms for collections, so a
  Blood codebase can use one naming vocabulary for both lists and tables.

## What Spatter does better

- MySQL support and compile-time dialect checking are first-class in Spatter; `linq.sql` uses
  runtime `DialectCaps` and tests only SQLite and PostgreSQL (MySQL/DuckDB rendering is best-effort
  and untested).
- Spatter ships schema/migration ergonomics that `linq` leaves to `pkg/sql` or Kardio.
- If you want a Drizzle-like SQL builder specifically, Spatter is the closer tool; if you want
  LINQ-style collection pipelines as well, `linq` covers that.

## Links

- [`pkg/sql` source and docs](https://github.com/anomalyco/blood/tree/dev/pkg/sql)
- [`linq` SQL builder guide](sql-builder.md)
- [Spatter repository](https://github.com/rvcas/spatter)

Corrections are welcome: open an issue with the source and date of the claim.
