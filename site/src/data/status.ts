// The single list of what works, what is wrong and what is planned.
// Update it in the same commit as the code.
export const works = [
  'Queries over `Vec`, slices, `Map`, `Set`, `Option`, strings and ranges',
  'Lazy pipelines over any `std.Iter`; streaming steps allocate nothing',
  'A query chain with `let_`, joins and grouping, as in C# query syntax',
  'Typed `SELECT`, `INSERT`, upsert, `UPDATE` and `DELETE` for SQLite and PostgreSQL',
  'Every value is a bound parameter; `UPDATE` and `DELETE` without a filter are refused',
];

export const defects = [
  {
    code: '.distinct().count()',
    what: '`count()` ignores `distinct`, `limit` and `offset`, so the number is too high. With `group_by` it fails, or gives the size of the only group.',
    instead: 'Read the rows and count them, or write that query with `pkg/sql`.',
  },
  {
    code: 'linq.sql.desc(col)',
    what: 'It always adds `NULLS LAST`. PostgreSQL then skips an ordinary index and sorts the whole table.',
    instead: 'Use `linq.sql.order(col, sql.Dir.Desc, sql.Nulls.First)`.',
  },
  {
    code: 'linq.sql.sum(col)',
    what: 'On PostgreSQL, `sum` of an `i64` column and `avg` of any integer column fail to decode. SQLite is fine.',
    instead: 'On PostgreSQL, decode the result as `str`. On SQLite, keep the number type.',
  },
  {
    code: '.select(Visit.c().place)',
    what: 'A column of another table compiles in a `Person` query. SQLite then answers `NotFound`. If both tables have the name, such as `id`, you silently get the wrong column.',
    instead: 'Test each query with real rows.',
  },
];

export const planned = [
  { name: 'Version 0.2.0', what: 'Fixes for the known defects, `age = age + 1` in updates, `excluded` in upserts, joins on optional keys, row locks, tests on a live PostgreSQL.' },
  { name: 'Rows and relations', what: 'Joined pairs without a struct of your own, and related rows in one call without N+1.' },
  { name: 'Paging and safe writes', what: 'Keyset paging, version checks, large imports in chunks.' },
  { name: 'Production proof', what: 'Load tests, fuzzing and upgrade tests, with published numbers.' },
];
