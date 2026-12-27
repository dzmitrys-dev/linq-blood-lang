# Phase 6: SQL Writes, Execution & Transactions - Context

**Gathered:** 2026-12-27 (auto mode — `--auto`, recommended defaults)
**Status:** Ready for planning

<domain>
## Phase Boundary

Complete the Form S SQL lifecycle on Blood 0.0.24: typed INSERT/UPDATE/DELETE/upsert builders with guards and `RETURNING*`, execution helpers (`exec`, `query_as`, `query_one`, `query_opt`, `scalar`, `scalar_opt`) inside `sql.tx`/`sql.tx_write`/`sql.tx_with` transactions — on SQLite in-memory (`sql.sqlite.Memory`) and PostgreSQL as supported backend via test-only `pkg/sql.pg` + golden SQL — with all four API forms importable from one package (`linq`, `linq.iter`, `linq.query`, `linq.sql`). Covers PKG-05, SQL-06, SQL-07, SQL-08, SQL-09, SQL-11, SQL-12, SQL-14, SQL-15. Runtime dep remains only `pkg/sql`; `sql.pg` stays test-only.
</domain>

<decisions>
## Implementation Decisions

### Write builders
- **D-01:** `InsertQ<T: sql.Table>`: typed row insert from `@derive(sql.Table)` metadata (single and multi-row), explicit column selection/default columns; values always bound as `sql.Val`; `to_query()/build(dialect)/to_sql(dialect)` and `exec`/`returning_one`/`returning_opt`/`returning_all`; `RETURNING*` gated by `DialectCaps.has_returning` (deferred `sql.Error` when unsupported); reuse pkg/sql insert helpers where applicable, never hand-build SQL strings. `— Reversibility: costly — public write API.`
- **D-02:** `UpdateQ<T>`: typed `set(col, val)`, `set_null(col)`, `set_default(col)` (capability-gated `has_set_default`), `set_if_some(col, Option)` (None drops assignment), patch support via `sql.Patch`/`sql.FieldPatch` (`sql.patch_one`/`sql.patch_opt` interop); WHERE support (`where_eq`/`where_query`/typed predicates) with **unbounded guard**: building/executing UPDATE with no WHERE fails unless explicit `allow_unbounded()` (mirror `sql.Update`); `returning*` gated; `to_query()/build/exec/returning_*`; may delegate to `sql.Update`. `— Reversibility: costly — write API/safety guard.`
- **D-03:** `DeleteQ<T>`: mandatory WHERE guard unless explicit `allow_unbounded()`; typed predicates (`where`/`where_eq`/`where_query`); `returning*` gated; `exec` returns affected rows; `to_query()/build`. `— Reversibility: costly — write API/safety guard.`
- **D-04:** Upsert `on_conflict`: typed conflict target columns + `do_nothing()` / `do_update(...)` (set assignments), gated by `DialectCaps.has_on_conflict`; required conflict target; `returning*`; unsupported dialect capability yields deferred `sql.Error` (no silent fallback). `— Reversibility: costly — upsert API.`

### Execution, transactions, dialects
- **D-05:** Execution helpers `exec`, `query_as<T: sql.Row>`, `query_one`, `query_opt`, `scalar<T: FromVal>`, `scalar_opt` declare `needs { sql.Db } fails { sql.Error }`, propagate `?`; work inside `sql.tx`/`sql.tx_write`/`sql.tx_with` (using pkg/sql Tx/InTx APIs verified by research); no implicit transaction magic; pure build paths remain DB-free; `sql.Row` decode behavior/limitations documented. `— Reversibility: costly — execution API/effects.`
- **D-06:** Both dialects at runtime: `sql.Dialect`/`sql.DialectCaps` handling for SQLite and PostgreSQL; SQLite roundtrip integration in `sql.sqlite.Memory` (insert→select→update→delete, returning, transactions); PostgreSQL supported backend with test-only `pkg/sql.pg` (already in test_deps/grants) + golden `.Postgres` SQL + `sql.Recorder(.Postgres)` assertions; live PostgreSQL integration only when server/CI available (no server in current env — document/skip gracefully); `sql.pg`/`pg`/`tls` never runtime deps; unaudited crypto/TLS caveat documented. `— Reversibility: costly — dialect support contract.`
- **D-07:** SQL tests: `sql.Recorder(dialect)` assertions for SQL text/bound params/placeholders/clauses/operation order; golden SQL `.Sqlite` and `.Postgres`; roundtrip integration in `sql.sqlite.Memory`; DialectCaps behavior tests (`RETURNING`, `ON CONFLICT`, `SET DEFAULT`, counts/limits); sql.Row decode, sql.Patch/FieldPatch, sql.Tx interop; boundaries with `sql.migrate`/`@derive(sql.Table)` documented. `— Reversibility: reversible — tests.`
- **D-08:** Interop & docs: document `sql.Row` decode, `sql.Patch`/`sql.FieldPatch`, `sql.Recorder`, `sql.Tx`/`InTx`, coexistence and boundaries with `sql.migrate`/`@derive(sql.Table)`; extend `docs/sql-builder.md`, `docs/contract.md`, `docs/operators.md`, README (install, manifest `Dep`/`Grant`, both dialects, limitations); update SQL builder guide with writes/execution/tx examples. `— Reversibility: reversible — docs.`
- **D-09:** PKG-05: all four API forms importable from one package in modules `linq`, `linq.iter`, `linq.query`, `linq.sql`; add a consumer test exercising all four forms from one package; README documents consumer `Dep { name: "linq", caps: [.Clock] }` manifest/grants and limitations. `— Reversibility: costly — public module contract.`
- **D-10:** Gates: keep all 163 existing tests green on Blood 0.0.24; add comprehensive Phase 6 tests; `blood check`, `blood test` dev/release, `blood lint` (0 findings incl. 0.0.24 rules), `blood pkg lock --offline` (9 verified deps) green; no new deps; no `main()`/`dbg`/`ffi`/`std.Unsafe`; no injection/raw dynamic SQL; `sql.pg` test-only. `— Reversibility: reversible — gates.`

### Carried-forward locked decisions
- Phase 1–5 decisions remain: typed `SelectQ`/`Expr`/predicate/alias/identifier/injection-safety model; `sql.Error` deferred model; build via pkg/sql only; golden SQL both dialects; no new schema/migration world; one canonical snake_case naming; consuming move-self wrappers; no `dyn`/stored capturing closures/imports/overloads; project toolchain pinned `0.0.24`; `sql.pg` test-only with grants (caps ceiling valid).
</decisions>

<canonical_refs>
## Canonical References

- `.planning/REQUIREMENTS.md` — Phase 6 requirements: PKG-05, SQL-06, SQL-07, SQL-08, SQL-09, SQL-11, SQL-12, SQL-14, SQL-15
- `.planning/ROADMAP.md` — Phase 6 goal/success criteria
- `.planning/STATE.md`, `.planning/PROJECT.md`, `AGENTS.md`
- `.planning/phases/05-typed-sql-builder-core/05-CONTEXT.md`, `05-RESEARCH.md` — typed SQL builder model, pkg/sql 0.1.0 APIs, golden SQL patterns, dialect caps, Option/3VL, safety invariants
- `.planning/phases/01..04 CONTEXT/RESEARCH` — naming/ownership/contract conventions
- `docs/sql-builder.md`, `docs/contract.md`, `docs/operators.md`, `README.md`, `package.blood`, `package.lock`, `src/sql*.blood`, `src/sql*_tests.blood`
- Local Blood 0.0.24 `pkg/sql` 0.1.0 sources/`pkg.sig`/`blood show --docs` — authoritative for Update/Patch/Db/Tx/Recorder APIs
- `.planning/research/PITFALLS.md` (SQL 7–11), `FEATURES.md` (Form S), `ARCHITECTURE.md`, `STACK.md`
</canonical_refs>

<code_context>
## Existing Code Insights

- Project on Blood 0.0.24; 163 tests green. `namespace linq.sql` exists in `src/sql_expr.blood` + `src/sql_select.blood` (`SelectQ<T>`, `Expr<T>`, predicates, joins, grouping, CTEs, subqueries, set ops, scalar expressions, `build`/`to_sql`/`to_query`/`to_query_for`, `with_prepare`, dialect gates, bind-limit gate, docs/sql-builder.md).
- pkg/sql 0.1.0 APIs to re-verify on 0.0.24: `sql.Update` (set/set_null/set_if_some/set_default/where_eq/where_query/allow_unbounded/build/exec/returning_*), `sql.Patch`/`FieldPatch`/`sql.patch_one`/`patch_opt`, `sql.Db`/`sql.Tx`/`sql.tx`/`tx_write`/`tx_with`/`tx_retry`/`sql.InTx`, `sql.Query.query_as/exec/returning_*`/`scalar`, `sql.Recorder(dialect)`, insert/delete helpers if present, `DialectCaps` fields; `sql.sqlite.Memory` test engine; `sql.pg` compile/golden test dep.
- Integration: add `src/sql_write.blood` / `src/sql_exec.blood` (or similar in `namespace linq.sql`), `src/sql_write_tests.blood`, `src/sql_exec_tests.blood`, `src/sql_sqlite_*` integration tests, consumer all-four-forms test; extend docs; `package.blood`/`package.lock` unchanged (pkg/sql + test deps already present).
</code_context>

<specifics>
## Specific Ideas

Auto mode selected recommended defaults; exact pkg/sql 0.1.0 write/exec/tx signatures, guards, returning behavior, Recorder control, SQLite Memory behavior, sql.pg test-dep compile/smoke, and all-four-forms consumer shape probe-verified in `06-RESEARCH.md` and fixed by planner.
</specifics>

<deferred>
## Deferred Ideas

- SQLX-01/SQLX-02 (advanced SQL features, typed projection structs, compile-time dialect markers, Batch/Template integration), MySQL/DuckDB, ORM features — v2/out of scope. Phase 7 quality/docs/bench/examples/release. None added to Phase 6.
</deferred>
