import { readFileSync } from 'node:fs';
import starlight from '@astrojs/starlight';
import { defineConfig } from 'astro/config';
import { slabTheme } from './src/data/code-theme.mjs';

const grammar = (name) => JSON.parse(readFileSync(new URL(`./src/data/${name}.tmLanguage.json`, import.meta.url), 'utf8'));
const base = '/linq-blood-lang';

export default defineConfig({
  site: 'https://dzmitrys-dev.github.io',
  base,
  trailingSlash: 'always',
  integrations: [
    starlight({
      title: 'linq',
      description: 'A query library for Blood: LINQ operators for collections, lazy streams and typed SQL.',
      logo: {
        light: './src/assets/linq-logo-on-light.svg',
        dark: './src/assets/linq-logo-on-dark.svg',
        replacesTitle: true,
      },
      favicon: '/favicon.svg',
      customCss: ['./src/styles/fonts.css', './src/styles/tokens.css', './src/styles/docs.css'],
      components: { ThemeProvider: './src/components/ThemeProvider.astro' },
      routeMiddleware: './src/route-data.ts',
      social: [{ icon: 'github', label: 'GitHub', href: 'https://github.com/dzmitrys-dev/linq-blood-lang' }],
      editLink: { baseUrl: 'https://github.com/dzmitrys-dev/linq-blood-lang/edit/main/site/' },
      head: [
        { tag: 'meta', attrs: { property: 'og:image', content: `https://dzmitrys-dev.github.io${base}/og.png` } },
        { tag: 'link', attrs: { rel: 'apple-touch-icon', href: `${base}/apple-touch-icon.png` } },
        { tag: 'link', attrs: { rel: 'describedby', type: 'text/plain', href: `${base}/llms.txt` } },
      ],
      expressiveCode: {
        themes: [slabTheme],
        useStarlightUiThemeColors: false,
        shiki: { langs: [grammar('blood'), grammar('sqltext')] },
        styleOverrides: {
          borderRadius: '0',
          borderWidth: '0',
          codeBackground: 'var(--code-bg)',
          frames: {
            shadowColor: 'transparent',
            editorBackground: 'var(--code-bg)',
            terminalBackground: 'var(--code-bg)',
            editorTabBarBackground: 'transparent',
            editorActiveTabBackground: 'var(--code-bg)',
            editorActiveTabForeground: '#ffffff',
            editorActiveTabIndicatorTopColor: 'transparent',
            editorActiveTabIndicatorBottomColor: 'transparent',
            editorTabBarBorderBottomColor: 'transparent',
          },
        },
        defaultProps: { overridesByLang: { 'sh,text': { frame: 'none' } } },
      },
      sidebar: [
        { label: 'Start', items: ['docs', 'docs/quickstart', 'docs/csharp'] },
        { label: 'Query data in memory', items: ['docs/collections', 'docs/lazy', 'docs/query'] },
        { label: 'Query a database', items: ['docs/database', 'docs/sql', 'docs/writes'] },
        { label: 'Know the limits', items: ['docs/status', 'docs/safety', 'docs/agents'] },
        { label: 'Versions', items: ['docs/stability', 'docs/upgrade', 'docs/changelog'] },
        { label: 'Reference', items: ['docs/reference/operators', 'docs/reference/contract', 'docs/reference/sql-builder', 'docs/reference/benchmarks'] },
      ],
    }),
  ],
});
