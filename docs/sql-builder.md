# Typed SQL builder (Form S)

Form S is the typed SQL surface of `linq`, implemented in namespace `linq.sql`
(`src/sql_expr.blood` and `src/sql_select.blood`) over the runtime dependency
`pkg/sql`. It lets a Blood 0.0.30 developer model tables and columns with
`@derive(sql.Table)` / `sql.Col<T>` and build complete SELECT queries —
predicates, projections, joins, grouping and aggregates, subqueries, CTEs, set
operations and scalar expressions — rendering safe, dialect-aware SQL with
bound parameters, entirely without a database.

Semantic rules are frozen in
[docs/contract.md](contract.md#typed-sql-builder-form-s); the operator
vocabulary, naming rules and C# System.Linq mapping live in
[docs/operators.md](operators.md#form-s-typed-sql-vocabulary-linqsql).

## Overview

Form S covers the complete SQL lifecycle on Blood 0.0.30: the typed
table/column model, the SELECT builder rendered to `(str, Vec<sql.Val>)`
through `build(dialect)`, `to_sql(dialect)`, `to_query()`,
`to_query_for(dialect)` and `with_prepare(mode)`, the typed write builders
(`InsertQ<T>`, `UpdateQ<T>`, `DeleteQ<T>`, including upsert and `RETURNING`),
execution helpers (`exec`, `query_as`, `query_one`, `query_opt`, `scalar`,
`scalar_opt`) and transaction interop through `pkg/sql`. Building a query
never opens a connection and never requires a database server; execution uses
the ambient `sql.Db` and transactions are explicit `pkg/sql` transactions
(there is no implicit transaction magic). The builder is usable for golden-SQL
checks, query composition, previews and prepared-statement planning.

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
- Nullable-column comparisons: `eq_opt`, `ne_opt`, `lt_opt`, `le_opt`, `gt_opt`
  and `ge_opt` compare an `Option<T>` column/expression with a plain `T`
  value, `sql.Col<T>` or `Expr<T>` (for example a join on an optional foreign
  key: `eq_opt(col_as(Order.c().user_id, "o"), col_as(User.c().id, "u"))`).
  SQL compares the inner value and yields UNKNOWN for SQL NULL. The ordinary
  `eq`..`ge` stay strict: `Option` operands map `None` to `IS NULL`/
  `IS NOT NULL` for `eq`/`ne` and fail ordering with `sql.Error.Usage`.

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
the match semantics. Use `contains`, `starts_with` or `ends_with` for literal
user text: they escape `%`, `_` and `\` and render `LIKE ? ESCAPE '\'`. SQLite
`LIKE` is ASCII case-insensitive while PostgreSQL `LIKE` is case-sensitive, and
`ilike` does not exist in v1.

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
- Typed columns passed to `select`, `select_as` and `group_by` are checked at
  render time against the query's `from`/`join` tables: a column from another
  table records deferred `sql.Error.Usage` before the database is reached.
  Tables are taken from `T.table()`/`sql.ident` join handles; columns from
  tables joined after `select` are accepted. `from_query`/`from_cte`/
  `from_subquery` have an opaque source and skip the check; raw `select_query`,
  `where(sql.Query)` and `order_by(sql.Query)` fragments are trusted text and
  are not inspected. Computed expressions without single-column table metadata
  (e.g. arithmetic) are likewise not checked.

### Clauses

- `distinct()` emits `SELECT DISTINCT`.
- `where(pred)` and `where_if(cond, pred)` append predicates; multiple `where`
  predicates combine with `AND` through `pkg/sql`.
- `order_by(item)` appends an ordering item. `asc(col)` renders
  `col ASC NULLS LAST`; `desc(col)` renders `col DESC` without a `NULLS`
  clause, matching PostgreSQL's descending index order (PostgreSQL returns
  NULLs first and uses an ordinary index; SQLite keeps NULLs last). Use
  `order(col, sql.Dir, sql.Nulls)` for explicit placement on both databases;
  explicit `NULLS FIRST`/`NULLS LAST` is not supported on MySQL.
- `limit(n)` and `offset(n)` bind `u64` values as parameters. Offset without a
  limit renders dialect-native forms: `LIMIT -1 OFFSET ?` on SQLite, `OFFSET
  $n` on PostgreSQL; `to_query()` uses the dialect-neutral `LIMIT ? OFFSET ?`
  with sentinel `9223372036854775807`; MySQL renders a huge-literal form that
  is best-effort and untested.
- `first()` sets or overrides `LIMIT 1` (a bound parameter).
- `count()` replaces the query with `COUNT(*) AS "count"` (the quoted alias is
  a portable `sql.Row` column name). A plain query renders
  `SELECT COUNT(*) FROM ... WHERE ...`; a query with `distinct`, `group_by`,
  `having`, `limit`, `offset` or a set operation wraps the original query as
  `SELECT COUNT(*) AS "count" FROM (<query>) AS "q"`, so the count matches the
  rows the query itself returns. Returns `SelectQ<u64>`; locking clauses are
  cleared.
- `for_update(mode: LockMode = .ForUpdate)` attaches `FOR UPDATE`,
  `FOR UPDATE SKIP LOCKED` (`.SkipLocked`) or `FOR UPDATE NOWAIT` (`.NoWait`).
  SQLite rejects locking queries with `sql.Error.Usage` in `to_query_for`/
  `build`; compound queries reject locking with `sql.Error.Usage`.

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
  with `AND` through `sql.and_all` (each predicate and the whole
  group are parenthesized).
- Typed aggregate expressions: `count_all()` (`COUNT(*)`), `count(col)`
  (`COUNT(col)`), `sum(col)` (typed by the column/expression `T`), `avg(col)`
  (`Expr<f64>`), `min(col)` and `max(col)`. They accept columns or
  `Expr<T>` values and are usable in `select_as(...)`, `having(...)` and
  `order_by(asc/desc(agg))`. `sum` renders `CAST(SUM(col) AS BIGINT)` for
  integer types (and plain `SUM(col)` for floats); `avg` renders
  `CAST(AVG(col) AS DOUBLE PRECISION)`. `sum` and `avg` require
  `T: linq.sql.NumericCast` (built-in numeric types and `Option<U>`); overflow
  is a database error.

SQL NULL and empty-set semantics differ from in-memory sequence aggregates:

- `COUNT(*)` counts rows including NULLs; `COUNT(col)` ignores NULLs.
- `SUM`, `AVG`, `MIN` and `MAX` ignore NULL inputs and return SQL `NULL` on an
  empty or all-NULL input, so decode with `Option` where appropriate.
- SQL requires non-aggregated projected columns to be grouped. The builder
  does not validate this grouping; the database rejects invalid SQL.
- With the 0.2.0 casts, `sum` of integer columns decodes as `i64`/`Option<i64>`
  and `avg` decodes as `f64`/`Option<f64>` on both SQLite and PostgreSQL;
  floating `sum` keeps `DOUBLE PRECISION`/`REAL` and `avg` casts to
  `DOUBLE PRECISION`. `MIN`/`MAX` preserve the argument type. A value beyond
  the target type (for example `SUM(BIGINT)` beyond `i64`) fails as a database
  error (`sql.Error.Decode` on PostgreSQL, SQLite integer overflow error);
  check an overflow handling path in tests.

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
the statement's total bind-parameter count). Larger sets require multiple
statements/queries (for example several builder statements, or `pkg/sql`
`sql.insert_many_chunked` for bulk inserts) or explicit partitioning by the
caller.

### `to_query` vs `to_query_for`

- `to_query()` renders a dialect-neutral `sql.Query` (portable offset-only
  sentinel `LIMIT ? OFFSET ?` with `9223372036854775807`) without dialect
  gates or the bind-limit check. Use it for preview and composition only.
- `to_query_for(dialect)` renders the dialect-native form (SQLite `LIMIT -1
  OFFSET ?`, PostgreSQL `OFFSET $n`), applies the same gates and bind-limit
  check as `build`, and returns an errored `sql.Query` (preserving
  `PrepareMode`) when they fail.
- Execution must use `to_query_for(Db.dialect())` or `build(dialect)` so
  dialect-native offset forms, gates and bind limits apply.

### Static vs dynamic query shape and caching

`pkg/sql` tracks whether a `sql.Query` has a static shape for statement
caching:

- Static-shape (auto-cached under `PrepareMode.Auto`): typed handles such as
  `T.table()`, `T.cols()`, `T.cols_as(alias)`, `sql.Col<T>`, `Col.of` and
  `col_as`.
- Dynamic-shape: aliases and identifiers passed through `push_ident` /
  `sql.ident` (including `from_as`, join aliases, `select_as` aliases, CTE
  names, `from_cte`, `count()`'s `"count"` alias), `sql.unsafe_raw`, and
  `in_list` / `not_in_list` values. `UpdateQ` keeps static/dynamic query shape
  from its own rendered clauses and predicates for `to_query`/`to_query_for`
  and execution.

Use `with_prepare(sql.PrepareMode.Always)` to force prepared-statement caching
for dynamic-shape queries, or `with_prepare(sql.PrepareMode.Never)` to disable
preparation.

## Rows, relations and query tags

- `SelectQ.into<T, R>(...)` replaces the projections with one static-shape column per
  `R.columns()` entry. With a known main table (`T: sql.Table`, no joins, not an opaque source),
  unknown columns fail with deferred `sql.Error.Usage` before any database query. Joined/opaque
  sources skip membership validation (prefer `select_joined` there). Because Blood 0.0.30 needs
  all type arguments on generic-receiver methods, call `.into<SourceTable, RowType>()`.
- `Joined<A, B>` is a `sql.Row` pair with `pub left: A` and `pub right: Option<B>`; its requested
  columns are `a_<col>` and `b_<col>`. `SelectQ.select_joined<T, A, B>("a", "b")` replaces the
  projections with alias-qualified columns (`"a"."id" AS "a_id"`, ...) using static-shape
  identifiers. A left join with all mapped `B` cells NULL decodes `right` as `Option.None`; a
  matched row whose every selected column is NULL is indistinguishable from no match. Call
  `.select_joined<SourceTable, A, B>("a", "b")`.
- `SelectQ.load_by<T, K, R, C>(key_col, keys, key_fn) -> Map<K, Vec<R>>` deduplicates keys in
  first-seen order, runs no statement for an empty list, preserves the query's filters and
  ordering, chunks keys to fit `max_bind_params` (SQLite also honors its 14,000-ID / token safe
  `IN` bounds), and runs one `SELECT ... WHERE key_col IN (...)` per chunk with static-shape,
  cached predicates. Rows are grouped by `key_fn` in first-appearance key order and encounter-order
  buckets; missing keys are omitted. `load_by_opt` is the nullable-FK variant: key column
  `ColumnRef<Option<K>>`, row key `R -> Option<K>`, NULL rows dropped, result keyed by `K`.
  Both require `needs { sql.Db } fails { sql.Error }`.
- `tag_query(q: sql.Query, tag: str) -> sql.Query` prepends a validated `/*tag*/ ` SQL comment
  (1–64 ASCII letters/digits/`_ . : -`). The tag appears in `sql.SlowLog` `sql` output and recorded
  SQL, but preserves the query's static/dynamic shape and `PrepareMode`, so prepared statements
  stay enabled. Never use request IDs or user input as tags (changing tags change the cache key).
  Invalid tags record deferred `sql.Error.Usage`.

## Paging, safe writes and search

- **Keyset paging:** `SelectQ.keyset()` returns `KeysetQ<T>`. Add key columns in priority order
  with `key_asc(col)` / `key_desc(col)` (mixed directions allowed), then page with
  `after([sql.Val])` or `before([sql.Val])`; `where(pred)`, `where_required(pred)` and `limit(n)`
  add filters/limit. Use `where_required(pred)` for tenant/access-rule scopes added after
  `.keyset()`: unlike `where`, an empty, blank or whitespace-only ok predicate (or `opt(None, ...)`)
  records deferred `sql.Error.Usage` and an errored predicate preserves its own error, before any
  database call; a valid predicate preserves `after`/`before`/`limit`. A guard added with
  `SelectQ.where_required(pred)` before `.keyset()` stays active through `.keyset()`, so
  `from<T>().where_required(pred).keyset()` cannot silently lose fail-closed scope.
  `query_as<R>()` executes a page (backward pages are returned in canonical order), and
  `each_batch<R, E>(batch_size, f)` walks all pages using keyset cursors so memory stays bounded.
  The last key must be non-nullable and unique (primary key or `unique`) in a known main table;
  otherwise deferred `sql.Error.Usage` is recorded before any database call. Cursor values bind as
  parameters and predicates use prefix-safe lexicographic comparisons; the ORDER BY matches the
  index directions. Joined/opaque sources skip metadata validation (documented limit); `each_batch`
  needs the key columns projected and explicit type arguments in Blood 0.0.30.
- **Versioned update:** `UpdateQ.versioned(col, seen)` returns `VersionedUpdateQ<T>` and adds the
  optimistic-concurrency predicate atomically to the UPDATE. `exec_versioned()` returns
  `UpdateOutcome.Updated { rows }`, `UpdateOutcome.Stale` (the row exists but the version differs)
  or `UpdateOutcome.NotFound` (no row matches the base predicate). Of two concurrent writers with
  the same expected version, exactly one gets `Updated` and the other `Stale`. Use a pattern such as
  `.set_expr(version_col, linq.sql.add(version_col, 1i64))`; query/build/sql helpers are also
  provided on `VersionedUpdateQ`.
- **Chunked insert/upsert:** `InsertQ.exec_chunked()` splits rows so each statement fits the
  dialect bind limit and column count (`exec_chunked_with(max_params)` overrides the per-statement
  limit). Multiple chunks run in one transaction (nested savepoint under `sql.InTx`) and roll back
  all earlier chunks on any error; the return value is the total affected row count. Duplicate
  conflict-target keys inside one `DO UPDATE` chunk fail `sql.Error.Constraint` before execution.
  Chunked execution does not support `RETURNING`.
- **Fail-closed filter guard:** `where_required(pred)` on `SelectQ`, `KeysetQ`, `UpdateQ` and
  `DeleteQ` records deferred `sql.Error.Usage` when `pred` is empty, blank or whitespace-only (and
  preserves an errored predicate's own error), unlike `where`, which omits an empty predicate. On
  `KeysetQ` it applies to `query_as` and `each_batch` pages and fails before any database call. A
  broken access rule therefore never returns or changes every row.
- **Escaped text search:** `contains(col, needle)`, `starts_with(col, prefix)` and
  `ends_with(col, suffix)` bind text as a parameter and escape `%`, `_` and the backslash escape
  character, rendering `LIKE ? ESCAPE '\'`. Case sensitivity follows the database (`LIKE` is ASCII
  case-insensitive on SQLite and case-sensitive on PostgreSQL).

## Write builders

The write builders live in `namespace linq.sql` alongside `SelectQ<T>` and
share the same deferred-error model: mutating methods are infallible, the
first `sql.Error` wins, and it surfaces at `build`/`to_sql`/`to_query_for` or
at an execution method (`exec`/`returning_*`). Values always bind as
`sql.Val` parameters through `pkg/sql`; identifiers come from
`@derive(sql.Table)` / `sql.Col<T>` handles and are quoted by `pkg/sql`.
`to_query()` is a dialect-neutral preview (no dialect gates and no bind-limit
check); `to_query_for(dialect)` applies dialect capabilities and the bind
limit and returns an errored `sql.Query` preserving the builder's
`PrepareMode` on failure.

Typed `sql.Col` handles passed to column methods (`InsertQ.set`/`set_many`/
`on_conflict`/`do_update`, `UpdateQ.set`/`set_null`/`set_default`/`set_if_some`/
`set_patch`/`where_eq`, `DeleteQ.where_eq`) are table-checked: `sql.Col.table(col)`
must equal `T.table_name()`, otherwise deferred `sql.Error.Usage` is recorded.
Computed `Expr` operands (`linq.sql.col`/`col_as`), patch field names resolved by
`@derive(sql.Patch)`, and arbitrary `where(pred)` fragments carry no table
metadata and are not validated this way.

### INSERT and upsert — `InsertQ<T>`

`linq.sql.insert<T>()` starts from `T.table()` and returns `InsertQ<T>`.

- `set(col, value)` binds one typed column value for a single-row insert
  (`sql.Col<U>`, `U: sql.ToVal`).
- `set_many(col, values)` binds one value per row for a multi-row insert
  (`values: [U]`, non-empty; every column must carry the same row count).
  Columns are rendered in call order and parameters are bound row-major
  (row 0 column 0, column 1, ..., row 1 column 0, ...).
- `default_values()` renders `INSERT INTO <table> DEFAULT VALUES`.
- `on_conflict(col)` appends a typed conflict-target column (repeat for a
  multi-column target), followed by `do_nothing()` or
  `do_update(col, value)` where `value: Operand<U>` is a plain value,
  `linq.sql.excluded(col)` (the inserted row's value, including multi-row
  inserts) or an expression; `do_update_excluded(col)` is the shorthand for
  `do_update(col, excluded(col))`. Repeat for each assignment.
- `returning_star()` appends `RETURNING *`.
- `with_prepare(mode)` attaches a `sql.PrepareMode` (`Auto`/`Always`/`Never`).
- `to_query()` / `to_query_for(dialect)` / `build(dialect)` / `to_sql(dialect)`
  render the statement; `exec()` returns the affected row count (`i64`).
- `returning_one<R: sql.Row>()`, `returning_opt<R: sql.Row>()` and
  `returning_all<R: sql.Row>()` execute the insert and decode the result;
  unless `returning_star()` was called they default to
  `RETURNING <R.columns()>` (each name validated through `push_ident`). An
  empty `R.columns()` fails `sql.Error.Usage`.

Deferred errors (`sql.Error.Usage`, first error wins) are recorded for:
duplicate column, `set` mixing with a multi-row `set_many` count other than 1,
`set_many` row-count mismatch, empty `set_many` list, mixing `set`/`set_many`
with `default_values()`, and `sql.ToVal` failures such as a `u64` above
`i64::MAX`. An insert with no column and no `default_values` records
`sql.Error.Usage` at render time. `do_nothing` requires a conflict target and
rejects a prior `do_update`; `do_update` requires a target, rejects a prior
`do_nothing`, rejects duplicate assignment columns and binds every value as a
`sql.Val` parameter.

Dialect gates in `to_query_for`/`build`/`exec`/`returning_*`:

- any upsert mode (`on_conflict`/`do_nothing`/`do_update`) requires
  `DialectCaps.has_on_conflict`; unsupported dialects fail
  `sql.Error.Usage` (no silent fallback);
- `returning_star()` or a `returning_*` default column list requires
  `DialectCaps.has_returning`;
- the rendered statement must have `param_count() <= max_bind_params`.

Upsert limits: there is no conflict `WHERE`, no partial-index / target filter,
and no multi-row chunking; a conflicting upsert either succeeds or fails with
the dialect's deferred `sql.Error`, and large batches must be split by the
caller. The inserted value is available through `excluded(col)`; a multi-row
`set_many` upsert writes each conflicting row's own excluded value. Combining
`default_values()` with an upsert action (`do_nothing`/`do_update`) is
rejected with deferred `sql.Error.Usage` on every dialect (SQLite does not
accept `DEFAULT VALUES ON CONFLICT`, and v1 keeps both dialects consistent).

```blood
let q = linq.sql.insert<User>()
    .set(User.c().id, 1i64)
    .set(User.c().email, "alice@example.com")
    .on_conflict(User.c().email)
    .do_update(User.c().age, 31i64) // or linq.sql.excluded(User.c().age)
    .returning_one()
// PostgreSQL: INSERT INTO "users" ("id", "email") VALUES ($1, $2)
//   ON CONFLICT ("email") DO UPDATE SET "age" = $3 RETURNING "id", "email", "bio", "age"
// SQLite: same with ? placeholders
```

Multi-row `set_many` (columns `id`, `email`, two rows) renders
`INSERT INTO "users" ("id", "email") VALUES (?, ?), (?, ?)` with parameters
`[1, "a", 2, "b"]`.

### UPDATE and patch — `UpdateQ<T>`

`linq.sql.update<T>()` returns `UpdateQ<T>`, a move-chain builder with its own
SQL renderer that keeps `pkg/sql` `sql.Patch`/`sql.FieldPatch` interop.

- `set(col, value)` assigns a bound value, `set_expr(col, expr)` assigns a
  typed SQL expression such as `age = age + 1` (`linq.sql.add(User.c().age,
  1i64)` renders `age = (age + ?)`), `set_null(col)` assigns SQL `NULL`,
  `set_default(col)` renders `col = DEFAULT` (gated by
  `DialectCaps.has_set_default`: SQLite fails `sql.Error.Usage`, PostgreSQL
  renders `DEFAULT`), and `set_if_some(col, opt)` drops the assignment on
  `Option.None` while `Option.Some(v)` assigns `v`. For a nullable
  `sql.Col<Option<U>>` the option is `Option<Option<U>>`:
  `.Some(Option.Some(v))` sets, `.Some(Option.None)` sets `NULL`, `.None`
  skips; use `set_null` or `set(col, Option.None)` to clear a nullable column.
- `set_patch(col, patch, not_null: bool = false)` applies one
  `sql.FieldPatch<T>` or `std.FieldPatch<T>` through `sql.PatchField`;
  `apply_patch<P: sql.Patch>(patch)` applies a `@derive(sql.Patch)` struct via
  `P.apply(patch, mut u)`. Patch semantics are `pkg/sql`'s: `.Unchanged` skips
  the column, `.Clear` renders `"col" = NULL` (or fails `sql.Error.Constraint`
  when `not_null` is true), `.Default` renders `"col" = DEFAULT` (gated by
  `has_set_default`), and `.Set(v)` binds `v` as a `sql.Val` parameter. Field
  order is SET order; duplicate resolved columns are rejected by
  `@derive(sql.Patch)` at derive time, and any duplicate reaching `sql.Update`
  (for example from a custom `sql.Patch` implementation) fails
  `sql.Error.Usage` at apply time. An all-`Unchanged` patch leaves zero SET
  columns, so building fails `sql.Error.Usage`. Nullary variants need a typed
  local: `let p: sql.FieldPatch<Option<str>> = sql.FieldPatch.Clear`.
- WHERE support is canonical `where(pred)`, `where_eq(col, value)` (delegates
  to `linq.sql.eq`, so `Option.None` renders `IS NULL`) and
  `where_if(cond, pred)`; `where` is the documented analogue of `pkg/sql`
  `sql.Update.where_query` and there is **no** `where_query` alias.
  Predicates combine with `AND`; each one and the whole group are parenthesized; an empty, blank or
  errored predicate records deferred `sql.Error` (never silently dropped);
  `where_if(false, ok)` drops the predicate while an errored predicate is
  preserved.
- **Unbounded guard:** building or executing an UPDATE with zero WHERE
  predicates fails `sql.Error.Usage` unless `allow_unbounded()` was called
  explicitly (mirrors `sql.Update`).
- `returning_star()` appends `RETURNING *`; there is no explicit
  `returning_cols([str])` method (`returning_*<R>` covers column lists).
  `UpdateQ` has **no** `with_prepare`; static-shape queries auto-cache under
  `PrepareMode.Auto` through `sql.Query`.
- `to_query()` / `to_query_for(dialect)` / `build(dialect)` / `to_sql(dialect)`;
  `exec()` returns affected rows; `returning_one/opt/all<R: sql.Row>()` decode
  the returned rows.

`UpdateQ.to_query()` and `to_query_for(dialect)` render directly into a
dialect-neutral `sql.Query` (`lit`/`push_query`/`push_val` holes); there is no
placeholder re-encoding step and no `sql.internal` dependency. `to_query()`
applies only the structural guards (deferred error, non-empty SET,
WHERE/unbounded), preserving static/dynamic query shape; `to_query_for(dialect)`
also applies `has_returning`/`has_set_default`, duplicate-column case checks on
SQLite/MySQL/DuckDB and the bind limit (`params.len() > max_bind_params` ->
`sql.Error.Usage`), returning an errored `sql.Query` with `PrepareMode.Auto` on
failure. `build`/`to_sql` use the same gates and limit. Execution methods
(`exec`/`returning_*`) render through `update_query_for(Db.dialect())` and run
the resulting `sql.Query`; deferred errors fail before any `Db` call. A raw
`sql.frag` predicate is trusted text and is not re-parsed; `sql.frag`
containing an unquoted placeholder-shaped token is passed through to the
database as written.

### DELETE — `DeleteQ<T>`

`linq.sql.delete<T>()` returns `DeleteQ<T>` with its own SQL render.

- `where(pred)`, `where_eq(col, value)` and `where_if(cond, pred)` append
  WHERE predicates (combined with `AND`). An empty, blank or errored predicate
  records deferred `sql.Error.Usage` instead of being silently dropped;
  `where_if(false, ok)` drops the predicate while an errored predicate
  preserves its error.
- **Mandatory WHERE guard:** building or executing without any WHERE predicate
  fails `sql.Error.Usage` unless `allow_unbounded()` was called explicitly.
- `returning_star()` appends `RETURNING *` (gated by `has_returning`);
  `with_prepare(mode)` attaches `sql.PrepareMode`.
- `to_query()` / `to_query_for(dialect)` / `build(dialect)` / `to_sql(dialect)`;
  `exec()` returns the affected row count; `returning_one/opt/all<R: sql.Row>()`
  decode returned rows (defaulting to `RETURNING <R.columns()>` unless
  `returning_star()` was called; an empty `R.columns()` fails
  `sql.Error.Usage`).

`DeleteQ.to_query()` applies only the structural mandatory-WHERE guard (no
dialect gates or bind limit); `to_query_for(dialect)` applies `has_returning`
and the bind limit and returns an errored `sql.Query` preserving
`PrepareMode` on failure.

## Execution

Execution helpers live on the builders and require the ambient `sql.Db`;
every one declares `needs { sql.Db } fails { sql.Error }` and propagates
errors with `?`:

- `InsertQ.exec` / `UpdateQ.exec` / `DeleteQ.exec` return the affected row
  count (`i64`).
- `InsertQ/UpdateQ/DeleteQ.returning_one<R: sql.Row>()` decodes the single
  returned row as `R`; `returning_opt<...>()` returns `Option<R>`;
  `returning_all<...>()` returns `Vec<R>`.
- `SelectQ.query_as<T, R: sql.Row>()` returns `Vec<R>`;
  `query_one<T, R>()` returns `R`; `query_opt<T, R>()` returns `Option<R>`;
  `scalar<T, U: sql.FromVal>()` returns `U`; `scalar_opt<T, U>()` returns
  `Option<U>`.

Execution rendering paths differ by builder:

- `SelectQ` helpers render through `q.to_query_for(sql.Db.dialect())` and call
  the matching `pkg/sql` `Query` runner, so `SelectQ` dialect gates,
  dialect-native offset forms and the bind-limit check apply before execution.
- `InsertQ`/`DeleteQ` helpers render through `insert_query_for`/
  `delete_query_for` (the same structural rendering as `to_query_for`, with
  default `RETURNING` columns for `returning_*`) and apply their dialect gates
  (`has_on_conflict`/`has_returning` for `InsertQ`, `has_returning` for
  `DeleteQ`) and bind-limit check before calling the `Query` runner.
- `UpdateQ.exec`/`returning_*` render through `update_query_for` (same
  structural guards, capability gates and bind-limit check as `to_query_for`,
  with default `RETURNING` columns for `returning_*`) and run the matching
  `pkg/sql` `Query` runner.

Deferred builder errors fail before any SQL runs. `Query` runner semantics are
`pkg/sql`'s: `query_one` fails `sql.Error.NotFound` on
zero rows and `sql.Error.Decode` on more than one row; `query_opt` returns
`Option.None` on zero rows and fails `sql.Error.Decode` on more than one row;
`scalar` fails `sql.Error.NotFound` on zero rows and `sql.Error.Decode` when
the result shape is not one column or the value does not decode; `scalar_opt`
returns `Option.None` for zero rows or a SQL `NULL` cell and fails
`sql.Error.Decode` on more than one row, a non-single-column shape or a decode
error. `returning_one`/`returning_opt`/`returning_all` delegate to the same
`pkg/sql` returning runners.

There are **no free execution functions** (`exec`, `query_as`, `query_one`,
`query_opt`, `scalar`, `scalar_opt`) in `linq.sql` — free functions with those
names would shadow `pkg/sql` in `namespace linq` — and there is no
`SelectQ.exec`. Use the builder methods only.

**Annotated binding inference (Blood 0.0.30).** Generic-receiver methods with
their own `R`/`U` type parameter cannot be called with a partial type-argument
list (`q.query_as<User>()` fails to compile: the compiler requires all type
arguments on generic-receiver methods). Bind the result to a typed local
instead:

```blood
let rows: Vec<User> = linq.sql.from<User>().query_as()?;
let one: User = linq.sql.from<User>().first().query_one()?;
let maybe: Option<User> = linq.sql.from<User>()
    .where(linq.sql.eq(User.c().email, "a@example.com")).query_opt()?;
let n: i64 = linq.sql.from<User>().count().scalar()?;
let maybe_n: Option<i64> = linq.sql.from<User>().count().scalar_opt()?;
let inserted: User = linq.sql.insert<User>()
    .set(User.c().id, 7i64).set(User.c().email, "g@example.com")
    .returning_one()?;
let deleted: Vec<User> = linq.sql.delete<User>()
    .where_eq(User.c().id, 7i64).returning_all()?;
```

## Transactions

`linq` wraps no transactions and adds no implicit transaction magic: outside
an explicit transaction each `exec`/`returning_*`/`query_*` runs as a single
auto-commit operation. Transactions, savepoints and retries are the `pkg/sql`
APIs:

- `sql.tx(body)` starts a `TxMode.Deferred` transaction, `sql.tx_write(body)`
  a `TxMode.Immediate` transaction, and `sql.tx_with(mode, body)` an explicit
  mode (`Deferred`/`Immediate`/`Exclusive`/`ReadOnly`). The body receives
  `mut tx: sql.Tx`; the transaction commits on normal return and rolls back
  on a body error or commit failure. `sql.Tx` is linear (it cannot be
  dropped).
- **Pattern A — `provide { sql.InTx(tx.id()) }`** rebinds the ambient
  `sql.Db` to the transaction, so ordinary `needs { sql.Db }` helpers
  (`InsertQ.exec`, `SelectQ.query_as`, `UpdateQ.exec`, `DeleteQ.exec`, ...)
  execute inside it and may be called directly inside the `InTx` block. The
  regular-helper-function rule applies to inline block-taking helpers
  (`sql.tx`, `sql.tx_write`, `sql.tx_with`, `sql.savepoint`,
  `sql.tx_retry_with`): invoke those from a regular `needs { sql.Db }` helper
  while `InTx` (or another stacked stateful `Db` layer) is provided, not
  directly in a stacked stateful closure. Under `InTx`, nested
  `begin`/`commit`/`rollback` become savepoints (`sp_1`, `sp_2`, ...), and
  `sql.exec_script` fails `sql.Error.Usage`.
- **Pattern B — direct `sql.Tx.*`.** `sql.Tx` runners (`tx.exec(q)`,
  `tx.query_as/query_one/query_opt/scalar/scalar_opt`, `tx.returning_*`,
  `sql.Tx.patch_one`) take a rendered `sql.Query`; render builders with
  `to_query_for(sql.Db.dialect())` (or `build` for previews) and pass the
  result:
  `tx.exec(linq.sql.insert<User>()...to_query_for(sql.Db.dialect()))?`.
- **Savepoints:** `sql.savepoint(body)` runs a nested savepoint inside an
  active transaction (under `InTx` it opens `sp_N`); a failing savepoint body
  rolls back only that nested scope while outer work stays intact.
- **Nested transactions:** a `sql.tx*` started directly inside another
  transaction without `InTx` starts a second transaction — SQLite fails with
  `sql.Error.Busy`, while PostgreSQL runs it on another connection. Inside
  `InTx`, nested `sql.tx*` becomes a savepoint.
- **Retries:** `sql.tx_retry`, `sql.tx_retry_write` and
  `sql.tx_retry_with(mode, attempts, body)` retry only `sql.Error.Busy` and
  `sql.Error.Timeout` (immediate, no backoff). `attempts` is the total attempt
  count (`0` fails `sql.Error.Usage` without touching `Db`). The body returns
  `Result<T, E>` (wrap it in `try`) because Blood cannot catch a forwarded
  failure inside `try`; a commit `Timeout` repeats the body, so the body must
  be idempotent.
- Calling a builder helper inside a `sql.tx` body **without** `InTx` or
  `Tx.*` runs in `sql.TxScope.Auto` (a separate auto-commit operation, or an
  SQLite writer `Busy`); there is no implicit transaction rebinding.

```blood
let inserted = sql.tx_write(|mut tx: sql.Tx| -> i64 {
    provide { sql.InTx(tx.id()) } {
        linq.sql.insert<User>()
            .set(User.c().id, 1i64)
            .set(User.c().email, "tx@example.com")
            .exec()?
    }
})?;
```

The `?` on `.exec()` propagates `sql.Error` out of the `tx_write` body (a body
error rolls the transaction back); omitting it is an unhandled failure.

In `sql.sqlite.Memory`, `sql.tx_write` renders `BEGIN IMMEDIATE`, the
builder's `exec` records a `TxExec` on the `sql.Recorder` with the transaction
id, and a normal return records `Commit`; a failing body records `Rollback`
and the row is not persisted.

## PostgreSQL backend and live integration

Both SQLite and PostgreSQL are supported `sql.Dialect` values with runtime
`DialectCaps` gating. SQLite has in-process execution coverage through
`sql.sqlite.Memory`; PostgreSQL is a supported backend whose SQL, bound
parameters and call sequences are covered in the test suite without a server:

- golden `build(.Postgres)` / `to_sql(.Postgres)` output with `$1`, `$2`, ...
  placeholders and PostgreSQL quoting;
- `sql.Recorder(.Postgres)` assertions over recorded
  `Dialect`/`Exec`/`Returning`/`Begin`/`TxExec`/`Commit`/`Rollback` calls, SQL
  text and bound `sql.Val` parameters;
- a test-only `sql.pg` compile smoke check (`DEFAULT_MAX_SIZE`,
  `DEFAULT_STMT_CACHE_CAP`, `PoolConfig`);
- a shared SQLite/live PostgreSQL query suite, `EXPLAIN` index tests for `desc`
  and keyset paging, concurrent `age = age + 1` updates, `for_update` lock
  tests, rows/relations (`into`, `Joined`, `load_by`), keyset paging, versioned
  updates, chunked writes and escaped search. CI runs the live suite on
  PostgreSQL 14 and 18 and PgBouncer transaction mode with `LINQ_PG_URL`; locally
  these tests run when the matching env var is set and skip otherwise.

When a server is available, run the same builders against a consumer-provided
`sql.pg` adapter (`sql.pg.Open`/`Pooled`); create the schema with
`T.create_table_sql(.Postgres)` or `sql.migrate`, then exercise the same
builders and execution helpers through `provide { sql.pg... }`. `sql.pg` is
**consumer-supplied** and test-only in this repository: its `pg`/`tls`/
`tls.io` stack carries pre-alpha, **unaudited** cryptography/TLS and is never a
runtime dependency of `linq`.

PostgreSQL decoding: `sql.pg` decodes `NUMERIC` (and other non-builtin OIDs)
as `Val.Text`, but `linq.sql.sum`/`avg` cast integer results to `BIGINT` and
`DOUBLE PRECISION` so the documented number types decode on both databases;
overflow fails as a database error (see the aggregate section).
- When pooling through PgBouncer in transaction mode, configure the `sql.pg`
  pool with `PoolConfig { stmt_cache: .Off }` so prepared statements are not
  pinned to backend connections; prepared-statement caching relies on session
  affinity otherwise.
- PostgreSQL statement timeouts are off by default. Set a limit per role or
  connection (for example `ALTER ROLE app SET statement_timeout = '5s'`) so a
  stuck query ends; `sql.pg` acquire timeouts bound waiting for a pool slot.
- After a schema migration that changes a table's column list, call
  `sql.pg.Pg.clear_stmt_caches()` before reusing previously cached statements;
  PostgreSQL rejects a cached `SELECT *` plan whose result type changed until it
  is re-prepared (`src/sql_prod_tests.blood` demonstrates this path).

MySQL and DuckDB dialects have `DialectCaps` entries but are not runtime
tested in v1.

## Consumer manifest

`linq`'s `package.blood` keeps `pkg/sql` as its only runtime dependency and
deliberately **omits** a `caps` ceiling: a ceiling listing all test
capabilities would force every consumer to request `.Fs`, `.Net`, `.Random`
and `.Stdio` in addition to `.Clock`. With the ceiling omitted, the build-only
consumer manifest is:

```text
Dep { name: "sql", source: .Blood, caps: [.Clock] }
Dep { name: "linq", source: .Git { ... }, caps: [.Clock] }
```

Blood 0.0.30 asks a package to declare every package that it names, and your code names `sql.Table`,
`sql.Db` or `sql.Error`. A fresh Git consumer with these lines resolves `pkg: 2 verified dependencies` (`linq` and
`sql`) and passes `blood check`. The build path (`linq.sql` builders and
`build`/`to_sql`/`to_query`/`to_query_for`) needs only these two lines — no
database adapter and no extra capability.

**Execution adapter manifest.** Execution helpers require an ambient `sql.Db`,
which a consumer supplies by adding an adapter:

- **SQLite adapter** (`sql.sqlite` is test-only inside the `linq` repository;
  consumers adding runtime SQLite declare it themselves):

  ```text
  Dep { name: "sql.sqlite", source: .Blood, caps: [.Clock, .Fs, .Stdio] }
  ```

  ```text
  Grant { via: ["sql.sqlite", "bsqlite"], caps: [.Clock, .Fs, .Stdio] }
  ```

  and provide `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }` (or
  `sql.sqlite.MemoryWith(MemoryOptions { migrations })`) when running the
  SQLite `sql.Db` layer.

- **PostgreSQL adapter** (`sql.pg`, consumer-supplied; never a `linq` runtime
  dependency):

  ```text
  Dep { name: "sql.pg", source: .Blood, caps: [.Clock, .Fs, .Net, .Random] }
  ```

  ```text
  Grant { via: ["sql.pg", "pg"], caps: [.Clock, .Fs, .Net, .Random] }
  Grant { via: ["sql.pg", "tls"], caps: [.Fs] }
  Grant { via: ["sql.pg", "pg", "tls.io"], caps: [.Fs, .Net] }
  ```

  Its `pg`/`tls`/`tls.io` stack carries pre-alpha **unaudited** crypto/TLS —
  do not use in production.

The repository's own test manifest adds `pkg/verify`, `pkg/sql.sqlite` and
`pkg/sql.pg` as `test_deps` (with the grants above) and locks 9 verified
dependencies; runtime `deps` stays `pkg/sql` only.

## pkg/sql interop and boundaries

`linq.sql` is a typed layer over `pkg/sql`; it adds no second schema, row
decode, patch, transaction or migration system.

- **Schema and migrations.** `@derive(sql.Table)` (`T.table()`, `T.cols()`,
  `T.cols_as(alias)`, `T.create_table_sql(dialect)`) and `@derive(sql.Row)`
  remain the only schema/row sources. `sql.migrate` is the migration surface
  (forward-only, SHA-256 checksums) and is not duplicated.
  `sql.sqlite.MemoryWith(MemoryOptions { migrations })` applies migrations
  before entering the scope. Derived table CRUD (`T.insert`, `T.find`,
  `T.update`, `T.delete`) coexists with `linq.sql` builders on the same
  database; derived CRUD is single-row/full-struct and PK-oriented, while
  `linq.sql` builders cover subsets, multi-row inserts, upserts, guards and
  `RETURNING`.
- **`sql.Row` decode.** `@derive(sql.Row)` matches columns by name and
  `@sql.Row(column: "...")` renames a field's source column. Requested
  duplicate or missing columns fail `sql.Error.Decode`; extra returned
  columns are ignored; `Option<T>` maps SQL `NULL` to `None`; `FromVal` typing
  is strict (`SELECT 1` decoded as `f64` or `str` fails `Decode`, `SELECT 1.5`
  as `i64` fails, `SELECT -1` as `u64` fails, `SELECT 1` as `bool` is `Ok`).
  Use explicit column aliases for reliable decoding.
- **Patches.** `sql.FieldPatch<T>` (with `Unchanged`/`Clear`/`Default`/`Set`)
  and `std.FieldPatch<T>` interop through `UpdateQ.set_patch` and
  `@derive(sql.Patch)` through `UpdateQ.apply_patch`; `sql.patch_one`/
  `sql.patch_opt`/`sql.Tx.patch_one` remain the pkg/sql patch entry points and
  produce the same UPDATE SQL for the same patch + key predicate. Field order
  is SET order; `.Clear` on a `not_null` field fails `sql.Error.Constraint`;
  `.Default` on a dialect without `has_set_default` (SQLite) fails
  `sql.Error.Usage`; an all-`Unchanged` patch makes `patch_one` issue a
  SELECT while an all-`Unchanged` `UpdateQ.apply_patch` has zero SET and fails
  `sql.Error.Usage`.
- **`sql.Recorder`.** `sql.Recorder(dialect)` with `sql.RecorderCtrl` is the
  in-memory `sql.Db` test double for exact SQL/parameter/call-sequence
  assertions (`Dialect`, `Exec`, `Returning`, `Begin`, `TxExec`, `Commit`,
  `Rollback`; ordered responses and errors via `push_rows`/`push_exec`/
  `push_rows_err`/`push_exec_err`/`push_begin`, `clear_calls`/`reset`).
  Recorded `Query` text/params equal `build(dialect)` for non-offset-only
  statements.
- **Transactions.** `sql.Tx`/`sql.InTx`/`sql.tx`/`tx_write`/`tx_with`/
  `savepoint`/`tx_retry*` are used directly (see Transactions above);
  `linq.sql` wraps none of them and adds no implicit transaction.
- **Large batches.** `pkg/sql` exposes `sql.insert_many` and
  `sql.insert_many_chunked` free functions for Db-coupled bulk inserts. They
  take `(table: str, cols: [str], rows: [R], encode)` (column names as
  `[str]`, an encoder to `sql.Val`), return the affected row count, validate
  identifiers/schema even for empty rows (0 rows returns 0 without `Db`
  calls), and split rows across the bind limit with an implicit
  `TxMode.Immediate` transaction for multi-chunk batches (rolling back on any
  error; under `InTx` they use a savepoint). They support no `RETURNING`,
  upsert, `default_values` or typed column selection — use `linq.sql` builders
  for those and `insert_many_chunked` (or several statements) when a batch
  exceeds `max_bind_params`.
- `sql.pg` is a **test-only** dependency: its `pg`/`tls`/`tls.io` stack
  carries `unaudited` crypto/TLS and is never a runtime dependency; `pkg/sql`
  is the only runtime dependency.

## Dialect differences

| Aspect | SQLite | PostgreSQL | Notes |
|---|---|---|---|
| Placeholders | `?` | `$1`, `$2`, ... | from `sql.Query.build(dialect)` |
| Bind limit | `32,766` | `32,767` | `DialectCaps.max_bind_params`; MySQL/DuckDB `65,535` |
| DEFAULT NULL ordering (ASC) | NULLs first | NULLs last | `asc` emits `NULLS LAST`; `desc` emits plain `DESC` (PostgreSQL NULLs first, SQLite NULLs last); `order(...)` selects explicit placement |
| Explicit `NULLS FIRST/LAST` | supported | supported | not supported by MySQL |
| `LIKE` case sensitivity | ASCII case-insensitive | case-sensitive | no `ilike` in v1 |
| `has_returning` | `true` | `true` | `RETURNING *` / `returning_*`; MySQL fails `sql.Error.Usage` |
| `has_on_conflict` | `true` | `true` | upsert `ON CONFLICT`; MySQL fails `sql.Error.Usage` |
| `has_set_default` | `false` | `true` | `set_default` / patch `.Default`: SQLite fails `sql.Error.Usage`, PostgreSQL renders `DEFAULT` |
| `DEFAULT VALUES` | supported | supported | `InsertQ.default_values()` |
| Transaction modes | `BEGIN DEFERRED` / `BEGIN IMMEDIATE` / `BEGIN EXCLUSIVE` | `BEGIN` / `READ COMMITTED` / `SERIALIZABLE` | `sql.tx` (Deferred), `sql.tx_write` (Immediate), `sql.tx_with(mode)`; `ReadOnly` = `READ COMMITTED READ ONLY` on PostgreSQL |
| `INTERSECT ALL` / `EXCEPT ALL` | rejected (`sql.Error.Usage`) | rendered | `UNION ALL` works on both |
| Offset only | `LIMIT -1 OFFSET ?` | `OFFSET $n` | `to_query()` neutral sentinel |

MySQL and DuckDB dialects can be built on a best-effort basis but are untested
in v1; no runtime support or testing claims are made for them (MySQL lacks
`has_returning` and `has_on_conflict`, so gated writes fail `sql.Error.Usage`).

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

- Upsert supports `excluded(col)`/`do_update_excluded` and chunked execution
  through `exec_chunked`; it does not support conflict `WHERE`, partial-index
  or conflict-target filters. A plain `exec` emits one statement and fails
  `sql.Error.Usage` above `max_bind_params`.
- `exec_chunked` / `exec_chunked_with` split multi-row inserts and upserts by
  bind limit and column count inside one transaction (all-or-nothing) and reject
  duplicate `DO UPDATE` conflict keys within a chunk; `RETURNING` is not
  supported with chunked execution. `sql.insert_many_chunked` remains available
  from `pkg/sql`.
- `UpdateQ` has no `with_prepare` (static-shape `sql.Query`s auto-cache under
  `PrepareMode.Auto`) and no explicit `returning_cols([str])`; typed
  `returning_one/opt/all<R>` default to `RETURNING <R.columns()>`. Its
  `to_query`/`to_query_for` render directly; raw `sql.frag` fragments are not
  re-parsed.
- There is no `SelectQ.exec`: SELECT execution is `query_as`, `query_one`,
  `query_opt`, `scalar` and `scalar_opt`; there are no free execution
  functions in `linq.sql` (namespace shadowing).
- PostgreSQL is covered by golden `.Postgres` and `sql.Recorder` tests; CI
  additionally runs live suites on PostgreSQL 14 and 18 and behind PgBouncer
  transaction mode. Locally the live tests are skipped unless `LINQ_PG_URL` (or
  `LINQ_PGBOUNCER_URL`) is set. `sql.pg`/`pg`/`tls`/`tls.io` carry unaudited
  pre-alpha crypto/TLS.
- MySQL and DuckDB runtime support is untested in v1 (best-effort rendering
  only; MySQL gates `RETURNING` and `ON CONFLICT`).
- Right and full joins are out of v1; `join` is the only inner join and there
  is no second inner-join alias.
- `distinct_on`, `ilike`, JSON operations, compile-time dialect markers and
  `sql.Batch`/`sql.Template` integration are out of v1 (SQLX-01/SQLX-02).
  Projection structs are supported through `SelectQ.into<T, R>()`. `for_update`/
  `LockMode` is supported on PostgreSQL; SQLite rejects it with
  `sql.Error.Usage`.
- `WITH RECURSIVE` and CTE column lists are not supported.
- `Option` operands are strict in `eq`..`ge` (use `Option` operands for
  `IS NULL`/`IS NOT NULL`); compare a nullable column with a plain `T` through
  `eq_opt`/`ne_opt`/`lt_opt`/`le_opt`/`gt_opt`/`ge_opt`.
- `like`/`not_like` do not escape `%`/`_`; use `contains`/`starts_with`/
  `ends_with` for literal text. `contains`/`starts_with`/`ends_with` use `LIKE`
  and follow the database's case sensitivity.
- Generic user-built predicates do not auto-chunk `IN` lists; `load_by`/
  `load_by_opt` chunk relation keys automatically and `exec_chunked` chunks
  multi-row writes. Bind-limit overflow in a single statement fails at build.
- `load_by`/`load_by_opt` group rows in a `std.Map<K, Vec<R>>`; as with
  `pkg/sql.load_many`, crafted keys can slow the hash map. For untrusted key
  sets use `pkg/sql.load_many_with_key` or validate keys first.
