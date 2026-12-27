---
phase: 06-sql-writes-execution-transactions
plan: 03
subsystem: "linq Form S writes: typed UpdateQ<T> delegation wrapper over sql.Update with WHERE guard, patch interop, returning, to_query re-encoding and bind-limit gate"
tags: [blood-0.0.24, linq, sql-writes, linq-sql, UpdateQ, update, patch, FieldPatch, sql.Patch, returning, to_query, re-encoding, bind-limit, sqlite-memory, tdd]

requires:
  - phase: 05-typed-sql-builder-core
    provides: "namespace linq.sql typed SQL builder core (linq.sql.eq/gt/in_list predicates, ColumnRef/Operand, query_deferred_error/error_query hooks, golden SQL test patterns) and 159-test baseline"
  - phase: 06-sql-writes-execution-transactions
    provides: "06-01 InsertQ<T> deferred builder used to seed SQLite Memory fixtures and shared golden/returning test infrastructure"
provides:
  - "src/sql_update.blood (namespace linq.sql): UpdateQ<T> two-field deferred wrapper (Option<sql.Update> + Option<sql.Error>), update<T>(), typed set/set_null/set_default/set_if_some, patch set_patch/apply_patch, WHERE where/where_if/where_eq, allow_unbounded, returning_star, build/to_sql, to_query/to_query_for, exec/returning_one/returning_opt/returning_all"
  - "Delegation to pkg/sql sql.Update via functional destructuring (no partial move): sql.Update guards inherited (zero SET, no-WHERE/unbounded, duplicate columns, DEFAULT/RETURNING capability gates, blank predicate, auto-cache) with first-error-wins deferred state and added max_bind_params gate"
  - "Patch interop layer: set_patch<F: sql.PatchField> over sql.FieldPatch/std.FieldPatch and apply_patch<P: sql.Patch> via P.apply, preserving @derive(sql.Patch) field order, not_null Constraint, Default gate and sql.patch_one SQL parity"
  - "Neutral sql.Query re-encoding bridge rehole_qmark/rehole_dollar/update_rehole: to_query() preview tries .Sqlite then .Postgres without dialect gates; to_query_for(dialect) applies dialect gates and bind limit; raw sql.frag literal placeholder caveat documented"
  - "src/sql_update_tests.blood (namespace linq): UUser/UUserPatch fixtures and six tests (sql write update golden, sql write update guards and errors, sql write update sqlite returning, sql write update patch, sql write update sqlite patch, sql write update to_query and bind limit)"
  - "Golden .Sqlite/.Postgres UPDATE SQL with bound sql.Val params, deferred Usage/Constraint error matrix, 32,766/32,767 SQLite/PostgreSQL bind-limit boundary, and SQLite Memory update/patch/returning/exec roundtrips"
affects: [06-04, 06-05, 06-06, phase-6]

actuals:
  tokens: 10888
  tasks: 2
  commits: 4
  plan_head_before: 68bd03fa567b317bea7a53273ac0ed1d25d8c510
  plan_head_after: 81b0319851a326b7e2434a51afdb4b0476b498d0

tech-stack:
  added: []
  patterns:
    - "UpdateQ<T> move-chain delegation wrapper: private Option<sql.Update> + deferred first-error-wins err; mutators functional-destructure let UpdateQ { u, err } = move q, preserve untouched state on Err and rewrap; update<T>() turns sql.Update.new failure into deferred err with None state"
    - "sql.Update guard parity by delegation: zero SET, no-WHERE without allow_unbounded, duplicate columns, blank/errored where predicates, has_set_default and has_returning capability gates plus static-shape auto-cache stay owned by pkg/sql; where_eq delegates to linq.sql.eq for Option-aware IS NULL"
    - "Patch-layer API split: single-field set_patch<F: sql.PatchField> over sql.FieldPatch/std.FieldPatch and whole-struct apply_patch<P: sql.Patch> calling P.apply(patch, mut uu); nullary FieldPatch variants require typed locals"
    - "to_query/to_query_for re-encoding bridge: rehole_qmark/rehole_dollar split deterministic sql.Update.build output into lit chunks + push_val holes validating placeholder count/order (Usage on mismatch); to_query is structural-preview with raw sql.frag literal ?/$n caveat, to_query_for applies dialect gates and max_bind_params limit"
    - "Golden SQL + SQLite Memory test pairing: exact .Sqlite/.Postgres UPDATE SQL and Vec<sql.Val> params plus real in-memory SQLite update/patch/returning/exec/patch_one and deferred error checks"

key-files:
  created:
    - src/sql_update.blood
    - src/sql_update_tests.blood
  modified: []

key-decisions:
  - "UpdateQ<T> wraps sql.Update as Option<sql.Update> + Option<sql.Error>; mutators destructure let UpdateQ { u, err } = move q, preserve state on Err and keep the first deferred error; update<T>() defers sql.Update.new failure into err with None state (D-02, SQL-07)"
  - "Typed set converts via sql.ToVal.to_val and delegates to sql.Update.set; set_null/set_default/set_if_some delegate directly; where delegates to sql.Update.where_query, where_if(false, ok) drops while errored predicates survive, where_eq delegates to linq.sql.eq so Option.None renders IS NULL and never = NULL (D-02, SQL-07, T-06-11, T-06-12)"
  - "build delegates sql.Update.build and adds the dialect bind-parameter limit (params.len() > max_bind_params -> sql.Error.Usage: SQLite 32,766 / PostgreSQL 32,767); to_sql reuses build; exec/returning_* fail deferred err before Db and delegate to sql.Update.exec/returning_one/returning_opt/returning_all; UpdateQ has no with_prepare (pkg/sql Update auto-cache preserved) (D-02, SQL-07, SQL-11, SQL-14, T-06-15)"
  - "Patch interop delegates set_patch to sql.Update.set_patch (sql.FieldPatch/std.FieldPatch PatchField) and apply_patch to P.apply(patch, mut uu) for @derive(sql.Patch), preserving field-order SET, not_null Constraint, Default gate and sql.patch_one SQL parity (D-02, SQL-07, SQL-15, T-06-13)"
  - "to_query re-encodes deterministic sql.Update.build output with rehole_qmark/rehole_dollar (tries .Sqlite then .Postgres, applies structural guards only, documents raw sql.frag literal ?/$n caveat); to_query_for renders target dialect, rejects bind-limit overflow and returns errored Query preserving PrepareMode.Auto; build/exec/returning_* remain the execution path (D-02, D-08, SQL-07, SQL-14, T-06-14)"
  - "TDD RED evidence recorded semantically for both 06-03 tasks: Blood 0.0.24 output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1..5 and 06-01/06-02 precedent"
  - "Shared requirement IDs SQL-07, SQL-11, SQL-12, SQL-14, SQL-15 (also declared by sibling Phase 6 plans 06-04..06-06) stayed blocked by the ready-ids gate; none marked complete here"

patterns-established:
  - "Delegation wrapper around an imperative pkg/sql builder: private Option<sql.Update> + deferred error, functional destructuring let UpdateQ { u, err } = move q, try-wrapped mutator calls and state preservation on Err"
  - "Patch API split: set_patch over PatchField for single fields plus apply_patch over sql.Patch for @derive(sql.Patch) structs; nullary FieldPatch variants always assigned through typed locals"
  - "to_query re-encoding pattern: split deterministic pkg/sql rendered SQL into neutral QueryBuilder lit/push_val holes with placeholder count/order validation, paired with dialect-gated to_query_for and direct delegated execution"

requirements-completed: [SQL-07, SQL-11, SQL-12, SQL-14, SQL-15]

coverage:
  - id: D1
    description: "UpdateQ<T> typed assignments (set/set_null/set_default/set_if_some) and WHERE guards (where/where_if/where_eq, allow_unbounded) with returning_star, build/to_sql golden .Sqlite/.Postgres SQL and deferred Usage error matrix"
    requirement: "SQL-07"
    verification:
      - kind: unit
        ref: "src/sql_update_tests.blood#sql write update golden"
        status: pass
      - kind: unit
        ref: "src/sql_update_tests.blood#sql write update guards and errors"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 181 passed failed=0 both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "SQLite Memory execution of UpdateQ returning_one/returning_opt/exec and deferred no-WHERE/set_default Usage errors against the seeded wusers row"
    requirement: "SQL-11"
    verification:
      - kind: integration
        ref: "src/sql_update_tests.blood#sql write update sqlite returning"
        status: pass
    human_judgment: false
  - id: D3
    description: "Patch interop: set_patch over sql.FieldPatch/std.FieldPatch with not_null Constraint and Default gate, apply_patch over @derive(sql.Patch), and sql.patch_one SQLite interop"
    requirement: "SQL-15"
    verification:
      - kind: unit
        ref: "src/sql_update_tests.blood#sql write update patch"
        status: pass
      - kind: integration
        ref: "src/sql_update_tests.blood#sql write update sqlite patch"
        status: pass
    human_judgment: false
  - id: D4
    description: "to_query/to_query_for re-encoding parity and preview semantics for both dialects, structural guards, blank where rejection and 32,766/32,767 SQLite/PostgreSQL bind-limit boundary"
    requirement: "SQL-14"
    verification:
      - kind: unit
        ref: "src/sql_update_tests.blood#sql write update to_query and bind limit"
        status: pass
    human_judgment: false
  - id: D5
    description: "Full package gate stays green: blood check ok, 181 tests passed in dev and release, blood lint 0 findings, 9 verified dependencies, manifest/lock/lint-config/docs/AGENTS unchanged, no main/dbg/ffi/std.Unsafe or where_query/with_prepare aliases"
    requirement: "SQL-14"
    verification:
      - kind: other
        ref: "blood check; blood test (181 passed failed=0); blood test --release (181 passed failed=0); blood lint (ok: 0 lint findings); blood pkg lock --offline (pkg: 9 verified dependencies)"
        status: pass
    human_judgment: false

duration: "4 min (254 s)"
completed: 2026-12-27
status: complete
---

# Phase 06 Plan 03: Typed UpdateQ Builder, Patch Interop and to_query Re-encoding Summary

**Typed `linq.sql.update<T>()` / `UpdateQ<T>` delegating wrapper over `pkg/sql` `sql.Update`: set/null/default/if_some, `sql.Patch`/`FieldPatch` interop with `sql.patch_one` parity, mandatory WHERE guard, returning, a neutral `to_query`/`to_query_for` re-encoding bridge with bind-limit gate, golden `.Sqlite`/`.Postgres` SQL and SQLite Memory execution**

## Performance

- **Duration:** 4 min (254 s)
- **Started:** 2026-12-27T00:05:51Z
- **Completed:** 2026-12-27T00:10:05Z
- **Tasks:** 2/2 completed
- **Files modified:** 2 (2 created, 0 modified)

## Accomplishments

- Task 1: created `src/sql_update.blood` (`namespace linq.sql`) with the two-field `UpdateQ<T>` deferred wrapper (`priv u: Option<sql.Update>`, `priv err: Option<sql.Error>`), `update<T>()` turning `sql.Update.new` failure into deferred `err` with `None` state, private `update_note_err`/`update_set_val`/`update_append_where`, and move-chain `set`, `set_null`, `set_default`, `set_if_some`, `where`, `where_if`, `where_eq`, `allow_unbounded`, `returning_star`; all mutators functional-destructure `let UpdateQ { u, err } = move q` (no partial move), preserve `sql.Update` state on `Err`, and keep the first deferred error. Added read-borrow `build` (delegates `sql.Update.build` plus `params.len() > max_bind_params` `sql.Error.Usage` gate), `to_sql`, and execution `exec`/`returning_one`/`returning_opt`/`returning_all` delegating to `sql.Update` (`q.err` checked before any `Db` call). Created `src/sql_update_tests.blood` with `UUser` fixture and `sql write update golden` (golden `.Sqlite`/`.Postgres` SQL and params for set/null/multi-where/if_some/default/unbounded/returning_star/MySQL gate/where_if), `sql write update guards and errors` (duplicate SET, zero SET, blank and empty predicate all `sql.Error.Usage`) and `sql write update sqlite returning` (SQLite Memory `returning_one`/`returning_opt`/`exec`, deferred unbounded and `set_default` Usage) (D-02, SQL-07, SQL-11, SQL-12, SQL-14; T-06-11, T-06-12, T-06-15).
- Task 2: extended `src/sql_update.blood` with `set_patch<T, U: sql.ToVal, F: sql.PatchField>` delegating `sql.Update.set_patch` (`.Unchanged` skip, `.Clear`/NULL, `not_null` `sql.Error.Constraint`, `.Default` SQLite gate, `.Set` bind) and `apply_patch<T, P: sql.Patch>` delegating `P.apply(patch, mut uu)` for `@derive(sql.Patch)`; added private `rehole_qmark`/`rehole_dollar`/`update_rehole` re-encoding helpers that split deterministic `sql.Update.build` output into neutral `sql.Query` `lit` chunks plus `push_val` holes with placeholder count/order validation (`sql.Error.Usage` on mismatch), plus `to_query()` (tries `.Sqlite` then `.Postgres`, structural guards/preview, documented raw `sql.frag` literal `?`/`$n` caveat and no `with_prepare`) and `to_query_for(dialect)` (dialect render, capability gates and `max_bind_params` limit returning errored Query preserving `PrepareMode.Auto`). Added `UUserPatch` fixture and tests `sql write update patch`, `sql write update sqlite patch` (`apply_patch` returning_one and `sql.patch_one` interop) and `sql write update to_query and bind limit` (both-dialect parity, `set_default` fallback preview, unbounded/blank guards, 32,766/32,767 boundary) (D-02, D-08, SQL-07, SQL-14, SQL-15; T-06-13, T-06-14).
- Full plan gate green: `blood check` → `ok: check`; `blood test` → `181 passed failed=0` (175 after 06-02 + 6 update tests); `blood test --release` → `181 passed failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; Task 1/Task 2/plan grep anchors exit 0; `package.blood`/`package.lock`/`blood-lint.json`/`AGENTS.md`/`docs/` unchanged; no `fn main`/`dbg`/`ffi`/`std.Unsafe`/`sql.unsafe_raw` in the new files; no `where_query` alias and no `UpdateQ.with_prepare`.

## Task Commits

Each task was committed atomically (TDD RED → GREEN):

1. **Task 1 RED: Add failing update golden, guard and sqlite returning tests** - `a831b08` (test)
2. **Task 1 GREEN: Implement typed UpdateQ core over sql.Update with WHERE guards and returning** - `f5509fe` (feat)
3. **Task 2 RED: Add failing update patch, sqlite patch and to_query tests** - `727344e` (test)
4. **Task 2 GREEN: Implement UpdateQ patch interop and to_query re-encoding bridge** - `81b0319` (feat)

**Plan metadata:** commit created after this file (`docs(06-03): complete typed update builder and patch interop plan`)

_Note: Both tasks are TDD (`tdd="true"`); each has a separate RED and GREEN commit and no REFACTOR commit was needed._

## TDD Gate Compliance

- Task 1 (`type="auto" tdd="true"`, behavior-adding): RED commit `a831b08` (`test(06-03): add failing update golden, guard and sqlite returning tests`) precedes GREEN commit `f5509fe` (`feat(06-03): implement typed UpdateQ core over sql.Update with WHERE guards and returning`).
  - **RED:** created `src/sql_update_tests.blood` with `UUser` and three update tests; `blood test` exited 2 with `refused=1` — `[load] rejected unbound_name: linq.sql.update is not bound` at `src/sql_update_tests.blood:14:14`, `:157:17`, `:206:26` (`listed=0 picked=0 executed=0 passed=0 failed=0 skipped=0 refused=1`). Semantic assessment: intentional RED, the new test file is refused solely because `namespace linq.sql` has no `update<T>()` entry yet; no unrelated failures.
  - **GREEN:** created `src/sql_update.blood` with `UpdateQ<T>`, `update`, set/set_null/set_default/set_if_some, where/where_if/where_eq, allow_unbounded, returning_star, build/to_sql, exec/returning_*; `blood check` ok, `blood test` 178 passed failed=0, `blood test --release` 178 passed failed=0, `blood lint` 0 findings; Task 1 grep anchor exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/06-03/task1-red.json` (`gsd_run check tdd-red-evidence` → `INVALID_RED (invalid_record)` — Blood 0.0.24 output format unsupported, `semanticAssessment` recorded, matching Phase 1..5 and 06-01/06-02 precedent).
- Task 2 (`type="auto" tdd="true"`, behavior-adding): RED commit `727344e` (`test(06-03): add failing update patch, sqlite patch and to_query tests`) precedes GREEN commit `81b0319` (`feat(06-03): implement UpdateQ patch interop and to_query re-encoding bridge`).
  - **RED:** appended `UUserPatch` fixture and `sql write update patch`, `sql write update sqlite patch`, `sql write update to_query and bind limit`; `blood test` exited 2 with `refused=3` — `set_patch` at `:265:14`, `apply_patch` at `:357:30`, `to_query` at `:393:24` (`listed=0 picked=181 executed=59 passed=178 failed=0 skipped=0 refused=3`). Semantic assessment: intentional RED, all three new tests are refused solely because `UpdateQ` has no patch/to_query methods yet; the 178 existing tests still pass.
  - **GREEN:** added `set_patch`, `apply_patch`, `rehole_qmark`/`rehole_dollar`/`update_rehole`, `to_query`/`to_query_for`; `blood check` ok, `blood test` 181 passed failed=0, `blood test --release` 181 passed failed=0, `blood lint` 0 findings; Task 2 grep anchor exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/06-03/task2-red.json` (`INVALID_RED (invalid_record)`, `semanticAssessment` recorded).
- No REFACTOR commit needed for either task. Gate regex check: `test(06-03)` commits `a831b08`, `727344e` precede `feat(06-03)` commits `f5509fe`, `81b0319`; no `refactor(06-03)` commit exists because no cleanup change was needed.

## Files Created/Modified

- `src/sql_update.blood` - new `namespace linq.sql` UPDATE module: `UpdateQ<T>` two-field deferred state, `update<T>()`, private `update_note_err`/`update_set_val`/`update_append_where`/`rehole_qmark`/`rehole_dollar`/`update_rehole`, move-chain `set`/`set_null`/`set_default`/`set_if_some`/`set_patch`/`apply_patch`/`where`/`where_if`/`where_eq`/`allow_unbounded`/`returning_star`, read-borrow `build`/`to_sql`/`to_query`/`to_query_for`, and execution `exec`/`returning_one`/`returning_opt`/`returning_all`, all with `///` docs naming C# analogues and limitations
- `src/sql_update_tests.blood` - new `namespace linq` test file: `UUser` `@derive(sql.Table, Eq, Show)` fixture (table `wusers`), `UUserPatch` `@derive(sql.Patch, Eq, Show)` fixture (`std.FieldPatch<str>`/`sql.FieldPatch<Option<str>>`/`sql.FieldPatch<i64>`) and six tests covering golden both-dialect SQL/params, guards and deferred Usage matrix, SQLite Memory update returning, patch golden/Constraint/Default gates, SQLite Memory `apply_patch`/`sql.patch_one` interop and `to_query`/`to_query_for` parity/preview/bind-limit boundaries

## Decisions Made

- `UpdateQ<T>` wraps `sql.Update` as `Option<sql.Update>` + `Option<sql.Error>`; mutators destructure `let UpdateQ { u, err } = move q`, preserve untouched state on `Err` and keep the first deferred error; `update<T>()` defers `sql.Update.new` failure into `err` with `None` state (D-02, SQL-07).
- Typed `set` converts via `sql.ToVal.to_val` and delegates to `sql.Update.set`; `set_null`/`set_default`/`set_if_some` delegate directly; `where` delegates to `sql.Update.where_query`, `where_if(false, ok)` drops while errored predicates survive, `where_eq` delegates to `linq.sql.eq` so `Option.None` renders `IS NULL` and never `= NULL` (D-02, SQL-07, T-06-11, T-06-12).
- `build` delegates `sql.Update.build` and adds the dialect bind-parameter limit (`params.len() > max_bind_params` -> `sql.Error.Usage`: SQLite 32,766 / PostgreSQL 32,767); `to_sql` reuses `build`; `exec`/`returning_*` fail deferred `err` before `Db` and delegate to `sql.Update`; `UpdateQ` has no `with_prepare` (pkg/sql `Update` auto-cache preserved) (D-02, SQL-07, SQL-11, SQL-14, T-06-15).
- Patch interop delegates `set_patch` to `sql.Update.set_patch` (`sql.FieldPatch`/`std.FieldPatch` `PatchField`) and `apply_patch` to `P.apply(patch, mut uu)` for `@derive(sql.Patch)`, preserving field-order SET, `not_null` `Constraint`, `Default` gate and `sql.patch_one` SQL parity (D-02, SQL-07, SQL-15, T-06-13).
- `to_query` re-encodes deterministic `sql.Update.build` output with `rehole_qmark`/`rehole_dollar` (tries `.Sqlite` then `.Postgres`, applies structural guards only, documents raw `sql.frag` literal `?`/`$n` caveat); `to_query_for` renders the target dialect, rejects bind-limit overflow and returns an errored `Query` preserving `PrepareMode.Auto`; `build`/`exec`/`returning_*` remain the execution path (D-02, D-08, SQL-07, SQL-14, T-06-14).
- TDD RED evidence recorded semantically for both 06-03 tasks: Blood 0.0.24 test output format is unsupported by `gsd_run check tdd-red-evidence` (`INVALID_RED invalid_record`), matching Phase 1..5 and 06-01/06-02 precedent.
- Shared requirement IDs `SQL-07`, `SQL-11`, `SQL-12`, `SQL-14`, `SQL-15` (also declared by sibling Phase 6 plans `06-04..06-06`) stayed blocked by the ready-ids gate; none marked complete here.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- **TDD RED classifier format gap (same as Phase 1/02/03/04/05 and 06-01/06-02):** `gsd_run check tdd-red-evidence` supports TAP/JUnit/swift-testing/unittest/go-test only; Blood 0.0.24 `blood test` output is detected as `format: unknown`, yielding `INVALID_RED (invalid_record)`. RED was validated semantically for both tasks: Task 1 exited 2 with `refused=1` naming unbound `linq.sql.update`; Task 2 exited 2 with `refused=3` naming missing `set_patch`/`apply_patch`/`to_query`. Evidence records with `semanticAssessment` are at `.gsd/tdd-evidence/06-03/task{1,2}-red.json` (ignored evidence directory).
- **Shared requirements SQL-07, SQL-11, SQL-12, SQL-14, SQL-15 stayed blocked by ready-ids gate:** all five are also declared by sibling Phase 6 plans (`06-04..06-06` without SUMMARY yet), so `requirements.ready-ids` is expected to keep them blocked; `REQUIREMENTS.md` is not marked complete here, matching the Phase 2/3/4/5 and 06-01/06-02 shared-ID precedent.
- **Sequential execution on main:** the repo uses `branching_strategy: none`; per the orchestrator's sequential-mode dispatch on the main working tree, all four task commits were made directly on `main` (consistent with plans 01-01 through 06-02).

## Threat Flags

None — no new security-relevant surface beyond the plan's threat model. Plan mitigations implemented: T-06-11 every `set`/`set_if_some`/`set_patch`/`apply_patch` value binds through `sql.ToVal.to_val`/`sql.Update.set`/`push_val` and `where_eq` uses Option-aware `linq.sql.eq` (golden tests assert exact bound `sql.Val` lists); T-06-12 `UpdateQ` relies on `sql.Update`'s unbounded guard (no WHERE -> `sql.Error.Usage`) and `where_if(false, ok)` leaves the builder requiring a WHERE while errored predicates survive; T-06-13 `set_patch`/`apply_patch` preserve `not_null` `sql.Error.Constraint` and `has_set_default` gating; T-06-14 `rehole_qmark`/`rehole_dollar` validate placeholder count/order (`Usage` on mismatch), `to_query` is documented preview-only with the raw-fragment caveat and `exec`/`returning_*` delegate directly to `sql.Update`; T-06-15 `build`/`to_query_for` reject `params.len() > max_bind_params` with tests at 32,766/32,767; T-06-SC `package.blood`, `package.lock` and `blood-lint.json` unchanged (`9 verified dependencies`), no new deps.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Plan 06-03 is complete on Blood 0.0.24: `linq.sql.update<T>()`/`UpdateQ<T>` builds typed UPDATE statements delegating `pkg/sql` `sql.Update` with deferred `Usage`/`Constraint` guards, patch interop (`sql.FieldPatch`/`std.FieldPatch`/`@derive(sql.Patch)`) matching `sql.patch_one`, a neutral `to_query`/`to_query_for` re-encoding bridge with bind-limit gate, golden `.Sqlite`/`.Postgres` SQL and SQLite Memory execution.
- 181 tests pass in dev and release, `blood lint` reports 0 findings, `blood pkg lock --offline` reports 9 verified dependencies. Ready for `06-04` (`SelectQ` execution helpers) and sibling Phase 6 plans; shared requirements `SQL-07`, `SQL-11`, `SQL-12`, `SQL-14`, `SQL-15` remain blocked until all declaring siblings produce summaries. No blockers.

---

## Self-Check: PASSED

- Created files exist: `src/sql_update.blood`, `src/sql_update_tests.blood`.
- Commits exist and are ancestors of HEAD: `a831b08`, `f5509fe`, `727344e`, `81b0319`.
- Frontmatter reconciliation: `plan_head_before` `68bd03fa567b317bea7a53273ac0ed1d25d8c510` → `plan_head_after` `81b0319851a326b7e2434a51afdb4b0476b498d0` count 4 = `commits: 4` (`actuals.tasks: 2`, `actuals.tokens: 10888` = 43550 diff chars / 4).
- Plan verification commands pass: `blood check` → `ok: check`; `blood test` → `181 passed failed=0`; `blood test --release` → `181 passed failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; plan anchor greps exit 0; `package.blood`/`package.lock`/`blood-lint.json`/`AGENTS.md`/`docs/` unchanged; no `fn main`/`dbg`/`ffi`/`std.Unsafe`/`sql.unsafe_raw` in the new files; no `where_query` alias and no `UpdateQ.with_prepare`.
- TDD gate: `test(06-03)` commits `a831b08`, `727344e` precede `feat(06-03)` commits `f5509fe`, `81b0319`; no `refactor(06-03)` needed.
- Coverage block classification complete (D1–D5 all `human_judgment: false` with passing automated verification).

---
*Phase: 06-sql-writes-execution-transactions*
*Completed: 2026-12-27*
