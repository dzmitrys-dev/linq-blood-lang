---
gsd_state_version: "1.0"
milestone: v0.4.0
milestone_name: Production proof
current_phase: 13
current_phase_name: Production Proof
status: complete_owner_items_pending
stopped_at: Phases 8-13 planned from the v0.1.0 review and research
last_updated: "2026-12-27T05:30:43.376Z"
last_activity: 2026-12-27
state_head: 7d925eeea1bbcaca2ea32822b901ae6aaefe7878
progress:
  total_phases: 3
  completed_phases: 0
  total_plans: 0
  completed_plans: 0
  percent: 0
last_activity_desc: Phases 8-13 planned from the v0.1.0 review and research
---

# Project State

## Project Reference

See: .planning/PROJECT.md (updated 2026-12-27)

**Core value:** Give Blood developers one idiomatic, typed LINQ interface for data — from in-memory collections to SQL — so `linq` becomes the standard query library of the Blood ecosystem.
**Current focus:** v0.4.0 released; Phase 9 approved; Phase 10 external promotion items remain

## Current Position

Phase: 13 — Production Proof
Plan: complete (v0.4.0 tagged `091436c`)
Status: Phases 8, 9, 11, 12, 13 complete; Phase 10 owner/external items pending
Last activity: 2026-12-27

## Performance Metrics

**Velocity:**
- Total plans completed: 18
- Average duration: -
- Total execution time: 0.0 hours

**By Phase:**

| Phase | Plans | Total | Avg/Plan |
|-------|-------|-------|----------|
| 05 | 6 | - | - |
| 06 | 6 | - | - |
| 07 | 6 | - | - |

**Recent Trend:**
- Last 5 plans: -
- Trend: -

*Updated after each plan completion*
**Per-Plan Metrics:**

| Plan | Duration | Tasks | Files |
|------|----------|-------|-------|
| Phase 01 P01 | 2 min | 2 tasks | 6 files |
| Phase 01 P02 | 1 min | 2 tasks | 4 files |
| Phase 01 P03 | 2 min | 2 tasks | 3 files |
| Phase 01 P04 | 3 min | 2 tasks | 3 files |
| Phase 01 P05 | 2 min | 2 tasks | 3 files |
| Phase 02 P01 | 4 min | 2 tasks | 5 files |
| Phase 02 P02 | 4 min | 3 tasks | 4 files |
| Phase 02 P03 | 4 min | 3 tasks | 6 files |
| Phase 02 P04 | 4 min (252 s) | 2 tasks | 5 files |
| Phase 02 P05 | 6 min (393 s) | 3 tasks | 2 files |
| Phase 02 P06 | 3 min (185 s) | 2 tasks | 3 files |
| Phase 03 P01 | 3 min (173 s) | 3 tasks | 5 files |
| Phase 03 P02 | 2 min (125 s) | 2 tasks | 5 files |
| Phase 03 P03 | 2 min (123 s) | 2 tasks | 2 files |
| Phase 03 P04 | 4 min (252 s) | 3 tasks | 4 files |
| Phase 03 P05 | 3 min (192 s) | 2 tasks | 2 files |
| Phase 03 P06 | 3 min (206 s) | 2 tasks | 3 files |
| Phase 04 P01 | 3 min (188 s) | 2 tasks | 3 files |
| Phase 04 P02 | 4 min (246 s) | 2 tasks | 3 files |
| Phase 04 P03 | 3 min (198 s) | 2 tasks | 3 files |
| Phase 05 P01 | 5 min (317 s) | 2 tasks | 4 files |
| Phase 05 P02 | 4 min (274 s) | 2 tasks | 2 files |
| Phase 05 P03 | 3 min (225 s) | 2 tasks | 2 files |
| Phase 05 P04 | 3 min (185 s) | 2 tasks | 2 files |
| Phase 05 P05 | 7 min (469 s) | 2 tasks | 2 files |
| Phase 05 P06 | 6 min (388 s) | 3 tasks | 6 files |
| Phase 06 P01 | 4 min (279 s) | 2 tasks | 2 files |
| Phase 06 P02 | 3 min (208 s) | 2 tasks | 4 files |
| Phase 06 P03 | 4 min (254 s) | 2 tasks | 2 files |
| Phase 06 P04 | 3 min (201 s) | 2 tasks | 2 files |
| Phase 06 P05 | 2 min (165 s) | 3 tasks | 3 files |
| Phase 06 P06 | 6 min (382 s) | 2 tasks | 4 files |
| Phase 07 P01 | 10 min (632 s) | 3 tasks | 13 files |
| Phase 07 P03 | 3 min (184 s) | 2 tasks | 9 files |
| Phase 07 P04 | 8 min | 2 tasks | 2 files |
| Phase 07 P02 | 3 min (237 s) | 3 tasks | 13 files |
| Phase 07 P05 | 5 min | 2 tasks | 3 files |
| Phase 07 P06 | 11 min (680 s) | 3 tasks | 7 files |

## Accumulated Context

### Decisions

Decisions are logged in PROJECT.md Key Decisions table.
Recent decisions affecting current work:

- [Roadmap]: 7 phases — Foundation/eager core → eager breadth → lazy core → query DSL → SQL build core → SQL writes/execution → quality/publish.
- [Roadmap]: Phase 3 (lazy) and Phase 5 (SQL build) depend only on Phase 1 naming/contract freeze, so they can run in parallel with Phases 2/4; Phase 4 depends on Phase 2, Phase 6 on Phase 5, Phase 7 on Phases 3/4/6.
- [Roadmap]: SQL-13 (subqueries, CTEs, set ops, scalar expressions) is v1 per REQUIREMENTS.md even though research SUMMARY listed advanced SQL as deferred; Phase 5 covers it.
- [Phase 05]: namespace linq.sql reuses @derive(sql.Table)/sql.Col<T>/sql.Table only (no second schema or derive); from<T>() starts from T.table() with default T.cols() and the first explicit select replaces the default projection (D-01, SQL-01)
- [Phase 05]: SelectQ<T> holds the full deferred layout (16 enumerated fields: default_projs, projs, from, joins, distinct_flag, wheres, groups, havings, orders, limit_n, offset_n, ctes, first_arm, rest, prepare_mode, err); move-chain methods consume move q while to_query/build/to_sql read-borrow q so one builder renders both dialects without clone (D-02, SQL-03)
- [Phase 05]: All SQL is assembled only through sql.begin/lit/push_query/push_to_val/push_val/record_error/finish and rendered by sql.Query.build(dialect); identifiers flow through sql.Col/Col.of and every caller value binds as sql.Val with fixed tokens only in lit (D-02, D-08, SQL-10, T-05-01, T-05-02, T-05-04)
- [Phase 05]: Operand<T>/ColumnRef<T>/TextKind tie operand types to column types; Option<U> maps None to IS NULL/IS NOT NULL for eq/ne and records deferred sql.Error.Usage for ordering and between; in_list/not_in_list delegate to pkg/sql (empty 1 = 0 / 1 = 1, NULL 3VL) (D-03, SQL-02, T-05-03)
- [Phase 05]: where_if(false, errored pred) preserves the error instead of dropping the predicate; where ignores only empty ok predicates; not(empty) stays empty; opt(None, f) never calls f and inline capturing closures work for Some (D-03, D-09, T-05-05)
- [Phase 05]: TDD RED evidence recorded semantically for both 05-01 tasks: Blood 0.0.24 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02 and 03-01..03-05 precedent
- [Phase 05]: Tracer feedback gate (auto mode active: workflow.auto_advance true) re-ran the Task 1 verify green and logged tracer verified end-to-end before expanding to Task 2
- [Phase 05]: Shared requirement IDs SQL-01, SQL-02, SQL-03, SQL-10 (also declared by sibling plans 05-03/05-06) stayed blocked by the ready-ids gate; none marked complete here
- [Phase 05]: Scalar arithmetic add/sub/mul/div share private bin_expr wrapping every operation in parentheses so nested expressions render ((... ) * ?) without relying on precedence (D-07, SQL-13)
- [Phase 05]: lower/upper accept T: TextKind + ColumnRef<T> (str and Option<str>) and render fixed LOWER/UPPER tokens around the column/expression; coalesce takes two Operand<T>; aggregates count_all/count/sum/avg/min/max return Expr<u64>/Expr<T>/Expr<f64> and accept columns or Expr<T> operands (D-06, SQL-05, SQL-13)
- [Phase 05]: Expr.build/to_sql read-borrow e and delegate to sql.Query.build(dialect)? so one expression renders .Sqlite then .Postgres; Expr.to_query consumes move e (D-07, D-10)
- [Phase 05]: CASE builders SimpleCase/SimpleCaseR/SearchedCase store sql.Query branches built via arg_query so all WHEN/THEN/ELSE operands become bound parameters or pushed column/expr SQL; .else_ returns Expr<U>/Expr<T>, .end() returns Expr<Option<U>>/Expr<Option<T>> with no ELSE (D-07, SQL-13)
- [Phase 05]: TDD RED evidence recorded semantically for both 05-02 tasks: Blood 0.0.24 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02/03/04 and 05-01 precedent
- [Phase 05]: Shared requirement IDs SQL-05, SQL-10, SQL-13 (also declared by sibling Phase 5 plans) stayed blocked by the ready-ids gate; none marked complete here
- [Phase 05]: from_as<T>(alias) builds FROM T.table() AS push_ident(alias) and defaults projections to T.cols_as(alias); aliases flow through push_ident/T.cols_as so pkg/sql validates and quotes them at build with deferred sql.Error.Usage for invalid aliases (D-01, SQL-01)
- [Phase 05]: select_as/select_query push projections; the first explicit projection replaces default T.cols() and later calls append; distinct sets distinct_flag and render_body emits SELECT DISTINCT (D-02, D-04, SQL-03)
- [Phase 05]: where_if(true, pred) appends non-empty pred, where_if(false, ok pred) omits, and where_if(false, errored pred) preserves the deferred error so predicates are never silently lost; where keeps ignoring only empty ok queries (D-03, D-09)
- [Phase 05]: order_by appends items rendered by sql.order_by between body and limit/offset; asc/desc default NULLS LAST and order passes explicit sql.Dir/sql.Nulls; empty ordering items emit no ORDER BY (D-04, SQL-03)
- [Phase 05]: limit/offset bind u64 through push_to_val (deferred Usage above i64::MAX); first sets/overrides LIMIT 1; offset-only renders SQLite LIMIT -1 OFFSET ?, Postgres OFFSET $n, and neutral to_query LIMIT ? OFFSET ? with i64::MAX sentinel; to_query_for(dialect) renders dialect-native with prepare mode (D-04, D-08, SQL-03, SQL-10)
- [Phase 05]: count() returns SelectQ<u64> projecting COUNT(*) AS "count" via push_ident("count"), clearing distinct/orders/limit/offset and first_arm/rest while preserving from/joins/wheres/groups/havings/ctes/prepare_mode/err; compound first_arm records deferred Usage (D-02, D-04, D-08, SQL-03)
- [Phase 05]: with_prepare(mode) propagates through to_query/to_query_for/build; build enforces params.len() <= dialect.caps().max_bind_params (SQLite 32,766 / PostgreSQL 32,767) with sql.Error.Usage (D-08, SQL-10)
- [Phase 05]: TDD RED evidence recorded semantically for both 05-03 tasks: Blood 0.0.24 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02/03/04 and 05-01/05-02 precedent
- [Phase 05]: Shared requirement IDs SQL-01, SQL-03, SQL-10 (also declared by sibling Phase 5 plans) stayed blocked by the ready-ids gate; none marked complete here
- [Phase 05]: `join` is the single canonical inner-join method rendering `INNER JOIN <table> AS <alias> ON <on>`; `left_join` renders `LEFT JOIN`; no `inner_join` alias exists (D-05, PKG-03)
- [Phase 05]: Join aliases pass through push_ident and table/ON fragments are pushed Queries; empty or errored ON records/propagates deferred sql.Error.Usage, and multiple joins preserve call order and parameter order with PostgreSQL $n rebasing (D-05, D-08, SQL-04, SQL-10)
- [Phase 05]: group_by(col) appends column_query(col) to groups in call order; having(pred) drops only empty ok predicates and preserves errored ones; render_body emits GROUP BY via sql.join_queries(groups, ", ") and HAVING via sql.and_all(havings) after WHERE (D-06, SQL-05)
- [Phase 05]: Typed aggregate expressions work in projections, HAVING, ORDER BY and over scalar expressions (sum(add(total, 0.0f64))); count() keeps groups/HAVING/WHERE while clearing distinct/order/limit/offset (D-04, D-06, SQL-03, SQL-05, SQL-13)
- [Phase 05]: TDD RED evidence recorded semantically for both tasks: Blood 0.0.24 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02/03/04 and 05-01..05-03 precedent
- [Phase 05]: Shared requirement IDs SQL-04, SQL-05, SQL-10 remained blocked by the ready-ids gate because sibling Phase 5 plans declare them without summaries yet; none marked complete here
- [Phase 05]: cte stores an owned name copy + dialect-neutral sub.to_query(); SelectQ.with appends definitions in call order and render_full emits WITH "name" AS (<body>) via push_ident/push_query (invalid names deferred Usage; no recursive CTE/column-list) (D-07, SQL-13)
- [Phase 05]: from_query/from_cte/from_subquery start with default * projection; from_query empty source records deferred Usage through note_err without losing existing errors; from_cte/from_subquery validate names/aliases through push_ident (D-07, SQL-13)
- [Phase 05]: exists/in_subquery splice sub.to_query() via push_query so holes rebase; correlated references use col_as outer aliases; from_query/from_subquery/exists/in_subquery accept trusted builder output only (D-07, T-05-19, T-05-20)
- [Phase 05]: All six set ops share add_set_op/set_op_sql with read-borrow other: prior error wins, errored second arm copies its error, first/second-arm tails or CTE/compound second arms record deferred Usage; outer order_by/limit/offset/first/with/with_prepare apply to the whole compound and CTE prefix precedes arms (D-07, D-08, SQL-13)
- [Phase 05]: gate_error is the documented explicit Dialect.Sqlite match rejecting INTERSECT ALL/EXCEPT ALL (DialectCaps lacks set-op ALL flag); build fails Usage, to_query_for(.Sqlite) returns errored Query preserving PrepareMode, to_query_for(.Postgres) renders; to_query() stays dialect-neutral without gates/bind-limit and Phase 6 must use to_query_for(Db.dialect()) or build (D-02, D-07, D-08, SQL-10, T-05-21, T-05-23)
- [Phase 05]: Compound body mutators (select/select_as/select_query/distinct/where/where_if/group_by/having/join/left_join) call reject_if_compound and record deferred Usage instead of mutating unused single-select fields; count() already errors on compound (05-03) (D-07, D-08, T-05-22)
- [Phase 05]: TDD RED evidence recorded semantically for both 05-05 tasks: Blood 0.0.24 test output format unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02/03/04 and 05-01..05-04 precedent
- [Phase 05]: Shared requirement IDs SQL-10, SQL-13 remained blocked by the ready-ids gate because sibling Phase 5 plan 05-06 declares them without a SUMMARY yet; none marked complete here
- [Phase 05]: SQLite Memory tests seed via lite_seed executing create_table_sql(.Sqlite) plus bound sql.exec inserts, then verify real SQLite execution of NULL equality, IN, BETWEEN, ASCII case-insensitive LIKE, NULLS ordering, limit/offset/offset-only (build and neutral to_query), first, count scalar, inner join, group/having aggregates, CTE, IN subquery, correlated EXISTS and set ops without a server (D-09, SQL-04, SQL-05, SQL-10, SQL-13)
- [Phase 05]: sql.Recorder(.Postgres) parity asserts calls.len() == 2 and that recorded Query{sql, params} equals build(.Postgres) (SELECT ... WHERE "id" = $1 LIMIT $2, params [Int(11), Int(1)]); sql.pg.DEFAULT_MAX_SIZE == 10u64 proves the test-only dependency while sql.pg is never imported in non-test src (T-05-24, T-05-26, SQL-10)
- [Phase 05]: namespace consumer uses only a local CNote fixture and qualified public linq.sql.* API with typed SelectQ<CNote>/Expr<i64>/Cte annotations, select_as(lower(...)), Option-NULL eq, in_list, desc, limit, cte/with/from_cte, union, with_prepare(sql.PrepareMode.Always), Result<(str, Vec<sql.Val>), sql.Error> error handling and visible sql.Dialect/sql.Error types (D-01..D-08, SQL-01, SQL-13)
- [Phase 05]: docs/sql-builder.md is the new Form S guide covering build(dialect)/to_sql/to_query/to_query_for/with_prepare, typed model and identifier validation, predicates/Option/3VL/LIKE caveats, SELECT/joins/grouping/aggregates, extended SQL (WITH RECURSIVE unsupported, SQLite ALL gate, compound restrictions/mutator rejection/precedence), bind-limit table 32,766/32,767/65,535 with chunked execution note, dynamic-shape/with_prepare caching, pkg/sql boundaries, dialect table, examples and limitations (D-01..D-10, SQL-01..SQL-13)
- [Phase 05]: docs/contract.md gained ## Typed SQL builder (Form S) after Form Q (deferred first-error-wins model, strict Option/3VL/empty predicates, SQL vs in-memory divergence, join/group/set-op rules, rendering invariants and bind limit, to_query vs to_query_for execution contract, caching, pkg/sql boundaries with sql-builder.md link); docs/operators.md gained Form S vocabulary, Form S naming rules, ### Form S mapping and Form S explicit omissions with updated scope/mapping intros (D-09, D-10)
- [Phase 05]: README.md reflects Phase 5: status strip, Form S description, verified build-only quick-start (linq.sql.from<User> example rendering SQLite LIMIT ? / PostgreSQL LIMIT $1 golden output), canonical join/count/Option/empty IN/LIKE/bind-limit/to_query_for notes, docs/sql-builder.md link, documentation list and roadmap Phase 5 (done) with Phases 6-7 upcoming; exact Dep line, pkg/sql note and sql.pg/pg/tls/tls.io test-only unaudited caveat preserved (D-10, T-05-25, T-05-27)
- [Phase 05]: Full Phase 5 gate green: blood check ok; blood test and blood test --release 159 passed failed=0 (119 baseline + 40 SQL tests: sql_expr_tests 12, sql_select_tests 15, sql_extended_tests 7, sql_sqlite_tests 4, sql_consumer_tests 2); blood lint ok: 0 lint findings; blood pkg lock --offline pkg: 9 verified dependencies; package.blood/package.lock/blood-lint.json unchanged from da4a5e0; no fn main in src; anchors exit 0 (D-09, D-10, T-05-28)
- [Phase 05]: Tasks are type auto without tdd="true" (Task 1 is test-only against the already implemented 05-01..05-05 API; Tasks 2-3 are docs/README+gate), so no TDD RED/GREEN commit sequence applies; commits are one test(05-06) and two docs(05-06) commits
- [Phase 05]: Shared requirements SQL-01, SQL-02, SQL-03, SQL-04, SQL-05, SQL-10, SQL-13 are declared by sibling Phase 5 plans all with SUMMARYs, so requirements.ready-ids returns all seven ready and 05-06 marks them complete
- [Phase 06]: InsertQ<T> owns table/columns/row metadata/conflict/returning/prepare/err state and renders only via sql.begin/lit/push_query/push_val/push_ident/record_error plus reused column_query/error_query; deferred first-error-wins errors surface at build/to_query_for/exec (D-01, D-05, SQL-06)
- [Phase 06]: set/set_many bind every value through sql.ToVal.to_val and push_val; duplicate columns, row-count mismatch, empty set_many, default_values mixing and ToVal failures record deferred sql.Error.Usage first-wins; to_query() is preview without gates/bind-limit (D-01, D-08, T-06-01, T-06-02)
- [Phase 06]: insert_query_for applies DialectCaps.has_on_conflict/has_returning and max_bind_params (SQLite 32,766 / PostgreSQL 32,767) returning an errored Query preserving PrepareMode; render_insert emits RETURNING <R.columns()> via push_ident unless returning_star() (D-01, D-08, SQL-06, SQL-14, T-06-03, T-06-04)
- [Phase 06]: exec/returning_one/returning_opt/returning_all fail deferred q.err before Db.dialect(), then execute to_query_for(Db.dialect()) through sql.Query runners; callers use binding annotations because Blood 0.0.24 requires all type args on generic-receiver methods (D-01, D-05, SQL-06, SQL-11)
- [Phase 06]: TDD RED evidence recorded semantically for both 06-01 tasks: Blood 0.0.24 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02/03/04/05 precedent
- [Phase 06]: Tracer feedback gate (auto mode active: workflow.auto_advance true) re-ran the Task 1 verify green (166 passed dev/release, lint 0) and logged tracer verified end-to-end before expanding to Task 2
- [Phase 06]: Shared requirement IDs SQL-06, SQL-11, SQL-12, SQL-14 (also declared by sibling Phase 6 plans 06-02..06-06) stayed blocked by the ready-ids gate; none marked complete here
- [Phase 06]: Upsert surface reuses the existing 06-01 conflict rendering and has_on_conflict gate unchanged: on_conflict appends typed columns via column_query with exact-duplicate deferred Usage, do_nothing requires a target and rejects DoUpdate, do_update requires a target, rejects DoNothing, rejects duplicate assignment columns and binds values via sql.ToVal.to_val + push_val (D-04, SQL-09, SQL-12)
- [Phase 06]: DeleteQ<T> is an own six-field sql.Query builder (table, wheres, unbounded, returning, prepare_mode, err); where rejects empty/blank predicates and preserves errored predicate errors through query_deferred_error, where_if(false, ok) drops while errored predicates survive, and where_eq delegates to linq.sql.eq so Option.None renders IS NULL (D-03, SQL-08)
- [Phase 06]: render_delete records deferred sql.Error.Usage for zero WHERE predicates unless allow_unbounded() (including an empty where_all result); delete_query_for gates has_returning and max_bind_params with errored Query preserving PrepareMode, to_query() applies only the structural guard, and execution methods fail deferred q.err before Db.dialect() then delegate to sql.Query exec/returning_* (D-03, SQL-08, SQL-14, T-06-07..T-06-10)
- [Phase 06]: Upsert roundtrip count assertion deviates minimally from plan prose by building the count query and running raw pkg/sql sql.scalar<i64>(s, p)? because SelectQ.scalar execution helpers are delivered in plan 06-04; no production API was added (Rule 3 deviation)
- [Phase 06]: TDD RED evidence recorded semantically for both 06-02 tasks: Blood 0.0.24 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02/03/04/05 and 06-01 precedent
- [Phase 06]: Shared requirement IDs SQL-08, SQL-09, SQL-12, SQL-14 (also declared by sibling Phase 6 plans 06-03..06-06) stayed blocked by the ready-ids gate; none marked complete here
- [Phase 06]: UpdateQ<T> wraps sql.Update as Option<sql.Update> + Option<sql.Error>; mutators destructure let UpdateQ { u, err } = move q, preserve state on Err and keep the first deferred error; update<T>() defers sql.Update.new failure into err with None state (D-02, SQL-07)
- [Phase 06]: Typed set converts via sql.ToVal.to_val and delegates to sql.Update.set; set_null/set_default/set_if_some delegate directly; where delegates to sql.Update.where_query, where_if(false, ok) drops while errored predicates survive, where_eq delegates to linq.sql.eq so Option.None renders IS NULL and never = NULL (D-02, SQL-07, T-06-11, T-06-12)
- [Phase 06]: build delegates sql.Update.build and adds the dialect bind-parameter limit (params.len() > max_bind_params -> sql.Error.Usage: SQLite 32,766 / PostgreSQL 32,767); to_sql reuses build; exec/returning_* fail deferred err before Db and delegate to sql.Update.exec/returning_one/returning_opt/returning_all; UpdateQ has no with_prepare (pkg/sql Update auto-cache preserved) (D-02, SQL-07, SQL-11, SQL-14, T-06-15)
- [Phase 06]: Patch interop delegates set_patch to sql.Update.set_patch (sql.FieldPatch/std.FieldPatch PatchField) and apply_patch to P.apply(patch, mut uu) for @derive(sql.Patch), preserving field-order SET, not_null Constraint, Default gate and sql.patch_one SQL parity (D-02, SQL-07, SQL-15, T-06-13)
- [Phase 06]: to_query re-encodes deterministic sql.Update.build output with rehole_qmark/rehole_dollar (tries .Sqlite then .Postgres, applies structural guards only, documents raw sql.frag literal ?/$n caveat); to_query_for renders target dialect, rejects bind-limit overflow and returns errored Query preserving PrepareMode.Auto; build/exec/returning_* remain the execution path (D-02, D-08, SQL-07, SQL-14, T-06-14)
- [Phase 06]: TDD RED evidence recorded semantically for both 06-03 tasks: Blood 0.0.24 output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1..5 and 06-01/06-02 precedent
- [Phase 06]: Shared requirement IDs SQL-07, SQL-11, SQL-12, SQL-14, SQL-15 (also declared by sibling Phase 6 plans 06-04..06-06) stayed blocked by the ready-ids gate; none marked complete here
- [Phase 06]: SelectQ execution surface is exactly five extension methods (query_as, query_one, query_opt, scalar, scalar_opt) in src/sql_exec.blood; no free functions in linq.sql, no SelectQ.exec and no implicit-transaction wrappers (D-05, SQL-11, T-06-16)
- [Phase 06]: Every helper renders through q.to_query_for(sql.Db.dialect()) before delegating to pkg/sql Query runners so dialect gates, native offset and bind-limit apply before execution; deferred builder errors fail before any SQL runs (D-05, SQL-11, T-06-16, T-06-19)
- [Phase 06]: Row decoding delegates entirely to pkg/sql sql.Row/FromVal semantics: alias via @sql.Row(column: ...), duplicate/missing requested columns -> sql.Error.Decode, extra ignored, Option NULL -> None, strict FromVal types (D-07, SQL-15, T-06-18)
- [Phase 06]: Transaction interop proven without implicit tx: sql.tx_write + provide { sql.InTx(tx.id()) } commit/rollback, direct sql.tx tx.exec(to_query_for(d)), sql.tx_with(.Deferred) tx.query_opt<XUser>, uncommitted visibility via query_opt/query_one/scalar_opt (D-05, D-06, SQL-11, SQL-12, SQL-14, T-06-17)
- [Phase 06]: TDD RED evidence recorded semantically for 06-04 Task 1: Blood 0.0.24 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1..5 and 06-01..06-03 precedent
- [Phase 06]: Shared requirement IDs SQL-11, SQL-12, SQL-14, SQL-15 (also declared by sibling Phase 6 plans 06-05/06-06) stayed blocked by the ready-ids gate; none marked complete here
- [Phase 06]: SQLite Memory integration tests prove the full write lifecycle (insert/select/update/patch/delete returning, defaults, guards), transactions commit/rollback/direct/savepoint and sql.migrate/MemoryWith/derived CRUD coexistence (D-03..D-07, SQL-06..09, SQL-11, SQL-12, SQL-14, SQL-15)
- [Phase 06]: Recorder tests assert exact RecordedCall sequences and SQL/params for Postgres/SQLite write and tx paths, patch_one/apply_patch SQL parity, injection-safe bound params, sql.pg compile smoke and DialectCaps matrix (D-06, D-07, SQL-12, SQL-14, SQL-15, T-06-20..T-06-24)
- [Phase 06]: All four API forms verified from namespace consumer_all with local CFUser fixture: linq.from_vec, linq.iter.from, linq.query.from_vec and linq.sql build plus SQLite Memory insert-select-update-delete execution (PKG-05, D-09, SQL-11, SQL-12, SQL-14)
- [Phase 06]: Tasks in 06-05 are type auto without tdd=true (test-only against already implemented 06-01..06-04 API), so no TDD RED/GREEN commit sequence applies; commits are three test(06-05) commits
- [Phase 06]: Shared requirements PKG-05, SQL-06, SQL-07, SQL-08, SQL-09, SQL-11, SQL-12, SQL-14, SQL-15 stayed blocked by the ready-ids gate because sibling 06-06 declares all of them without a SUMMARY yet; none marked complete here
- [Phase 06]: Task 2 Recorder tx tests push_exec(1i64) alongside push_begin because sql.Recorder defaults Exec to 0; Task 1 savepoint helper uses Result match instead of bare assert to keep needs { sql.Db } fails { sql.Error } (both confined to new test files)
- [Phase 06]: Docs document only implemented 06-01..06-05 APIs (canonical .where, upsert v1 limits, no auto chunking, no UpdateQ.with_prepare, no SelectQ.exec, no free execution functions, live PG optional)
- [Phase 06]: Consumer manifest docs record exact Dep+Grant lines, explain caps-omitted package.blood, and list SQLite (sql.sqlite.Memory) and PostgreSQL (sql.pg) adapter manifests with the unaudited crypto/TLS caveat (D-09, D-10, PKG-05)
- [Phase 06]: Recorded Open Question decisions: UpdateQ.to_query/to_query_for re-encoding caveat for raw sql.frag literal ?/$n, live PostgreSQL optional/CI, PG NUMERIC -> Val.Text for SUM(BIGINT)/AVG(INTEGER/BIGINT), PgBouncer PoolConfig { stmt_cache: .Off } (D-06, D-08, SQL-12, SQL-15)
- [Phase 06]: Full Phase 6 gate observed: blood check ok; blood test and blood test --release 196 passed failed=0; blood lint ok: 0 lint findings; blood pkg lock --offline pkg: 9 verified dependencies; guard confirms no caps ceiling, unchanged package.lock/blood-lint.json from 5cfeb11, no fn main and no non-test sql.pg/sql.sqlite (D-10)
- [Phase 06]: Fresh Git consumer smoke (file:// local tag v0.1.0, Dep+Grant .Clock) resolved pkg: 2 verified dependencies and ok: check
- [Phase 06]: Both 06-06 tasks are documentation/README-only type auto without tdd=true, so no TDD RED/GREEN commit sequence applies
- [Phase 07]: scripts/doc_audit.py implements gate contract A-F with strict prescribed regexes (read-only stdlib parser incl. trait methods/fields/variants, multi-line fails/needs signatures, CLI --structure-only/--mapping-only/--namespace/--files); baseline HEAD undocumented=3 missing_csharp=96 missing_failure=10 missing_laziness=20 missing_example=408 mapping=fail; research floors 8/16/405 differed (e.g. counted) and no gate was weakened (D-01, D-02, T-07-01)
- [Phase 07]: Root namespace linq /// docs enriched comment-only across lib/access/slice/fallible/order/group/set_ops/ops_more/generate/num: C# analogues, Example: calls on all 147 pub fn, failure notes preserved; --namespace linq exits 0 (D-02, QUAL-02)
- [Phase 07]: docs/operators.md gained Form S type names CompareOp/TextKind (Predicates), ConflictMode (Write builders), Cte/SetOp (Extended SQL); --mapping-only exits 0; mapping/omissions sections unchanged (D-01, QUAL-01)
- [Phase 07]: Tracer feedback gate auto mode (workflow.auto_advance=true) re-ran Task 1 verify green before expansion; no TDD RED/GREEN commits apply (plan type=execute, tasks tracer/auto without tdd=true): commits cfa55ea feat, 927e695 docs, 87afea3 docs
- [Phase 07]: Shared requirements QUAL-01/QUAL-02 also declared by 07-02 stayed blocked by requirements.ready-ids; full audit after plan remains missing_csharp=51 missing_failure=10 missing_laziness=20 missing_example=261 mapping=ok for pending 07-02 lazy/query/sql
- [Phase 07]: Chosen D-03 workspace layout: root workspace.blood members [".", "examples"] and toolchain 0.0.24 moved out of package.blood (Blood 0.0.24 probe rejects standalone nested .Path); examples has no entry/toolchain/grants and root deps/test_deps/grants stay unchanged (QUAL-03, D-03)
- [Phase 07]: package.lock refresh limited to removing test_only: true on bsqlite and sql.sqlite (9 verified dependencies; root runtime dep only pkg/sql; consumer fetch remains 2 deps) (QUAL-03, D-03, D-05)
- [Phase 07]: Observed example outputs via blood run: eager sum: 6, lazy total: 60, query evens: 2, sql rows: 1; workspace blood test/release 209 passed failed=0 (206 root + 3 example tests), blood lint 0 findings, blood check ok (QUAL-03)
- [Phase 07]: No TDD RED/GREEN commit sequence applies: plan type=execute, both tasks auto without tdd=true; commits 596d61f feat (workspace + examples) and 6e08730 test (example tests) (QUAL-03)
- [Phase 07]: QUAL-03 is declared only by 07-03; requirements.ready-ids returned it ready and marked it complete
- [Phase 07]: 07-04 added src/parity_tests.blood with five E↔L↔Q parity/edge tests (terminals/errors, combining/partitioning with _with policies, empty/one/ties/NaN/overflow/ordering, query DSL triple) and src/property_tests.blood with six seeded verify.property laws (seed 7, trials 32, 24-element u64 inputs)
- [Phase 07]: 07-04 is test-only (plan type=execute, tasks test files against existing API; semantic RED recorded, no production/manifest/docs edits): blood check ok, blood test and --release 220 passed failed=0 (206 root + 3 example + 11 new), blood lint 0 findings, blood pkg lock --offline 9 verified deps; Form L lacks order_by_descending/then_by/join/group_join/let_/into/group_by_into so those parity checks are E↔Q (lazy tuple-key equivalent for order_by), per contract
- [Phase 07]: QUAL-04 is declared only by 07-04; requirements.ready-ids returns it ready and marks it complete
- [Phase 07]: Form L/Q/S /// docs completed comment-only across 13 src files: full doc-audit baseline missing_csharp=51 missing_failure=10 missing_laziness=20 missing_example=261 -> all zeros exit 0 (D-01, D-02, QUAL-01, QUAL-02)
- [Phase 07]: docs/operators.md mapping/omissions/type names and contract/sql-builder cross-links audited consistent; --mapping-only exit 0 with no doc edits needed
- [Phase 07]: No TDD RED/GREEN sequence: plan type=execute, tasks type=auto without tdd=true and documentation-only; commits 6b3b130, 4f3cc1e, 4ad13a1
- [Phase 07]: Shared requirements QUAL-01 and QUAL-02 (also declared by 07-01) ready and marked complete after 07-02 SUMMARY; full blood gates green (220 passed dev+release, lint 0, 9 verified deps)
- [Phase 07]: 07-05 added src/bench.blood with 29 private bench_* functions (21 core direct/eager/lazy + 8 buffering eager/lazy), deterministic last-iteration black_box checksums, eager xs.clone() cost disclosed, lazy Range sources; blood bench --json save/compare green (D-04, QUAL-05)
- [Phase 07]: 07-05 observed allocation contrast: direct and lazy streaming 0 allocs/0 heap/0 copies vs eager allocations (where 9/16448/1, select 10/24648/1, fold 1/8200/1 isolating clone); buffering measured separately (order_by 29/28, group_by 91/94, distinct 36/35, chunk 198/197 allocs)
- [Phase 07]: 07-05 docs/benchmarks.md (Blood 0.0.24, Clang 21.1.8, x86-64-v3) records observed --samples 5 tables, buffering section, 9 @budget wrappers (lazy zero allocation 4 tests), lazy buffering allocates, same-host baseline caveat and profile (2 allocs/128B)
- [Phase 07]: 07-05 benchmarks/baseline.json is blood bench --save v1 (29 rows, x86_64-unknown-linux-gnu), compare exit 0 at samples 3 and 5; same-host only, not a CI gate
- [Phase 07]: 07-05 has no TDD RED/GREEN sequence: plan type=execute, tasks auto without tdd=true; commits d6c0d08 feat and 9e0feee docs; QUAL-05 declared only by 07-05 and marked complete
- [Phase 07]: README final v0.1.0 documents working --caps Clock install command, full .Git Dep tag v0.1.0 + Grant, adapters/caveat and no source-less Dep snippet
- [Phase 07]: blood-resource.json matches validated HOL candidate; upstream manifest validator printed OK
- [Phase 07]: Moved private benchmarks src/bench.blood -> examples/src/bench.blood so downstream consumer blood check avoids root-only std.sys.Host; explicit authorization re-cut tag v0.1.0 to fixed commit dda946d
- [Phase 07]: Published annotated v0.1.0 (peeled dda946d) and main on origin; fresh consumer smoke passed pkg: 2 verified dependencies, ok: check, picked=1 passed=1 failed=0
- [Phase 07]: Awesome-blood prepared diff validated read-only in scratch copy (Catalog validation 54 entries; Contribution validation 1 change); no fork/push/star/PR; manual follow-up recorded
- [Phase 07]: Milestone closure pending orchestrator post-verification run: state prune, W009 known tech debt, audit-open clear and milestone dry-run recorded; stale refresh/audit-milestone/milestone complete not run before passed 07-VERIFICATION.md

### Pending Todos

- Phase 9 is built: site, logo, skill, checks. The owner approves the logo and texts, then: push, turn on GitHub Pages, set the repository description.
- When Phase 8 fixes a defect, the test `known defects of 0.1.0 are as documented` in `site/demo` fails. Update the site, README, skill and changelog then.

### Blockers/Concerns


## Deferred Items

Items acknowledged and deferred at milestone close, most recent first:

| Category | Item | Status | Deferred At | Milestone |
|----------|------|--------|-------------|-----------|
| *(none)* | | | | |

## Session Continuity

Last session: 2026-12-27T03:03:44.005Z
Stopped at: Phase 07 complete — all phases complete
Resume file: None

## Operator Next Steps

- Read `.planning/phases/08-sql-correctness-and-gaps/08-FINDINGS.md`, then plan with /gsd-plan-phase 8
