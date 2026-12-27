// Everything the home page shows that comes from recordings or from the reference.
import operators from '../../../docs/operators.md?raw';
import recorded from '../recorded/queries.json';
import trace from '../recorded/trace.json';
import { demoCode } from './sources';

export const people = [...demoCode('people').matchAll(/id: (\d+), name: "(\w+)", city: "(\w+)", age: (\d+)/g)]
  .map(([, id, name, city, age]) => ({ id: Number(id), name: name!, city: city!, age: Number(age) }));

export const cities = ['Oslo', 'Rome', "' OR 1=1 --"];

/** Lines of the hero query. `bit` is the switch in the recorded mask. */
export const lines = [
  { bit: 1, code: '.where(linq.sql.ge(Person.c().age, ', value: '18i64', end: '))' },
  { bit: 2, code: '.where(linq.sql.eq(Person.c().city, ', value: 'city', end: '))' },
  { bit: 4, code: '.order_by(linq.sql.asc(Person.c().age))', value: '', end: '' },
  { bit: 8, code: '.limit(', value: '2', end: ')' },
];

const wrap = (sql: string) => sql.replace(/ (FROM|WHERE|AND|ORDER BY|LIMIT) /g, '\n$1 ');

export const states = recorded.hero.map((h) => ({
  sql: [wrap(h.sqlite), wrap(h.postgres)],
  params: h.params.map((p) => (p.kind === 'Text' ? `"${p.value}"` : p.value)),
  rows: h.rows,
}));

export const traces = (['eager', 'lazy'] as const).map((id) => ({
  id,
  calls: (trace.runs[id] as [string, number][]).map(([step, n], at) => ({ step, n, at })),
}));
export const traceResult = trace.results[0]!;
if (trace.results.some((r) => r !== traceResult)) throw new Error('eager and lazy traces gave different results');

/** C# names from the first mapping table in docs/operators.md. */
const table = operators.slice(operators.indexOf('## C# System.Linq mapping'), operators.indexOf('### Form L mapping'));
const names = (cell: string) => [...cell.matchAll(/`([^`(]+)[^`]*`/g)].map((m) => m[1]!);
export const mapping = table.split('\n')
  .filter((l) => /^\| `[A-Z]\w*`(?: \/ `[A-Z]\w*`)* \|/.test(l))
  .map((l) => l.split(' | '))
  .map(([from, to]) => ({ from: names(from!), to: names(to!) }));
if (mapping.length < 30) throw new Error(`expected the C# mapping table, found ${mapping.length} rows`);
