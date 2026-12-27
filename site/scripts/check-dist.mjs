// Fails the build when a local link is broken, or when a page has no title and description of its own.
import { readdir, readFile, stat } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const dist = resolve(dirname(fileURLToPath(import.meta.url)), '..', 'dist');
const base = '/linq-blood-lang';
const origin = 'https://dzmitrys-dev.github.io';

const files = (await readdir(dist, { recursive: true })).filter((f) => /\.(html|md|txt)$/.test(f) && !f.startsWith('pagefind'));
const read = new Map(await Promise.all(files.map(async (f) => [f, await readFile(join(dist, f), 'utf8')])));
const ids = new Map([...read].map(([f, text]) => [f, new Set([...text.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]))]));
const problems = [];
const SIBLINGS = ['https://dzmitrys-dev.github.io/kardio/'];
let checked = 0;

for (const [file, text] of read) {
  const links = file.endsWith('.html')
    ? [...text.matchAll(/\s(?:href|src|content)="([^"]+)"/g)].map((m) => m[1]).filter((u) => /^(\/|#|https:\/\/dzmitrys-dev\.github\.io)/.test(u))
    : [...text.matchAll(/\]\((https:\/\/dzmitrys-dev\.github\.io[^)]+|\/[^)]*)\)/g)].map((m) => m[1]);
  for (const link of new Set(links)) {
    if (link === `${origin}${base}/404/`) continue; // the canonical address of the 404 page itself
    checked += 1;
    const [path, hash] = link.replace(origin, '').split('#');
    let target = file;
    if (path) {
      if (SIBLINGS.some((site) => link.startsWith(site))) continue; // another project on the same host
      if (path !== base && !path.startsWith(`${base}/`)) { problems.push(`${file}: ${link} is outside ${base}/`); continue; }
      target = decodeURI(path.slice(base.length + 1));
      if (target === '' || target.endsWith('/')) target += 'index.html';
      if (!(await stat(join(dist, target)).then((s) => s.isFile(), () => false))) { problems.push(`${file}: ${link} not found`); continue; }
    }
    if (hash && !ids.get(target)?.has(decodeURIComponent(hash))) problems.push(`${file}: ${link} has no such heading`);
  }
}

const seen = new Map();
for (const [file, text] of read) {
  if (!file.endsWith('.html') || file === '404.html') continue;
  for (const [what, found] of [['title', text.match(/<title>([^<]+)</)], ['description', text.match(/<meta name="description" content="([^"]+)"/)]]) {
    if (!found) { problems.push(`${file}: no ${what}`); continue; }
    const key = `${what} ${found[1]}`;
    if (seen.has(key)) problems.push(`${file}: the same ${what} as ${seen.get(key)}`);
    seen.set(key, file);
  }
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log(`${checked} local links are valid, titles and descriptions are unique`);
