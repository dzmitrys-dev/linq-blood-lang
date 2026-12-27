// Checks the public texts of this repository. The same file is used in Kardio and linq;
// paths and words are in presentation.json.
//   node scripts/check-presentation.mjs                 check the texts
//   node scripts/check-presentation.mjs origin/main     also ask for a changelog entry
import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const read = (file) => readFileSync(file, 'utf8');
const git = (...args) => execFileSync('git', args, { encoding: 'utf8' }).trim();
const config = JSON.parse(read('presentation.json'));
const errors = [];
const warnings = [];

const walk = (path) => (existsSync(path) && !/\.\w+$/.test(path)
  ? readdirSync(path, { recursive: true }).map((f) => join(path, f)).filter((f) => /\.\w+$/.test(f))
  : [path]);

// 1. A visible change needs a changelog entry, or a reason why it has none.
const base = process.argv[2];
if (base) {
  const from = git('merge-base', base, 'HEAD');
  const changed = `${git('diff', '--name-only', from)}\n${git('ls-files', '--others', '--exclude-standard')}`.split('\n');
  const visible = changed.filter((f) => config.userVisible.some((p) => f.startsWith(p)) && !/_tests?\./.test(f));
  const reason = /^Docs-Impact: none - \S+/m.test(git('log', '--format=%B', `${from}..HEAD`));
  if (visible.length && !reason && !changed.includes('CHANGELOG.md')) {
    errors.push(`CHANGELOG.md: add an entry for ${visible[0]}, or write "Docs-Impact: none - <reason>" in the commit body`);
  }
}

// 2. Every tool reads the same rules.
for (const name of ['present-feature', 'release-and-break']) {
  const skill = `skills/${name}/SKILL.md`;
  if (read(`.agents/${skill}`) !== read(`.claude/${skill}`)) errors.push(`.claude/${skill}: copy .agents/${skill} over it`);
}
if (!read('CLAUDE.md').startsWith('@AGENTS.md')) errors.push('CLAUDE.md: the first line must be @AGENTS.md');
if (Buffer.byteLength(read('AGENTS.md')) > 32768) errors.push('AGENTS.md: over 32 KiB, so Codex cuts its end. Move details to a linked file');

// The request for a star has one source. It never goes into files that belong to users.
for (const file of config.star.copies) {
  if (!read(file).includes(read(config.star.source).trimEnd())) errors.push(`${file}: the text differs from ${config.star.source}`);
}

// 3. The README says the same about the current state as the site.
const status = await import(pathToFileURL(resolve(config.status)));
const readme = read('README.md');
for (const name of config.readmeMustName.flatMap((key) => status[key].map((s) => s.code ?? s))) {
  const code = name.match(/`([^`]+)`/)?.[1] ?? name;
  if (!readme.includes(code)) errors.push(`README.md: \`${code}\` is in ${config.status} but not here`);
}

// Install commands name the version in the manifest.
const version = read('package.blood').match(/version: "([^"]+)"/)[1];
const newest = read('CHANGELOG.md').match(/^## (\d+\.\d+\.\d+)/m)?.[1];
if (newest && newest !== version) errors.push(`CHANGELOG.md: the newest version is ${newest}, but package.blood has ${version}`);
for (const file of config.install) {
  for (const [, found] of read(file).matchAll(/@v(\d+\.\d+\.\d+)/g)) {
    if (found !== version) errors.push(`${file}: installs v${found}, but package.blood has ${version}`);
  }
}

// 4. Code samples come from files that the compiler checks.
const flat = (code) => code.split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
const compiled = config.compiled.flatMap(walk).filter((f) => f.endsWith('.blood')).map((f) => flat(read(f)));
for (const file of config.samples) {
  for (const [, before, code] of read(file).matchAll(/([^\n]*)\n+```blood\n([^]*?)```/g)) {
    if (/^<!-- not compiled: .+ -->$/.test(before)) continue;
    if (!compiled.some((source) => source.includes(flat(code)))) {
      errors.push(`${file}: sample "${code.trim().split('\n')[0]}" is not in ${config.compiled.join(' or ')}. Copy a tested sample, or put <!-- not compiled: reason --> above it`);
    }
  }
}

// 5. Words. A script finds bad wording; a false claim needs a reader.
for (const file of config.texts.flatMap(walk).filter((f) => /\.mdx?$/.test(f) && !config.generated.some((p) => f.startsWith(p)))) {
  const text = read(file);
  if (/\/(?:home|Users)\/\w+/.test(text)) errors.push(`${file}: has a path of one computer`);
  const prose = text.replace(/^---\n[^]*?\n---\n/, '').replace(/^```[^]*?^```/gm, '').replace(/^(?:<|import ).*$/gm, '').replace(/\]\([^)]*\)/g, ']');
  for (const word of config.banned) {
    if (new RegExp(`\\b${word}\\b`, 'i').test(prose)) errors.push(`${file}: "${word}". Say what it does instead`);
  }
  for (const sentence of prose.replace(/^\|.*$/gm, '').split(/(?<=[.!?:])\s+|\n\s*\n|\n(?=\s*[-*\d])/)) {
    if (sentence.split(/\s+/).length > 32) warnings.push(`${file}: long sentence: ${sentence.replace(/\s+/g, ' ').trim().slice(0, 70)}`);
  }
}

for (const line of warnings) console.warn(`warning: ${line}`);
for (const line of errors) console.error(`error: ${line}`);
console.log(`${errors.length} errors, ${warnings.length} warnings`);
process.exit(errors.length ? 1 : 0);
