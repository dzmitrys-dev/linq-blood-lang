// Records real output of the demo package in site/demo and of the runnable examples.
//   node scripts/record.mjs          write src/recorded/*.json
//   node scripts/record.mjs --check  fail if a recording is stale
import { execFile } from 'node:child_process';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const dir = join(root, 'site', 'src', 'recorded');

const run = (program) => new Promise((done, reject) => {
  execFile('blood', ['run', program], { cwd: root, maxBuffer: 1 << 24 }, (error, stdout, stderr) => {
    if (error) reject(new Error(`blood run ${program} failed\n${stdout}\n${stderr}`));
    else done({ stdout, stderr });
  });
});

const values = (text) => [...text.matchAll(/\|Val\.(\w+) \{ 0: (.*?) \}(?=\||$)/g)].map(([, kind, value]) => ({ kind, value }));

async function queries() {
  const rows = (await run('demo.record.main')).stdout.split('\n').filter(Boolean).map((l) => l.split('\t'));
  const hero = rows.filter(([k]) => k === 'hero').map(([, city, mask, sqlite, postgres, params, ids]) =>
    ({ city: Number(city), mask: Number(mask), sqlite, postgres, params: values(params), rows: ids.trim().split(/\s+/).filter(Boolean).map(Number) }));
  const sql = Object.fromEntries(rows.filter(([k]) => k === 'sql').map(([, name, sqlite, postgres, params]) => [name, { sqlite, postgres, params: values(params) }]));
  const samples = {};
  for (const [k, name, value] of rows) if (k === 'sample') samples[name] = samples[name] ? `${samples[name]}\n${value}` : value;
  if (hero.length !== 48) throw new Error(`expected 48 variants of the hero query, got ${hero.length}`);
  return { hero, sql, samples };
}

async function trace() {
  const { stdout, stderr } = await run('demo.trace.main');
  const runs = {};
  let current;
  for (const [, word, n] of stderr.matchAll(/trace\.blood:\d+: (\w+)(?: (\d+))?$/gm)) {
    if (n === undefined) current = runs[word] = [];
    else current.push([word, Number(n)]);
  }
  return { runs, results: stdout.trim().split('\n') };
}

async function examples() {
  const names = ['eager', 'lazy', 'query', 'sql'];
  return Object.fromEntries(await Promise.all(names.map(async (n) => [n, (await run(`examples.${n}.main`)).stdout.trim()])));
}

await mkdir(dir, { recursive: true });
const stale = [];
const recorded = { queries: await queries(), trace: await trace(), examples: await examples() };
for (const [name, data] of Object.entries(recorded)) {
  const text = `${JSON.stringify(data, null, 1)}\n`;
  const file = join(dir, `${name}.json`);
  if (process.argv.includes('--check')) {
    if ((await readFile(file, 'utf8').catch(() => '')) !== text) stale.push(name);
  } else {
    await writeFile(file, text);
    console.log(`recorded ${name}`);
  }
}
if (stale.length) {
  console.error(`stale recordings: ${stale.join(', ')}. Run \`npm run record\` in site/ and commit the result.`);
  process.exit(1);
}
