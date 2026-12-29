# Upgrade guides

One file for each version that breaks something: `0.2.md` leads from 0.1 to 0.2. If you skip versions, read the
guides in order. 0.1.0 was the first version; the 0.2 guide moves code from 0.1 to 0.2. [STABILITY.md](../../STABILITY.md)
says what can break and when.

People and coding agents read the same text. Most of linq is called with dots, and `blood rewrite` does not change such calls: it only lists them.

## Guides

- [0.1 to 0.2](0.2.md) — [rules file](0.2.blood)
- [0.4 to 0.5](0.5.md), not released yet — no rules file, because a tool cannot add the bound

## Write a guide

- An entry comes in the same push as the change.
- A new file gets a link under "Guides" above.
- An id is `linq-<version>-<what>` with hyphens only, because it is also the link. It never changes.
- Inside a group of the same impact, silent changes come first. Silent: it compiles and then behaves differently.
- State a time only if you measured it, with the name of the app.
- `node scripts/api-snapshot.mjs` compares the signatures with `api/public.txt`, the API of the last release. It
  fails until each removed or changed name is in the guide, in backticks and with its namespace. The name of a
  type covers its methods. If the change breaks nobody, name it under "Changed without a break".
- The script does not see a changed result. Describe that yourself.

## Template

````markdown
# Upgrade linq from <old> to <new>

Needs Blood <version>. <n> breaks, <n> of them silent. Tested on <app and commit>.

| Entry | Affects you if you use | Impact | Silent | Fix |
|---|---|---|---|---|
| [<id>](#<id>) | <exact name> | high, medium or low | yes or no | automatic, partly or manual |

## Order of work

1. Commit your work. Run your tests and keep the result.
2. Save `<version>.blood` **outside** your app: inside it, `blood check` reads it as code and fails. Read it,
   then preview the changes. Do this before you update linq, because the old names must still exist:

   ```sh
   blood rewrite /tmp/<version>.blood --from <old>
   ```

3. Run it again with `--apply`.
4. Set the new tag in `package.blood` and run `blood pkg lock`. Then run `blood check`.
5. Search for each entry of the table. Fix each hit, also in wrappers and tests.
6. Do the "Verify" step of each silent change.
7. To go back: <command>.

## <id>

**Changed:** <one sentence with the exact name>

**Search:** `<rg pattern>`. It does not find <aliases, wrappers>.

**Before:** <sample and its result>

**After:** <sample and its result>

**Keep the old behavior:** <code, or "not possible">

**Verify:** <command or test, and what you see>

**Why:** <one sentence and a link>

**Decision:** <the four answers from STABILITY.md>

## Changed without a break

- `<name>`: <what changed, and why it breaks nobody>
````

## Rules file

`0.2.blood` lies next to the guide `0.2.md`. Tested with Blood 0.0.24 and linq 0.1.0 as a Git package.

```text
Migration {
    schema_version: 1
    to: "0.2.0"
    rules: [
        .Rename { from: "linq.old_name", to: "linq.new_name", origin: .Git }
        .Note { symbol: "linq.sql.desc", message: "linq-0-2-desc-nulls: see docs/upgrade/0.2.md", origin: .Git }
    ]
}
```
