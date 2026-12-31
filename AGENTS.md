# linq agent notes

linq is a query library for Blood 0.0.29. Code is in `src/`, the exact rules in `docs/contract.md`, names
and their C# counterparts in `docs/operators.md`. How to use the library: `skills/linq/SKILL.md`.

## Keep docs in step

A user-visible change is done when every text about it is true again, in the same push.

1. Make the code work. Then read `.agents/skills/present-feature/SKILL.md` and follow it.
2. Before the push, run `node scripts/check-presentation.mjs origin/main`.
3. If nothing changes for users, write `Docs-Impact: none - <reason>` in the commit body.

| Change | Update |
|---|---|
| Public function, type or behavior | its `///` comment, `docs/operators.md`, `docs/contract.md` or `docs/sql-builder.md`, the guide page in `site/src/content/docs/docs/`, `skills/linq/SKILL.md` |
| Defect found or fixed | the test `known defects of ...` in `site/demo/src/sample_tests.blood`, `site/src/data/status.ts`, `README.md`, `skills/linq/SKILL.md` |
| Generated SQL or sample package changes | `npm run record` in `site/` |
| New version | tag in `README.md`, `site/src/pages/index.astro`, the quickstart, `package.blood`, `blood-resource.json`; version in `STABILITY.md`, `SECURITY.md`, `skills/linq/SKILL.md`, `site/src/pages/llms.txt.ts`; `api/public.txt` |
| Blood upgrade, tested platform | each hit of `git grep -F <old version>` read one by one (history keeps its number), also `toolchain` in `workspace.blood` and `VERSION` in `.github/actions/setup-blood/action.yml`; all `package.lock` files |
| Any of these | `CHANGELOG.md` |

- Do not describe planned behavior as working. Write "planned" and the version.
- Do not make a claim without proof: a command you ran, a test or a recording.
- Do not edit generated files: `site/src/recorded/`, `site/src/content/docs/docs/reference/`, `llms.txt`.
- Red on the site means one thing: a value that travels apart from the SQL text.

## Breaking changes and releases

- Before you change or remove anything public, and before a release, follow
  `.agents/skills/release-and-break/SKILL.md`. `STABILITY.md` says what is public and what is allowed now.
- A break needs an entry in `docs/upgrade/` and a `**Breaking:**` line in `CHANGELOG.md` in the same push.
- Code that compiles and then behaves differently is a break. Mark it as silent.
- Never move or delete a published tag. The owner approves each version, tag and release.
- `node scripts/api-snapshot.mjs` compares public signatures with the last release. The release commit runs it
  with `--release`. A renamed function gets a rule in `docs/upgrade/<version>.blood`.

## Verify

The commands are under `verify` in `presentation.json`. All must pass before a push, with a plain `blood` as in a fresh
clone: `BLOOD_TOOLCHAIN` hides a wrong `toolchain` in `workspace.blood`. After the push, read the CI result.

<!-- GSD:project-start source:PROJECT.md -->

## Project

**linq**

LINQ-style query library for the Blood programming language, packaged as `linq` (namespace `linq`, MIT) for the Blood community. It brings four API forms to Blood: an eager/fluent pipeline over in-memory collections, lazy adapters over `std.Iter`, a method-chain query DSL, and a typed SQL query builder over `pkg/sql` (`sqlite` + `pg`). The operator set ports System.Linq with idiomatic Blood `snake_case` names and documented C# mappings.

**Core Value:** Give Blood developers one idiomatic, typed LINQ interface for data — from in-memory collections to SQL — so `linq` becomes the standard query library of the Blood ecosystem.

### Constraints

- **Tech stack**: Blood 0.0.29 (текущий установленный toolchain), без форка/патча компилятора и языка.
- **Package**: `package.blood` с именем `linq`, namespace `linq`; лицензия MIT.
- **Naming**: Blood `snake_case` для операций (`where`, `select`, `order_by`, `group_by`, `aggregate`, …); соответствие C# System.Linq именам — в документации.
- **SQL**: только `pkg/sql` (`sql.sqlite`, `sql.pg`); типизированный builder, без трансляции лямбд. `sql.pg` — поддерживаемый backend (исполнение через `sql.Db`) и test-only зависимость (golden SQL для PostgreSQL + live PG интеграция, когда сервер/CI доступен); runtime-зависимость пакета — только `pkg/sql`.
- **Audience**: публичный пакет для Blood-сообщества (HOL / awesome-blood); ориентир на текущую версию Blood с отслеживанием обновлений pre-alpha.
- **Quality**: `blood test` и `blood lint` без ошибок; для v1 обязательны документация, примеры и бенчмарки.

<!-- GSD:project-end -->

<!-- GSD:stack-start source:research/STACK.md -->

## Technology Stack

Blood 0.0.29 with `pkg/sql` as the only runtime dependency. Versions, standard library APIs, tools and
what not to use: `.planning/research/STACK.md`.
<!-- GSD:stack-end -->

<!-- GSD:conventions-start source:CONVENTIONS.md -->

## Conventions

Conventions not yet established. Will populate as patterns emerge during development.
<!-- GSD:conventions-end -->

<!-- GSD:architecture-start source:ARCHITECTURE.md -->

## Architecture

Architecture not yet mapped. Follow existing patterns found in the codebase.
<!-- GSD:architecture-end -->

<!-- GSD:skills-start source:skills/ -->

## Project Skills

`present-feature` (`.agents/skills/`, copied to `.claude/skills/`): public texts after a user-visible change.
<!-- GSD:skills-end -->

<!-- GSD:workflow-start source:GSD defaults -->

## GSD Workflow Enforcement

Before using Edit, Write, or other file-changing tools, start work through a GSD command so planning artifacts and execution context stay in sync.

Use these entry points:
- `/gsd-fast` for a trivial task inline, with no subagents and no PLAN.md
- `/gsd-quick` for small fixes, doc updates, and ad-hoc tasks
- `/gsd-debug` for investigation and bug fixing
- `/gsd-execute-phase` for planned phase work

Do not make direct repo edits outside a GSD workflow unless the user explicitly asks to bypass it.
<!-- GSD:workflow-end -->

<!-- GSD:profile-start -->

## Developer Profile

> Profile not yet configured. Run `/gsd-profile-user` to generate your developer profile.
> This section is managed by `generate-claude-profile` -- do not edit manually.
<!-- GSD:profile-end -->
