---
phase: "05"
slug: "typed-sql-builder-core"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-26"
---

# Phase 05 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Caller values/Option operands → typed SQL predicates/expressions | Values bound as sql.Val params; identifiers via typed Col/Table/validate; raw sql.Query fragments trusted per docs | Bound values, identifiers |
| Builder → sql.Query.build(dialect) | Dialect quoting/placeholder rebasing/deferred sql.Error; Sqlite/Postgres capability gates | SQL text + bound params |
| Blood package manager → package.blood/package.lock | No new deps; 9 first-party .Blood deps pinned v0.0.24, sql.pg test-only | Manifest/lock hashes |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-05-01 | Tampering | value handling in `src/sql_expr.blood` predicates and `src/sql_select.blood` fragments | high | mitigate | Every operand is written through `Operand.write_cmp`/`write_expr` using `push_to_val`/`push_val`; `lit` receives fixed tokens only; `sql predicate injection stays param` asserts an injection string stays in `params` and never appears in SQL text (D-03, D-08, SQL-10). | closed |
| T-05-02 | Tampering | identifier and alias handling via `col_as`/`col`/`push_ident`/`T.cols*` | high | mitigate | Identifiers flow only through pkg/sql `sql.Col.of`/`T.cols*`/`push_ident`/`validate_ident` with deferred `Error.Usage`; tests cover invalid alias builds (space, semicolon, dot, quote, leading digit, non-ASCII, 129 bytes) through pkg/sql (D-01, D-08). | closed |
| T-05-03 | Tampering / Information correctness | `Option` equality and 3VL semantics | high | mitigate | `Operand<Option<U>>` maps `None` to `IS NULL`/`IS NOT NULL` for `eq`/`ne`, rejects NULL ordering/`between` with deferred `Usage`, and delegates `in_list`/`not_in_list` to pkg/sql (`1 = 0`/`1 = 1`, NULL binding); golden/edge tests assert no `= ?` NULL rendering (D-03, SQL-02). | closed |
| T-05-04 | Spoofing / Tampering | raw fragment smuggling or SQL concatenation in the render path | high | mitigate | Rendering is implemented only through `sql.begin`/`lit`/`push_query`/`push_to_val`/`finish` and `sql.Query.build(dialect)`; tests grep the builder use and the predicate suite asserts fixed-column/fixed-operator output with pkg/sql guard checks at build (D-02, D-08). | closed |
| T-05-05 | Repudiation | deferred error loss when `Query` fragments are combined | medium | mitigate | Errored fragments are non-empty and preserved (`where` pushes them); `where_if(false, errored)` returns the errored predicate; `not`/`and`/`or` propagate errors; tests assert `is_ok() == false` and build failure (D-08, D-09). | closed |
| T-05-SC | Tampering | dependency/package installs (Blood `.Blood` packages) | high | mitigate | Package-legitimacy gate: no `package.blood`/`package.lock` edits, no `blood pkg add`; `blood pkg lock --offline` stays `pkg: 9 verified dependencies`; all existing deps are first-party `.Blood` packages pinned in `package.lock`; no `[ASSUMED]`/`[SUS]`/`[SLOP]` entries. | closed |
| T-05-06 | Tampering | scalar/aggregate/CASE operand rendering in `src/sql_expr.blood` | high | mitigate | All WHEN/THEN/ELSE/coalesce/arithmetic literal operands flow through `Operand.write_expr`/`arg_query` (`push_to_val`), into `sql.Val` params; only fixed tokens (`LOWER`, `SUM`, `CASE`, ` WHEN `, etc.) use `lit`; `sql case searched` and `sql aggregate expressions` verify exact SQL text and param vectors including a malicious result string (D-07, D-08, SQL-10, SQL-13). | closed |
| T-05-07 | Elevation of Privilege / Tampering | expression type bounds and arithmetic precedence | medium | mitigate | `Operand<T>`/`ColumnRef<T>`/`TextKind` generic bounds tie operands to column types; `bin_expr` always wraps operands in parentheses; `avg` returns `Expr<f64>` while `sum/min/max` return `Expr<T>`; golden tests assert nested parenthesization and both-dialect placeholders (D-06, D-07, SQL-13). | closed |
| T-05-08 | Repudiation | deferred error propagation through expressions and CASE | medium | mitigate | Expression/CASE builders use `push_query`/`push_to_val` which propagate deferred errors and first-error-wins; `Expr.build` fails with `sql.Error` on invalid operands; tests cover invalid alias/expression build failure (D-08). | closed |
| T-05-09 | Information Disclosure | leaking raw operand values into SQL text or error output | medium | mitigate | Only `sql.Error` is surfaced (no value debug output); literal values are bound params and never in SQL text; tests assert malicious strings stay in `params` and never appear in SQL (D-08). | closed |
| T-05-10 | Tampering | aliases/projections in `from_as`/`select_as`/`select_query` | high | mitigate | Aliases pass through `push_ident`/`T.cols_as` (validated `^[A-Za-z_][A-Za-z0-9_]*$`, <=128 bytes, dialect-quoted at build); raw `select_query` is documented as a trusted-query escape hatch; `sql model identifier validation` asserts invalid aliases fail build with `Usage` and valid `U_1`/128-byte aliases build (D-01, D-08, SQL-01). | closed |
| T-05-11 | Tampering | limit/offset binding and dialect offset-only forms | high | mitigate | Limit/offset values are pushed via `push_to_val(u64)` (deferred `Usage` above `i64::MAX`); offset-only is dialect-gated (`LIMIT -1 OFFSET ?` SQLite, `OFFSET $n` Postgres, portable sentinel for neutral `to_query`); tests assert exact SQL/params for both dialects plus `u64.MAX` error cases (D-04, D-08, SQL-03, SQL-10). | closed |
| T-05-12 | Denial of Service | oversized bound parameter lists (large IN lists) | high | mitigate | `build(dialect)` enforces `params.len() <= dialect.caps().max_bind_params` (SQLite 32,766 / PostgreSQL 32,767) and fails `sql.Error.Usage`; boundary tests cover 32,766/32,767; larger sets are documented for Phase 6 chunked execution rather than fake in-query chunking (D-08, SQL-10). | closed |
| T-05-13 | Repudiation | dropped empty/errored predicates and `count()` misuse | medium | mitigate | `.where`/`.where_if` ignore only empty ok predicates and preserve errored ones; `count()` rejects compound builders with deferred `Usage`; tests assert `WHERE` absence/presence, `to_query().is_ok()`, and error variants (D-03, D-08, D-09). | closed |
| T-05-14 | Tampering | prepared-statement cache shape and `to_query_for` mismatch | medium | mitigate | `push_ident` marks alias/`count` queries dynamic-shape; `with_prepare(mode)` propagates through `to_query`/`to_query_for`/`build`; tests assert `prepare_mode()` and byte-equality of `to_query_for(.dialect).build(.dialect)` with `build(.dialect)` (D-02, D-08). | closed |
| T-05-15 | Tampering | join alias and table handle handling in `join`/`left_join` | high | mitigate | Aliases go through `push_ident` (validated `^[A-Za-z_][A-Za-z0-9_]*$`, <=128 bytes, dialect-quoted); tables are pushed Queries (`T.table()`/`sql.ident`/trusted Query); `sql join alias validation and empty on` asserts invalid aliases and empty/errored ON fail build with `sql.Error.Usage` (D-05, D-08, SQL-04). | closed |
| T-05-16 | Tampering | join ON predicate and aggregate/HAVING operand binding | high | mitigate | ON and HAVING predicates are `sql.Query` values built from typed predicates/aggregates whose literal operands bind through `push_to_val`; `join_query` only pushes Query fragments and fixed keywords; golden tests assert exact parameter vectors and `$n` rebasing across joins/HAVING (D-03, D-06, D-08, SQL-10). | closed |
| T-05-17 | Repudiation | silent loss of empty or errored predicates/group columns | medium | mitigate | `.having` and `.where` ignore only empty ok Queries and preserve errored ones; empty `ON` records `Usage` instead of emitting `ON `; tests cover empty/errored HAVING and empty ON, plus chained group columns rendering in order (D-06, D-08, D-09). | closed |
| T-05-18 | Elevation of Privilege / Tampering | duplicate/ambiguous inner-join API or ambiguous unqualified columns | medium | mitigate | `join` is the single canonical inner-join name (no redundant alias method; verified by negative grep) and docs in 05-06 direct `col_as` alias-qualified columns for joins; golden join SQL asserts `"o"."user_id" = "u"."id"` qualification (D-05, PKG-03). | closed |
| T-05-19 | Tampering | CTE names, subquery aliases and raw Query sources in `src/sql_select.blood` | high | mitigate | CTE names and aliases go through `push_ident` (validated/quoted, deferred `Usage`); `from_query`/`from_subquery`/`exists`/`in_subquery` accept only `sql.Query` built by the builder or validated `sql.ident`/`T.table()`; tests assert invalid names/aliases fail build with `Usage` (D-07, D-08, SQL-13). | closed |
| T-05-20 | Tampering | compound/subquery placeholder rebasing and injection | high | mitigate | Arms, CTE bodies and subqueries are spliced via `push_query` (rebases holes/cuts and propagates errors); fixed separators/keywords use `lit`; golden tests assert `$1`/`$2` rebasing across arms and correlated aliases with exact param vectors (D-08, SQL-10, SQL-13). | closed |
| T-05-21 | Elevation of Privilege / Tampering | SQLite unsupported `INTERSECT ALL`/`EXCEPT ALL` and dialect gate bypass | high | mitigate | `gate_error` rejects `IntersectAll`/`ExceptAll` on `sql.Dialect.Sqlite` with `sql.Error.Usage` in `build` and returns an errored `sql.Query` (preserving `PrepareMode`) from `to_query_for(.Sqlite)`; PostgreSQL renders both; tests cover build and `to_query_for` for both dialects (D-07, D-08, SQL-13). | closed |
| T-05-22 | Repudiation | silent no-op body mutators after set ops and invalid compound operands | medium | mitigate | `add_set_op` records deferred `Usage` for first-arm tails and second-arm tails/CTEs/compounds; `reject_if_compound` records `Usage` on body mutators after a set op; tests assert `build` errors and `to_query().is_ok() == false`, while allowed outer tail/`with`/`with_prepare` still build (D-07, D-08). | closed |
| T-05-23 | Denial of Service | bind-limit overflow in compound queries and ungated `to_query_for` | medium | mitigate | `build` rejects `params.len() > dialect.caps().max_bind_params`; `to_query_for` returns an errored Query when `param_count()` exceeds the cap or gates fail so Phase 6 execution cannot bypass the limit; tests cover 32,767 params on both dialects and `param_count()` checks (D-08, SQL-10). | closed |
| T-05-24 | Tampering / False confidence | SQLite Memory smoke, Recorder and consumer tests | high | mitigate | Tests execute generated SQL against `sql.sqlite.Memory` (NULL/IN/BETWEEN/LIKE/order/offset/join/group/CTE/EXISTS/IN/sets), assert `sql.Recorder(.Postgres)` recorded SQL/params equal `build(.Postgres)` (`SELECT ... WHERE "id" = $1 LIMIT $2`), and compile qualified `namespace consumer` usage; all run under `blood test` dev+release with no server (D-09, SQL-10, SQL-13). | closed |
| T-05-25 | Tampering / Repudiation | documentation drift and over-claimed SQL behavior | high | mitigate | `docs/sql-builder.md`, `docs/contract.md`, `docs/operators.md` and `README.md` document only implemented APIs and corrected facts: PostgreSQL bind limit 32,767 (not 65,535), SQLite 32,766, SQLite ALL-set-op gate, canonical `join` = INNER JOIN with no second alias, no recursive CTE/column list, strict Option typing, LIKE caveats, `to_query_for` execution contract; grep anchors assert required phrases/headings and no unsupported API is mentioned (D-05..D-10). | closed |
| T-05-26 | Information Disclosure / Tampering | test-only `sql.pg`/`pg`/`tls` dependency boundary | high | mitigate | `sql.pg`/`pg`/`tls`/`tls.io` remain test-only deps with the `unaudited` caveat in README/docs and are never imported in non-test `src/`; `package.blood`/`package.lock`/`blood-lint.json` unchanged from da4a5e0 verified by `git diff --quiet`; `blood pkg lock --offline` confirms 9 verified dependencies (D-10). | closed |
| T-05-27 | Tampering / Misleading claims | README/manifest mismatch and incomplete Phase 5 claims | medium | mitigate | README keeps the exact `Dep { name: "linq", caps: [.Clock] }` line, transitive `pkg/sql` note and test-only caveat; anchors assert `Phase 5 (done)`, Form S example/links and bootstrap terms; Roadmap marks Phase 5 done and leaves Phases 6–7 upcoming; the full gate (check/test dev+release/lint/lock/no-main/unchanged manifest) is recorded in the SUMMARY (D-09, D-10). | closed |
| T-05-28 | Repudiation | gate evidence omitted or failing checks hidden | medium | mitigate | Task 3 runs `blood check`, `blood test`, `blood test --release`, `blood lint`, `blood pkg lock --offline` and the guard/anchor commands, with `<fails_when>` conditions for each and observed outputs recorded in the SUMMARY; package files compared to da4a5e0 (D-09, D-10). | closed |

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
| 2026-12-26 | 29 | 29 | 0 | autonomous orchestrator / gsd-verifier evidence |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-26
