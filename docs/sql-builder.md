# Typed SQL builder (Form S)

Form S is the typed SQL surface of `linq`, implemented in namespace `linq.sql`
(`src/sql_expr.blood` and `src/sql_select.blood`) over the runtime dependency
`pkg/sql`. It lets a Blood 0.0.24 developer model tables and columns with
`@derive(sql.Table)` / `sql.Col<T>` and build complete SELECT queries —
predicates, projections, joins, grouping and aggregates, subqueries, CTEs, set
operations and scalar expressions — rendering safe, dialect-aware SQL with
bound parameters, entirely without a database.

Semantic rules are frozen in
[docs/contract.md](contract.md#typed-sql-builder-form-s); the operator
vocabulary, naming rules and C# System.Linq mapping live in
[docs/operators.md](operators.md#form-s-typed-sql-vocabulary-linqsql).

## Overview

Phase 5 ships the **build path** only: a typed table/column model plus a
complete SELECT builder rendered to `(str, Vec<sql.Val>)` through
`build(dialect)`, `to_sql(dialect)`, `to_query()`, `to_query_for(dialect)` and
`with_prepare(mode)`. Building a query never opens a connection and never
requires a database server. The builder is fully usable for golden-SQL checks,
query composition, previews and prepared-statement planning.

Writes, execution and transactions (`INSERT`/`UPDATE`/`DELETE`/upsert/returning,
`sql.Db` helpers, `sql.tx*`, `sql.Patch`/`sql.FieldPatch`) belong to Phase 6;
`linq.sql` does not execute queries in Phase 5.

The runtime dependency of `linq` is `pkg/sql` only (`.Clock` capability). Test
code uses the test-only `pkg/sql.sqlite` (`sql.sqlite.Memory`) and
`pkg/sql.pg` dependencies; `sql.pg` pulls `pg`, `tls` and `tls.io`, whose
cryptography/TLS is pre-alpha and **unaudited**, and is never a runtime
dependency or imported by non-test library sources.

## Typed model

Form S reuses the `pkg/sql` schema model — there is no second schema,
derive or migration system:

- `@derive(sql.Table)` on a struct generates the typed table handles.
- `@sql.Table(name: "...")` sets the SQL table name.
- `T.c()` returns the typed column record (`id: sql.Col<i64>`,
  `email: sql.Col<str>`, `bio: sql.Col<Option<str>>`, ...).
- `T.pk()`, `T.pk_column()`, `T.table_name()`, `T.table()`, `T.cols()`,
  `T.cols_as(alias)`, `T.column_defs()` and `T.create_table_sql(dialect)` come
  from the same derive. `T.create_table_sql(.Sqlite)` is convenient for test
  schema setup; migrations stay with `sql.migrate` in `pkg/sql`.
- `linq.sql.col(c)` produces a bare `Expr<T>` (`"name"`), and
  `linq.sql.col_as(c, "alias")` produces an alias-qualified `Expr<T>`
  (`"alias"."name"`) through `sql.Col.of`, which keeps the static-shape flag.
  Bare `T.c().col` renders `"col"` without a table qualifier.

### Identifiers and alias validation

Identifiers (table aliases, output aliases, CTE names, `from_cte` names and
`sql.ident` handles) are validated by `pkg/sql` through `push_ident` /
`validate_ident`: they must match `^[A-Za-z_][A-Za-z0-9_]*$` and be at most
128 bytes. Validation is deferred: an invalid identifier records
`sql.Error.Usage` and surfaces at `build` / `to_sql` (or as a non-ok
`to_query()`), never on the builder call itself. Valid identifiers are rendered
double-quoted on SQLite and PostgreSQL (backticks on MySQL).

Examples:

- Valid: `U_1`, `a` repeated 128 times, `users`, `active`, `count`.
- Invalid (deferred `sql.Error.Usage`): `""` (empty), `"a b"` (space),
  `"a;b"` (semicolon), `"a.b"` (dot), `"\"q\""` (quote), `"1a"` (leading
  digit), `"ãlias"` (non-ASCII), `"a"` repeated 129 times (over 128 bytes).

## Predicates

Predicates are built by functions in `namespace linq.sql` and return a
`sql.Query`; every value operand is bound as a `sql.Val` parameter, never
interpolated into SQL text.

- Comparisons: `eq`, `ne`, `lt`, `le`, `gt`, `ge`.
- Pattern matching: `like`, `not_like` (pattern bound as a text parameter).
- Null checks: `is_null`, `is_not_null` (emit no parameter).
- Membership: `in_list`, `not_in_list` (delegate to `pkg/sql`).
- Range: `between(lo, hi)` (both bounds bound as parameters).
- Logic: `and`, `or`, `not`.
- Column-to-column / expression-to-expression: the second operand may be a
  `sql.Col<T>` or an `Expr<T>` (e.g. `eq(col_as(Order.c().user_id, "o"),
  col_as(User.c().id, "u"))` renders `"o"."user_id" = "u"."id"` with no
  parameter).
- Optional filters: `opt(Option<T>, T -> sql.Query)` returns an empty query for
  `None` without invoking the closure; `where_if(cond, pred)` returns `pred`
  when `cond` is true and an empty query when `cond` is false and `pred` is ok.

### Strict `Option` typing and 3VL

The operand type is tied to the column type `T` by the `Operand<T>` and
`ColumnRef<T>` traits, with no blanket or implicit unwrapping:

- `Col<Option<U>>` requires `Option<U>` operands: write
  `Option<str>.Some("x")` / `Option<str>.None`, not a bare `str`.
- `eq(col, None)` renders `col IS NULL`; `ne(col, None)` renders
  `col IS NOT NULL`.
- Ordering comparisons (`lt`/`le`/`gt`/`ge`) and `between` with a `None`
  operand record deferred `sql.Error.Usage`; they never render `= NULL` or
  `op NULL`.
- Empty `in_list` renders `1 = 0`; empty `not_in_list` renders `1 = 1`.
- Lists containing `NULL` elements follow standard SQL three-valued logic
  (3VL) through bound values.

SQL `NULL` comparison semantics differ from in-memory `Option` equality:
`NULL = NULL` is unknown, so a SQL filter matches only rows the three-valued
logic evaluates to true. Use `is_null` / `is_not_null` or `Option` equality
mapping explicitly.

### LIKE caveats

`like` and `not_like` bind the pattern as a parameter but do **not** escape `%`
or `_` wildcards; caller-supplied values containing wildcard characters change
the match semantics. SQLite `LIKE` is ASCII case-insensitive while PostgreSQL
`LIKE` is case-sensitive, and `ilike`, `contains`, `starts_with` and
`ends_with` helpers do not exist in Phase 5.

## SELECT builder

`SelectQ<T>` is the move-chain SELECT builder. Methods consume `move q`;
`to_query`, `to_query_for`, `build` and `to_sql` read-borrow `q`, so one
builder renders both dialects without cloning.

### Sources and projections

- `linq.sql.from<T>()` starts from `T.table()` with the default `T.cols()`
  projection.
- `linq.sql.from_as<T>(alias)` renders `FROM "table" AS "alias"` with aliased
  default projections `T.cols_as(alias)`.
- `linq.sql.from_query<T>(source)` starts from a trusted `sql.Query` source
  with default `*`; an empty source records deferred `sql.Error.Usage`.
- `linq.sql.from_cte<T>(name)` starts from a CTE name (`FROM "name"`) with
  default `*`.
- `linq.sql.from_subquery<T, U>(sub, alias)` starts from
  `FROM (<sub>) AS "alias"` with default `*`.
- `select(col)`, `select_as(col, alias)` and `select_query(raw)` add
  projections. The first explicit projection replaces the default columns;
  later calls append. `select_query` is a trusted-query escape hatch (for
  example `T.cols_as(alias)`).

### Clauses

- `distinct()` emits `SELECT DISTINCT`.
- `where(pred)` and `where_if(cond, pred)` append predicates; multiple `where`
  predicates combine with `AND` through `pkg/sql`.
- `order_by(item)` appends an ordering item. `asc(col)` and `desc(col)` default
  to explicit `NULLS LAST`; `order(col, sql.Dir, sql.Nulls)` selects direction
  and null placement explicitly. Explicit `NULLS FIRST`/`NULLS LAST` is not
  supported on MySQL.
- `limit(n)` and `offset(n)` bind `u64` values as parameters. Offset without a
  limit renders dialect-native forms: `LIMIT -1 OFFSET ?` on SQLite, `OFFSET
  $n` on PostgreSQL; `to_query()` uses the dialect-neutral `LIMIT ? OFFSET ?`
  with sentinel `9223372036854775807`; MySQL renders a huge-literal form that
  is best-effort and untested.
- `first()` sets or overrides `LIMIT 1` (a bound parameter).
- `count()` replaces projections with `COUNT(*) AS "count"` (the quoted alias
  is a portable `sql.Row` column name), clears `distinct`, ordering, `limit`
  and `offset`, keeps `from`, joins, `where`, `group_by`, `having` and CTEs,
  and returns `SelectQ<u64>`. Calling `count()` on a compound set-operation
  query records deferred `sql.Error.Usage`.

### Rendering entry points

- `build(dialect)` returns `(str, Vec<sql.Val>) fails { sql.Error }`, applies
  dialect gates and the bind limit, and returns `sql.Error.Usage` on failure.
- `to_sql(dialect)` returns the SQL text only, applying the same gates and
  checks.
- `to_query()` returns a dialect-neutral `sql.Query` for preview and
  composition; it does not apply dialect gates or the bind limit.
- `to_query_for(dialect)` returns a dialect-native `sql.Query` (SQLite
  `LIMIT -1 OFFSET ?`, PostgreSQL bare `OFFSET $n`) and returns an errored
  `sql.Query` when gates or the bind limit fail while preserving
  `PrepareMode`.
- `with_prepare(mode)` attaches a `sql.PrepareMode`
  (`Auto`/`Always`/`Never`) that propagates through `to_query`,
  `to_query_for` and `build`.

### Empty predicate semantics

An empty ok predicate is omitted explicitly and no `WHERE` is emitted; an
errored predicate is always preserved so its deferred `sql.Error` surfaces at
`build` / `to_sql`. A chain of optional filters (`where_if(false, ...)` or
`opt(None, ...)`) may therefore yield a query without `WHERE` by design, and
errors are never silently lost.

## Joins

`join(table, alias, on)` is the single canonical inner join (C# `Join`
analogue) and renders `INNER JOIN <table> AS "alias" ON <on>`. There is no
second inner-join alias. `left_join(table, alias, on)` renders `LEFT JOIN
<table> AS "alias" ON <on>`. Right and full joins are out of v1.

- Table handles come from `T.table()` or a validated `sql.ident("name")`
  (for example a CTE).
- `alias` passes through `push_ident` (validated and quoted at build;
  invalid aliases record deferred `sql.Error.Usage`).
- The ON predicate is a typed predicate using `col_as(...)` alias-qualified
  columns; an empty or errored ON records deferred `sql.Error.Usage`.
- Joins render in call order and preserve parameter order with PostgreSQL `$n`
  rebasing.
- Use alias-qualified projections (`col_as` / `select_as`) in joined queries:
  bare `T.c().col` renders `"col"` and can be ambiguous when tables share
  column names.

```blood
linq.sql.from_as<User>("u")
    .join(Order.table(), "o", linq.sql.eq(
        linq.sql.col_as(Order.c().user_id, "o"),
        linq.sql.col_as(User.c().id, "u")
    ))
    .select(linq.sql.col_as(User.c().email, "u"))
    .select_as(linq.sql.col_as(Order.c().total, "o"), "total")
```

## Grouping and aggregates

- `group_by(col)` appends a `GROUP BY` column; chained calls add columns in
  call order.
- `having(pred)` appends a `HAVING` predicate; multiple predicates combine
  with `AND` through `sql.and_all` (a single predicate renders unwrapped, two
  or more are parenthesized).
- Typed aggregate expressions: `count_all()` (`COUNT(*)`), `count(col)`
  (`COUNT(col)`), `sum(col)` (typed by the column/expression `T`), `avg(col)`
  (`Expr<f64>`), `min(col)` and `max(col)`. They accept columns or
  `Expr<T>` values and are usable in `select_as(...)`, `having(...)` and
  `order_by(asc/desc(agg))`.

SQL NULL and empty-set semantics differ from in-memory sequence aggregates:

- `COUNT(*)` counts rows including NULLs; `COUNT(col)` ignores NULLs.
- `SUM`, `AVG`, `MIN` and `MAX` ignore NULL inputs and return SQL `NULL` on an
  empty or all-NULL input, so decode with `Option` where appropriate.
- SQL requires non-aggregated projected columns to be grouped. The builder
  does not validate this grouping; the database rejects invalid SQL.
- PostgreSQL `SUM` and `AVG` result types depend on the argument column type
  mapped by `@derive(sql.Table)`, and `pkg/sql.pg` decodes them accordingly
  (`INT2`/`INT4`/`INT8` → `Val.Int`, `FLOAT4`/`FLOAT8` → `Val.Real`, `NUMERIC`
  → `Val.Text`):
  - `i8`/`i16`/`i32`/`u8`/`u16` map to `INTEGER`: `SUM` returns `BIGINT`
    (`Val.Int`) and `AVG` returns `NUMERIC` (`Val.Text`).
  - `i64`/`u32`/`u64` map to `BIGINT`: both `SUM` and `AVG` return `NUMERIC`
    (`Val.Text`).
  - `f32` maps to `REAL`: `SUM` returns `REAL` (`Val.Real`) and `AVG` returns
    `DOUBLE PRECISION` (`Val.Real`).
  - `f64` maps to `DOUBLE PRECISION`: both `SUM` and `AVG` return
    `DOUBLE PRECISION` (`Val.Real`).
  `Option<T>` columns use the same underlying type; `MIN`/`MAX` preserve the
  argument type (`INTEGER`/`BIGINT` → `Val.Int`, `REAL`/`DOUBLE PRECISION` →
  `Val.Real`). Decoding aggregate results on PostgreSQL is a Phase 6 caveat.

## Extended SQL

### Subqueries

- `exists(sub)` renders `EXISTS (<sub>)` for a built `SelectQ<U>` (C# `Any`
  over a correlated subquery).
- `in_subquery(col, sub)` renders `<col> IN (<sub>)` (C# `Contains` over a
  subquery).
- Subqueries are spliced through `push_query`, so holes rebase and deferred
  errors propagate. Correlated references use `col_as(col, "outer_alias")`.

### CTEs and derived sources

- `cte(name, sub)` defines a common table expression `WITH <name> AS
  (<body>)`; attach it with `SelectQ.with(cte_def)`. Chained `with` calls keep
  definition order. Definitions render before single and compound queries and
  combine with the outer tail.
- `from_cte<T>(name)` reads from a CTE with default `*`.
- `from_query<T>(source)` adapts a trusted `sql.Query` derived source and
  `from_subquery<T, U>(sub, alias)` wraps a built SELECT as
  `FROM (<sub>) AS "alias"`.
- `WITH RECURSIVE` is not supported in v1, and CTE column lists are not
  supported.

### Set operations

`union`, `union_all`, `intersect`, `intersect_all`, `except` and `except_all`
build compound queries. Outer `order_by`, `limit`, `offset`, `first`, `with`
and `with_prepare` apply to the whole compound; `$n` placeholders rebase
across arms.

Restrictions (recorded as deferred `sql.Error.Usage`):

- A first arm with a tail (ordering, limit, offset) before a set operation is
  rejected; apply the tail after the set operation instead.
- The second arm cannot be compound, cannot carry CTEs, and cannot carry a
  tail.
- `count()` on a compound is rejected.
- Clause mutators after a set operation (`select`, `select_as`, `select_query`,
  `distinct`, `where`, `where_if`, `group_by`, `having`, `join`, `left_join`)
  are rejected with deferred `sql.Error.Usage`; apply clauses to the arms
  before combining, or wrap the compound in a subquery.
- `INTERSECT ALL` and `EXCEPT ALL` are gated on SQLite with deferred
  `sql.Error.Usage` (an explicit dialect check because `sql.DialectCaps` has
  no set-operation `ALL` flag); both render on PostgreSQL. `UNION ALL` works
  on both SQLite and PostgreSQL.
- Mixed set-operation precedence differs between dialects: SQLite evaluates
  set operators left-to-right, while PostgreSQL binds `INTERSECT` tighter than
  `UNION`/`EXCEPT`. Wrap mixed operations in a subquery (or `from_subquery`)
  when the grouping must match across dialects.

### Scalar expressions and CASE

- Arithmetic: `add`, `sub`, `mul` and `div` render parenthesized expressions
  (`("total" + ?)`), so nesting never relies on SQL precedence.
- Text functions: `lower(col)` and `upper(col)` accept text columns or
  expressions (`str` / `Option<str>` via `TextKind`).
- Null fallback: `coalesce(a, b)` renders `COALESCE(a, b)`.
- Simple `CASE`: `case_of(base).when(value, result).when(...).else_(result)`
  renders `CASE <base> WHEN ? THEN ? ... ELSE ? END`; finish with `.end()` for
  `Expr<Option<T>>` without `ELSE`.
- Searched `CASE`: `case_when(cond, result).when(cond, result)...else_(result)`
  renders `CASE WHEN <cond> THEN ? ... ELSE ? END`; finish with `.end()` for
  `Expr<Option<T>>` without `ELSE`.
- Every literal WHEN/THEN/ELSE value is bound as a parameter; columns and
  expressions render as SQL text. `Expr.to_query()`, `Expr.build(dialect)` and
  `Expr.to_sql(dialect)` expose the rendered expression.

## Rendering, safety and caching

### Safety invariants

- Placeholders are `?` on SQLite and `$1`, `$2`, ... on PostgreSQL, produced
  exclusively by `sql.Query.build(dialect)`.
- Identifiers are double-quoted on SQLite and PostgreSQL by `pkg/sql`.
- Every value is a bound `sql.Val` parameter and never appears in SQL text.
- Identifiers come only from typed `Col`/`Table` handles or validated
  `sql.ident` / `push_ident` input.
- **Trusted `sql.Query` boundary.** Every builder position that accepts a
  `sql.Query` treats it as trusted SQL fragment input and splices it verbatim:
  `select_query` projections, `from_query` sources, join `table` handles,
  predicates (`where`, `where_if`, `having`, join `on`, `and`/`or`/`not`, `opt`
  closure results, `case_when`/`SearchedCase.when` conditions) and `order_by`
  items. Pass only builder helpers, typed handles (`T.table()`,
  `T.cols_as(...)`, `sql.ident(...)`) or fixed/validated `sql.frag(...)` /
  `sql.unsafe_raw(...)` text; never pass raw user input through `sql.frag` or
  `sql.unsafe_raw` in any of these positions (values bound by typed helpers
  remain parameters, but a raw query can inject SQL text). `from_subquery`
  takes a typed `SelectQ` subquery plus an alias validated by `push_ident`.
- Builder methods are infallible; the first deferred `sql.Error` wins and is
  surfaced by `build` / `to_sql` (first-error-wins). `to_query().is_ok()`
  inspects the deferred error state without building.

### Dialect gates and bind limits

`build(dialect)` enforces dialect gates (deferred builder errors and SQLite
`INTERSECT ALL` / `EXCEPT ALL`) and enforces the dialect bind-parameter limit
`params.len() <= max_bind_params`, failing with `sql.Error.Usage`.

| Dialect | `max_bind_params` | Build behavior |
|---|---|---|
| SQLite | `32,766` | `params.len() > 32,766` fails `sql.Error.Usage` |
| PostgreSQL | `32,767` | `params.len() > 32,767` fails `sql.Error.Usage` |
| MySQL | `65,535` | best-effort rendering only, untested |
| DuckDB | `65,535` | best-effort rendering only, untested |

Large `IN` sets above the limit are rejected at build; there is no fake
in-query chunking (chunking an `IN` list inside one statement does not reduce
the statement's total bind-parameter count). Larger sets require Phase 6
chunked execution (multiple statements/queries) or explicit partitioning by
the caller.

### `to_query` vs `to_query_for`

- `to_query()` renders a dialect-neutral `sql.Query` (portable offset-only
  sentinel `LIMIT ? OFFSET ?` with `9223372036854775807`) without dialect
  gates or the bind-limit check. Use it for preview and composition only.
- `to_query_for(dialect)` renders the dialect-native form (SQLite `LIMIT -1
  OFFSET ?`, PostgreSQL `OFFSET $n`), applies the same gates and bind-limit
  check as `build`, and returns an errored `sql.Query` (preserving
  `PrepareMode`) when they fail.
- Phase 6 execution must use `to_query_for(Db.dialect())` or `build(dialect)`
  so dialect-native offset forms, gates and bind limits apply.

### Static vs dynamic query shape and caching

`pkg/sql` tracks whether a `sql.Query` has a static shape for statement
caching:

- Static-shape (auto-cached under `PrepareMode.Auto`): typed handles such as
  `T.table()`, `T.cols()`, `T.cols_as(alias)`, `sql.Col<T>`, `Col.of` and
  `col_as`.
- Dynamic-shape: aliases and identifiers passed through `push_ident` /
  `sql.ident` (including `from_as`, join aliases, `select_as` aliases, CTE
  names, `from_cte`, `count()`'s `"count"` alias) and `in_list` /
  `not_in_list` values.

Use `with_prepare(sql.PrepareMode.Always)` to force prepared-statement caching
for dynamic-shape queries, or `with_prepare(sql.PrepareMode.Never)` to disable
preparation.

## pkg/sql interop and boundaries

- `@derive(sql.Table)` and `@derive(sql.Row)` remain the only schema and row
  decode sources; `sql.migrate` remains the migration surface and is not
  duplicated by `linq`.
- Use explicit column aliases for reliable `sql.Row` decoding; `count()`
  projects `COUNT(*) AS "count"` so the column name is portable.
- `sql.Recorder(dialect)` / `sql.RecorderCtrl` is the in-memory `sql.Db` test
  double: recorded `RecordedCall.Query { sql, params }` values equal
  `build(dialect)` for non-offset-only queries.
- `sql.Patch`, `sql.FieldPatch`, `sql.Tx` and writes/execution belong to
  Phase 6; `SelectQ` produces `sql.Query` values compatible with the Phase 6
  execution helpers.
- `sql.pg` is a **test-only** dependency: its `pg`/`tls`/`tls.io` stack carries
  `unaudited` crypto/TLS and is never a runtime dependency; `pkg/sql` is the
  only runtime dependency.

## Dialect differences

| Aspect | SQLite | PostgreSQL | Notes |
|---|---|---|---|
| Placeholders | `?` | `$1`, `$2`, ... | from `sql.Query.build(dialect)` |
| Bind limit | `32,766` | `32,767` | `DialectCaps.max_bind_params`; MySQL/DuckDB `65,535` |
| DEFAULT NULL ordering (ASC) | NULLs first | NULLs last | `asc`/`desc` always emit explicit `NULLS LAST`; `order(...)` selects explicit placement |
| Explicit `NULLS FIRST/LAST` | supported | supported | not supported by MySQL |
| `LIKE` case sensitivity | ASCII case-insensitive | case-sensitive | no `ilike` in v1 |
| `has_set_default` | `false` | `true` | Phase 6 update caveat |
| `has_returning` | `true` | `true` | Phase 6 writes |
| `INTERSECT ALL` / `EXCEPT ALL` | rejected (`sql.Error.Usage`) | rendered | `UNION ALL` works on both |
| Offset only | `LIMIT -1 OFFSET ?` | `OFFSET $n` | `to_query()` neutral sentinel |

MySQL and DuckDB dialects can be built on a best-effort basis but are untested
in Phase 5; no runtime support or testing claims are made for them.

## Worked examples

### Typed table and both-dialect build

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
    .where(linq.sql.ge(User.c().age, 18i64))
    .order_by(linq.sql.desc(User.c().id))
    .limit(10)

let (sqlite_sql, sqlite_params) = q.build(.Sqlite)?   // LIMIT ?
let (pg_sql, pg_params) = q.build(.Postgres)?         // LIMIT $n
```

### Predicates, `opt` and `where_if`

```blood
let min_age: Option<i64> = Option.Some(18)
let q = linq.sql.from<User>()
    .where(linq.sql.like(User.c().email, "%@example.com"))
    .where(linq.sql.not_in_list(User.c().id, [7i64, 8i64]))
    .where(linq.sql.between(User.c().age, 18i64, 65i64))
    .where(linq.sql.opt(min_age, { v => linq.sql.ge(User.c().age, v) }))
    .where_if(true, linq.sql.ne(User.c().bio, Option<str>.None))
```

### Join

```blood
let q = linq.sql.from_as<User>("u")
    .join(Order.table(), "o", linq.sql.eq(
        linq.sql.col_as(Order.c().user_id, "o"),
        linq.sql.col_as(User.c().id, "u")
    ))
    .select(linq.sql.col_as(User.c().email, "u"))
    .select_as(linq.sql.col_as(Order.c().total, "o"), "total")
```

### Grouping and aggregates

```blood
let q = linq.sql.from<Order>()
    .select(Order.c().user_id)
    .select_as(linq.sql.sum(Order.c().total), "total_sum")
    .select_as(linq.sql.count_all(), "n")
    .group_by(Order.c().user_id)
    .having(linq.sql.gt(linq.sql.count_all(), 1u64))
    .order_by(linq.sql.desc(linq.sql.count_all()))
```

### CTE, `EXISTS` and `IN (SELECT)`

```blood
let active = linq.sql.from<User>()
    .select(User.c().id)
    .where(linq.sql.gt(User.c().age, 18i64))
let cte_q = linq.sql.from_cte<User>("active")
    .select(User.c().id)
    .with(linq.sql.cte("active", active))

let sub = linq.sql.from<Order>().select(Order.c().user_id).group_by(Order.c().user_id)
let in_q = linq.sql.from<User>()
    .select(User.c().id)
    .where(linq.sql.in_subquery(User.c().id, sub))

let ex = linq.sql.from_as<Order>("o")
    .select(Order.c().id)
    .where(linq.sql.eq(
        linq.sql.col_as(Order.c().user_id, "o"),
        linq.sql.col_as(User.c().id, "u")
    ))
let exists_q = linq.sql.from_as<User>("u")
    .select(linq.sql.col_as(User.c().id, "u"))
    .where(linq.sql.exists(ex))
```

### Set operations

```blood
let q2: linq.sql.SelectQ<User> = linq.sql.from_query<User>(Order.table())
    .select(Order.c().user_id)
let union_q = linq.sql.from<User>().select(User.c().id).union(q2)
    .order_by(linq.sql.asc(User.c().id)).limit(10)
```

### Scalar expressions and CASE

```blood
let adult = linq.sql.case_when(linq.sql.gt(User.c().age, 18i64), "adult")
    .when(linq.sql.lt(User.c().age, 13i64), "child")
    .else_("teen")
let total = linq.sql.add(linq.sql.col(User.c().age), 1i64)
let name = linq.sql.coalesce(linq.sql.lower(User.c().email), "n/a")
```

### `sql.Recorder` test

```blood
test "recorder postgres matches build" {
    provide { sql.Recorder(.Postgres) } {
        let q = linq.sql.from<User>().where(linq.sql.eq(User.c().id, 11i64)).first()
        let rows: Vec<User> = q.to_query().query_as<User>()?
        let calls: Vec<sql.RecordedCall> = sql.RecorderCtrl.calls()
        match calls[1] {
            sql.RecordedCall.Query { sql: got_s, params: got_p } => {
                let (want_s, want_p) = q.build(.Postgres)?
                std.test.assert_eq("recorder sql", got_s, want_s)
                std.test.assert_eq("recorder params", got_p, want_p)
            },
            _ => assert false
        }
    }
}
```

## Limitations and out of scope

- Writes, execution and transactions (INSERT/UPDATE/DELETE/upsert/returning,
  `exec`/`query_as`/`scalar`, `sql.tx*`) arrive in Phase 6; Phase 5 is
  build-only.
- Right and full joins are out of v1; `join` is the only inner join and there
  is no second inner-join alias.
- `distinct_on`, `ilike`, `for_update`, JSON operations, typed projection
  structs, compile-time dialect markers and `sql.Batch`/`sql.Template`
  integration are out of v1 (SQLX-01/SQLX-02).
- MySQL and DuckDB runtime support is untested in Phase 5.
- `WITH RECURSIVE` and CTE column lists are not supported.
- `Option` operands are strict: nullable columns require `Option` operands and
  there is no automatic unwrapping.
- There are no LIKE escaping helpers (`contains`/`starts_with`/`ends_with`) in
  Phase 5; `%`/`_` in patterns are not escaped.
- There is no in-query bind chunking: bind-limit overflow fails at build, and
  larger batches are a Phase 6 chunked-execution concern.
