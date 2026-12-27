// Every code sample and output on the site comes from here:
// files of the demo package (compiled and tested) or recordings of its real output.
import recorded from '../recorded/queries.json';
import { defects, planned, works } from './status';

const files = import.meta.glob('../../demo/src/*.blood', { query: '?raw', import: 'default', eager: true }) as Record<string, string>;

export const origin = 'https://dzmitrys-dev.github.io/linq-blood-lang';

export interface Sample { lang: string; code: string }

/** A function or type by name, or a trait implementation as `impl:Type`. */
export function demoCode(name: string): string {
  const head = name.startsWith('impl:') ? `impl \\S+ for ${name.slice(5)}` : `(?:pub )?(?:fn|struct) ${name}`;
  for (const source of Object.values(files)) {
    const found = source.match(new RegExp(`(?:^@.*\\n)*^${head}\\b[^]*?\\n}`, 'm'));
    if (found) return found[0];
  }
  throw new Error(`site sample not found: ${name}`);
}

const wrapSql = (sql: string) => sql.replace(/ (FROM|WHERE|INNER JOIN|ORDER BY|LIMIT) /g, '\n$1 ');

export function sample(props: Record<string, string>): Sample {
  if (props.code) return { lang: 'blood', code: props.code.split(' ').map(demoCode).join('\n\n') };
  if (props.out) {
    const out = (recorded.samples as Record<string, string>)[props.out];
    if (out === undefined) throw new Error(`site sample not found: output of ${props.out}`);
    return { lang: 'text', code: out };
  }
  if (props.sql) {
    const query = (recorded.sql as Record<string, { sqlite: string; postgres: string; params: { kind: string; value: string }[] }>)[props.sql];
    if (!query) throw new Error(`site sample not found: SQL of ${props.sql}`);
    const values = query.params.map((p) => p.value).join(', ');
    const text = `-- SQLite\n${wrapSql(query.sqlite)}\n\n-- PostgreSQL\n${wrapSql(query.postgres)}`;
    return { lang: 'sqltext', code: values ? `${text}\n\n-- values, sent apart: ${values}` : text };
  }
  throw new Error(`unknown sample: ${JSON.stringify(props)}`);
}

/** Turn an MDX page into plain Markdown for agents. */
export function toMarkdown(title: string, body: string): string {
  const text = body
    .replace(/^import .*\n/gm, '')
    .replace(/<Show([^>]*)\/>/g, (_, raw: string) => {
      const { lang, code } = sample(Object.fromEntries([...raw.matchAll(/([a-z]+)="([^"]*)"/g)].map((m) => [m[1]!, m[2]!])));
      return `\`\`\`${lang === 'sqltext' ? 'sql' : lang}\n${code}\n\`\`\``;
    })
    .replace(/<Works \/>/g, () => works.map((w) => `- ${w}`).join('\n'))
    .replace(/<Defects \/>/g, () => defects.map((d) => `- \`${d.code}\`: ${d.what} ${d.instead}`).join('\n'))
    .replace(/<Planned \/>/g, () => planned.map((p) => `- **${p.name}.** ${p.what}`).join('\n'))
    .replace(/\]\(\/linq-blood-lang\//g, `](${origin}/`)
    .trim();
  return `# ${title}\n\n${text}\n`;
}
