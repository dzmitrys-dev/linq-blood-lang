// One code theme for the landing page and the docs. Red means only one thing: a value.
export const makeTheme = (name, type, c) => ({
  name,
  type,
  colors: { 'editor.background': c.bg, 'editor.foreground': c.ink },
  settings: [
    { settings: { foreground: c.ink, background: c.bg } },
    { scope: ['comment'], settings: { foreground: c.quiet } },
    { scope: ['keyword', 'storage', 'meta.attribute'], settings: { foreground: c.quiet } },
    { scope: ['string', 'constant.numeric'], settings: { foreground: c.value } },
    { scope: ['constant'], settings: { foreground: c.soft } },
    { scope: ['entity.name'], settings: { foreground: c.ink, fontStyle: 'bold' } },
  ],
});

export const slabTheme = makeTheme('linq-slab', 'dark', {
  bg: '#0a0a0a', ink: '#ffffff', soft: '#d0d0d0', quiet: '#a3a3a3', value: '#ff5a6e',
});
