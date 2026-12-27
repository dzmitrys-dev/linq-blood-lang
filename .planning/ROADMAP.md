# Roadmap: linq

## Milestones

- ✅ **v0.1.0 Initial Release** — Phases 1-7 (shipped 2026-12-27)
- 🚧 **v0.2.0 SQL Correctness and Gaps** — Phase 8 (planned)

## Phases

<details>
<summary>✅ v0.1.0 Initial Release (Phases 1-7) — SHIPPED 2026-12-27</summary>

- [x] Phase 1: Foundation, Semantics Contract & Eager Core (5/5 plans) — completed 2026-12-26
- [x] Phase 2: Eager Operator Breadth & Native Sources (6/6 plans) — completed 2026-12-26
- [x] Phase 3: Lazy `std.Iter` Core (6/6 plans) — completed 2026-12-26
- [x] Phase 4: Method-Chain Query DSL (3/3 plans) — completed 2026-12-26
- [x] Phase 5: Typed SQL Builder Core (6/6 plans) — completed 2026-12-27
- [x] Phase 6: SQL Writes, Execution & Transactions (6/6 plans) — completed 2026-12-27
- [x] Phase 7: Quality Gates, Docs & Publish Readiness (6/6 plans) — completed 2026-12-27

</details>

### 🚧 v0.2.0 SQL Correctness and Gaps (Planned)

- [ ] **Phase 8: SQL Correctness and Gaps** - Fix wrong counts, slow ordering and failing aggregates on PostgreSQL, and add the SQL that real apps need

## Phase Details

### Phase 8: SQL Correctness and Gaps
**Goal**: Form S gives the same correct answers on SQLite and live PostgreSQL, uses ordinary indexes, and covers atomic updates, real upserts, nullable joins and row locks.
**Depends on**: Phase 7
**Requirements**: SQL-16, SQL-17, SQL-18, SQL-19, SQL-20, SQL-21, SQL-22, SQL-23, QUAL-07
**Input**: `.planning/phases/08-sql-correctness-and-gaps/08-FINDINGS.md` (evidence and starting points; read before planning)
**Success Criteria** (what must be TRUE):
  1. `count()` returns the number of rows the query itself would return, with `distinct`, `group_by`, `limit`, `offset` and set operations; a plain query still renders a plain `COUNT(*)`.
  2. "Last 10 by primary key" with `desc` uses an index scan on PostgreSQL, proved by `EXPLAIN` in a test.
  3. `sum` and `avg` of integer columns decode as the documented Blood type on both databases; overflow is an error.
  4. Concurrent `age = age + 1` updates on PostgreSQL lose none, and `src/` no longer uses `sql.internal.*`.
  5. A multi-row upsert writes each row's own value through `excluded`.
  6. A join of `Option<i64>` with `i64` compiles without raw SQL.
  7. `for_update` with `skip_locked` or `nowait` works on PostgreSQL and fails with `sql.Error.Usage` on SQLite.
  8. A column from a table outside the query is rejected before the database is reached, or the README states the limit.
  9. CI runs all gates, and one shared query suite passes on SQLite and a live PostgreSQL with equal answers.
  10. README, `docs/`, `blood-resource.json` and a changelog of behaviour changes are updated; the release is a new tag and `v0.1.0` is not rewritten.
**Order**: CI and the shared suite first, so each defect starts as a failing test; then SQL-16..18; then the gaps.
**Plans**: TBD

## Archive

- Full milestone roadmap: `.planning/milestones/v0.1.0-ROADMAP.md`
- Requirements archive (75/75 complete): `.planning/milestones/v0.1.0-REQUIREMENTS.md`
- Milestone audit: `.planning/milestones/v0.1.0-MILESTONE-AUDIT.md`
- Phase artifacts: `.planning/milestones/v0.1.0-phases/`
- Shipped summary: `.planning/MILESTONES.md`

## Progress

| Phase | Plans | Status | Completed |
|-------|-------|--------|-----------|
| 1. Foundation, Semantics Contract & Eager Core | 5/5 | Complete | 2026-12-26 |
| 2. Eager Operator Breadth & Native Sources | 6/6 | Complete | 2026-12-26 |
| 3. Lazy `std.Iter` Core | 6/6 | Complete | 2026-12-26 |
| 4. Method-Chain Query DSL | 3/3 | Complete | 2026-12-26 |
| 5. Typed SQL Builder Core | 6/6 | Complete | 2026-12-27 |
| 6. SQL Writes, Execution & Transactions | 6/6 | Complete | 2026-12-27 |
| 7. Quality Gates, Docs & Publish Readiness | 6/6 | Complete | 2026-12-27 |
| 8. SQL Correctness and Gaps | 0/0 | Not started | - |
