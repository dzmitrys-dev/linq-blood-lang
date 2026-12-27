# linq site

Source of <https://dzmitrys-dev.github.io/linq-blood-lang/>: a home page and docs built with Astro and
Starlight. A push to `main` that touches `site/` or `docs/` publishes it.

```sh
npm ci
npm run dev      # local preview
npm run build    # build, then check links, titles and descriptions
npm run record   # refresh recorded output; needs blood 0.0.24
```

Nothing on the site is typed in by hand if it can be recorded or copied:

- `demo/` is a workspace package. Code samples are read from its files, and its tests run in CI.
- `src/recorded/` holds real output of that package. CI fails if it is stale.
- `src/data/status.ts` is the one list of what works, what is wrong and what is planned.
- `src/content/docs/docs/reference/` is copied from `../docs/` at build time. Edit the originals.
- The C# names on the home page come from the table in `../docs/operators.md`.
