---
phase: "06"
slug: "sql-writes-execution-transactions"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-27"
---

# Phase 06 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Caller values/patches → write builders | Values bound as sql.Val; identifiers via typed Col/Table with table ownership validation; guards on unbounded UPDATE/DELETE | Bound values/identifiers |
| Execution helpers → sql.Db/Tx | needs sql.Db fails sql.Error; no implicit transactions; pkg/sql runners/InTx/savepoint | SQL + params / rows |
| Consumer manifest → package.blood/package.lock | No caps ceiling; consumer Dep { linq, caps [.Clock] } + Grant via linq,sql; sql.pg test-only | Capability grants |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-06-01 | Tampering | INSERT value binding in `src/sql_insert.blood` (`set`, `set_many`, `default_values`) | high | mitigate | Every value is converted via `sql.ToVal.to_val` and emitted through `QueryBuilder.push_val` (never `lit`); `to_query()`/`build(dialect)` only assemble fixed tokens via `lit`; `sql write insert golden`/`sql write insert multi row` assert exact `Vec<sql.Val>` and no value text in SQL (D-01, D-08 carried, SQL-06). | closed |
| T-06-02 | Tampering | Identifiers in INSERT columns and `returning_*` default column list | high | mitigate | Columns come from typed `sql.Col<U>` through `column_query`; `R.columns()` entries pass through `push_ident`, which validates/quotes identifiers and records deferred `sql.Error.Usage` on invalid names; empty `R.columns()` records `Usage` (D-01, SQL-06). | closed |
| T-06-03 | Denial of Service | Oversized multi-row INSERT exceeding dialect bind limits | high | mitigate | `insert_query_for` rejects `rendered.param_count() > dialect.caps().max_bind_params` (SQLite 32,766 / PostgreSQL 32,767) with errored `sql.Query` preserving `PrepareMode`; `sql write insert bind limit` asserts the exact boundary; large batches are documented to use multiple statements or pkg/sql `insert_many_chunked` (no fake chunking) (SQL-06, SQL-14). | closed |
| T-06-04 | Repudiation / Tampering | Deferred error loss and gate bypass (`to_query` preview used for execution; `returning_star`/`default_values` on unsupported dialect) | high | mitigate | Builder methods are infallible with first-error-wins `err`; `render_insert`/`insert_query_for` re-check stored error first; `has_returning`/`has_on_conflict` gates return errored Query with `sql.Error.Usage`; `sql write insert golden` asserts MySQL returning failure and errored `to_query_for` prepare-mode preservation (D-01, D-08 carried). | closed |
| T-06-05 | Elevation of Privilege | Consumer capability ceiling and package dependency boundary | medium | mitigate | Planner removed the `caps` ceiling from `package.blood`; consumer needs only `Dep { name: "linq", caps: [.Clock] }` + `Grant { via: ["linq", "sql"], caps: [.Clock] }` (fresh Git consumer checked at plan time: `pkg: 2 verified dependencies`, `ok: check`); `package.lock` unchanged (`pkg: 9 verified dependencies`), no new deps, `sql.sqlite`/`sql.pg` stay test-only (D-10, PKG-05). | closed |
| T-06-SC | Tampering | dependency/package installs (Blood `.Blood` packages) | high | mitigate | Package-legitimacy gate: no `blood pkg add`, no dependency edits, `package.lock` unchanged; `blood pkg lock --offline` stays `pkg: 9 verified dependencies`; all deps are first-party `.Blood` packages pinned to Blood 0.0.24; no `[ASSUMED]`/`[SUS]`/`[SLOP]` entries. | closed |
| T-06-06 | Tampering | Upsert conflict targets/assignments in `src/sql_insert.blood` | high | mitigate | Targets and assignment columns come from typed `sql.Col<U>` via `column_query`/`push_query`; assignment values convert through `ToVal.to_val` and `push_val`; duplicate target/assignment and missing target errors are deferred `Usage`; `sql write upsert golden` asserts exact SQL/params and MySQL `has_on_conflict` gate (D-04, SQL-09). | closed |
| T-06-07 | Tampering / Data loss | Unbounded DELETE or dropped predicate in `src/sql_delete.blood` | high | mitigate | `render_delete` records `sql.Error.Usage` when no WHERE and `!unbounded`; `DeleteQ.where` rejects empty/blank (`is_empty()` or trimmed zero-param build) and preserves errored predicates; `where_if(false, ok)` drops only ok predicate so no-WHERE still fails unless explicit `allow_unbounded()`; `sql write delete golden`/`guards and errors` assert all cases (D-03, SQL-08). | closed |
| T-06-08 | Tampering / Logic | 3VL `= NULL` trap in DELETE WHERE (`where_eq(col, None)`) | high | mitigate | `DeleteQ.where_eq` delegates to `linq.sql.eq` which maps `Option.None` to `IS NULL`/`Option.Some` to bound value; golden asserts `WHERE ("bio" IS NULL) AND ("age" > ?)` and never `= ?` with `Null` (D-03, SQL-08). | closed |
| T-06-09 | Denial of Service | Oversized DELETE IN-list or upsert bind count | high | mitigate | `delete_query_for`/`insert_query_for` reject `param_count() > dialect.caps().max_bind_params` (SQLite 32,766 / PostgreSQL 32,767) with errored Query preserving `PrepareMode`; bind-limit tests assert 32,766/32,767 boundary; no fake chunking (SQL-08, SQL-09, SQL-14). | closed |
| T-06-10 | Tampering | `RETURNING`/`ON CONFLICT` capability gate bypass and preview misuse | medium | mitigate | `delete_query_for`/`insert_query_for` gate `has_returning`/`has_on_conflict` and return errored `sql.Query` with `sql.Error.Usage`; `to_query()` is preview only (structural guards applied, no dialect gates); tests assert MySQL returning/upsert failures and prepare-mode preservation (D-03, D-04, SQL-14). | closed |
| T-06-11 | Tampering | UPDATE value binding in `src/sql_update.blood` (`set`, `set_if_some`, `set_patch`, `apply_patch`) | high | mitigate | Values convert via `sql.ToVal.to_val` and delegate to `sql.Update.set`/`patch` (`push_val` inside pkg/sql); `where_eq` uses Option-aware `linq.sql.eq`; golden tests assert exact SQL/params for set/null/if_some/patch on both dialects (D-02, SQL-07). | closed |
| T-06-12 | Tampering / Data loss | Unbounded UPDATE guard bypass (`where_if(false)`, empty/blank predicate) | high | mitigate | `UpdateQ` delegates to `sql.Update` guard (no WHERE unless `allow_unbounded()` -> `sql.Error.Usage`); `where_if(false, ok)` drops without setting unbounded so no-WHERE build/exec still fails; `where_if(false, errored)` preserves error; blank `where(sql.frag("   "))` fails `Usage`; tests cover all cases (D-02, SQL-07). | closed |
| T-06-13 | Tampering / Constraint bypass | Patch `.Clear`/NULL on non-null columns and `.Default` on SQLite | high | mitigate | `set_patch`/`apply_patch` delegate to `sql.Update.set_patch`/`P.apply` preserving `not_null` `sql.Error.Constraint` and `has_set_default` gate; tests assert `std.FieldPatch.Clear` with `not_null=true` fails and `sql.FieldPatch.Default` fails SQLite / renders `DEFAULT` on PostgreSQL (SQL-07, SQL-15). | closed |
| T-06-14 | Tampering | `to_query()` re-encoding placeholder confusion / preview misuse | medium | mitigate | `rehole_qmark`/`rehole_dollar` validate placeholder count/order and record `sql.Error.Usage` on mismatch; `to_query()` is documented preview without dialect gates; `build`/`exec`/`returning_*` delegate directly to `sql.Update`; docs note raw `sql.frag` literal `?`/`$n` caveat and typed predicates bind values (D-02). | closed |
| T-06-15 | Denial of Service | Oversized UPDATE bind parameters exceeding dialect limits | high | mitigate | `UpdateQ.build` and `to_query_for(dialect)` reject `params.len() > dialect.caps().max_bind_params` (SQLite 32,766 / PostgreSQL 32,767) with `sql.Error.Usage`; bind-limit tests assert 32,766 Ok / 32,767 Err on SQLite and Ok on PostgreSQL; `exec/returning_*` delegate to pkg/sql adapters which enforce limits (SQL-07, SQL-14). | closed |
| T-06-16 | Tampering | SELECT execution bypassing dialect gates/bind-limit (`to_query()` instead of `to_query_for(Db.dialect())`) | high | mitigate | Every `SelectQ` helper calls `q.to_query_for(sql.Db.dialect())` before the pkg/sql runner; `sql exec deferred errors` asserts invalid alias/empty source fail with `sql.Error.Usage` before any SQL runs; code has no free exec/query functions and no `SelectQ.exec` (D-05, SQL-11). | closed |
| T-06-17 | Tampering / Integrity | Transaction scoping — autocommit outside tx, nested tx Busy, lost rollback | high | mitigate | Tests drive `sql.tx_write`, `sql.tx`, `sql.tx_with` with `provide { sql.InTx(tx.id()) }` and direct `sql.Tx.*(to_query_for(d))`; commit persists insert, body `fail sql.Error.Constraint` rolls back; no implicit tx wrappers are added; docs (06-06) record pkg/sql `InTx`/`Tx`/`savepoint`/`retry` rules (D-05, SQL-11). | closed |
| T-06-18 | Information Disclosure / Integrity | Row decode shape/type confusion (`sql.Row` duplicate/missing/extra/type mismatch) | high | mitigate | Execution delegates decoding to pkg/sql `sql.Row`/`FromVal`; `sql exec select helpers sqlite`/`row decode matrix` assert duplicate/missing -> `Decode`, extra ignored, alias rows via `@sql.Row(column: ...)`, `Option` NULL -> `None`, strict type errors (`SELECT 1` -> f64/str Decode, `1.5` -> i64 Decode, `-1` -> u64 Decode, `1` -> bool Ok) (D-07, SQL-15). | closed |
| T-06-19 | Repudiation | Deferred errors swallowed or execution errors not propagated | medium | mitigate | Helpers propagate `?` on `needs { sql.Db } fails { sql.Error }`; errored builders return errored `sql.Query` from `to_query_for`; tests assert `Result` errors for missing rows (`query_one`/`scalar`), invalid alias and empty source, and rollback error propagation (D-05, SQL-11). | closed |
| T-06-20 | Tampering / False confidence | SQLite Memory integration, Recorder and consumer tests | high | mitigate | `sql_sqlite_write_tests.blood` executes real insert/select/update/patch/delete/tx/migrations on `sql.sqlite.Memory`; `sql_recorder_tests.blood` asserts exact recorded calls/SQL/params against `build(dialect)` for `.Postgres` and `.Sqlite`; `sql_forms_consumer_tests.blood` compiles/executes all four forms; all run under `blood test` dev+release (D-06, D-07, SQL-12, SQL-14). | closed |
| T-06-21 | Tampering | SQL injection via values in INSERT/UPDATE/DELETE and identifier abuse | high | mitigate | `sql recorder injection safety` asserts malicious string payload stays in `params` (`sql.Val.Text`) and SQL text lacks `DROP TABLE`; invalid `sql.Col.new` returns `Err`; all builders bind values through `sql.Val` (SQL-06..09, SQL-14). | closed |
| T-06-22 | Information Disclosure / Tampering | SQLite/PG/Recorder double vs test-only `sql.pg` dependency boundary | high | mitigate | `sql_recorder_tests.blood` asserts `sql.pg.DEFAULT_MAX_SIZE`/`DEFAULT_STMT_CACHE_CAP`/`PoolConfig` compile smoke only; no live PG network test; `sql.pg`/`sql.sqlite` remain in test_deps/grants (lock `test_only: true`) and are never imported in non-test src; unaudited TLS caveat recorded in docs (06-06) (D-06, D-10). | closed |
| T-06-23 | Tampering / Integrity | Transaction Recorder assertions (commit/rollback/TxExec) and patch parity | high | mitigate | Tests assert exact `[Begin { Immediate }, Dialect, Dialect, TxExec { tx_id, sql, params }, Commit/Rollback { tx_id }]` sequences, `sql.patch_one` vs `UpdateQ.apply_patch` SQL parity, `sql.Tx.patch_one`, and real SQLite commit/rollback/savepoint counts (D-05, SQL-14, SQL-15). | closed |
| T-06-24 | Spoofing / Elevation | Consumer namespace and manifest exposure (all four forms, grants) | medium | mitigate | `namespace consumer_all` uses only qualified public `linq.*`, `linq.iter.*`, `linq.query.*`, `linq.sql.*` with a local `CFUser` fixture; manifest keeps omitted `caps` ceiling so consumer `Dep { name: "linq", caps: [.Clock] }` + `Grant { via: ["linq", "sql"], caps: [.Clock] }` works (fresh Git consumer verified at plan time); `blood pkg lock --offline` stays 9 deps (PKG-05, D-09). | closed |
| T-06-25 | Tampering / Repudiation | Documentation drift vs implemented Phase 6 semantics (docs/sql-builder.md, docs/contract.md, docs/operators.md) | high | mitigate | Docs document only 06-01..06-05 behavior; grep anchors assert new headings/API anchors and the old Phase 6 placeholder omission is removed; Open Question decisions (canonical `.where`, upsert v1 limits, `to_query` caveat, no `with_prepare`, no `SelectQ.exec`, no auto chunking, live PG optional) are explicitly recorded (D-08, SQL-15). | closed |
| T-06-26 | Elevation of Privilege | README/manifest mismatch: caps ceiling, missing Grant or over-broad capabilities | high | mitigate | README documents `Dep { name: "linq", caps: [.Clock] }` + `Grant { via: ["linq", "sql"], caps: [.Clock] }` and adapter manifest matching caps-omitted `package.blood`; guard command asserts no caps ceiling line, unchanged `package.lock`/`blood-lint.json`, no non-test `sql.pg`/`sql.sqlite`; fresh Git consumer smoke verifies `pkg: 2 verified dependencies` and `ok: check` (PKG-05, D-09). | closed |
| T-06-27 | Repudiation | Gate evidence omitted or failing checks hidden | medium | mitigate | Task 2 runs `blood check`, `blood test`, `blood test --release`, `blood lint`, `blood pkg lock --offline`, README anchors, guard command and fresh Git consumer smoke; every runnable command has a fails_when signal; observed outputs/test counts recorded in SUMMARY (D-10). | closed |
| T-06-28 | Tampering | Runtime dependency/test-only boundary (`sql.pg`/`sql.sqlite`) and lock integrity | high | mitigate | Guard command asserts `package.lock` and `blood-lint.json` unchanged from 5cfeb11 and non-test src has no `sql.pg`/`sql.sqlite` references; `blood pkg lock --offline` prints `pkg: 9 verified dependencies`; `sql.pg`/`pg`/`tls`/`tls.io` test-only + `unaudited` caveat preserved in README/docs (D-06, D-10). | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|


---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-27 | 29 | 29 | 0 | autonomous orchestrator / gsd-verifier evidence |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-27
