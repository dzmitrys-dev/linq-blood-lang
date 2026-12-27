---
phase: 11-rows-and-relations
plan: 01
subsystem: "row projections, joined pairs, batched relation loading, prepared-statement reuse"
tags: [blood-0.0.24, linq, sql, sqlite, postgresql, orm]
requirements: [ORM-01, ORM-02, ORM-03, ORM-04]
---
# Phase 11 Summary — Rows and Relations

- Added `src/sql_rows.blood` (421 lines) and `src/sql_rows_tests.blood` (919 lines); branch commits `a4d82d6`, `f9db286`, `e697ae0` merged into main at `7d17ded`.
- ORM-01: `SelectQ.into<T, R>()` selects only `R.columns()` with static-shape columns; validates against `T.column_defs()` when source is a known main table; unknown/empty fails `sql.Error.Usage` before `Db`; compounds rejected; joined/opaque sources documented.
- ORM-02: manual generic `impl sql.Row for Joined<A, B>` with `a_`/`b_` columns; `Joined { left, right: Option<B> }`; `select_joined<T, A, B>(a_alias, b_alias)` static alias projections; inner/left join tests decode colliding `id`.
- ORM-03: `load_by`/`load_by_opt` dedupe first-seen keys, zero statements on empty keys, preserve filters/order, chunk by dialect bind limit + SQLite safe IN caps, group with `Map.push_entry`; 100 parents × 3 relations = 4 statements via `sql.QueryBudget` on SQLite and live PG; nullable FK variant drops NULL rows.
- ORM-04: `push_static_ident` in `sql_rows.blood` used for aliases/CTE/count aliases in `sql_select.blood`; `load_by` builds static-shape `IN` bindings; SQLite spy `Db` asserts non-zero stable `stmt_id`; live PG `pg_prepared_statements` increases once and reuses on repeat.
- Verification: `blood check` ok, `blood lint` 0 findings, `blood test` and `--release` 243 passed with and without live PostgreSQL env; live PG tables `orm11_*`.
- Limits documented: `Joined` treats all-NULL mapped B cells as no match; joined/opaque `into` skips membership validation; generic `sql.in_list` remains dynamic-shape (use `with_prepare(.Always)`).
