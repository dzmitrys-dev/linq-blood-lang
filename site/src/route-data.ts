import { defineRouteMiddleware } from '@astrojs/starlight/route-data';

// Point every docs page at its Markdown copy, so agents can read it without the HTML.
export const onRequest = defineRouteMiddleware((context) => {
  const route = context.locals.starlightRoute;
  if (!route.id.startsWith('docs')) return;
  route.head.push({
    tag: 'link',
    attrs: { rel: 'alternate', type: 'text/markdown', href: `${import.meta.env.BASE_URL.replace(/\/$/, '')}/${route.id}.md` },
    content: '',
  });
});
