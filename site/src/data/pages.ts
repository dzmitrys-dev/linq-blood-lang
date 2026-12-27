import { getEntry } from 'astro:content';

const guide = ['docs', 'docs/quickstart', 'docs/csharp', 'docs/collections', 'docs/lazy', 'docs/query', 'docs/database', 'docs/sql', 'docs/writes', 'docs/status', 'docs/safety', 'docs/agents', 'docs/stability', 'docs/upgrade', 'docs/changelog'];
const reference = ['docs/reference/operators', 'docs/reference/contract', 'docs/reference/sql-builder', 'docs/reference/benchmarks', 'docs/reference/comparison', 'docs/reference/nulls-last'];

const load = (ids: string[]) =>
  Promise.all(ids.map(async (id) => {
    const page = await getEntry('docs', id);
    if (!page) throw new Error(`docs page not found: ${id}`);
    return page;
  }));

/** Guide pages in reading order. */
export const guides = () => load(guide);
/** Pages copied from docs/ of the repository. */
export const references = () => load(reference);
export const pages = async () => [...(await guides()), ...(await references())];
