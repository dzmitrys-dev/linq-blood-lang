---
phase: 02-eager-operator-breadth-native-sources
plan: 04
subsystem: "linq eager core: fallible callbacks, collect_result and borrowed-slice helpers"
tags: [blood-0.0.23, linq, eager, seq, fallible, fails-e, collect-result, slice, count-ext, tdd]

requires:
  - phase: 01-foundation-semantics-contract-eager-core
    provides: "opaque Seq<T>, consuming move-self pipeline/terminals, linq.Error (DuplicateKey/MultipleMatches), shared fixtures (Entry, FKey, sorted_u64, char_texts)"
  - phase: 02-eager-operator-breadth-native-sources
    provides: "02-01/02-02/02-03 sibling module layout, access terminals, numeric/generation/combining operators and green check/test/lint gates (57 tests)"
provides:
  - "src/lib.blood: in-place fallible signatures for Seq.where, Seq.select, Seq.aggregate, Seq.each (implicit fails E, propagate via ?, infallible callers unchanged)"
  - "src/fallible.blood: Seq.collect_result<T, E>(Seq<Result<T, E>>) -> Result<Vec<T>, E> short-circuiting at first .Err (no T: Clone)"
  - "src/slice.blood: where_slice_copy<T: Copy>, where_slice_clone<T: Clone>, select_slice (documented from { xs, f } row), count_where_slice and scalar-only CountExt<T> (count_where/any_where/all_where/position) for Vec<T> and [T]"
  - "src/fallible_tests.blood, src/slice_tests.blood: Bang fixture, concrete fails { Bang } helpers, 4 new tests covering propagation, short-circuit counters, collect_result Copy/non-Copy and non-consuming slice helpers"
  - "EAGER-34, EAGER-35 requirements implemented (REQUIREMENTS.md checkboxes stay gated on sibling 02-06 docs/phase gate)"
affects: [02-05, 02-06, phase-3, phase-4, phase-7]

actuals:
  tokens: 7228
  tasks: 2
  commits: 4
  plan_head_before: 24252855f6f7e94aad2ad809b441f59336c9a77f
  plan_head_after: a7ac72b71f89fd49da4c3bce6a66c052a267beee

tech-stack:
  added: []
  patterns:
    - "Fallible eager callbacks declare the failure variable E only in the callback type and return row (never in <...>), so infallible closures unify with no failure row and need no ? while bodies propagate via ?"
    - "collect_result returns an explicit Result<Vec<T>, E> (not fails E) and short-circuits at the first .Err by `?`-ing each owned Result item, with no T: Clone bound"
    - "Borrowed-slice free functions take xs: [T] read-borrow (Vec<T> and arrays auto-borrow); where_slice_copy requires T: std.Copy, where_slice_clone T: std.Clone, select_slice keeps the documented from { xs, f } row"
    - "CountExt<T> is a scalar-only extension trait (u64/bool/Option<u64>) for Vec<T> and [T] using for ... else short-circuit bodies and names that never shadow std inherent Vec/[T] methods"

key-files:
  created:
    - src/fallible.blood
    - src/fallible_tests.blood
    - src/slice.blood
    - src/slice_tests.blood
  modified:
    - src/lib.blood

key-decisions:
  - "select/where/aggregate/each become fallible in place with the implicit failure variable E (never declared in <...>) and propagate via ?; no try-suffixed aliases were added and all Phase 1 infallible call sites compile unchanged with no ? or failure row (EAGER-34, D-10, D-13, T-02-16)"
  - "collect_result returns Result<Vec<T>, E> (explicit Result, not fails E), stops at the first .Err via `?` on each item, returns .Ok of an empty Vec on empty input and requires no T: Clone bound (EAGER-34, D-10, T-02-14)"
  - "Borrowed-slice helpers read-borrow xs: [T] without consuming the source: where_slice_copy<T: std.Copy> (push move x), where_slice_clone<T: std.Clone> (push x.clone()), select_slice<T, U>(f: T -> U from { xs, f }) (callers return owned U), count_where_slice<T> -> u64; Vec<T> and fixed arrays auto-borrow at call sites (EAGER-35, D-11, T-02-15)"
  - "CountExt<T> exposes only scalar-returning methods count_where -> u64, any_where -> bool, all_where -> bool and position -> Option<u64> for Vec<T> and [T], never reusing std inherent collection names, with short-circuiting predicates expressed as for ... else (count_where delegates to count_where_slice; all_where is vacuously true on empty) (EAGER-35, D-11, D-13, T-02-15)"
  - "TDD RED evidence recorded semantically for both tasks: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching the Phase 1 / 02-01 / 02-02 / 02-03 precedent"

patterns-established:
  - "Fallible eager operators use the implicit fails E convention (same shape as std.Vec.sort_by): callback type + return row carry fails E, body uses ?, infallible callers stay unchanged"
  - "Same-namespace sibling modules fallible.blood/slice.blood with sibling *_tests.blood files; private error fixture Bang plus concrete fails { Bang } helpers exercise propagation and tuple-returning helpers expose captured predicate call counters"
  - "Slice-layer free functions take read-borrow [T] with auto-borrow from Vec<T>/arrays; extension-trait methods carry explicit typed literals in closures (let t: u64 = 2; x > t) and arrays coerce via let arr_slice: [u64] = arr before trait calls"

requirements-completed: [EAGER-34, EAGER-35]

coverage:
  - id: D1
    description: "Fallible select/where/aggregate/each in place (implicit fails E, propagate via ?), keeping infallible callers unchanged with no ? or failure row"
    requirement: "EAGER-34"
    verification:
      - kind: unit
        ref: "src/fallible_tests.blood#fallible select where aggregate each propagate"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 61 passed both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Seq.collect_result<T, E> -> Result<Vec<T>, E> short-circuiting at first .Err for Copy and non-Copy items, .Ok empty on empty, no T: Clone bound"
    requirement: "EAGER-34"
    verification:
      - kind: unit
        ref: "src/fallible_tests.blood#collect_result ok err empty non copy"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 61 passed both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Borrowed-slice free functions where_slice_copy, where_slice_clone, select_slice and count_where_slice taking xs: [T] read-borrow without consuming the source"
    requirement: "EAGER-35"
    verification:
      - kind: unit
        ref: "src/slice_tests.blood#slice free functions do not consume source"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 61 passed both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Scalar-only CountExt<T> (count_where, any_where, all_where, position) on Vec<T> and [T], short-circuiting without std inherent name collisions"
    requirement: "EAGER-35"
    verification:
      - kind: unit
        ref: "src/slice_tests.blood#count ext scalar methods on vec and slice"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 61 passed both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false

duration: 4 min
completed: 2026-12-26
status: complete
---

# Phase 02 Plan 04: Fallible Callbacks, collect_result and Borrowed-Slice Helpers Summary

**`select`/`where`/`aggregate`/`each` accept fallible callbacks in place (implicit `fails E`, propagate via `?`), plus `collect_result`, non-consuming `[T]` free helpers and scalar-only `CountExt<T>`**

## Performance

- **Duration:** 4 min (252 s)
- **Started:** 2026-12-26T16:24:25Z
- **Completed:** 2026-12-26T16:28:37Z
- **Tasks:** 2/2 completed
- **Files modified:** 5 (4 created, 1 modified)

## Accomplishments

- Made `Seq.where`, `Seq.select`, `Seq.aggregate` and `Seq.each` fallible **in place** in `src/lib.blood` with the implicit failure variable `E` (callback type + return row carry `fails E`; never listed in `<...>`): `where` uses `if keep(x)? { out.push(x) }`, `select` pushes `f(x)?`, `aggregate` folds `acc = f(acc, x)?`, `each` runs `f(x)?`. Infallible callbacks still unify with no failure row and no `?`, so all 57 existing tests (including all 34 Phase 1 tests) compile and pass unchanged; no try-suffixed aliases were added (EAGER-34, D-10, D-13, T-02-16).
- Added `src/fallible.blood` with `pub fn Seq.collect_result<T, E>(move s: Seq<Result<T, E>>) -> Result<Vec<T>, E>`: iterates the owned items, `?`-propagates `.Err` on the first error (short-circuit; later items never processed), returns `.Ok` of an empty `Vec` on empty input and requires no `T: std.Clone` (tested with Copy `u64` and non-Copy `str`) (EAGER-34, D-10, T-02-14).
- Added `src/slice.blood` with four documented non-consuming `[T]` free functions — `where_slice_copy<T: std.Copy>` (pushes `move x`), `where_slice_clone<T: std.Clone>` (pushes `x.clone()`), `select_slice<T, U>(f: T -> U from { xs, f })` (callers return owned values), `count_where_slice<T> -> u64` — plus the scalar-only `pub trait CountExt<T>` with `count_where -> u64`, `any_where -> bool`, `all_where -> bool` and `position -> Option<u64>`, implemented for both `Vec<T>` and `[T]`. Searches use `for ... else` short-circuit bodies, `count_where` delegates to `count_where_slice`, `all_where` is vacuously true on empty, and method names never collide with `std` inherent `Vec`/`[T]` names (`filter`, `map`, `find`, `count`, `contains`, `any`, `all`, `sort_by`, `for_each`) (EAGER-35, D-11, D-13, T-02-15).
- Added `src/fallible_tests.blood` (`Bang` fixture, `fails { Bang }` helpers `fail_select`/`ok_select`/`fail_where`/`fail_aggregate`/`fail_each`, capture-counting tuple helpers) and `src/slice_tests.blood` with the 4 new tests: fallible propagation counters, infallible unchanged call sites, `collect_result` ok/err/first-err/empty/non-Copy `str`, source-intact slice helpers, typed-literal `CountExt` calls on `Vec<T>`, `[T]` view, coerced array slice and empty vector.
- Full gate green: `blood check` → `ok: check`; `blood test` → `failed=0` (61 passed, up from 57); `blood test --release` → 61 passed; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies` (manifest/lock untouched).

## Task Commits

Each task was committed atomically (TDD RED → GREEN):

1. **Task 1 RED: add failing fallible callback and collect_result tests** - `8542322` (test)
2. **Task 1 GREEN: implement fallible callbacks in place and collect_result terminal** - `c1381e2` (feat)
3. **Task 2 RED: add failing slice helper and CountExt tests** - `420f012` (test)
4. **Task 2 GREEN: implement borrowed-slice helpers and scalar-only CountExt** - `a7ac72b` (feat)

**Plan metadata:** commit created after this file (`docs(02-04): complete fallible callbacks, collect_result and borrowed-slice helpers plan`)

_Note: TDD tasks produced separate RED (`test(02-04): ...`) and GREEN (`feat(02-04): ...`) commits; no REFACTOR commit was needed._

## TDD Gate Compliance

- Task 1 (`tdd="true"`, behavior-adding): RED commit `8542322` (`test(02-04): add failing fallible callback and collect_result tests`) precedes GREEN commit `c1381e2` (`feat(02-04): implement fallible callbacks in place and collect_result terminal`).
  - **RED:** new `src/fallible_tests.blood` added with `fallible select where aggregate each propagate` and `collect_result ok err empty non copy`; `blood test` exited 2 with 57 existing tests passing and both new tests refused — `dot_call: no method .collect_result` at `src/fallible_tests.blood:147:18` and `undeclared_failure` at `fail_select:9:27`, `ok_select:19:27`, `fail_where:31:28`, `fail_aggregate:44:23`, `fail_each:54:44` (the old `select`/`where`/`aggregate`/`each` callback contracts rejected forwarding). Semantic assessment: intentional RED; the only refusals name the new target test file and exactly the missing planned behavior (`collect_result` and `fails E` callback forwarding).
  - **GREEN:** `src/lib.blood` four signatures changed in place and `src/fallible.blood` created; `blood check` ok, `blood test` 59 passed `failed=0`, `blood lint` 0 findings, all signature/`?`/title greps exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/02-04/task1-red.json` (`gsd_run check tdd-red-evidence` -> `INVALID_RED (invalid_record)` — Blood 0.0.23 output format unsupported, `semanticAssessment` recorded, matching Phase 1 / 02-01 / 02-02 / 02-03 precedent).
- Task 2 (`tdd="true"`, behavior-adding): RED commit `420f012` (`test(02-04): add failing slice helper and CountExt tests`) precedes GREEN commit `a7ac72b` (`feat(02-04): implement borrowed-slice helpers and scalar-only CountExt`).
  - **RED:** new `src/slice_tests.blood` added with `slice free functions do not consume source` and `count ext scalar methods on vec and slice`; `blood test` exited 2 with `refused=1` — `[load] rejected unbound_name: where_slice_copy` at `src/slice_tests.blood:5:20` (`listed=0 picked=0 executed=0`). Semantic assessment: intentional RED; the whole module is refused at load solely because the planned slice free functions and `CountExt` trait are absent, and the refusal names the new target module and missing planned symbol.
  - **GREEN:** `src/slice.blood` created with all four free functions and both `CountExt<T>` impls; `blood check` ok, `blood test` 61 passed `failed=0`, `blood test --release` 61 passed, `blood lint` 0 findings, all signature/title greps exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/02-04/task2-red.json` (`INVALID_RED (invalid_record)` — `semanticAssessment` recorded).
- No REFACTOR commit was needed for either task.

## Files Created/Modified

- `src/lib.blood` - modified: `Seq.where`, `Seq.select`, `Seq.aggregate`, `Seq.each` now declare the implicit `fails E` callback contract, propagate via `?`, and document fallibility while keeping infallible callers unchanged (doc comments updated)
- `src/fallible.blood` - created: documented `Seq.collect_result<T, E>` terminal returning explicit `Result<Vec<T>, E>`, short-circuiting at first `.Err`
- `src/fallible_tests.blood` - created: `Bang` error fixture, five concrete `fails { Bang }` helpers plus `fail_where`/`fail_each` counter-returning helpers; tests `fallible select where aggregate each propagate` and `collect_result ok err empty non copy`
- `src/slice.blood` - created: documented free functions `where_slice_copy`, `where_slice_clone`, `select_slice`, `count_where_slice` and scalar-only `pub trait CountExt<T>` with `count_where`/`any_where`/`all_where`/`position` impls for `Vec<T>` and `[T]`
- `src/slice_tests.blood` - created: tests `slice free functions do not consume source` and `count ext scalar methods on vec and slice` (source-intact assertions, captured closure arithmetic, non-Copy `str`, typed literals `t`/`2u64`, array coercion `let arr_slice: [u64] = arr`, short-circuit call counter, empty vector vacuous truth)

## Decisions Made

- Fallible callbacks keep the failure variable `E` implicit (only in the callback type and return row); the four operators changed in place, no try-suffixed aliases; infallible callers untouched (EAGER-34, D-10, D-13, T-02-16).
- `collect_result` returns explicit `Result<Vec<T>, E>` and short-circuits on the first `.Err` via `?`, returning `.Ok` empty `Vec` on empty and requiring no `T: Clone` (EAGER-34, D-10, T-02-14).
- Slice helpers take `xs: [T]` read-borrow without consuming the source: `where_slice_copy<T: std.Copy>` (push `move x`), `where_slice_clone<T: std.Clone>` (push `x.clone()`), `select_slice<T, U>(f: T -> U from { xs, f })` with owned `U`, `count_where_slice<T> -> u64`; `Vec<T>` and fixed arrays auto-borrow at call sites (EAGER-35, D-11, T-02-15).
- `CountExt<T>` methods are scalar-only (`count_where -> u64`, `any_where -> bool`, `all_where -> bool`, `position -> Option<u64>`) for `Vec<T>` and `[T]`, with `for ... else` short-circuit bodies and no reuse of std inherent collection names (EAGER-35, D-11, D-13, T-02-15).
- Requirements gate: `requirements.ready-ids` returned `ready: []`, `blocked: [EAGER-34, EAGER-35]` because sibling plan 02-06 (docs/phase gate) also declares them; their REQUIREMENTS.md checkboxes stay pending until 02-06 completes.

## Deviations from Plan

None - plan executed exactly as written.

## Threat Flags

None — no new security-relevant surface. Plan mitigations were implemented: T-02-14 `?` after every fallible callback call and each `collect_result` item with short-circuit call counters and first-`.Err` tests; T-02-15 `[T]` read-borrow free helpers and scalar-only `CountExt<T>` names (`count_where`/`any_where`/`all_where`/`position`) with source-intact assertions and `blood lint` 0 findings; T-02-16 implicit `fails E` (never in `<...>`) verified by the full 61-test suite and `blood check`; T-02-SC manifest/lock untouched (`blood pkg lock --offline` -> 9 verified dependencies).

## Issues Encountered

- **TDD RED classifier format gap (same as Phase 1 / 02-01 / 02-02 / 02-03):** `gsd_run check tdd-red-evidence` supports TAP/JUnit/swift-testing/unittest/go-test only; Blood 0.0.23 `blood test` output is detected as `format: unknown`, yielding `INVALID_RED (invalid_record)` for both records. RED was validated semantically: Task 1 exit 2 with 57 existing tests passed and 2 refused (`dot_call` `collect_result` at `src/fallible_tests.blood:147:18`; `undeclared_failure` at `fail_select:9`, `ok_select:19`, `fail_where:31`, `fail_aggregate:44`, `fail_each:54`); Task 2 exit 2 `refused=1` `unbound_name: where_slice_copy` at `src/slice_tests.blood:5:20`. Evidence records with `semanticAssessment` are at `.gsd/tdd-evidence/02-04/task{1,2}-red.json` (ignored evidence directory).
- **Load-level refusal in Task 2 RED:** an unbound free name (`where_slice_copy`) rejects the whole new test module at load, so `blood test` reported `listed=0 picked=0 executed=0 passed=0 refused=1`; the refusal still names only the new target file and missing planned symbol, with no unrelated failure.
- **Sequential execution on main:** the repo uses `branching_strategy: none`; per the orchestrator's sequential-mode dispatch on the main working tree, the task commits were made directly on `main` (consistent with plans 01-01..01-05, 02-01..02-03).
- **Shared requirements EAGER-34 and EAGER-35:** declared by both 02-04 and 02-06 (docs/phase gate); the ready-ids gate left their REQUIREMENTS.md checkboxes pending 02-06 (0 ready IDs marked this plan).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Fallible eager callbacks (`select`/`where`/`aggregate`/`each`), `collect_result`, the borrowed-slice free helpers and scalar-only `CountExt<T>` are implemented and tested without new dependencies, manifest/lock changes, or name collisions; 61 tests pass in dev and release with clean check/lint.
- Ready for 02-05 (ordered builder `Ordered<T>` + `order_by*`/`then_by*`) and 02-06 (docs sync and phase gate; EAGER-34/EAGER-35 shared checkboxes complete there along with EAGER-11).
- No blockers.

---

## Self-Check: PASSED

- Created files exist: `src/fallible.blood`, `src/fallible_tests.blood`, `src/slice.blood`, `src/slice_tests.blood`, modified `src/lib.blood`.
- Commits exist and are ancestors of HEAD: `8542322`, `c1381e2`, `420f012`, `a7ac72b` (each GREEN descends from its RED).
- Frontmatter reconciliation: `plan_head_before` 2425285..`plan_head_after` a7ac72b `git rev-list --count` = 4 = `commits: 4`; `tokens: 7228` = 28912 chars / 4 over the five changed files; `tasks: 2`.
- `gsd_run check evaluation-scope --plan 02-04 --commits-only --raw` resolved 4 plan commits (status: resolved).
- Plan verification commands pass: `blood check` ok: check, `blood test` failed=0 (61 passed), `blood test --release` failed=0 (61 passed), `blood lint` ok: 0 lint findings, `blood pkg lock --offline` 9 verified dependencies, plan-level greps exit 0.

---
*Phase: 02-eager-operator-breadth-native-sources*
*Completed: 2026-12-26*
