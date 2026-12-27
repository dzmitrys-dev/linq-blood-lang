import type { APIRoute } from 'astro';
import { getEntry } from 'astro:content';
import { toMarkdown } from '../data/sources';

export const GET: APIRoute = async () => {
  const page = (await getEntry('docs', 'docs'))!;
  return new Response(toMarkdown(page.data.title, page.body ?? ''), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
};
