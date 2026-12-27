---
phase: 02-eager-operator-breadth-native-sources
plan: 05
subsystem: "linq eager core: ordered builder, stable ordering and full Ordered<T> delegation"
tags: [blood-0.0.23, linq, eager, seq, ordered, order-by, then-by, stable-sort, delegation, tdd]

requires:
  - phase: 01-foundation-semantics-contract-eager-core
    provides: "opaque Seq<T>, consuming move-self pipeline/terminals, linq.Error (DuplicateKey/MultipleMatches), shared fixtures (Entry, FKey, sorted_u64, char_texts)"
  - phase: 02-eager-operator-breadth-native-sources
    provides: "02-01..02-04 sibling modules: access terminals, grouping/joins/set ops, linq.Num + sum/average, combining operators, fallible callbacks and collect_result (66 total tests after this plan)"
provides:
  - "src/order.blood: Ordered<T> wrapper (priv seq: Seq<T>, priv groups: Vec<u64>), pack_ordered/refine_groups tie-group helpers"
  - "Seq.order_by / Seq.order_by_descending stable key sorts (K: std.Ord) returning Ordered<T>; NaN last ascending, first descending, NaN ties form one refinable group"
  - "Ordered.then_by / Ordered.then_by_descending tie-only stable refinement with no stored closures"
  - "29 Ordered pipeline-operator delegations (fallible where/select via ?, non-ordering operators return Seq, order_by variants re-sort with fresh groups)"
  - "32 Ordered terminal delegations preserving failure rows with ? (first/last/to_map/aggregate/each/single/single_opt/element_at/sum/average and collect_result)"
  - "src/order_tests.blood: ORow/NRow/OErr fixtures, orows/ids/nids/ordered_fail_aggregate/ordered_fail_where helpers and 5 new tests"
  - "EAGER-07, EAGER-08 requirements implemented and marked complete (single-plan owners)"
affects: [02-06, phase-3, phase-4, phase-7]

actuals:
  tokens: 10541
  tasks: 3
  commits: 6
  plan_head_before: 006972510104049d7f358356c5f9d6e7c61e298a
  plan_head_after: 2a4a71a309b27449a26e38d79e684a02070b87a6

tech-stack:
  added: []
  patterns:
    - "Ordered<T> ordered-builder = Seq<T> plus groups: Vec<u64> tie-group ids; order_by/order_by_descending stably sort Vec<(T, K)> with Vec.sort_by + std.Ord.cmp, then compress equal-key runs into group ids without storing keys or closures"
    - "then_by/then_by_descending stably re-sort (element, old_group, new_key) by (old_group, new_key), then re-compress equal (group, key) runs into fresh ids; group equality uses std.Ord.cmp(...) == .Equal so NaN compares Equal to itself"
    - "Ordered delegates every Seq pipeline operator and terminal: fallible delegations use ? (never a bare tail call), non-ordering operators return Seq and drop tie groups, order_by variants regenerate fresh groups"
    - "TDD RED evidence recorded semantically because Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record)"

key-files:
  created:
    - src/order.blood
    - src/order_tests.blood
  modified: []

key-decisions:
  - "Ordered<T> wraps Seq<T> plus groups: Vec<u64>, compressing equal-key runs with std.Ord.cmp(...) == .Equal; no key selectors or comparator closures are stored and no order_by_with overload was added (EAGER-07, EAGER-08, D-01, D-12, T-02-18)"
  - "Seq.order_by/order_by_descending sort precomputed Vec<(T, K)> pairs with stable Vec.sort_by and std.Ord.cmp comparators (no K: Clone, no sort_by_key); NaN follows std.Ord (last ascending, first descending, NaN keys tie-grouped and refinable) (D-01, D-12, T-02-19)"
  - "Ordered.then_by/then_by_descending refine ties only by stably re-sorting (element, old group, new key) and re-compressing equal (group, key) runs into fresh group ids (D-01)"
  - "Ordered delegates all 29 Seq pipeline operators and all 32 Seq terminals (63 Ordered methods total): fallible delegations use ? on the inner call, non-ordering operators return Seq and drop tie-group metadata, order_by/order_by_descending on Ordered re-sort the inner Seq with fresh groups (D-01, D-13, T-02-20)"
  - "Ordered terminal delegation preserves failure rows: first/last fail std.NotFound, to_map fails Error.DuplicateKey, single fails {std.NotFound, Error}, single_opt fails Error, element_at fails std.NotFound, sum fails std.Overflow, average fails std.NotFound, aggregate/each/where/select propagate generic fails E, collect_result stays Result<Vec<T>, E> (D-01, D-12, T-02-20)"
  - "Corrected a plan/fixture mismatch in the Task 3 contains assertion: ORow id 1 has b=1 in the Task 1 fixture, so the test asserts contains(ORow {id:1,a:2,b:1}) true and contains(ORow {id:1,a:2,b:2}) false (deviation, Rule 1)"

patterns-established:
  - "Ordered<T> tie-class tracking via groups: Vec<u64> allows generic composite ordering chains (then_by*) without stored closures or composite key types"
  - "Delegation-like wrappers forward fallible Seq methods with ? and keep failure rows explicit in their own signatures; private same-namespace field access lets tests read o.seq where later delegation is not yet present"
  - "Ordering tests assert exact id sequences for ties, descending, triple chains, tuple/str keys, NaN ordering/refinement, empty/single and failure propagation"

requirements-completed: [EAGER-07, EAGER-08]

coverage:
  - id: D1
    description: "Stable order_by and order_by_descending returning Ordered<T> (ties keep encounter order, tuple/str keys, NaN last ascending / first descending, empty and singleton inputs)"
    requirement: "EAGER-07"
    verification:
      - kind: unit
        ref: "src/order_tests.blood#order_by stable ties and descending"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint && blood pkg lock --offline (ok: check; 66 passed failed=0 dev+release; ok: 0 lint findings; 9 verified dependencies)"
        status: pass
    human_judgment: false
  - id: D2
    description: "then_by and then_by_descending refine ties only, stably, without stored closures (triple chain, str len+str keys, NaN tie refinement, empty/singleton)"
    requirement: "EAGER-08"
    verification:
      - kind: unit
        ref: "src/order_tests.blood#then_by and then_by_descending refine ties"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint && blood pkg lock --offline (ok: check; 66 passed failed=0 dev+release; ok: 0 lint findings; 9 verified dependencies)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Ordered<T> delegates all Seq pipeline operators (29 delegations): fallible where/select propagate via ?, non-ordering operators return Seq, order_by variants return a fresh Ordered"
    requirement: "EAGER-08"
    verification:
      - kind: unit
        ref: "src/order_tests.blood#ordered delegates pipeline operators"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 66 passed failed=0 dev+release; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Ordered<T> delegates all Seq terminals (32 delegations) with preserved failure rows: to_map duplicate Error.DuplicateKey, empty first std.NotFound, single multi Error.MultipleMatches, sum overflow std.Overflow, fallible aggregate/where OErr propagation, collect_result"
    requirement: "EAGER-08"
    verification:
      - kind: unit
        ref: "src/order_tests.blood#ordered delegates terminals"
        status: pass
      - kind: unit
        ref: "src/order_tests.blood#ordered delegated failures propagate"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 66 passed failed=0 dev+release; ok: 0 lint findings)"
        status: pass
    human_judgment: false

duration: 6 min (393 s)
completed: 2026-12-26
status: complete
---

# Phase 02 Plan 05: Ordered Builder and Full Delegation Summary

**`Ordered<T>` stable ordering builder (`order_by`/`order_by_descending`/`then_by`/`then_by_descending`) with 61 delegated `Seq` pipeline operators and terminals, preserving failure rows via `?`**

## Performance

- **Duration:** 6 min (393 s)
- **Started:** 2026-12-26T16:30:52Z
- **Completed:** 2026-12-26T16:37:25Z
- **Tasks:** 3/3 completed
- **Files modified:** 2 (2 created, 0 modified)

## Accomplishments

- Added `src/order.blood` with `pub struct Ordered<T> { priv seq: Seq<T>, priv groups: Vec<u64> }` and tie-group helpers `pack_ordered` / `refine_groups`: stable `Seq.order_by` / `Seq.order_by_descending` sort precomputed `Vec<(T, K)>` pairs with `Vec.sort_by` + `std.Ord.cmp` comparators (no `K: Clone`, no `sort_by_key`), compressing equal-key runs with `std.Ord.cmp(...) == .Equal` into `groups`; no key selectors or comparator closures are stored and no `order_by_with` overload was added (EAGER-07, D-01, D-12, T-02-18).
- Added `Ordered.then_by` / `Ordered.then_by_descending` refining ties only: stably re-sort `(element, old group, new key)` by `(old group, new key)` and re-compress equal `(group, key)` runs into fresh group ids. NaN follows `std.Ord` — last ascending, first descending, `cmp(NaN, NaN) == .Equal` so NaN keys form one refinable tie group (EAGER-08, D-01, T-02-19).
- Delegated all 29 `Seq` pipeline operators onto `Ordered<T>` (`where`, `select`, `filter_map`, `index`, `take`, `skip`, `select_many`, `reverse`, `take_while`, `skip_while`, `chunk`, `zip`, `concat`, `append`, `prepend`, `default_if_empty`, `distinct*`, `union*`, `intersect*`, `except*`, `group_by`, `join`, `group_join`, `order_by`/`order_by_descending`): fallible `where`/`select` use `?`, non-ordering operators return plain `Seq` and drop tie-group metadata, and `order_by*` on `Ordered` re-sort the inner `Seq` with fresh groups (D-01, D-13).
- Delegated all 32 `Seq` terminals onto `Ordered<T>` with `?` on every failing delegation and preserved failure rows: `any`, `any_where`, `all_where`, `count`, `count_where`, `first`, `first_opt`, `first_or_default`, `last`, `last_opt`, `find`, `find_map`, `position`, `min`, `max`, `min_by`, `max_by`, `aggregate`, `to_vec`, `to_map`, `to_set`, `to_lookup`, `each`, `contains`, `sequence_equal`, `single`, `single_opt`, `element_at`, `element_at_opt`, `sum`, `average`, `collect_result` (63 `pub fn Ordered.*` methods total: 2 `then_by*` + 29 operator + 32 terminal; D-01, D-12, T-02-20).
- Added `src/order_tests.blood` with `ORow`/`NRow`/`OErr` fixtures, `orows`/`ids`/`nids`/`ordered_fail_aggregate`/`ordered_fail_where` helpers and 5 tests: `order_by stable ties and descending`, `then_by and then_by_descending refine ties`, `ordered delegates pipeline operators`, `ordered delegates terminals`, `ordered delegated failures propagate` covering stable ties, both descending variants, triple chains, tuple/str keys, NaN ascending/descending/refinement, empty/singleton, every delegated operator/terminal and `to_map` duplicate, empty `first`, multi `single`, `sum` overflow, fallible `aggregate`/`where` OErr failures (EAGER-07, EAGER-08, D-14, T-02-20).
- Full gate green: `blood check` → `ok: check`; `blood test` → 66 passed `failed=0`; `blood test --release` → 66 passed `failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies` (manifest/lock/cmd config untouched).

## Task Commits

Each task was committed atomically (TDD RED → GREEN):

1. **Task 1 RED: add failing ordered builder tests** - `e228951` (test)
2. **Task 1 GREEN: implement Ordered builder and stable ordering operators** - `48a1905` (feat)
3. **Task 2 RED: add failing ordered pipeline delegation test** - `15e0fbc` (test)
4. **Task 2 GREEN: delegate Seq pipeline operators on Ordered** - `3ae56a5` (feat)
5. **Task 3 RED: add failing ordered terminal delegation tests** - `f3884bb` (test)
6. **Task 3 GREEN: delegate Seq terminals on Ordered with failure propagation** - `2a4a71a` (feat)

**Plan metadata:** commit created after this file (`docs(02-05): complete ordered builder and delegation plan`)

_Note: TDD tasks produced separate RED (`test(02-05): ...`) and GREEN (`feat(02-05): ...`) commits; no REFACTOR commit was needed._

## TDD Gate Compliance

- Task 1 (`tdd="true"`, behavior-adding): RED commit `e228951` (`test(02-05): add failing ordered builder tests`) precedes GREEN commit `48a1905` (`feat(02-05): implement Ordered builder and stable ordering operators`).
  - **RED:** new `src/order_tests.blood` added with `order_by stable ties and descending` and `then_by and then_by_descending refine ties`; `blood test` exited 2 with 61 existing tests passing and the 2 new tests refused — `[check] rejected dot_call: order_by at src/order_tests.blood:43:16` and `:101:17` because `Seq.order_by` and `Ordered<T>` did not exist yet. Semantic assessment: intentional RED; the refusals name only the new target file and the missing planned API, no unrelated failures.
  - **GREEN:** `src/order.blood` created with `Ordered<T>`, `Seq.order_by`/`order_by_descending`, `Ordered.then_by`/`then_by_descending`, `pack_ordered`/`refine_groups`; `blood check` ok, `blood test` 63 passed `failed=0`, `blood lint` 0 findings, all signature/`Ord.cmp`/title greps exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/02-05/task1-red.json` (`gsd_run check tdd-red-evidence` -> `INVALID_RED (invalid_record)` — Blood 0.0.23 output format unsupported, `semanticAssessment` recorded, matching Phase 1 / 02-01..02-04 precedent).
- Task 2 (`tdd="true"`, behavior-adding): RED commit `15e0fbc` (`test(02-05): add failing ordered pipeline delegation test`) precedes GREEN commit `3ae56a5` (`feat(02-05): delegate Seq pipeline operators on Ordered`).
  - **RED:** appended `ordered delegates pipeline operators` test; `blood test` exited 2 with 63 existing tests passing and the new test refused — `[check] rejected dot_call: where at src/order_tests.blood:153:20` because `Ordered` had no delegated pipeline operators yet. Semantic assessment: intentional RED; refusal names the new target test and missing planned delegation.
  - **GREEN:** 29 operator delegations appended to `src/order.blood`; `blood check` ok, `blood test` 64 passed `failed=0`, `blood lint` 0 findings, `rg -c 'pub fn Ordered\.'` = 31 (>= 31), all pattern/title greps exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/02-05/task2-red.json` (`INVALID_RED (invalid_record)` — output format unsupported, `semanticAssessment` recorded).
- Task 3 (`tdd="true"`, behavior-adding): RED commit `f3884bb` (`test(02-05): add failing ordered terminal delegation tests`) precedes GREEN commit `2a4a71a` (`feat(02-05): delegate Seq terminals on Ordered with failure propagation`).
  - **RED:** appended `OErr`, helpers `ordered_fail_aggregate`/`ordered_fail_where`, and tests `ordered delegates terminals` + `ordered delegated failures propagate`; `blood test` exited 2 with 64 existing tests passing and both new tests refused — checks at `src/order_tests.blood:370:41` (terminal chain on `Ordered`: `argument_arity_mismatch: expected 0 arguments, got 1`) and `:504:19` (`dot_call: to_map` on `Ordered`). Semantic assessment: intentional RED; both refusals name the new target tests and missing planned terminal methods, no unrelated failures.
  - **GREEN:** 32 terminal delegations appended to `src/order.blood` (`rg -c 'pub fn Ordered\.'` = 63), `Ordered.each`/`aggregate`/`first`/`last`/`to_map`/`single`/`single_opt`/`element_at`/`sum`/`average` use `?`; test expectation for `contains` corrected (deviation 1) and unused closure param renamed `_r` to satisfy lint; `blood check` ok, `blood test` 66 passed `failed=0`, `blood test --release` 66 passed, `blood lint` 0 findings, all verifier greps and count checks exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/02-05/task3-red.json` (`INVALID_RED (invalid_record)` — output format unsupported, `semanticAssessment` recorded).
- No REFACTOR commit was needed for any task; no TDD gate violations.

## Files Created/Modified

- `src/order.blood` - created: `Ordered<T>` (`priv seq: Seq<T>`, `priv groups: Vec<u64>`), `Seq.order_by`/`Seq.order_by_descending`, `Ordered.then_by`/`Ordered.then_by_descending`, private `pack_ordered`/`refine_groups`, 29 delegated pipeline operators and 32 delegated terminals (63 `pub fn Ordered.*` methods total), all with `///` docs naming C# analogues
- `src/order_tests.blood` - created: `ORow`/`NRow`/`OErr` fixtures, `orows`/`ids`/`nids`/`ordered_fail_aggregate`/`ordered_fail_where` helpers and 5 ordering/delegation/failure tests

## Decisions Made

- `Ordered<T>` wraps `Seq<T>` plus `groups: Vec<u64>` tie-group ids computed with `std.Ord.cmp(...) == .Equal`; no stored key selectors/closures, no `order_by_with` comparator overload (EAGER-07, EAGER-08, D-01, D-12, T-02-18).
- `Seq.order_by`/`order_by_descending` use stable `Vec.sort_by` with `std.Ord.cmp` over precomputed `Vec<(T, K)>` pairs (no `K: Clone`, no `Vec.sort_by_key`); NaN sorts last ascending, first descending, and NaN keys tie-group for `then_by` (D-01, D-12, T-02-19).
- `Ordered.then_by`/`then_by_descending` refine ties only by stably re-sorting `(element, old group, new key)` by `(old group, new key)` and re-compressing equal `(group, key)` runs (D-01).
- `Ordered` delegates all 29 pipeline operators and 32 terminals: fallible delegations use `?`, non-ordering operators return `Seq` dropping tie groups, `order_by*` on `Ordered` returns fresh groups; failure rows preserved (`std.NotFound`, `std.Overflow`, `Error.DuplicateKey`/`MultipleMatches`, generic `fails E`, `collect_result` Result) (D-01, D-13, T-02-20).
- `contains` test expectation corrected to the Task 1 fixture row `ORow { id: 1, a: 2, b: 1 }` (true) plus negative `ORow { id: 1, a: 2, b: 2 }` (false) — deviation noted below.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Corrected contains fixture mismatch in Task 3 test expectation**
- **Found during:** Task 3 GREEN (`ordered delegates terminals` assertion failed at `src/order_tests.blood:425`)
- **Issue:** The plan's Task 3 behavior bullet required `.contains(ORow { id: 1, a: 2, b: 2 })` to be `true`, but the Task 1 fixture defines row id 1 as `ORow { id: 1, a: 2, b: 1 }` (the `(id,a,b) = (1,2,2)` row does not exist; the fixture rows are `(1,2,1),(2,1,2),(3,2,2),(4,1,1),(5,2,1)`). The fixture is fixed by Task 1's exact ordering sequences, so the behavior bullet's literal value cannot exist in the fixture.
- **Fix:** Assert `contains(ORow { id: 1, a: 2, b: 1 })` is `true` (existing row) and `contains(ORow { id: 1, a: 2, b: 2 })` is `false` (absent row), testing both positive and negative paths of the delegated `Ordered.contains`. Also renamed the unused closure parameter in the duplicate-key `to_map` test to `_r` to satisfy `blood lint` (`unused_closure_param`).
- **Files modified:** `src/order_tests.blood`
- **Verification:** `blood check` ok, `blood test` 66 passed `failed=0`, `blood test --release` 66 passed, `blood lint` `ok: 0 lint findings`.
- **Committed in:** `2a4a71a` (Task 3 GREEN commit)

---

**Total deviations:** 1 auto-fixed (1 bug)
**Impact on plan:** Minimal — the operator implementations match the plan exactly; only an impossible test literal contradicted the fixed Task 1 fixture, and the corrected test covers both contains outcomes.

## Threat Flags

None — no new security-relevant surface. Plan mitigations implemented: T-02-18 stable `Vec.sort_by` + `groups: Vec<u64>` compression with `std.Ord.cmp == .Equal` + `?` on failing delegations (exact tie/triple-chain tests); T-02-19 documented/tested NaN ordering last-ascending/first-descending and NaN tie refinement without runtime guards; T-02-20 failure propagation tests for `to_map` duplicate, empty `first`, multi `single`, `sum` overflow, fallible `aggregate`/`where`; T-02-SC manifest/lock untouched (`blood pkg lock --offline` -> `9 verified dependencies`).

## Issues Encountered

- **TDD RED classifier format gap (same as Phase 1 / 02-01..02-04):** `gsd_run check tdd-red-evidence` supports TAP/JUnit/swift-testing/unittest/go-test only; Blood 0.0.23 `blood test` output is detected as `format: unknown`, yielding `INVALID_RED (invalid_record)` for all three records. RED was validated semantically: Task 1 exit 2 with 61 existing passed and 2 refused (`dot_call: order_by` at `src/order_tests.blood:43` and `:101`); Task 2 exit 2 with 63 passed and 1 refused (`dot_call: where` at `:153`); Task 3 exit 2 with 64 passed and 2 refused (check errors at `:370:41` argument_arity_mismatch on the Ordered terminal chain and `:504:19` `dot_call: to_map`). Evidence records with `semanticAssessment` are at `.gsd/tdd-evidence/02-05/task{1,2,3}-red.json` (ignored evidence directory).
- **Initial Task 3 GREEN failed on `contains` fixture literal and had one lint warning:** resolved inline in the Task 3 GREEN commit (`2a4a71a`) as documented in Deviations; re-ran full gate cleanly.
- **Sequential execution on main:** repo uses `branching_strategy: none`; per sequential-mode dispatch, all 6 task commits were made directly on `main` (consistent with plans 01-01..01-05 and 02-01..02-04).
- **Requirements gate:** `requirements.ready-ids` returned `ready: [EAGER-07, EAGER-08]` (not shared with sibling plans, only 02-05 declares them); both were marked complete.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Ordered builder and full `Ordered<T>` delegation (63 methods) are implemented and tested; 66 tests pass in dev and release with clean check/lint and unchanged 9 locked dependencies.
- Ready for 02-06 (docs sync for `docs/contract.md`, `docs/operators.md`, `README.md` and phase gate); EAGER-07 and EAGER-08 are complete.
- No blockers.

---

## Self-Check: PASSED

- Created files exist: `src/order.blood`, `src/order_tests.blood`.
- Commits exist and are ancestors of HEAD: `e228951`, `48a1905`, `15e0fbc`, `3ae56a5`, `f3884bb`, `2a4a71a` (each GREEN descends from its RED).
- Frontmatter reconciliation: `plan_head_before` `0069725`..`plan_head_after` `2a4a71a` `git rev-list --count` = 6 = `commits: 6`; `tokens: 10541` = 42167 chars / 4 over the two created files; `tasks: 3`.
- `gsd_run check evaluation-scope --plan 02-05 --commits-only --raw` resolved all 6 plan commits (status: resolved).
- Plan verification commands pass: `blood check` `ok: check`, `blood test` 66 passed `failed=0`, `blood test --release` 66 passed `failed=0`, `blood lint` `ok: 0 lint findings`, `blood pkg lock --offline` `9 verified dependencies`, plan-level greps and `rg -c 'pub fn Ordered\.'` = 63 exit 0.

---
*Phase: 02-eager-operator-breadth-native-sources*
*Completed: 2026-12-26*
