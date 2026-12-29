// Compares the public signatures with the last release, so that none changes without a note for users.
//
//   node scripts/api-snapshot.mjs            check: each removed or changed name is in the next upgrade guide
//   node scripts/api-snapshot.mjs --release  check, then save the baseline; part of the release commit
//
// A safe change needs a line in the guide too. Behavior is not visible here: read the diff for it.
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const SNAPSHOT = 'api/public.txt';
const TYPES = new Set(['struct', 'enum', 'trait', 'service']);

const blood = (...args) => JSON.parse(execFileSync('blood', args, { maxBuffer: 1 << 28, encoding: 'utf8' }));

// `blood map` gives only the header of a type, so its body comes from `blood show`.
// Doc comments and the names of private fields are not part of the API.
function body(text) {
  const lines = text.split('\n').slice(1).filter((line) => !/^\s*\/\//.test(line));
  const open = lines.filter((line) => !/^\s*priv /.test(line));
  if (open.length < lines.length) open.splice(-1, 0, '    priv ..');
  return open.join(' ').replace(/\s+/g, ' ').trim();
}

// Blood 0.0.26 prints the namespace in front of a function name, older versions do not.
const short = (sig) => sig.replace(/^(pub fn )(?:[a-z_]\w*\.)+/, '$1');

function current() {
  const symbols = blood('map', '--sig', '--json', 'src').sigs.filter((s) => s.visibility === 'pub');
  if (symbols.length === 0) throw new Error('blood map returned no public names: run it in the package root');
  const types = [...new Set(symbols.filter((s) => TYPES.has(s.kind)).map((s) => s.name))];
  const bodies = new Map(blood('show', '--json', ...types).items.map((item) => [item.name, body(item.text)]));
  const missing = types.filter((name) => !bodies.has(name));
  if (missing.length > 0) throw new Error(`blood show did not print ${missing.join(', ')}`);
  return new Map(symbols.map((s) => [`${s.kind} ${s.name}`, bodies.get(s.name) ?? short(s.sig.replace(/\s+/g, ' '))]));
}

const parse = (version) => version.split('.').map(Number);
const guide = (major, minor) => `docs/upgrade/${major}.${minor}.md`;

const api = current();
const manifest = readFileSync('package.blood', 'utf8').match(/version: "([^"]+)"/)[1];
const [baseline, ...lines] = readFileSync(SNAPSHOT, 'utf8').trimEnd().split('\n');
const released = new Map(lines.map((line) => line.split('\t')));
const release = process.argv.includes('--release');
if (!release && manifest !== baseline) {
  console.log(`error: package.blood has ${manifest}, but ${SNAPSHOT} is from ${baseline}. Run node scripts/api-snapshot.mjs --release in the release commit`);
  process.exit(1);
}

// Which guides may announce a change. A patch may announce none.
const [major, minor] = parse(manifest);
const [oldMajor, oldMinor] = parse(baseline);
const next = major === 0 ? [guide(0, minor + 1)] : [guide(major, minor + 1), guide(major + 1, 0)];
const samePatchLine = major === oldMajor && minor === oldMinor;
const guides = !release ? next : samePatchLine ? [] : [guide(major, minor)];
const notes = guides.filter((file) => existsSync(file)).map((file) => readFileSync(file, 'utf8')).join('\n');
const announced = (name) => notes.includes(`\`${name}\``);

// A type that is announced covers its methods, and if it is gone, the signatures that name it.
const goneTypes = [...released.keys()].filter((key) => TYPES.has(key.split(' ')[0]) && !api.has(key))
  .map((key) => key.split(' ')[1]).filter(announced).map((name) => new RegExp(`\\b${name.split('.').at(-1)}\\b`));
const declared = (name, before) => announced(name) || announced(name.split('.').slice(0, -1).join('.')) || goneTypes.some((type) => type.test(before));

let errors = 0;
let changes = 0;
for (const [key, before] of released) {
  const after = api.get(key);
  if (after === before) continue;
  changes += 1;
  const name = key.split(' ')[1];
  if (declared(name, before)) continue;
  errors += 1;
  console.log(`error: ${after === undefined ? 'removed' : 'changed'} since ${baseline}: \`${name}\` is not in ${guides.join(' or ') || `a guide, and ${manifest} is a patch`}`);
  console.log(`  before: ${before}`);
  if (after !== undefined) console.log(`  after:  ${after}`);
}
const added = [...api.keys()].filter((key) => !released.has(key)).length;
console.log(`since ${baseline}: ${changes} changed or removed, ${errors} of them not announced, ${added} added`);
if (errors > 0) process.exit(1);
if (release) {
  writeFileSync(SNAPSHOT, `${manifest}\n${[...api].map(([key, sig]) => `${key}\t${sig}\n`).sort().join('')}`);
  console.log(`${SNAPSHOT}: ${api.size} public names of ${manifest}`);
}
