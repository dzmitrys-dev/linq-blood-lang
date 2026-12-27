# Stability

What can change in linq, how you hear about it, and how much time you get.

**Now: level 0.** The newest version is 0.4.1. linq and Blood are both before 1.0, and Blood gives
[no compatibility promise before its own 1.0](https://github.com/anomalyco/blood/blob/v0.0.24/README.md).

## Levels

| Level | Starts when | What you can rely on |
|---|---|---|
| 0 | now | A patch (0.y.**z**) breaks nothing. A minor (0.**y**) can break, without a warning before. Each break is in the changelog and in the [upgrade guide](docs/upgrade/README.md), with a rewrite rule or a written step. |
| 1 | we know from a public issue or repository that an app of someone else runs in production, or three public repositories of other people depend on linq | Also: a notice at least one minor release **and** 30 days before removal. At most three manual steps in a minor release. |
| 2 | version 1.0 | Everything below. |

A level never goes down. The maintainer checks the conditions before each release and changes the line at
the top of this file.

## At every level

- **Security.** A fix may break at once. It comes with an advisory and the shortest safe path.
- **Blood.** If a new Blood version breaks code, we follow it in a minor release and say so.
- **A bug.** A fix that gives other results, because the old ones contradicted the documentation, comes in a
  minor release and is in the upgrade guide. After 1.0 too.
- **A published version stays as it is.** GitHub locks its tag and files, and the maintainer signs the tag.
  This holds for releases after 0.4.1.
- **An accident.** If a release breaks something that it should not, the next patch restores it.

## After 1.0

linq follows [Semantic Versioning](https://semver.org/). A major release comes at most once in 12 months.

| What | Shortest time between the first notice and removal |
|---|---|
| Functions, types, methods | 2 minor releases **and** 6 months; removal only in a major |
| Experimental parts | no notice; a changelog entry |

A notice names the old form, the new form, the version and the date of removal, and the way to change it.
Blood has no `@deprecated` attribute, so the compiler prints nothing. The notice is in the
`///` comment, in the changelog, and in the rules file of the release: `blood rewrite` then lists each call.

## What is public

| Part | Kept | Not kept |
|---|---|---|
| Documented functions, types and methods | names, types and order of parameters, `needs`, `fails`, struct fields, enum variants, trait methods | names of parameters; anything undocumented, also if it is `pub` |
| Results | order, equal keys, `NULL`, empty input, errors, as in the [contract](docs/contract.md) | speed and number of allocations |
| SQL builder | which rows a query returns or changes | the exact SQL text |
| Types of `pkg/sql` in our signatures | nothing: they belong to Blood | |
| Blood and databases | the versions named in the release | older ones |

A part whose documentation starts with the word "Experimental" can change in any release. Today no part is
marked so. Within two minor releases it becomes stable, changes
or leaves. A stable part does not expose an experimental one.

## Support

One person maintains linq, with AI agents.

- Fixes go to the newest release. After 1.0, the previous major also gets security fixes for 6 months.
- There is no long-term support version and no promise about fix times.
- The goal is to answer a [security report](SECURITY.md) within 14 days.
- No commit and no answer for 90 days means: treat the project as unmaintained. If the
  maintainer ends it on purpose, the README will say so and the repository will be archived.

## When 1.0 comes

All of these, not a date (each has a linked proof in
[production-proof.md](docs/production-proof.md#when-10-comes-stabilitymd)):

- Blood is 1.0 or gives a written compatibility promise ([check](https://github.com/anomalyco/blood)).
- CI fails when a public signature changes without a line in the upgrade guide, and tests pin the documented
  behavior ([CI](.github/workflows/ci.yml), [API baseline](api/public.txt)).
- Two minor releases in a row, over at least 90 days, break nothing stable ([CHANGELOG](CHANGELOG.md)).
- The known SQL defects are fixed ([0.2 fixes](docs/upgrade/0.2.md)).
- The SQL builder is tested on a live PostgreSQL ([live suite](src/sql_live_pg_tests.blood)).
- Two projects of other people use linq, or one and Kardio ([proof table](docs/production-proof.md#when-10-comes-stabilitymd)).

## Is a break worth it?

A break needs four yes answers. They stand under "Decision" in the upgrade guide. A break that Blood forces
needs only the last two.

1. It fixes a security, correctness or data problem, or removes a frequent mistake or a confusing
   name.
2. An addition does not solve it.
3. A tool can change the code, or a person can do it in ten minutes.
4. It was tried on the example apps, and on public code that uses the part if a search finds any.

After 1.0, a major release has at most five breaks that need manual work.
