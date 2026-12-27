import { createHighlighter } from 'shiki';
import grammar from './blood.tmLanguage.json';
import { makeTheme } from './code-theme.mjs';

// Placeholder colors, swapped for CSS variables so one render works in both themes.
const marks = { bg: '#000001', ink: '#000002', soft: '#000003', quiet: '#000004', value: '#000005' };
const theme = makeTheme('linq-vars', 'dark', marks);
const highlighter = await createHighlighter({ langs: [grammar as never], themes: [theme as never] });

export const highlight = (code: string, lang: 'blood') =>
  highlighter.codeToHtml(code, {
    lang,
    theme: 'linq-vars',
    colorReplacements: {
      '#000001': 'transparent',
      '#000002': 'var(--c-ink)',
      '#000003': 'var(--c-soft)',
      '#000004': 'var(--c-quiet)',
      '#000005': 'var(--c-value)',
    },
  });
