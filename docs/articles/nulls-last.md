# One `NULLS LAST` made PostgreSQL ignore our index

**2026-12-27 · PostgreSQL 18.7 · linq 0.2.0 survey**

`linq.sql.desc(col)` used to render `col DESC NULLS LAST` for every column. For a `NOT NULL`
primary key, that one phrase stops PostgreSQL from using the ascending primary-key index: it
plans a `Seq Scan` and a `Sort` instead. Version 0.2.0 renders `col DESC` for `desc(col)` and keeps
`linq.sql.order(col, sql.Dir.Desc, sql.Nulls.Last)` for the explicit form.

## The case

`linq` builds typed SQL for Blood and runs it over `pkg/sql`. The original review found this
on a 300,000-row table in PostgreSQL 18. The same table and query are in
[`nulls-last.sql`](nulls-last.sql):

```sql
CREATE TABLE nulls_last_demo (id BIGINT PRIMARY KEY, note TEXT);
INSERT INTO nulls_last_demo (id, note)
  SELECT g, CASE WHEN g % 10 = 0 THEN NULL ELSE 'row ' || g END
  FROM generate_series(1, 300000) AS g;
ANALYZE nulls_last_demo;
```

The query is the common "latest 10 rows" page:

```sql
SELECT id FROM nulls_last_demo ORDER BY id DESC LIMIT 10;
```

The Blood builder call is `linq.sql.from<Nls>().select(Nls.c().id).order_by(linq.sql.desc(Nls.c().id)).limit(10)`;
it now produces `ORDER BY "id" DESC LIMIT $1`.

## Plans

Plain `DESC` (in PostgreSQL `DESC` defaults to `NULLS FIRST`, matching a backward index scan):

```text
Limit  (actual time=0.036..0.038 rows=10 loops=1)
  Buffers: shared hit=4
  ->  Index Only Scan Backward using nulls_last_demo_pkey on nulls_last_demo
        (actual time=0.035..0.036 rows=10 loops=1)
        Heap Fetches: 10
```

Explicit `DESC NULLS LAST` (the old generated SQL):

```text
Limit  (actual time=18.904..21.009 rows=10 loops=1)
  ->  Gather Merge  (actual time=18.903..21.006 rows=10 loops=1)
        ->  Sort  (actual time=17.607..17.608 rows=5.50 loops=2)
              Sort Key: id DESC NULLS LAST
              Sort Method: top-N heapsort  Memory: 25kB
              ->  Parallel Seq Scan on nulls_last_demo
```

## Repeated runs

Seven runs of each query on one machine, warm cache, same table and connection method
(`docker exec ... psql -At -c "EXPLAIN (ANALYZE, FORMAT TEXT) ..."`), reading the Execution
Time lines from [`nulls-last.sql`](nulls-last.sql):

| Run | `ORDER BY id DESC` | `ORDER BY id DESC NULLS LAST` |
|---:|---:|---:|
| 1 | 0.064 ms | 22.519 ms |
| 2 | 0.052 ms | 20.838 ms |
| 3 | 0.057 ms | 22.042 ms |
| 4 | 0.051 ms | 21.634 ms |
| 5 | 0.071 ms | 21.323 ms |
| 6 | 0.049 ms | 24.672 ms |
| 7 | 0.050 ms | 22.070 ms |
| **Median** | **0.052 ms** | **22.042 ms** |

That is about 424 times faster on this warm-cache run, and the plan difference is the useful
part: index scan versus sequential scan plus sort. Timings are machine-specific; repeat the script
on your own server before using the number.

## What this does and does not say

- `asc(col)` still emits `ASC NULLS LAST`; PostgreSQL uses the ordinary index for that form and
  SQLite keeps the same order.
- `desc(col)` now uses the database default for NULLs: PostgreSQL puts NULLs first, SQLite keeps
  NULLs last. For a nullable column where the old placement matters, use
  `linq.sql.order(col, sql.Dir.Desc, sql.Nulls.Last)`. That costs the descending index scan.
- A descending index still helps plain `DESC` on nullable columns; explicit `NULLS LAST` is what
  changes the plan.
- This is not a universal rule: `NULLS FIRST`/`NULLS LAST` can be matched by a matching expression
  index, and a small table may be cheaper to sort. Run `EXPLAIN (ANALYZE, BUFFERS)` on the real
  query and data.

Upgrade notes and the machine-readable rule are in
[the 0.2 upgrade guide](../upgrade/0.2.md) and [`0.2.blood`](../upgrade/0.2.blood). The
`linq` source and tests live at <https://github.com/dzmitrys-dev/linq-blood-lang>.
