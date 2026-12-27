import type { APIRoute, GetStaticPaths } from 'astro';
import { getCollection } from 'astro:content';
import { toMarkdown } from '../../data/sources';

export const getStaticPaths = (async () =>
  (await getCollection('docs')).filter((page) => page.id !== 'docs').map((page) => ({
    params: { slug: page.id.replace(/^docs\//, '') },
    props: { page },
  }))) satisfies GetStaticPaths;

export const GET: APIRoute = ({ props }) =>
  new Response(toMarkdown(props.page.data.title, props.page.body ?? ''), {
    headers: { 'Content-Type': 'text/markdown; charset=utf-8' },
  });
