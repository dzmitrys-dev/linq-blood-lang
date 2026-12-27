---
phase: 07-quality-gates-docs-publish-readiness
plan: 04
subsystem: "eager↔lazy↔DSL parity and pkg/verify property-law test suites"
tags: [blood-0.0.24, linq, parity-tests, property-tests, pkg-verify, quality-gates, tdd-not-applicable]

requires:
  - phase: 03-lazy-std-iter-core
    provides: "Form L lazy pipeline (linq.iter.from_vec/where/select/filter_map/terminals)"
  - phase: 04-method-chain-query-dsl
    provides: "Form Q method-chain query DSL (linq.query.from_vec, clauses and terminals)"
  - phase: 06-sql-writes-execution-transactions
    provides: "All four API forms complete with 206 root tests green"
provides:
  - "src/parity_tests.blood: five fixed-input E↔L↔Q parity and cross-form edge tests (terminals/errors, combining/partitioning, empty/one/ties/NaN/overflow/ordering)"
  - "src/property_tests.blood: six seeded pkg/verify property-law tests (seed 7, trials 32) for differential equality and algebraic conservation laws"
  - "Full quality gates green with 11 new tests: 220 tests dev/release failed=0, lint 0, check ok, lock 9 verified deps"
affects: [07-05, 07-06, phase-7]

# Actuals (#2632) — chars/4 over the realized diff (79,942 diff chars / 4 = 19,985.5 -> 19,986).
actuals:
  tokens: 19986
  tasks: 2
  commits: 2
  plan_head_before: 74bfda71b39d5e2a9137fd5a0a3cf5289c1f9405
  plan_head_after: 493b26f939e6d2eccc4912461a1d2792d595515d

tech-stack:
  added: []
  patterns:
    - "Parity tests compare Form E (linq.from_vec), Form L (linq.iter.from_vec) and Form Q (linq.query.from_vec) on identical fixed inputs and assert exact concrete values, stable order and error variants"
    - "Per-form rejection tests use `try expr` -> Result and match `.Err(e)` against std.NotFound / Error.DuplicateKey / std.Overflow explicitly"
    - "NaN parity is asserted by positions and std.f64.is_nan, never by NaN equality; lazy lacks order_by_descending/then_by and descending parity is checked E↔Q"
    - "Seeded pkg/verify properties call verify.property(seed: 7, trials: 32) with t.vec(24u64) and t.uint_span(0u64, 100u64), returning bool over deterministic u64-only inputs"
    - "Fallible property checks use `?? 0u64` for sum and helper fns taking `move xs: Vec<u64>` with `try first()` -> Result<u64, std.NotFound>.is_err()"

key-files:
  created:
    - src/parity_tests.blood
    - src/property_tests.blood
  modified: []

key-decisions:
  - "Task 1 created five exact-title parity tests covering where/select/filter_map chains, all shared E/L terminals and errors, combining/partitioning (_with policy via ParModKey implementing linq.MapFn<u64,u64>), and edge cases empty/one/many/ties/NaN/overflow/ordering; every assertion compares concrete values/errors or stable order, never tautologies (D-05, QUAL-04, T-07-16)"
  - "NaN descending ordering is verified eager↔query because Form L intentionally exposes ascending order_by only (docs/contract.md, plan interfaces); lazy ascending NaN-last parity is checked E↔L↔Q and then_by parity E↔Q with a lazy tuple-key equivalent (D-05)"
  - "Task 2 created six exact-title pkg/verify tests using verify.property(seed: 7, trials: 32), t.vec(24u64) { mut t => t.uint_span(0u64, 100u64) }, deterministic u64-only laws: lazy parity, take/skip partition, reverse/order_by stability and permutation, count/select conservation, distinct/group_by conservation, query DSL triple parity including first-on-empty error"
  - "Property helper fns prop_first_eager_err/prop_first_query_err take `move xs: Vec<u64>` and return `try ...first()` Result<u64, std.NotFound>.is_err(); this satisfies Blood 0.0.24 ownership checks inside bool property closures without production changes"
  - "Only two new test files were written: production src, existing tests, package.blood/package.lock, blood-lint.json and docs are unchanged; verify stays in test_deps and lock remains 9 verified dependencies (D-05, T-07-17, T-07-19, T-07-SC)"
  - "No TDD RED commit sequence applies: plan type=execute; tasks are test-only against the already implemented Form E/L/Q API and the plan action explicitly waives RED for test-only tasks; semantic TDD evidence is recorded below (D-05)"
  - "QUAL-04 is declared only by 07-04; requirements.ready-ids returns it ready and marks it complete"

patterns-established:
  - "Cross-form parity assertion style: fixed input -> explicit expected value -> eager == lazy == query equality"
  - "Property-law style: seeded verify.property with bounded generators and boolean accumulation via mutable `ok` flag"
  - "NaN ordering assertions use index positions plus std.f64.is_nan; error assertions match concrete error variants"

requirements-completed: [QUAL-04]

coverage:
  - id: D1
    description: "src/parity_tests.blood: five eager↔lazy↔DSL parity and cross-form edge tests with exact concrete assertions and error-variant checks"
    requirement: "QUAL-04"
    verification:
      - kind: unit
        ref: 'src/parity_tests.blood#eager lazy parity where select filter_map; eager lazy parity terminals; eager lazy parity combining and partitioning; eager lazy parity edges empty one ties nan overflow; eager lazy parity query dsl triple (blood test -k "eager lazy parity" -> picked=5 passed=5 failed=0)'
        status: pass
      - kind: other
        ref: "rg parity title/API anchors exit 0; blood check ok: check"
        status: pass
    human_judgment: false
  - id: D2
    description: "src/property_tests.blood: six seeded pkg/verify property-law tests (seed 7, trials 32) proving differential equality E/L/Q and algebraic conservation laws"
    requirement: "QUAL-04"
    verification:
      - kind: unit
        ref: 'src/property_tests.blood#property laws lazy parity; property laws take skip partition; property laws reverse and order_by; property laws count and select conservation; property laws distinct group_by conservation; property laws query dsl triple parity (blood test -k "property laws" -> picked=6 passed=6 failed=0)'
        status: pass
      - kind: other
        ref: "rg verify.property/t.vec/t.uint_span/title anchors exit 0; blood check ok: check"
        status: pass
    human_judgment: false
  - id: D3
    description: "Full quality gate remains green with 11 new tests and no production/manifest/docs changes (dev+release failed=0, lint 0, check ok, 9 verified deps)"
    requirement: "QUAL-04"
    verification:
      - kind: integration
        ref: "blood check && blood test && blood test --release && blood lint && blood pkg lock --offline -> ok: check; 220 passed failed=0 dev and release; ok: 0 lint findings; pkg: 9 verified dependencies"
        status: pass
      - kind: other
        ref: "git diff --name-status 74bfda71..493b26f -> A src/parity_tests.blood, A src/property_tests.blood only"
        status: pass
    human_judgment: false

duration: "8 min"
completed: 2026-12-27
status: complete
---

# Phase 07 Plan 04: Eager↔Lazy↔DSL Parity and `pkg/verify` Property Law Tests Summary

**Five fixed-input eager↔lazy↔DSL parity/edge tests and six seeded `verify.property` law tests (11 new tests) proving Form E/L/Q agreement and algebraic laws with zero production changes**

## Performance

- **Duration:** 8 min
- **Started:** 2026-12-27T02:25:00Z
- **Completed:** 2026-12-27T02:33:00Z
- **Tasks:** 2/2 completed
- **Files modified:** 2 (2 created, 0 modified)

## Accomplishments

- Task 1: created `src/parity_tests.blood` (`namespace linq`) with exactly five parity tests:
  - `eager lazy parity where select filter_map` — fixed input `[5, 1, 4, 1, 5, 9, 2, 6, 5, 3, 5]`: `where`, `select`, `filter_map`, and a `where -> select -> filter_map` composite chain compared across `linq.from_vec` (Form E) and `linq.iter.from_vec` (Form L), including empty inputs; every result asserted against an explicit expected vector plus E==L.
  - `eager lazy parity terminals` — `to_vec`, `count`, `count_where`, `aggregate`, `any`, `any_where`, `all_where`, `find`, `find_map`, `position`, `min`, `max`, `min_by`, `max_by`, `sum`, `average`, `first*`, `last*`, `element_at*`, `to_map`, `to_set`, `collect_result`/`ok_values`/`err_values` on the fixed input, one-element and empty inputs; errors matched concretely (`std.NotFound`, `Error.DuplicateKey`), duplicate `to_map` checked for both forms, `ok_values`/`err_values` compared to eager `filter_map(r.ok()/r.err())`.
  - `eager lazy parity combining and partitioning` — `take`/`skip` (`0`/`std.u64.MAX`/empty), `take_while`/`skip_while`, `chunk` (`0`, trailing partial, size > len, empty), `zip` (different lengths/min, empty sides), `chain` vs `concat` (+empty sides), `index`, `reverse`, stable `order_by` ties, `distinct`, `distinct_by`, `group_by` (first-appearance key order, bucket sizes/content, empty), `select_many`, and `_with` policies (`order_by_with`/`distinct_by_with`/`group_by_with` via `ParModKey` implementing `linq.MapFn<u64, u64>`) compared with eager `order_by`/`distinct_by`/`group_by`.
  - `eager lazy parity edges empty one ties nan overflow` — empty/one/many matrix for `to_vec/count/sum/min/max/first_opt/last_opt/any/all_where`; stable tie order on `[(1,1),(1,0),(0,9),(1,2)]`; NaN ascending (E/L/Q, NaN last) and descending (E/Q, NaN first; lazy has no descending), `min/max/min_by/max_by` skip NaN, all-NaN keeps first/NaN, `sum` overflow -> `Err(std.Overflow)` in both E/L, `average` empty -> `Err(std.NotFound)` in both; eager `order_by`/`then_by` vs query DSL and lazy tuple-key ordering parity.
  - `eager lazy parity query dsl triple` — fixed input where/select/select_many across E/L/Q; join and group_join E↔Q (lazy has no join APIs); group_by E↔L↔Q; `group_by_into` Q vs eager entries; `let_` Q vs eager tuple `select`; `order_by`/`then_by` E↔Q with lazy tuple-key equivalent and descending E↔Q; `distinct`/`distinct_by` E↔L↔Q; `into` Q vs eager chain; terminals `to_vec/count/count_where/any/any_where/all_where/first/first_opt/each/aggregate` across E/L/Q including `first` empty -> `std.NotFound` for all three.
- Task 2: created `src/property_tests.blood` (`namespace linq`) with exactly six `verify.property(seed: 7, trials: 32)` tests using `t.vec(24u64) { mut t => t.uint_span(0u64, 100u64) }`:
  - `property laws lazy parity` — fixed where/select/filter_map chain E==L, count and sum parity (`?? 0u64`).
  - `property laws take skip partition` — take/skip E==L, `take(n).len() == n`, take+skip lengths sum to len, eager concat and lazy chain reconstruct original `xs`, `n = 0` and `n = len` boundaries.
  - `property laws reverse and order_by` — `reverse(reverse(xs)) == xs` E/L, sorted length/sum preservation (permutation invariant), nondecreasing order for E/L, stable equal-key index order for indexed `order_by({ p => p.1 % 10 })` E==L.
  - `property laws count and select conservation` — even+odd `count_where` == len E/L, even/odd E==L, `select(*2).sum() == base_sum * 2`, `filter_map(even -> x/2)` sum doubled == even sum, filter_map count == even count, E==L.
  - `property laws distinct group_by conservation` — `distinct().len() == to_set().len()` E/L, distinct E==L, every distinct element present in `xs`, `group_by(x % 7)` entries E==L and total bucket lengths == len.
  - `property laws query dsl triple parity` — where/select E==L==Q, `order_by(x % 10).then_by(x)` E==Q and lazy tuple-key equivalent, `let_` Q vs eager tuple select, group_by E==L==Q, distinct E==L==Q, aggregate E==L==Q, `first` on empty `Vec<u64>` is_err in eager and query.
- Observed gates after both tasks:
  - `blood test -k "eager lazy parity"` -> `ok listed=0 picked=5 executed=0 passed=5 failed=0 skipped=0 refused=0 cached=5`
  - `blood test -k "property laws"` -> `ok listed=0 picked=6 executed=0 passed=6 failed=0 skipped=0 refused=0 cached=6`
  - `blood check` -> `ok: check`
  - `blood test` -> `ok listed=0 picked=220 executed=86 passed=220 failed=0 skipped=0 refused=0 cached=134`
  - `blood test --release` -> `ok listed=0 picked=220 executed=220 passed=220 failed=0 skipped=0 refused=0`
  - `blood lint` -> `ok: 0 lint findings`
  - `blood pkg lock --offline` -> `pkg: 9 verified dependencies`
  - `git diff --name-status 74bfda71..493b26f` -> only `A src/parity_tests.blood` and `A src/property_tests.blood`
- 220 tests = 206 root baseline + 3 example tests from 07-03 + 5 new parity + 6 new property tests; `verify` remains a test-only dependency in `package.blood` and `package.lock` is unchanged.

## Task Commits

Each task was committed atomically:

1. **Task 1: Eager↔lazy↔DSL parity tests and cross-form edge coverage** - `1bdb1e8` (test)
2. **Task 2: `pkg/verify` property tests for differential and algebraic laws** - `493b26f` (test)

**Plan metadata:** commit created after this file (`docs(07-04): complete eager lazy dsl parity and property law tests plan`)

## Files Created/Modified

- `src/parity_tests.blood` - 5 cross-form parity/edge tests (1042 lines): E↔L↔Q operation/terminal/error comparison, combining/partitioning with `_with` policy checks, empty/one/ties/NaN/overflow/ordering edges, plus `ParModKey`/`ParFKey` test fixtures
- `src/property_tests.blood` - 6 seeded `pkg/verify` property-law tests (268 lines) with `prop_first_eager_err`/`prop_first_query_err` helpers (`try` -> `Result<u64, std.NotFound>.is_err()`)

## Decisions Made

- Task 1 and Task 2 are test-only against already implemented Form E/L/Q APIs; no production code was touched, and every assertion compares concrete values, lengths, order or error variants (no tautologies, no `assert true`, no comparison of a value to itself, no `@overflow(wrap)`).
- Form L exposes ascending `order_by` only and has no `order_by_descending`, `then_by`, `join`, `group_join`, `let_`, `into` or `group_by_into` (documented in `docs/contract.md` and the plan interfaces). Accordingly NaN descending ordering is asserted E↔Q (NaN first) while ascending is E↔L↔Q (NaN last); `then_by` is E↔Q with lazy tuple-key equivalent; joins/`let_`/`into`/`group_by_into` are E↔Q vs eager equivalents. This matches the plan's stated lazy API scope (`D-05`).
- `ParModKey` (`@derive(Copy, Show)`) implements `linq.MapFn<u64, u64>` with `x % m`, reused for `order_by_with`, `distinct_by_with` and `group_by_with`; `ParFKey` holds `(id, key: f64)` for NaN `min_by`/`max_by` checks; NaN comparisons use positions/`std.f64.is_nan`, never `==`.
- Property tests use fixed `seed: 7`, `trials: 32`, `t.vec(24u64)` and `t.uint_span(0u64, 100u64)` over deterministic `u64` inputs only (NaN cases stay in the fixed parity test); fallible sums use `?? 0u64` and bounded values make overflow unreachable inside properties.
- Property helper functions take `move xs: Vec<u64>` and convert fallible `first` calls with `let r: Result<u64, std.NotFound> = try ...first()` before `r.is_err()`; this resolved Blood 0.0.24 `convention_mismatch`/`moved_read_param` diagnostics locally inside the new test file with no production changes.
- No TDD RED/GREEN commit sequence applies: plan `type: execute`, tasks are test-only against the existing API, and the plan action explicitly states RED is not required for test-only tasks; semantic evidence is recorded under TDD Gate Compliance.
- `QUAL-04` is declared only by this plan, so `requirements.ready-ids` returns it ready and it is marked complete.

## Deviations from Plan

None - plan executed exactly as written.

## TDD Gate Compliance

- Plan frontmatter is `type: execute`; both tasks carry `tdd="true"` but are test-only additions against the already implemented Form E/L/Q APIs. The plan actions explicitly state that TDD RED is not required for test-only work; commits are `1bdb1e8` (`test(07-04)`) and `493b26f` (`test(07-04)`).
- Semantic RED evidence (recorded as in prior phases; Blood 0.0.24 test output format is unsupported by `gsd_run check tdd-red-evidence` → `INVALID_RED invalid_record`): before Task 1, filtering `blood test -k "eager lazy parity"` matched zero tests (exit 2 per `blood test` zero-match behavior); before Task 2, filtering `blood test -k "property laws"` matched zero tests (exit 2). After adding each test file only (no production code), the same commands pass 5/5 and 6/6 respectively, and the unfiltered dev+release suites pass 220/220 with `failed=0`.

## Issues Encountered

- Two compile-check diagnostics in the new property helper functions (`convention_mismatch` for passing a read parameter to a `move` parameter, then `moved_read_param` when moving out of a read parameter) were fixed inside `src/property_tests.blood` by declaring `move xs: Vec<u64>` on the helpers. No production changes; all gates green.
- Workspace unfiltered test count is 220, not 217: 07-03 added 3 example tests that run under workspace `blood test` (206 root baseline + 3 example + 11 new). All runs report `failed=0`.

## Threat Flags

None — no new security-relevant surface beyond the plan's threat model. Implemented mitigations:

- T-07-16: Every parity test asserts exact concrete expected values/error variants/order across E/L/Q on fixed inputs; every property asserts laws over seeded `Vec<u64>` inputs; no tautologies; targeted filters require 5 and 6 matched tests (non-zero matches).
- T-07-17: Only two new test files created (`git diff --name-status` shows only `A src/parity_tests.blood`, `A src/property_tests.blood`); existing tests/production/manifests/docs untouched.
- T-07-18: Fixed `seed: 7, trials: 32`, generator bounds `t.vec(24u64)` + `t.uint_span(0u64, 100u64)`, deterministic u64-only properties; NaN cases fixed in parity tests; targeted runs complete in ~1 s (cached/first run well under 10 s).
- T-07-19: `verify` remains only in `test_deps`; `package.blood`/`package.lock` unchanged; `blood pkg lock --offline` reports `pkg: 9 verified dependencies`.
- T-07-20: Overflow tests assert `Err(std.Overflow)` from `sum` on `[std.u64.MAX, 1]` in both E/L; no `@overflow(wrap)` used; NaN ordering asserted by positions/`is_nan`; empty/one boundaries asserted against contract.
- T-07-SC: No `blood pkg add`, no dependency edits, no new packages; lock remains 9 verified deps.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- QUAL-04 parity/property depth is in place: 5 parity tests and 6 `verify.property` laws are green; `blood test` (dev and release) 220 passed `failed=0`, `blood check` `ok: check`, `blood lint` `ok: 0 lint findings`, `blood pkg lock --offline` `pkg: 9 verified dependencies`.
- Production code, existing tests, manifests, lock and docs are untouched; `verify` stays test-only.
- Ready for 07-05 (private `bench_*` suite + `docs/benchmarks.md` + baseline JSON) and 07-06 (release packaging, tag v0.1.0, consumer smoke, awesome-blood, milestone closure).
- Remaining Phase 7 requirements: QUAL-01/QUAL-02 (07-02), QUAL-05 (07-05), QUAL-06 (07-06).

---

## Self-Check: PASSED

- Created files exist on disk: `src/parity_tests.blood`, `src/property_tests.blood`, `.planning/phases/07-quality-gates-docs-publish-readiness/07-04-SUMMARY.md`.
- Commits exist and are ancestors of HEAD: `1bdb1e8cf8736b5884941c1fac95cba2dc1d2963`, `493b26f939e6d2eccc4912461a1d2792d595515d`.
- Frontmatter reconciliation: `plan_head_before` `74bfda71b39d5e2a9137fd5a0a3cf5289c1f9405` -> `plan_head_after` `493b26f939e6d2eccc4912461a1d2792d595515d`, `git rev-list --count` = 2 = `commits: 2`; `actuals.tasks: 2`; `actuals.tokens: 19986` (79,942 diff chars / 4 = 19,985.5, rounded).
- `gsd_run check evaluation-scope --plan "07-04" --commits-only --raw`: `status: resolved`, `source: plan-subjects`, 2 `07-04` commits (`493b26f`, `1bdb1e8`).
- Task 1 verify exit 0: `blood test -k "eager lazy parity"` (`picked=5 passed=5 failed=0`); parity title/API rg anchors exit 0; `blood check && blood test && blood test --release && blood lint && blood pkg lock --offline` (`ok: check`; 214 passed at task 1 `failed=0` dev+release; `ok: 0 lint findings`; `pkg: 9 verified dependencies`).
- Task 2 verify exit 0: `blood test -k "property laws"` (`picked=6 passed=6 failed=0`); `verify.property(seed: 7, trials: 32)`/`t.vec`/`t.uint_span`/title anchors exit 0; full gate after task 2 (`ok: check`; 220 passed `failed=0` dev and release; `ok: 0 lint findings`; `pkg: 9 verified dependencies`).
- Plan verification: all six checklist items green; `git diff --name-status 74bfda71..493b26f` shows only the two new test files; `git status --short` clean.
- Coverage block classification complete (D1–D3 all `human_judgment: false` with passing automated verification).
