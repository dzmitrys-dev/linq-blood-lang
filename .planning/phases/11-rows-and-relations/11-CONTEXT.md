# Phase 11: Rows and Relations — Context

**Gathered:** 2026-12-27
**Status:** Implemented (ORM-01..ORM-04)

## Decisions
- **D-01:** `SelectQ.into<T, R>()` requires all type args on Blood 0.0.24; projects only `R.columns()` via static `sql.Col` handles and validates against `T.column_defs()` when the source is a known main table (no joins/opaque sources). Joined/opaque sources skip membership validation (documented) and prefer `select_joined`.
- **D-02:** `Joined<A, B>` is a `pub left: A, pub right: Option<B>` pair implementing `sql.Row` manually with `a_<col>`/`b_<col>` columns. `select_joined<T, A, B>(a_alias, b_alias)` emits static-shape alias-qualified projections; left join yields `Option::None` when all mapped B cells are NULL (limitation: an all-null matched row is indistinguishable).
- **D-03:** `load_by`/`load_by_opt` deduplicate keys in first-seen order, execute zero statements for empty keys, preserve base filters/order, chunk by `max_bind_params` minus existing params minus 1 (SQLite safe caps 14,000 IDs / 32,000 tokens), use static-shape `IN` predicates with bound `sql.Val`s, and return `Map<K, Vec<R>>` first-appearance keys/encounter-order buckets. Nullable variant `load_by_opt` filters `Option<K>` columns with plain `[K]` keys and drops NULL rows.
- **D-04:** Prepared-statement caching proof: existing SELECT alias/CTE/count aliases moved to static-shape identifiers (`push_static_ident` in `src/sql_rows.blood`); `load_by` builds `IN` with `push_val` (not dynamic `sql.in_list`). Proven via spy `Db` non-zero stable `stmt_id` (SQLite) and live PG `pg_prepared_statements` counter (first aligned join/load_by adds one, repeat reuses).
- **D-05:** 100 parents with three relations take exactly four statements (1 parent query + 3 load_by) under `sql.QueryBudget`, tested on SQLite and live PostgreSQL; live tests are gated on `LINQ_PG_URL`.
