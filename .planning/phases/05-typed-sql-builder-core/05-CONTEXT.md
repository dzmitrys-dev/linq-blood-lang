# Phase 5: Typed SQL Builder Core - Context

**Gathered:** 2026-12-26 (auto mode — `--auto`, recommended defaults)
**Status:** Ready for planning

<domain>
## Phase Boundary

Form S build path: typed table/column model and complete SELECT query construction — typed predicates, projections/aliases, joins, grouping/aggregates, subqueries (`EXISTS`, `IN (SELECT)`), CTEs (`WITH`), set operations (`UNION`/`INTERSECT`/`EXCEPT`), scalar expressions — rendered as safe dialect-aware SQL with bound parameters, entirely without a database. Covers SQL-01, SQL-02, SQL-03, SQL-04, SQL-05, SQL-10, SQL-13. Writes/execution/transactions are Phase 6. Runtime dep remains only `pkg/sql`; `sql.pg` test-only.
</domain>

<decisions>
## Implementation Decisions

### Typed model & builder core
- **D-01:** Module `namespace linq.sql` (new `src/sql*.blood` files); reuse `@derive(sql.Table)`/`sql.Col<T>`/`sql.Table`/`sql.Row`/`sql.Column` — no second schema/migration system and no new derive. Table/column handles come from `T.c()`/`T.cols_as(alias)`/`T.table()`; aliases and any dynamic identifiers validated through pkg/sql (`sql.ident`/`validate_ident` rules, 128-byte lowercase ASCII grammar). `— Reversibility: costly — public SQL model entry.`
- **D-02:** Builder type `SelectQ<T>` (name final per research) holds `Vec<sql.Query>` fragments + `from`/clauses + deferred `err: Option<sql.Error>`; `to_query() -> sql.Query`, `build(dialect: sql.Dialect) -> (str, Vec<sql.Val>) fails sql.Error`, `to_sql(dialect) -> str fails sql.Error` (or preview string) render via `sql.QueryBuilder`/`sql.Query.build(dialect)` only — never hand-built SQL strings. `— Reversibility: costly — builder API/build contract.`
- **D-03:** Typed predicate helpers in `linq.sql` over `sql.Col<T>` with operand type tied to `T`: `eq`, `ne`, `lt`, `le`, `gt`, `ge`, `like`, `not_like`, `in_list`, `not_in_list`, `is_null`, `is_not_null`, `between`, `and`, `or`, `not`, column-to-column comparisons, plus `opt(opt, f)`/`where_if` optional filters. All values bound as `sql.Val` parameters; `eq(col, None)` must never render `= NULL` — Option helpers map `None` to `IS NULL`/`IS NOT NULL` or reject explicitly (3VL documented); `in_list` empty → `1 = 0`, `not_in_list` empty → `1 = 1` per pkg/sql; LIKE wildcard/escaping caveat documented. `— Reversibility: costly — predicate surface/safety invariant.`
- **D-04:** SELECT builder: typed projections with aliases, `from`, `distinct`, `where`, `order_by` (asc/desc + explicit nulls placement via `sql.order(col, dir, nulls)` / DialectCaps), `limit`/`offset` (SQLite requires `LIMIT -1 OFFSET n` when offset without limit), `first()` (auto `LIMIT 1`), `count()` helper. Output row decoding/projections compatible with `sql.Row` (execution in Phase 6); pure build remains DB-free. `— Reversibility: costly — SELECT API.`
- **D-05:** Joins: inner and left joins with typed `on` predicate and table aliases (`join`/`inner_join`, `left_join`); right/full joins out of v1 (Phase SQLX-01/dialect limits); each alias validated by pkg/sql; join clauses compose in order. `— Reversibility: costly — join API.`
- **D-06:** Grouping/aggregates: `group_by(cols)` + `having(pred)` + typed aggregate expressions `count`/`sum`/`avg`/`min`/`max` over columns/expressions (typed by column/expression), usable in projections/order with aliases; grouped column validation documented; SQL NULL/empty semantics documented (e.g. `count(*)` vs `count(col)`). `— Reversibility: costly — aggregate API.`

### Extended SQL, rendering, safety, tests
- **D-07:** Extended SQL v1 (SQL-13): subqueries (`EXISTS`, `IN (SELECT)`), CTEs (`WITH`, single/multiple), set operations (`UNION`/`INTERSECT`/`EXCEPT`, ALL variants if supported/gated), and scalar expressions (arithmetic `+ - * /`, `lower`/`upper`, `coalesce`, `CASE` simple/searched with bound params). Built only via `sql.Query` composition/`QueryBuilder` public API; no raw string concatenation; capability gates via `sql.Dialect.caps(...)` where pkg/sql requires. `— Reversibility: costly — v1 extended SQL surface.`
- **D-08:** Rendering & safety: placeholders `?` vs `$1` from `sql.Query.build(dialect)`; identifier quoting/validation via pkg/sql; every value bound as parameter (invariant: no literal values leak into SQL text); IN-list bind-limit handling/chunking per `DialectCaps.max_bind_params` (SQLite 32,766 / PG 65,535) or explicit documented behavior; deferred `sql.Error` surfaces at `build`/`to_sql`; identifiers only from typed `Col`/`Table` or `sql.ident` validated input. `— Reversibility: costly — safety invariant.`
- **D-09:** Tests: golden SQL for both `.Sqlite` and `.Postgres` (exact SQL text + bound `Vec<sql.Val>`) through the pure build path with no database; `sql.Recorder(dialect)` assertions where useful; dialect capability behavior tests (nulls ordering, LIKE case, placeholder style, `LIMIT -1 OFFSET n`, bind limits); edge tests for empty IN/NOT IN, Option equality/NULL 3VL, quote/identifier validation, empty predicate list semantics (no silent predicate loss — explicit opt/document), CTEs/subqueries/set ops/scalar expressions, joins/grouping/aggregates; keep all existing 119 tests green; no SQLite/PG server needed. `— Reversibility: reversible — tests.`
- **D-10:** Docs & gates: create/extend SQL builder docs (README Form S build example + `docs/sql-builder.md` or equivalent, docs/operators.md C#/SQL mapping notes as appropriate), document safety/bind/3VL/dialect differences and boundaries with `sql.migrate`/`@derive(sql.Table)`; `blood check`, `blood test` dev/release, `blood lint`, `blood pkg lock --offline` stay green; no new deps (runtime `pkg/sql` only; test deps unchanged). `— Reversibility: reversible — docs.`

### Carried-forward locked decisions
- Phase 1–4 naming/contract/ownership remain; SQL is an independent layer sharing only naming/docs; tests use `sql.Recorder`/`build(dialect)` with no server; `sql.pg` stays test-only (manifest already has it); no raw `sql.frag`/`unsafe_raw` with dynamic input; no `main()`/`caps: []`; no `ffi`/std.Unsafe; no `dbg`.
</decisions>

<canonical_refs>
## Canonical References

- `.planning/REQUIREMENTS.md` — Phase 5 requirements SQL-01, SQL-02, SQL-03, SQL-04, SQL-05, SQL-10, SQL-13; SQL-15 notes for interop
- `.planning/ROADMAP.md` — Phase 5 goal/success criteria
- `.planning/STATE.md` — Phase 5/6 blockers: verify local Blood 0.0.23 `pkg/sql` signatures, `DialectCaps`, `sql.pg` grants/caps ceiling, `sql.Recorder`, `sql.Update` etc.
- `.planning/PROJECT.md`, `AGENTS.md`
- `.planning/research/STACK.md`, `ARCHITECTURE.md` (SQL patterns), `PITFALLS.md` (SQL pitfalls 7–11), `FEATURES.md` (Form S)
- `.planning/phases/01-*` .. `04-*` CONTEXT/RESEARCH — locked decisions and verified patterns
- `docs/contract.md`, `docs/operators.md`, `README.md`, `package.blood`, `package.lock`, `src/*.blood`
- Local Blood 0.0.23 `pkg.sig` / `~/.cache/blood/v1/pkgs/.../pkg/sql` sources and `blood show --docs` — authoritative for Phase 5 signatures
</canonical_refs>

<code_context>
## Existing Code Insights

- Root package `linq` namespace; eager/DSL/lazy implemented in `src/*.blood` (119 tests green); no SQL code yet. `package.blood` already has runtime `Dep { name: "sql", source: .Blood, caps: [.Clock] }` and test deps `verify`, `sql.sqlite`, `sql.pg` + grants.
- pkg/sql public API verified in earlier research (still must be re-verified on local 0.0.23): `sql.Query`, `sql.QueryBuilder`, `sql.Col<T>`, `sql.Column`, `sql.Table`, `sql.Row`, `sql.ToVal`/`FromVal`/`Param`, clause helpers (`sql.eq`, `ne`, `lt`, `le`, `gt`, `ge`, `like`, `is_null`, `is_not_null`, `in_list`, `not_in_list`, `between`, `assign`, `opt`, `where_all`, `where_any`, `where_clause`, `and_all`, `or_all`, `set_all`, `join_queries`, `order`, `order_by`, `asc`, `desc`, `list`, `ident`, `bind`, `frag`, `unsafe_raw`), `sql.Dialect` + `sql.DialectCaps`, `sql.Error`, `sql.Recorder(dialect)`.
- Integration: new `src/sql*.blood` in `namespace linq.sql` (qualify `sql.*` types); sibling `*_tests.blood`; no DB needed for golden SQL; Phase 6 adds writes/execution/transactions.
</code_context>

<specifics>
## Specific Ideas

Auto mode selected recommended defaults; exact local 0.0.23 `pkg/sql` signatures, `DialectCaps` fields, QueryBuilder capabilities for CTE/subquery/set-op/scalar expressions, identifier/alias validation, `in_list`/`between`/`order` semantics, and sql.pg grant/caps ceiling verification are probe-verified in `05-RESEARCH.md` and fixed by planner.
</specifics>

<deferred>
## Deferred Ideas

- INSERT/UPDATE/DELETE/upsert/returning, execution, transactions (Phase 6); SQLX-01 (`distinct_on`, `ilike`, `for_update`, JSON, right/full joins), SQLX-02 (typed projection structs, compile-time dialect markers, Batch/Template) — v2; MySQL/DuckDB — out of v1. None added to Phase 5.
</deferred>
