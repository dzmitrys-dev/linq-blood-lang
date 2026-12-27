# What `linq` needs to feel almost like an ORM

Research note, 2026-12-27. Blood 0.0.24, `linq` v0.1.0. It builds on the nine Phase 8 findings and does not repeat them.

Linked statements are sourced. **[I]** marks inference. **[N]** marks not verified. The API sketches were not compiled.

**Checked by running on Blood 0.0.24 (SQLite in memory, 2026-12-27):** row values such as `(a, b) < (x, y)` work, `row_number() OVER` works, a correlated `EXISTS` works, `json_group_array` fails.

## 1. Short answer

"Almost an ORM" should mean four things **[I]**:

1. A query returns the struct you ask for.
2. Related rows load in one explicit call, with a fixed number of statements.
3. Pages, batches and safe updates are short to write.
4. Every query stays visible in `needs`.

**Refuse:**

| Refused | Why |
|---|---|
| Lazy loading | Diesel also leaves it out, to avoid [N+1 bugs](https://docs.diesel.rs/2.2.x/diesel/associations/index.html). Rails and SQLAlchemy added [strict](https://guides.rubyonrails.org/active_record_querying.html) and [raise](https://docs.sqlalchemy.org/en/20/orm/queryguide/relationships.html) modes to block it |
| Change tracking, identity map, callbacks | They hide writes. `sql.Patch` already covers partial updates **[I]** |
| Hidden global filters | In EF Core, a filter on a required relation can [silently drop parent rows](https://learn.microsoft.com/en-us/ef/core/querying/filters) |
| Migrations in `linq` | `pkg/sql` and Kardio own the schema |
| JSON aggregation as the default loader | Blood's SQLite engine has no [`json_group_array`](https://github.com/anomalyco/blood/blob/v0.0.24/pkg/bsqlite/README.md) |

**Relations: use split queries.**

- Joining two collections [multiplies rows](https://learn.microsoft.com/en-us/ef/core/querying/single-split-queries).
- [Drizzle](https://orm.drizzle.team/docs/rqb-v2) and [Prisma 7's `join` mode](https://www.prisma.io/docs/orm/v7/prisma-client/queries/relation-queries) use one statement with lateral joins and JSON.
- [SeaORM 2](https://www.sea-ql.org/SeaORM/docs/relation/entity-loader/) joins to-one relations and batches to-many. This fits Blood best **[I]**.
- The cost is extra round trips, and [no consistency between statements](https://learn.microsoft.com/en-us/ef/core/querying/single-split-queries) without a snapshot transaction.

## 2. Who owns what

| Area | `pkg/sql` | `linq` | Kardio |
|---|---|---|---|
| Schema, migrations | Derives, `sql.migrate` | Nothing | Model metadata, diff, drift |
| Queries | Fragments, binding | Typed builder | Generated wrappers |
| Relations | `load_many` | Typed batched load, joined rows | Relation names from model metadata |
| Paging | Nothing | Keyset SQL | `Page<T>`, signed cursor, maximum size |
| Transactions | `tx`, savepoints, retry | Nothing | `Db.transaction`, outbox, backoff |
| Scopes | Nothing | Filter that fails closed | Tenant and access rules |
| Errors | Error kinds | Passes them on | `ValidationError` mapping |
| Operations | Pool, `SlowLog`, `QueryBudget` | Query tag | Timeouts, telemetry |

## 3. Gaps

| # | Capability | Why production needs it | How others do it | Proposal | Owner | Priority |
|---|---|---|---|---|---|---|
| 1 | Batched relation load | Avoids N+1. `sql.load_many` takes string names and has no filter or order | SQLAlchemy batches [500 keys](https://docs.sqlalchemy.org/en/20/orm/queryguide/relationships.html) | Sketch A | linq | P0 |
| 2 | Struct projection | `query_as<R>` decodes any `sql.Row`, but the default query still fetches every column | SeaORM [partial models](https://www.sea-ql.org/SeaORM/docs/basic-crud/select/) | Sketch B: columns come from `R.columns()` | linq | P0 |
| 3 | Joined rows | Two tables with an `id` column clash, because decoding is by name | sqlc [`embed`](https://docs.sqlc.dev/en/latest/howto/embedding.html) | Sketch C | linq | P0 |
| 4 | Keyset paging | `OFFSET` [still processes skipped rows](https://learn.microsoft.com/en-us/ef/core/querying/pagination) | jOOQ [`seek`](https://www.jooq.org/doc/latest/manual/sql-building/sql-statements/select-statement/seek-clause/) | Sketch D | linq; Kardio owns the cursor | P0 |
| 5 | Prepared joins and lists | Aliases and `IN` lists make a query "dynamic", and dynamic queries are [not cached](https://github.com/anomalyco/blood/blob/v0.0.24/pkg/sql/query.blood) | EF Core 10 [pads lists](https://learn.microsoft.com/en-us/ef/core/what-is-new/ef-core-10.0/whatsnew) | Cache queries whose only dynamic part is an alias; `= ANY($1)` on PostgreSQL | linq | P0 |
| 6 | Constraint name in errors | `UniqueViolation` carries no name. `last_server_error` is [shared and overwritten](https://github.com/anomalyco/blood/blob/v0.0.24/pkg/sql/pg/README.md) by concurrent errors | Ecto [maps constraints to fields](https://ecto.hexdocs.pm/Ecto.Changeset.html) | Upstream request | pkg/sql | P0 |
| 7 | Timeouts | PostgreSQL limits are [off by default](https://www.postgresql.org/docs/current/runtime-config-client.html). I found no query deadline in `sql.pg` | Ecto: [15 s](https://ecto.hexdocs.pm/Ecto.Repo.html) | Set per role or through `pg.Config.options` **[N]**; ask upstream for a read deadline | Kardio, pkg/sql | P0 |
| 8 | Timestamp, UUID, decimal, JSON | `pkg/sql` has no built-in conversions for them. PostgreSQL returns them [as text](https://github.com/anomalyco/blood/blob/v0.0.24/pkg/sql/pg/convert.blood) | Built into most ORMs | Small wrapper types. `linq.sql.val(x)` should already bind them **[N]** | Kardio, then pkg/sql | P0 |
| 9 | Filter that fails closed | `where` drops an empty predicate, so a broken access rule could return every row | Ecto's tenant guide [raises](https://ecto.hexdocs.pm/multi-tenancy-with-foreign-keys.html) | `where_required(pred)` on select, update and delete | linq | P1 |
| 10 | Optimistic lock | Stops lost edits between two requests | [Version in `WHERE`](https://learn.microsoft.com/en-us/ef/core/saving/concurrency); zero rows means conflict | Sketch E, after F-04 | linq; Kardio maps to 409 | P1 |
| 11 | Bulk upsert | Large imports exceed the bind limit | Drizzle [`targetWhere`, `setWhere`](https://orm.drizzle.team/docs/insert); SQLAlchemy [1,000-row batches](https://docs.sqlalchemy.org/en/20/core/connections.html) | `exec_chunked()`, conflict `WHERE` | linq | P1 |
| 12 | Large results | `sql.each` [loads all rows first](https://github.com/anomalyco/blood/blob/v0.0.24/pkg/sql/bulk.blood) | Rails [`find_each`](https://guides.rubyonrails.org/active_record_querying.html) | `each_batch` over keyset; real cursors upstream | linq, pkg/sql | P1 |
| 13 | Composite keys | `sql.Table` allows [one key column](https://github.com/anomalyco/blood/blob/v0.0.24/pkg/sql/table.blood) | SQLAlchemy uses tuple `IN` | Two-column `load_by`; metadata in Kardio | Kardio, linq | P1 |
| 14 | Safe text search | `%` and `_` from users act as wildcards | — | `contains`, `starts_with` with escaping | linq | P1 |
| 15 | Query tag | Links a slow query to code | Rails [query tags](https://api.rubyonrails.org/classes/ActiveRecord/QueryLogs.html) | `.tag("posts.list")`, fixed names only | linq | P1 |
| 16 | Plan checks in tests | Finds missing indexes | sqlc [`vet`](https://docs.sqlc.dev/en/latest/howto/vet.html) | Helper over [`GENERIC_PLAN`](https://www.postgresql.org/docs/current/sql-explain.html) | linq tests, Kardio | P1 |
| 17 | Retry backoff | Built-in retry is [immediate](https://github.com/anomalyco/blood/blob/v0.0.24/pkg/sql/retry.blood). "Too many connections" also counts as retryable | — | Jittered backoff with a limit | Kardio | P1 |
| 18 | Window functions | Top N children per parent | Ecto [recommends them](https://ecto.hexdocs.pm/Ecto.Query.html) | `row_number().over(...)` | linq | P2 |
| 19 | Full text, JSON operators, arrays | Useful, but differ by database | — | Raw fragment first | linq | P2 |

Notes:

- **Row 5:** request IDs in tags would defeat the cache too. Rails [disables prepared statements](https://edgeguides.rubyonrails.org/configuring.html) by default when tags are on.
- **Row 5:** one array parameter [hides the list length](https://learn.microsoft.com/en-us/ef/core/what-is-new/ef-core-10.0/whatsnew) from the planner in EF's experience. Measure both forms.
- **Row 11:** one statement [cannot update the same row twice](https://www.postgresql.org/docs/current/sql-insert.html), so duplicate keys need a clear error. `RETURNING` order is [not guaranteed](https://docs.sqlalchemy.org/en/20/orm/queryguide/dml.html).

```blood
// SKETCHES, not compiled

// A. One statement per chunk of keys
let posts: Map<i64, Vec<Post>> = linq.sql.from<Post>()
    .where(linq.sql.eq(Post.c().published, true))
    .load_by(Post.c().user_id, user_ids, { p => p.user_id })?

// B. Selects only the columns of UserCard; unknown names fail at build
let cards: Vec<UserCard> = linq.sql.from<User>().into<UserCard>().query_as()?

// C. Joined<A, B> implements sql.Row with prefixed column names
let rows: Vec<linq.sql.Joined<Post, User>> = q.query_as()?

// D. Writes ORDER BY and the matching WHERE together
let page: Vec<Post> = linq.sql.from<Post>()
    .key_desc(Post.c().created_at).key_desc(Post.c().id)
    .after(cursor).limit(21).query_as()?

// E. Zero rows gives a "stale" result, separate from "not found"
let saved = linq.sql.update<Post>().set(Post.c().title, title)
    .where_eq(Post.c().id, id).versioned(Post.c().version, seen).exec_one()?
```

Keyset rules **[I]**:

- The last key must be unique.
- Nullable keys are refused at first, because a NULL makes a [row comparison unknown](https://www.postgresql.org/docs/current/functions-comparisons.html).
- Row values such as `(a, b) < (?, ?)` are the [simpler and faster form](https://learn.microsoft.com/en-us/ef/core/querying/pagination). They work on Blood's SQLite.

## 4. "Production ready" checklist

**Correctness**
- [ ] One query suite gives equal results on SQLite and live PostgreSQL, including NULL, empty lists and limits.
- [ ] Paging visits every row exactly once when sort values repeat.
- [ ] An empty `where_required` never reaches the database.

**Concurrency**
- [ ] Of two writers with the same version, exactly one succeeds.
- [ ] Forced [`40001` and `40P01`](https://www.postgresql.org/docs/current/mvcc-serialization-failure-handling.html) errors re-run the whole transaction.
- [ ] A stuck query ends within its limit and its connection is not reused in a bad state.

**Performance** (record a baseline first, then set limits)
- [ ] 100 parents with three relations take exactly four statements, checked with `sql.QueryBudget`.
- [ ] Build time and allocations per query, against hand-written `pkg/sql`.
- [ ] Prepared-statement hit rate for joins and lists.
- [ ] Keyset latency on page 1 and after 1,000,000 rows.
- [ ] Peak memory for a batched read of 1,000,000 rows.
- [ ] p99 at a fixed request rate with a full pool.

**Compatibility**
- [ ] CI covers the oldest supported PostgreSQL and the current one ([19](https://www.postgresql.org/docs/current/pgstatstatements.html)).
- [ ] PgBouncer transaction mode is tested. It now [tracks protocol-level prepared statements](https://www.pgbouncer.org/config.html), 200 by default, so advice to switch the cache off may be outdated **[I]**.
- [ ] A migration during traffic does not leave broken cached statements.

**Security**
- [ ] Hostile values never appear in SQL text; tags and aliases are validated.
- [ ] Logs contain no parameter values.
- [ ] The PostgreSQL TLS risk is stated. Upstream calls it [unaudited and not for production](https://github.com/anomalyco/blood/blob/v0.0.24/pkg/sql/pg/README.md).

## 5. Phases after Phase 8

Phases 9 and 10 are the site and the launch, see `.planning/ROADMAP.md`.

### Phase 11: Rows and relations
**Goal:** load a struct, a joined pair or a relation in one call.

1. `into<R>()` selects only the columns of `R`; an unknown column fails before any query runs.
2. `Joined<A, B>` decodes two tables that both have `id`; a left join gives `Option<B>`.
3. `load_by` uses one statement per chunk, removes duplicate keys and runs nothing for an empty list.
4. `load_by` accepts filters, order and nullable foreign keys.
5. Aliased joins reuse prepared statements, proven by a cache counter.
6. All of this passes on SQLite and PostgreSQL.

### Phase 12: Paging and safe writes
**Goal:** cover list pages, imports and concurrent edits.

1. Keyset paging works forwards and backwards with mixed directions, and uses an index on PostgreSQL.
2. A non-unique last key or a nullable key is refused with a clear error.
3. A versioned update reports a stale row separately from a missing one.
4. A 100,000-row upsert is split into chunks and is all-or-nothing.
5. `each_batch` keeps memory flat on 1,000,000 rows.
6. `where_required` works on select, update and delete.

### Phase 13: Production proof
**Goal:** publish evidence, then freeze the API for Kardio.

1. Every checklist item has a test or a published number.
2. CI fails when allocations or statement counts grow.
3. Tags appear in `SlowLog` output.
4. A plan helper fails a test on an unexpected full scan.
5. A sample Kardio app passes with a pinned `linq` version.

### What Kardio needs, and when

| When | Needs |
|---|---|
| Before planning Phase 3 | Bridge prototype result; decision on types (row 8); upstream requests for rows 6 and 7 |
| During Phase 3 | `linq` Phase 8 released. Generated `mapper` code can use `pkg/sql` directly, so `linq` does not block it **[I]** |
| Before Phase 4 | `linq` Phases 11 and 12, tagged and pinned |
| Before Phase 6 | `where_required`, for access rules |
| Before Phase 7 | `for_update` with `skip_locked` (Phase 8) |

**Owner decision:** paging is due in Kardio Phase 3, but `linq` is optional. Either `kardio gen` writes page SQL itself, or `mapper` depends on `linq`. This note assumes the first.

## 6. Risks and first prototypes

Try these in order:

1. **`kardio.Db` to `sql.Db` bridge.** `sql.Db` is not shareable between workers, and outside layers [cannot forward its private transaction hooks](https://github.com/anomalyco/blood/blob/v0.0.24/pkg/sql/db.blood). Test nested transactions and savepoints through the bridge.
2. **`Joined<A, B>` as a generic `sql.Row`.** If it fails, use a derive.
3. **`= ANY($1)` with a text-encoded array.** Compare plans with an `IN` list for 1, 100 and 10,000 keys.
4. **Cost of building SQL per call.** If high, use `sql.Template`.

Other risks:

- Blood's SQLite is its own engine. It lacks [`WITH RECURSIVE`, `EXPLAIN`, `RIGHT`/`FULL` joins and part of the correlated subqueries](https://github.com/anomalyco/blood/blob/v0.0.24/pkg/bsqlite/README.md), so passing there does not prove PostgreSQL works.
- Queries are built at run time. Kardio's AR-03 asks for SQL checked at build time, so `kardio check` needs its own step **[I]**.
- Blood is pre-alpha, and any release may break the API.

**Not verified:**

- that any sketch compiles;
- any performance figure;
- timeouts set through `pg.Config.options`;
- PgBouncer with `sql.pg`;
- how jOOQ handles mixed directions and NULL in `seek`.

Prisma ORM 8 was [not final](https://www.prisma.io/docs/orm/release-status) when checked, so Prisma 7 is cited.
