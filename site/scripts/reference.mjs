// Copies the reference documents from docs/ into the site, so there is one source of truth.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const out = join(root, 'site', 'src', 'content', 'docs', 'docs', 'reference');
const repo = 'https://github.com/dzmitrys-dev/linq-blood-lang';
const base = '/linq-blood-lang/docs/reference';

const pages = [
  ['contract', 'Semantic contract of linq', 'Contract', 'Exact rules of linq for ownership, empty input, ordering, NaN, errors, overflow and lazy evaluation.'],
  ['operators', 'linq operators and their C# names', 'Operators', 'Every linq operator, its System.Linq counterpart, and what was left out on purpose.'],
  ['sql-builder', 'The linq SQL builder in detail', 'SQL builder', 'Predicates, joins, grouping, subqueries, writes, transactions and dialect limits of linq.sql.'],
  ['benchmarks', 'linq benchmarks', 'Benchmarks', 'Time and allocations of eager and lazy linq pipelines against plain Blood loops, with the method and its limits.'],
];

await mkdir(out, { recursive: true });
await Promise.all(pages.map(async ([name, title, label, description]) => {
  const source = await readFile(join(root, 'docs', `${name}.md`), 'utf8');
  const body = source
    .replace(/^# .*\n+/, '')
    .replace(/\]\((?:docs\/)?(contract|operators|sql-builder|benchmarks)\.md(#[^)]*)?\)/g, (_, page, hash = '') => `](${base}/${page}/${hash})`)
    .replace(/\]\(\.\.\/([^)]+)\)/g, `](${repo}/blob/main/$1)`);
  const head = ['---', `title: ${JSON.stringify(title)}`, `description: ${JSON.stringify(description)}`,
    `editUrl: ${repo}/edit/main/docs/${name}.md`, 'sidebar:', `  label: ${label}`, '---', ''].join('\n');
  await writeFile(join(out, `${name}.md`), `${head}\n${body}`);
}));
console.log(`copied ${pages.length} reference pages`);
