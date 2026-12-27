// The single list of what works, what is wrong and what is planned.
// Update it in the same commit as the code.
export const works = [
  'Queries over `Vec`, slices, `Map`, `Set`, `Option`, strings and ranges',
  'Lazy pipelines over any `std.Iter`; streaming steps allocate nothing',
  'A query chain with `let_`, joins and grouping, as in C# query syntax',
  'Typed `SELECT`, `INSERT`, upsert, `UPDATE` and `DELETE` for SQLite and PostgreSQL',
  'Correct `count()` rows, index-friendly `desc()`, typed integer `sum` and `avg`, update expressions and `excluded` upserts',
  'Optional-key joins with `eq_opt`; `for_update` with `SKIP LOCKED` and `NOWAIT` on PostgreSQL',
  'Typed foreign-table columns are rejected before the database is reached',
  'Row/relation helpers: `into<R>` projections, `Joined<A, B>` pairs and batched `load_by` without N+1',
  'Keyset paging with fail-closed `where_required`, optimistic versioned updates, chunked all-or-nothing inserts/upserts and `each_batch`',
  'Escaped `contains`/`starts_with` search, fail-closed `where_required` and query tags in `sql.SlowLog`',
  'Every value is a bound parameter; `UPDATE` and `DELETE` without a filter are refused',
];

export const defects = [];

export const planned = [
  { name: 'Stability 1.0', what: 'Wait for a Blood compatibility promise, two stable minor releases over 90 days, and external projects using linq.' },
];
