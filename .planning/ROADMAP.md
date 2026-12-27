# Roadmap: linq

## Milestones

- ✅ **v0.1.0 Initial Release** — Phases 1-7 (shipped 2026-12-27)
- 🚧 **v0.2.0 Correct, documented, announced** — Phases 8-10 (Phase 8 and Phase 9 complete; Phase 10 owner items pending)
- ✅ **v0.3.0 Rows, relations and paging** — Phases 11-12 (shipped 2026-12-27)
- ✅ **v0.4.0 Production proof** — Phase 13 (shipped 2026-12-27)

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

### 🚧 v0.2.0 Correct, documented, announced (Planned)

- [x] **Phase 8: SQL Correctness and Gaps** - Fix wrong counts, slow ordering and failing aggregates on PostgreSQL, and add the SQL that real apps need
- [x] **Phase 9: Site, Logo and Docs Discipline** - Give the package a site and a logo, and make docs change in the same push as code
- [ ] **Phase 10: Release and Promotion** - Release v0.2.0, enter the Blood lists and publish an honest technical article (releases published and social preview uploaded; list posts, HN/Habr texts, star retest and 8-week metrics pending owner)

### 📋 v0.3.0 Rows, relations and paging (Planned)

- [x] **Phase 11: Rows and Relations** - Load a struct, a joined pair or a relation in one call, without N+1
- [x] **Phase 12: Paging and Safe Writes** - Cover list pages, large imports and concurrent edits

### 📋 v0.4.0 Production proof (Planned)

- [x] **Phase 13: Production Proof** - Prove the checklist with tests and numbers, then freeze the API for Kardio

## Phase Details

### Phase 8: SQL Correctness and Gaps
**Goal**: Form S gives the same correct answers on SQLite and live PostgreSQL, uses ordinary indexes, and covers atomic updates, real upserts, nullable joins and row locks.
**Depends on**: Phase 7
**Requirements**: SQL-16, SQL-17, SQL-18, SQL-19, SQL-20, SQL-21, SQL-22, SQL-23, QUAL-07, REL-01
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
  11. The README lists the known defects of v0.1.0 and stops calling Form S complete until they are fixed. This is the first commit of the phase.
  12. `docs/upgrade/0.2.md` has an entry for each break, marks the silent ones, and `docs/upgrade/0.2.blood` was run on an app that uses 0.1.0.
**Order**: the README warning, then CI and the shared suite, so each defect starts as a failing test; then SQL-16..18; then the gaps.
**Plans**: 1/1 plan complete

### Phase 9: Site, Logo and Docs Discipline
**Goal**: A newcomer understands from one page what `linq` does and what does not work yet, and no later change can leave the docs behind.
**Depends on**: nothing; it was built before Phase 8, so the site lists the defects that Phase 8 fixes
**Requirements**: SITE-01, SITE-02, SITE-03, BRAND-01, DOCS-01, DOCS-02
**Model**: the Kardio repository (`site/`, `AGENTS.md` "Keep docs in step", `docs/assets/`): reuse its Astro Starlight setup, checks and UI rules instead of inventing new ones.
**Success Criteria** (what must be TRUE):
  1. The owner picks a logo from several drawn options. It belongs to the same family as the Kardio logo, reads at 16 px, and exists as SVG for light and dark backgrounds, favicon and social preview.
  2. The site is live on free GitHub Pages, in English: home page, quickstart, the four forms, SQL guide, C# mapping, benchmarks, limits, status.
  3. The site and README say what is experimental: Blood is pre-alpha, its TLS and cryptography are unaudited, and planned features are marked as planned.
  4. Every code sample on the site and in the README passes `blood check` in CI; SQL shown next to it is recorded from a real run.
  5. The build writes `llms.txt`, `llms-full.txt`, a sitemap, canonical links and page descriptions; a script fails the build on broken links or missing metadata.
  6. `AGENTS.md` has a table "change → what to update" for README, `docs/`, site, `blood-resource.json`, changelog, skill and `llms.txt`, placed outside the generated GSD blocks.
  7. CI fails when recorded samples, the version or the operator list in the docs differ from the code.
  8. A short agent skill shows how to use `linq` and is tested the same way as other samples.
**UI hint**: yes
**Plans**: done outside GSD on 2026-12-27, before Phase 8, at the owner's request
**Completed**: owner approved the logo and site on 2026-12-27; GitHub Pages is live and the repository description/topics/homepage/social preview are set.

### Phase 10: Release and Promotion
**Goal**: v0.2.0 is easy to find for Blood developers, and every public claim about it is true.
**Depends on**: Phase 8, Phase 9
**Requirements**: PROMO-01, PROMO-02, PROMO-03, PROMO-04, PROMO-05, REL-02, REL-03
**Input**: `.planning/research/PROMOTION.md` (channels, rules with links, what not to do)
**Success Criteria** (what must be TRUE):
  1. GitHub has a description, topics, homepage, social preview, CI badge and a release with behaviour changes and known limits.
  2. `linq` is submitted to each Blood list whose rules it meets, one request per list, after that list's own checks pass locally.
  3. The article about `NULLS LAST` and PostgreSQL indexes is published with a script and query plans that anyone can repeat; timings come from repeated runs, not from one.
  4. A fair comparison page covers at least `pkg/sql` and Spatter, with what each does better.
  5. The owner approves every public text before it is posted, writes the Hacker News and Habr texts personally, and decides about the stars that the HOL list requires.
  6. Free metrics (questions from strangers, dependants, traffic every two weeks) are written down for the first eight weeks.
  7. A version tag makes a draft release from the changelog; a fresh agent upgraded the examples with the guide only.
  8. The request for a star was tested again with fresh agents: once after a success, silent after a failure, in CI and when the user forbids it.
**Plans**: TBD

### Phase 11: Rows and Relations
**Goal**: One call loads a struct, a joined pair or a relation, with a fixed number of statements.
**Depends on**: Phase 8
**Requirements**: ORM-01, ORM-02, ORM-03, ORM-04
**Input**: `.planning/research/ORM-READINESS.md` sections 3 and 6
**Success Criteria** (what must be TRUE):
  1. `into<R>()` selects only the columns of `R`; an unknown column fails before any query runs.
  2. `Joined<A, B>` decodes two tables that both have `id`; a left join gives `Option<B>`.
  3. `load_by` runs one statement per chunk of keys, removes duplicate keys and runs nothing for an empty list.
  4. `load_by` accepts filters, order and nullable foreign keys; 100 parents with three relations take four statements, checked with `sql.QueryBudget`.
  5. Aliased joins and lists reuse prepared statements, proved by a cache counter.
  6. All of this passes on SQLite and live PostgreSQL.
**Prototype first**: `Joined<A, B>` as a generic `sql.Row`; `= ANY($1)` against an `IN` list for 1, 100 and 10,000 keys.
**Plans**: TBD

### Phase 12: Paging and Safe Writes
**Goal**: List pages, large imports and concurrent edits are short to write and correct.
**Depends on**: Phase 11
**Requirements**: ORM-05, ORM-06, ORM-07, ORM-08, ORM-09
**Success Criteria** (what must be TRUE):
  1. Keyset paging works forwards and backwards with mixed directions, visits every row once when sort values repeat, and uses an index on PostgreSQL.
  2. A key that is not unique or can be NULL is refused with a clear error.
  3. A versioned update reports a stale row separately from a missing one; of two writers with the same version exactly one succeeds.
  4. A 100,000-row upsert is split into chunks and is all or nothing; duplicate keys give a clear error.
  5. `each_batch` keeps memory flat on 1,000,000 rows.
  6. `where_required` refuses an empty predicate on select, update and delete, so a broken access rule never returns every row.
  7. `contains` and `starts_with` escape `%` and `_` from user input.
**Plans**: TBD

### Phase 13: Production Proof
**Goal**: Evidence replaces promises, and the API is frozen for Kardio.
**Depends on**: Phase 12
**Requirements**: PROD-01, PROD-02, PROD-03, REL-04
**Success Criteria** (what must be TRUE):
  1. Every item of the checklist in `ORM-READINESS.md` section 4 has a test or a published number.
  2. CI covers the oldest supported and the current PostgreSQL, and PgBouncer in transaction mode.
  3. CI fails when allocations or statement counts grow.
  4. A query tag appears in `sql.SlowLog` output and does not turn off prepared statements.
  5. A plan helper fails a test on an unexpected full table scan.
  6. A sample Kardio app passes with a pinned `linq` version.
  7. Each condition for 1.0 in `STABILITY.md` has a link to its proof.
**Note**: this does not make apps production ready while Blood itself is pre-alpha; the docs say so.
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
| 8. SQL Correctness and Gaps | 1/1 | Complete | 2026-12-27 |
| 9. Site, Logo and Docs Discipline | - | Complete | 2026-12-27 |
| 10. Release and Promotion | 0/0 | In progress (owner items pending) | - |
| 11. Rows and Relations | 1/1 | Complete | 2026-12-27 |
| 12. Paging and Safe Writes | 1/1 | Complete | 2026-12-27 |
| 13. Production Proof | 1/1 | Complete | 2026-12-27 |
