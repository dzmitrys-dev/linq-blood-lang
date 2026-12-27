---
phase: 07-quality-gates-docs-publish-readiness
plan: 03
subsystem: "root workspace + examples member with four runnable E/L/Q/S examples, example assertion tests and lock disclosure"
tags: [blood-0.0.24, linq, examples, workspace, package-lock, quality-gates, tdd-not-applicable]

requires:
  - phase: 03-lazy-std-iter-core
    provides: "Form L lazy pipeline (linq.iter.from/where/select/take/aggregate)"
  - phase: 04-method-chain-query-dsl
    provides: "Form Q method-chain query DSL (linq.query.from_vec/where/select/to_vec)"
  - phase: 05-typed-sql-builder-core
    provides: "Form S typed SQL builder (insert/from/where/query_as)"
  - phase: 06-sql-writes-execution-transactions
    provides: "Form S execution helpers and SQLite Memory test integration"
provides:
  - "root workspace.blood with members [\".\", \"examples\"] and toolchain 0.0.24"
  - "examples workspace member with path linq dep + sql.sqlite Memory and four runnable E/L/Q/S example mains"
  - "examples/src/example_tests.blood with 3 assertion tests included by workspace blood test"
  - "package.lock refreshed to 9 verified dependencies with disclosed test_only removal on bsqlite/sql.sqlite"
affects: [07-05, 07-06, phase-7]

# Actuals (#2632) — chars/4 over the realized diff (5,406 diff chars / 4 = 1,351.5 -> 1,352).
actuals:
  tokens: 1352
  tasks: 2
  commits: 2
  plan_head_before: b2276fd7d4527628d7f30071db5a9eab5b8fba24
  plan_head_after: 6e08730d3f6f333e055fc9e8abdd4578a9c9a0b1

tech-stack:
  added: []
  patterns:
    - "Root workspace layout: workspace.blood declares members [\".\", \"examples\"] and owns toolchain 0.0.24; root package.blood keeps name/version/src/deps/test_deps/grants without toolchain"
    - "examples member package uses .Path { path: \"..\" } dep on linq with caps [.Clock] and sql.sqlite .Blood dep for SQLite Memory example, with no entry/toolchain/grants"
    - "Example mains use exact fails sets and std.sys.Stdio.write_out output; SQL example runs under provide { std.sys.Clock.Fixed, sql.sqlite.Memory } with typed linq.sql inserts/selects"
    - "Example tests in namespace examples.tests are discovered by workspace blood test"

key-files:
  created:
    - workspace.blood
    - examples/package.blood
    - examples/src/eager.blood
    - examples/src/lazy.blood
    - examples/src/query.blood
    - examples/src/sql.blood
    - examples/src/example_tests.blood
  modified:
    - package.blood
    - package.lock

key-decisions:
  - "Chosen D-03 layout is root workspace.blood members [\".\", \"examples\"] with toolchain 0.0.24 moved out of package.blood because probe on Blood 0.0.24 rejects nested standalone .Path with 'dependency 'linq' at '..' does not resolve to a workspace member; declare both packages in a workspace at their common ancestor'"
  - "examples/package.blood has no entry/toolchain/grants; root package.blood keeps deps/test_deps/grants unchanged; blood run examples.<form>.main works from repo root without entry"
  - "package.lock refresh is limited to removing test_only: true from bsqlite and sql.sqlite (9 verified dependencies; root runtime dep only pkg/sql; consumer fetch unchanged at 2 deps)"
  - "Example outputs verified by actual runs: eager sum: 6, lazy total: 60, query evens: 2, sql rows: 1; example tests assert 6, 60 + evens [0, 20, 40], query evens [20, 40]"
  - "No TDD RED/GREEN commit sequence applies: plan type=execute; both tasks are type auto without tdd=true (TDD_APPLICABLE only gates tdd=true/type=tdd tasks)"
  - "QUAL-03 is declared only by 07-03; requirements.ready-ids returns ready and marks it complete"

patterns-established:
  - "Workspace root manifest owns toolchain; member packages keep only Package fields (name/version/src/deps)"
  - "Runnable examples live in workspace member examples with exact fails rows and no grants in member manifest"
  - "Workspace blood test includes examples member tests (209 = 206 root + 3 example)"

requirements-completed: [QUAL-03]

coverage:
  - id: D1
    description: "Root workspace.blood + examples member manifest + toolchain relocation + refreshed package.lock (9 verified deps, disclosed test_only diff)"
    requirement: "QUAL-03"
    verification:
      - kind: other
        ref: "Task 1 verify: blood check && blood lint && blood pkg lock --offline -> ok: check; ok: 0 lint findings; pkg: 9 verified dependencies"
        status: pass
      - kind: other
        ref: "Task 1 verify: rg workspace/examples/package.blood manifest guards exit 0; ! rg -q toolchain package.blood && ! rg -q fn main src exit 0"
        status: pass
    human_judgment: false
  - id: D2
    description: "Four runnable examples E/L/Q/S outside the library package printing exact outputs"
    requirement: "QUAL-03"
    verification:
      - kind: integration
        ref: "blood run examples.eager.main | rg '^eager sum: 6$'; lazy '^lazy total: 60$'; query '^query evens: 2$'; sql '^sql rows: 1$' (all exit 0)"
        status: pass
    human_judgment: false
  - id: D3
    description: "examples/src/example_tests.blood with 3 example assertion tests included in workspace dev+release test gates"
    requirement: "QUAL-03"
    verification:
      - kind: unit
        ref: 'examples/src/example_tests.blood#example eager pipeline; example lazy pipeline; example query dsl (blood test -k "example " -> picked=3 passed=3 failed=0)'
        status: pass
      - kind: integration
        ref: "blood check && blood test && blood test --release && blood lint && blood pkg lock --offline -> 209 passed failed=0 dev+release; ok: 0 lint findings; pkg: 9 verified dependencies"
        status: pass
    human_judgment: false

duration: "3 min (184 s)"
completed: 2026-12-27
status: complete
---

# Phase 07 Plan 03: Workspace Examples Member and Four Runnable Examples Summary

**Root `workspace.blood` with an `examples` member hosting four runnable E/L/Q/S examples (`eager sum: 6`, `lazy total: 60`, `query evens: 2`, `sql rows: 1`), three example assertion tests in the workspace test suite, and a disclosed 2-line `test_only` lock diff**

## Performance

- **Duration:** 3 min (184 s)
- **Started:** 2026-12-27T02:18:22Z
- **Completed:** 2026-12-27T02:21:26Z
- **Tasks:** 2/2 completed
- **Files modified:** 9 (7 created, 2 modified)

## Accomplishments

- Task 1: chose the probe-verified D-03 layout and created `workspace.blood` (`Workspace { members: [".", "examples"], toolchain: "0.0.24" }`), removed only `toolchain: "0.0.24"` from root `package.blood` (name/version/src/deps/test_deps/grants unchanged), added `examples/package.blood` (path dep `linq` with `caps: [.Clock]` + `sql.sqlite` `.Blood` dep, no entry/toolchain/grants), and added four runnable examples: `examples/src/eager.blood`, `examples/src/lazy.blood`, `examples/src/query.blood`, `examples/src/sql.blood` (typed `@derive(sql.Table)` `ExUser`, `linq.sql.insert`/`from`/`where`/`query_as` under `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }`).
- Task 1 lock rebuild: `blood pkg lock` reported `pkg: 9 verified dependencies`; the `package.lock` diff is exactly the removal of `test_only: true` from the `bsqlite` and `sql.sqlite` entries (see Lock disclosure below).
- Task 1 observed gate/runs: `blood check` -> `ok: check`; `blood lint` -> `ok: 0 lint findings`; `blood pkg lock --offline` -> `pkg: 9 verified dependencies`; `blood run examples.eager.main` -> `eager sum: 6`; `blood run examples.lazy.main` -> `lazy total: 60`; `blood run examples.query.main` -> `query evens: 2`; `blood run examples.sql.main` -> `sql rows: 1`.
- Task 2: created `examples/src/example_tests.blood` (`namespace examples.tests`) with three unique tests — `example eager pipeline` (eager `sum` = 6), `example lazy pipeline` (lazy `aggregate` = 60 and `to_vec` = `[0, 20, 40]`, len 3), `example query dsl` (query `to_vec` = `[20, 40]`, len 2).
- Task 2 observed gates: `blood test -k "example "` -> `ok listed=0 picked=3 executed=3 passed=3 failed=0 skipped=0 refused=0`; `blood check` -> `ok: check`; `blood test` -> `ok listed=0 picked=209 executed=86 passed=209 failed=0 skipped=0 refused=0 cached=123`; `blood test --release` -> `ok listed=0 picked=209 executed=209 passed=209 failed=0 skipped=0 refused=0`; `blood lint` -> `ok: 0 lint findings`; `blood pkg lock --offline` -> `pkg: 9 verified dependencies`.

### Lock disclosure

`blood pkg lock` / `package.lock` diff in this plan is limited to two lines (no other keys changed; still 9 verified dependencies):

```diff
@@ -7,7 +7,6 @@ Lock {
       path: "pkg/bsqlite"
-      test_only: true
       caps: [.Clock, .Fs, .Stdio]
@@ -61,7 +60,6 @@ Lock {
       path: "pkg/sql/sqlite"
       deps: ["bsqlite", "sql"]
-      test_only: true
       caps: [.Clock, .Fs, .Stdio]
```

`bsqlite` and `sql.sqlite` lose `test_only: true` because the `examples` workspace member declares `sql.sqlite` as a member dep; the dependency set remains 9 verified dependencies, root runtime deps remain only `pkg/sql`, and consumer fetch remains 2 deps (`linq` + `sql`).

### Workspace layout rationale (probe fact)

Probe on Blood 0.0.24 showed a nested standalone `examples/package.blood` with `Dep { name: "linq", source: .Path { path: ".." }, caps: [.Clock] }` and no root workspace fails from `examples/` with: `dependency 'linq' at '..' does not resolve to a workspace member; declare both packages in a workspace at their common ancestor`. Therefore the root `workspace.blood` layout is used; `toolchain: "0.0.24"` must live in `workspace.blood` (not a member `package.blood`), and grants stay only in root `package.blood`.

## Task Commits

Each task was committed atomically:

1. **Task 1: Workspace root + `examples` member with four runnable examples (E/L/Q/S)** - `596d61f` (feat)
2. **Task 2: Example assertion tests + full workspace gate and lock disclosure** - `6e08730` (test)

**Plan metadata:** commit created after this file (`docs(07-03): complete workspace examples member and runnable examples plan`)

## Files Created/Modified

- `workspace.blood` - root `Workspace` with `members: [".", "examples"]` and `toolchain: "0.0.24"`
- `package.blood` - removed only `toolchain: "0.0.24"` (deps/test_deps/grants unchanged)
- `package.lock` - `test_only: true` removed from `bsqlite` and `sql.sqlite` (9 verified deps)
- `examples/package.blood` - `examples` member: path dep `linq` (`caps: [.Clock]`) + `sql.sqlite` `.Blood` dep, no entry/toolchain/grants
- `examples/src/eager.blood` - `examples.eager.main` eager pipeline printing `eager sum: 6`
- `examples/src/lazy.blood` - `examples.lazy.main` lazy pipeline printing `lazy total: 60`
- `examples/src/query.blood` - `examples.query.main` query DSL pipeline printing `query evens: 2`
- `examples/src/sql.blood` - `examples.sql.main` typed SQLite Memory insert/select printing `sql rows: 1`
- `examples/src/example_tests.blood` - 3 example assertion tests in `namespace examples.tests`

## Decisions Made

- Chosen D-03 layout: root `workspace.blood` with `members: [".", "examples"]` and `toolchain: "0.0.24"` moved out of `package.blood` (probe-verified requirement on Blood 0.0.24; standalone nested `.Path` rejected).
- `examples/package.blood` has no `entry`, `toolchain` or `grants`; root `package.blood` keeps `deps`/`test_deps`/`grants` intact; `blood run examples.<form>.main` works from repo root without `entry`.
- `package.lock` refresh accepted and disclosed: only `test_only: true` removed from `bsqlite`/`sql.sqlite`; still 9 verified deps; root runtime dep only `pkg/sql`; consumer fetch remains 2 deps.
- Example outputs observed, not assumed: `eager sum: 6`, `lazy total: 60`, `query evens: 2`, `sql rows: 1`; example tests assert `6`, `60` + `[0, 20, 40]`, `[20, 40]`.
- No TDD RED/GREEN commit sequence applies: plan `type: execute`; both tasks are `type="auto"` without `tdd="true"`.
- `QUAL-03` is declared only by 07-03; `requirements.ready-ids` returned it ready and marked it complete.

## Deviations from Plan

None - plan executed exactly as written.

## TDD Gate Compliance

- Plan frontmatter is `type: execute`; both tasks are `type="auto"` without `tdd="true"` (manifest, runnable examples and example assertion tests). No RED/GREEN/REFACTOR gate sequence applies. Commits: `596d61f` (`feat(07-03)`), `6e08730` (`test(07-03)`), plus the metadata commit after this file.

## Issues Encountered

- None — all verify commands and guards passed on the first run; the `examples` member compiles, lints and runs without warnings.

## Threat Flags

None — no new security-relevant surface beyond the plan's threat model. Implemented mitigations:
- T-07-11: workspace manifest guards passed (`workspace.blood` members/toolchain, no `grants` in `examples/package.blood`, root `sql` dep intact, no `toolchain` in root `package.blood`); `blood check`/`blood lint`/`blood pkg lock --offline` green.
- T-07-12: SQL example uses only typed `linq.sql.insert`/`from`/`where`/`query_as` with `sql.Col` handles and bound `sql.Val`; no `sql.frag`/`sql.unsafe_raw`; E/L/Q examples use documented public operators; `blood lint` 0 findings.
- T-07-13: outputs observed via `blood run examples.*.main` and example tests run via `blood test -k "example "`; recorded above.
- T-07-14: `blood pkg lock --offline` reports `pkg: 9 verified dependencies`; `package.lock` diff is exactly the two `test_only: true` removals; root `package.blood` deps unchanged; no `sql.sqlite`/`sql.pg` in root non-test `src/`.
- T-07-15: root `package.blood` has no `entry`; guard `! rg -q 'fn main' src` passes; example mains live only under `examples/src/`.
- T-07-SC: no package installs (`blood pkg add`) and no new external packages; only existing first-party `.Blood` deps reused; lock stays 9 verified deps.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Workspace layout is in place: `workspace.blood` + `examples` member; `blood check`, `blood test`/`--release` (209 passed failed=0, 206 root + 3 example), `blood lint` (0 findings) and `blood pkg lock --offline` (9 verified deps) are green on Blood 0.0.24.
- Four runnable examples live outside the library package and print exact outputs: `eager sum: 6`, `lazy total: 60`, `query evens: 2`, `sql rows: 1`; library package keeps no `main`/`entry`.
- Lock `test_only` diff disclosed above; consumer fetch remains 2 deps.
- Ready for 07-05 (benchmarks; `blood profile examples.eager.main --alloc` is available in the workspace) and 07-06 (release packaging and fresh-consumer smoke).

---
*Phase: 07-quality-gates-docs-publish-readiness*
*Completed: 2026-12-27*

---

## Self-Check: PASSED

- Created files exist on disk: `workspace.blood`, `examples/package.blood`, `examples/src/eager.blood`, `examples/src/lazy.blood`, `examples/src/query.blood`, `examples/src/sql.blood`, `examples/src/example_tests.blood`, `.planning/phases/07-quality-gates-docs-publish-readiness/07-03-SUMMARY.md`.
- Commits exist and are ancestors of HEAD: `596d61f`, `6e08730`.
- Frontmatter reconciliation: `plan_head_before` `b2276fd7d4527628d7f30071db5a9eab5b8fba24` -> `plan_head_after` `6e08730d3f6f333e055fc9e8abdd4578a9c9a0b1`, count 2 = `commits: 2`; `actuals.tasks: 2`; `actuals.tokens: 1352` (5,406 diff chars / 4 = 1,351.5, rounded).
- `gsd_run check evaluation-scope --plan "07-03" --commits-only --raw`: resolved `plan-subjects` with 2 `07-03` commits (`6e08730`, `596d61f`).
- Task 1 verify exit 0: `blood check && blood lint && blood pkg lock --offline` (`ok: check`, `ok: 0 lint findings`, `pkg: 9 verified dependencies`); four `blood run examples.*.main` outputs exact (`eager sum: 6`, `lazy total: 60`, `query evens: 2`, `sql rows: 1`); workspace/examples manifest rg guards exit 0; `! rg -q '^\s*toolchain:' package.blood && ! rg -q 'fn main' src` exit 0.
- Task 2 verify exit 0: `blood test -k "example "` (`picked=3 passed=3 failed=0`); test-title rg guards exit 0; `blood check && blood test && blood test --release && blood lint && blood pkg lock --offline` (`ok: check`; 209 passed `failed=0` in dev and release; `ok: 0 lint findings`; `pkg: 9 verified dependencies`); `test -f workspace.blood && test -f examples/src/example_tests.blood && ! rg -q 'fn main' src` exit 0.
- Plan verification: all six checklist items green; `package.lock` diff limited to `test_only` removal on `bsqlite`/`sql.sqlite`; existing 206 root tests remain green (209 total with 3 example tests).
- Coverage block classification complete (D1–D3 all `human_judgment: false` with passing automated verification).
