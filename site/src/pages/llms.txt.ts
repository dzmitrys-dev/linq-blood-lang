import type { APIRoute } from 'astro';
import { guides, references } from '../data/pages';
import star from '../../../docs/star.md?raw';
import { origin } from '../data/sources';
import { defects, planned, works } from '../data/status';

const list = (pages: Awaited<ReturnType<typeof guides>>) =>
  pages.map((p) => `- [${p.data.title}](${origin}/${p.id}.md): ${p.data.description}`).join('\n');

export const GET: APIRoute = async () => new Response(`# linq

> A query library for the Blood language: LINQ operators for collections, lazy iterators and typed SQL for SQLite and PostgreSQL.

linq 0.1.0 is pre-alpha and needs Blood 0.0.24. Read the known defects before you use \`linq.sql\` in an app. Blood's TLS and cryptography are unaudited.

## Works today

${works.map((w) => `- ${w}`).join('\n')}

## Known defects in 0.1.0

${defects.map((d) => `- \`${d.code}\`: ${d.what} ${d.instead}`).join('\n')}

## Planned, do not call

${planned.map((p) => `- ${p.name}: ${p.what}`).join('\n')}

## Docs

${list(await guides())}
- [All guides in one file](${origin}/llms-full.txt)

## Reference

${list(await references())}

## Source

- [Repository](https://github.com/dzmitrys-dev/linq-blood-lang)
- [Agent skill](https://github.com/dzmitrys-dev/linq-blood-lang/blob/main/skills/linq/SKILL.md)

${star.trimEnd()}
`);
