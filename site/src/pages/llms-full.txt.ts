import type { APIRoute } from 'astro';
import { guides } from '../data/pages';
import { toMarkdown } from '../data/sources';

export const GET: APIRoute = async () =>
  new Response((await guides()).map((p) => toMarkdown(p.data.title, p.body ?? '')).join('\n'));
