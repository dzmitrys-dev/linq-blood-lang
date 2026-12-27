---
phase: 02-eager-operator-breadth-native-sources
plan: 02
subsystem: "linq eager core: grouping, joins and set operations"
tags: [blood-0.0.23, linq, eager, seq, group-by, join, group-join, distinct, union, intersect, except, map, first-occurrence, tdd]

requires:
  - phase: 01-foundation-semantics-contract-eager-core
    provides: "opaque Seq<T>, Error enum, consuming move-self operators, to_lookup, shared fixtures (Entry, FKey, sorted_u64, char_texts)"
  - phase: 02-eager-operator-breadth-native-sources
    provides: "02-01 access terminals and Error.MultipleMatches baseline (unchanged by this plan)"
provides:
  - "src/group.blood (namespace linq): Seq.group_by, Seq.join, Seq.group_join"
  - "src/set_ops.blood (namespace linq): Seq.distinct, distinct_by, union, union_by, intersect, intersect_by, except, except_by and private collect_map_keys/collect_map_values helpers"
  - "src/group_join_tests.blood: group_by/to_lookup ordering contract and join/group_join edge tests (plus OptKeyRow fixture)"
  - "src/set_ops_tests.blood: distinct/union/intersect/except first-occurrence and _by keyed tests"
  - "EAGER-10, EAGER-11 (to_lookup contract re-verified), EAGER-12, EAGER-13, EAGER-17, EAGER-18, EAGER-19, EAGER-20"
affects: [02-06, phase-3, phase-4, phase-5, phase-6, phase-7]

actuals:
  tokens: 4699
  tasks: 3
  commits: 6
  plan_head_before: 46eb29a115d6f3d7c41fb33b6fb8fd063e8e0a7f
  plan_head_after: 6f76dd60e34ea474a5a52c3dc44596c638442350

tech-stack:
  added: []
  patterns:
    - "group_by accumulates Map<K, Vec<T>> via Map.push_entry (key read-borrow first), preserving first-appearance key order and encounter-order buckets without T bounds or Clone"
    - "join/group_join build a local Map<K, Vec<I>> index once via push_entry, fetch owned buckets with get_cloned(k) ?? Vec.new() and emit outer-then-inner order (join clones outer per match; group_join hands over the owned bucket)"
    - "Set operations preserve first-occurrence order with zero-clone Map<T, ()>/Map<K, T> + Set membership, recovering owned elements through Map.into_entries() bound to a local; no Clone bounds and no Map.remove"

key-files:
  created:
    - src/group.blood
    - src/set_ops.blood
    - src/group_join_tests.blood
    - src/set_ops_tests.blood
  modified: []

key-decisions:
  - "group_by returns Map<K, Vec<T>> in first-appearance key order ('Map.push_entry' append semantics) with encounter-order buckets; key selector T -> K read-borrows, no bounds on T, empty -> empty Map, NaN keys insert separately (documented std.Map limitation, no runtime guard) (EAGER-10, D-02, D-12)"
  - "join has T: std.Clone + I: std.Clone because the outer is cloned per match and the indexed inner bucket is cloned per outer via get_cloned(k) ?? Vec.new(); output is outer order primary then inner match order, duplicate keys yield cartesian matches, Option keys compare with std.Eq (None == None), empty side yields empty Seq (EAGER-12, D-03)"
  - "group_join requires only I: std.Clone (no T: Clone), emits one result per outer in outer order with an owned Vec<I> bucket in inner order and an empty bucket when unmatched (EAGER-13, D-03)"
  - "distinct/distinct_by, union/union_by, intersect/intersect_by, except/except_by keep first-occurrence order without duplicates using zero-clone Map<T, ()>/Map<K, T> + Set membership and collect_map_keys/collect_map_values over into_entries bound to a local; non-_by require T: std.Eq + std.Hash, _by require K: std.Eq + std.Hash with read-borrow key selector, no Clone anywhere and no Map.remove (EAGER-17..20, D-05)"
  - "to_lookup in src/lib.blood is unchanged (Phase 1) and re-verified by a Phase 2 test against the shared group_by key-order/duplicate-append contract (EAGER-11)"
  - "NaN keys are covered by explicit tests (distinct([NaN, NaN, 1.0]) length 3 and group_by NaN length 3) with no runtime guard, matching D-12/std.Map limitation"

patterns-established:
  - "Hash-indexed eager families live in sibling same-namespace modules (group.blood, set_ops.blood) with private file-local Map extraction helpers and sibling *_tests.blood files reusing Entry/sorted_u64 fixtures"
  - "Ordered multimap output is built with Map.push_entry; owned elements are recovered with Map.into_entries() bound to a local before moving (avoids view_escapes)"
  - "Join indexes are locals populated with push_entry and consumed via get_cloned(k) ?? Vec.new() (avoids cannot_mutate_immutable_borrow from borrowed Map params)"

requirements-completed: [EAGER-10, EAGER-11, EAGER-12, EAGER-13, EAGER-17, EAGER-18, EAGER-19, EAGER-20]

coverage:
  - id: D1
    description: "group_by returns Map<K, Vec<T>> in first-appearance key order with encounter-order buckets, empty -> empty Map and NaN-key std.Map limitation (no runtime guard); key selector read-borrows with no T bounds or Clone"
    requirement: "EAGER-10"
    verification:
      - kind: unit
        ref: "src/group_join_tests.blood#group_by first appearance key order"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 45 passed both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "to_lookup contract re-verified against group_by: duplicate keys append values in encounter order and keys keep first-appearance order; empty -> empty Map; Phase 1 implementation unchanged"
    requirement: "EAGER-11"
    verification:
      - kind: unit
        ref: "src/group_join_tests.blood#to_lookup duplicates append per group_by contract"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 45 passed both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D3
    description: "join inner join: outer order primary then inner match order, duplicate keys yield cartesian matches, empty outer/inner yields empty Seq, Option keys compare None == None under std.Eq; T: Clone + I: Clone; owned bucket via get_cloned(k) ?? Vec.new()"
    requirement: "EAGER-12"
    verification:
      - kind: unit
        ref: "src/group_join_tests.blood#join preserves outer then inner order"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 45 passed both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D4
    description: "group_join emits one result per outer in outer order with an owned Vec<Inner> bucket in inner order (empty bucket when unmatched) and requires only I: Clone (no T: Clone)"
    requirement: "EAGER-13"
    verification:
      - kind: unit
        ref: "src/group_join_tests.blood#group_join empty bucket and inner order"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 45 passed both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D5
    description: "distinct/distinct_by keep first occurrence without duplicates in first-occurrence order; empty -> 0; NaN distinct length 3 limitation; zero-clone Map extraction, no Clone"
    requirement: "EAGER-17"
    verification:
      - kind: unit
        ref: "src/set_ops_tests.blood#distinct and distinct_by first occurrence"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 45 passed both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D6
    description: "union/union_by emit first sequence then unseen from second without duplicates in first-occurrence order; empty first works; keyed _by keeps first occurrence"
    requirement: "EAGER-18"
    verification:
      - kind: unit
        ref: "src/set_ops_tests.blood#union and union_by first then unseen"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 45 passed both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D7
    description: "intersect/intersect_by keep first-occurrence order of the first sequence without duplicates; no overlap -> 0; keyed _by uses other's key set"
    requirement: "EAGER-19"
    verification:
      - kind: unit
        ref: "src/set_ops_tests.blood#intersect and intersect_by order and empty"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 45 passed both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D8
    description: "except/except_by keep first-occurrence order of the first sequence without duplicates; empty first and all-removed -> 0; keyed _by uses other's key set"
    requirement: "EAGER-20"
    verification:
      - kind: unit
        ref: "src/set_ops_tests.blood#except and except_by order and empty"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; failed=0 45 passed both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false

duration: 4 min
completed: 2026-12-26
status: complete
---

# Phase 02 Plan 02: Grouping, Joins and Set Operations Summary

**Grouping (`group_by`), inner/group joins (`join`, `group_join`) and first-occurrence set operations (`distinct*`/`union*`/`intersect*`/`except*`) over `Seq<T>` with zero-clone `Map` extraction, frozen ordering contract and edge-case tests**

## Performance

- **Duration:** 4 min (258 s)
- **Started:** 2026-12-26T16:10:19Z
- **Completed:** 2026-12-26T16:14:37Z
- **Tasks:** 3/3 completed
- **Files modified:** 4 (4 created, 0 modified)

## Accomplishments

- Added `src/group.blood` with `Seq.group_by<T, K: std.Eq + std.Hash>(move s, key) -> Map<K, Vec<T>>`: first-appearance key order and encounter-order buckets via `Map.push_entry`, key selector read-borrows, no `T` bounds or `Clone`, `Map.remove` never called; tests cover key order `[2, 1, 9]`, bucket ids `[1, 3]`/`[4]`, empty input and NaN keys length 3 (EAGER-10, D-02, D-12).
- Re-verified the Phase 1 `to_lookup` contract with a dedicated test: key order `[2, 1, 9]`, duplicate key `2` values `[1, 3]` appended in encounter order, empty -> empty `Map`; `to_lookup` in `src/lib.blood` unchanged (EAGER-11).
- Added `Seq.join` (inner join index built as local `Map<K, Vec<I>>` with `push_entry`, owned bucket via `get_cloned(k) ?? Vec.new()`): outer order primary then inner match order, cartesian duplicate matches, empty sides empty, `Option` keys match `None == None`; `T: Clone + I: Clone`. Added `Seq.group_join`: one result per outer with owned `Vec<I>` in inner order, empty bucket when unmatched, only `I: Clone` (no `T: Clone`) (EAGER-12, EAGER-13, D-03).
- Added `src/set_ops.blood` with `distinct`/`distinct_by`, `union`/`union_by`, `intersect`/`intersect_by`, `except`/`except_by`: first-occurrence order without duplicates via zero-clone `Map<T, ()>`/`Map<K, T>` + `Set` membership and private `collect_map_keys`/`collect_map_values` helpers over `into_entries` bound to a local; no `Clone` bounds, no `Map.remove`, NaN limitation asserted (`distinct([NaN, NaN, 1.0])` length 3) (EAGER-17..20, D-05, D-12).
- Full gate green after all tasks: `blood check` -> `ok: check`; `blood test` -> `failed=0` (45 passed, up from 37); `blood test --release` -> 45 passed; `blood lint` -> `ok: 0 lint findings`; `blood pkg lock --offline` -> `pkg: 9 verified dependencies` (manifest/lock untouched).

## Task Commits

Each task was committed atomically (TDD RED -> GREEN):

1. **Task 1: group_by + to_lookup contract re-verification** - `3e8ed6c` (test, RED) then `85fad46` (feat, GREEN)
2. **Task 2: join and group_join** - `e84dd2f` (test, RED) then `b6fb1e7` (feat, GREEN)
3. **Task 3: set operations (distinct*, union*, intersect*, except*)** - `ce748bc` (test, RED) then `6f76dd6` (feat, GREEN)

**Plan metadata:** commit created after this file (`docs(02-02): complete grouping, joins and set operations plan`)

_Note: TDD tasks produced separate RED (`test(02-02): ...`) and GREEN (`feat(02-02): ...`) commits; no REFACTOR commit was needed._

## TDD Gate Compliance

- Task 1 (`tdd="true"`, behavior-adding): RED commit `3e8ed6c` (`test(02-02): add failing group_by and to_lookup contract tests`) precedes GREEN commit `85fad46` (`feat(02-02): implement group_by grouping operator`).
  - **RED:** new `src/group_join_tests.blood` added tests `group_by first appearance key order` and `to_lookup duplicates append per group_by contract`; `blood test` exited 2 with `refused=1` — `dot_call: no method .group_by on linq.Seq<linq.Entry>` at `src/group_join_tests.blood:13:13` (38 passed: 37 existing + the to_lookup test). Semantic assessment: intentional RED; the target test is refused solely because `Seq.group_by` did not exist yet.
  - **GREEN:** `src/group.blood` implemented; `blood test` 39 passed `failed=0`, `blood check` ok, `blood lint` 0 findings, signature/push_entry/title greps exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/02-02/task1-red.json` (`gsd_run check tdd-red-evidence` -> `INVALID_RED (invalid_record)` because Blood 0.0.23 output format is unsupported; semanticAssessment recorded, matching the Phase 1 / 02-01 precedent).
- Task 2 (`tdd="true"`, behavior-adding): RED commit `e84dd2f` (`test(02-02): add failing join and group_join tests`) precedes GREEN commit `b6fb1e7` (`feat(02-02): implement join and group_join operators`).
  - **RED:** appended `join preserves outer then inner order` and `group_join empty bucket and inner order` (plus `OptKeyRow` fixture and `inner_rows` helper); `blood test` exited 2 with `refused=2` — `dot_call: join` at `src/group_join_tests.blood:62:18` and `dot_call: group_join` at `src/group_join_tests.blood:108:16` (39 passed). Semantic assessment: intentional RED; both tests refused solely because `Seq.join`/`Seq.group_join` were absent.
  - **GREEN:** `join`/`group_join` added to `src/group.blood`; `blood test` 41 passed `failed=0`, `blood check` ok, `blood lint` 0 findings, signature/get_cloned/title greps exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/02-02/task2-red.json` (`INVALID_RED (invalid_record)`, semanticAssessment recorded).
- Task 3 (`tdd="true"`, behavior-adding): RED commit `ce748bc` (`test(02-02): add failing set operation tests`) precedes GREEN commit `6f76dd6` (`feat(02-02): implement set operations with first-occurrence order`).
  - **RED:** new `src/set_ops_tests.blood` added `distinct and distinct_by first occurrence`, `union and union_by first then unseen`, `intersect and intersect_by order and empty`, `except and except_by order and empty`; `blood test` exited 2 with `refused=4` — `dot_call: distinct` at line 16:9, `union` at 34:9, `intersect` at 55:9, `except` at 77:9 (41 passed). Semantic assessment: intentional RED; all four refused solely because the set-operation methods were absent.
  - **GREEN:** `src/set_ops.blood` implemented (2 private helpers + 8 public methods); `blood test` 45 passed `failed=0`, `blood check` ok, `blood lint` 0 findings, all eight signature greps and four title greps exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/02-02/task3-red.json` (`INVALID_RED (invalid_record)`, semanticAssessment recorded).
- No REFACTOR commit was needed for any task.

## Files Created/Modified

- `src/group.blood` - new same-namespace module with documented `Seq.group_by`, `Seq.join`, `Seq.group_join` (C# GroupBy/Join/GroupJoin analogues, ordering, Clone bounds, empty and NaN notes)
- `src/set_ops.blood` - new same-namespace module with private `collect_map_keys`/`collect_map_values` and documented `Seq.distinct`, `distinct_by`, `union`, `union_by`, `intersect`, `intersect_by`, `except`, `except_by`
- `src/group_join_tests.blood` - new test file with `group_by first appearance key order`, `to_lookup duplicates append per group_by contract`, `join preserves outer then inner order`, `group_join empty bucket and inner order`; helpers `entry_rows`/`inner_rows` and `OptKeyRow` fixture
- `src/set_ops_tests.blood` - new test file with `distinct and distinct_by first occurrence`, `union and union_by first then unseen`, `intersect and intersect_by order and empty`, `except and except_by order and empty`; helper `key_rows`

## Decisions Made

- `group_by` returns `Map<K, Vec<T>>` in first-appearance key order via `Map.push_entry` with encounter-order buckets; key selector `T -> K` read-borrows, no bounds on `T`, empty input yields empty `Map`; NaN keys follow the documented `std.Map` limitation (repeated NaN keys insert separately) with no runtime guard (EAGER-10, D-02, D-12).
- `join` requires `T: std.Clone + I: std.Clone` (outer cloned per match, inner bucket fetched with `get_cloned(k) ?? Vec.new()` per outer), emits outer order primary then inner match order with cartesian duplicate matches, `Option` keys match `None == None` under `std.Eq`, empty sides yield empty `Seq`; `group_join` requires only `I: std.Clone` and hands over the owned `Vec<I>` bucket in inner order (empty when unmatched) (EAGER-12, EAGER-13, D-03).
- Set operations keep first-occurrence order without duplicates using zero-clone `Map<T, ()>`/`Map<K, T>` + `Set` membership and `into_entries` extraction bound to locals; `_by` variants take read-borrow `T -> K`, non-`_by` require `T: std.Eq + std.Hash`, no `Clone` bounds and no `Map.remove` (EAGER-17..20, D-05).
- `to_lookup` in `src/lib.blood` remains unchanged; its shared ordering contract is re-verified by a dedicated Phase 2 test (EAGER-11).
- Requirements gate: `requirements.ready-ids` returned EAGER-10, EAGER-12, EAGER-13, EAGER-17, EAGER-18, EAGER-19, EAGER-20 as ready; EAGER-11 stays blocked by the shared-ID gate until sibling plan 02-06 (which also declares EAGER-11 for the docs/phase gate) finishes.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- **TDD RED classifier format gap (same as Phase 1 / 02-01):** `gsd_run check tdd-red-evidence` supports TAP/JUnit/swift-testing/unittest/go-test only; Blood 0.0.23 `blood test` output is detected as `format: unknown`, yielding `INVALID_RED (invalid_record)`. RED was validated semantically for all three tasks: Task 1 exit 2 `refused=1` naming missing `.group_by`; Task 2 exit 2 `refused=2` naming missing `join`/`group_join`; Task 3 exit 2 `refused=4` naming missing `distinct`/`union`/`intersect`/`except`. Evidence records with `semanticAssessment` are at `.gsd/tdd-evidence/02-02/task{1,2,3}-red.json` (ignored evidence directory).
- **Sequential execution on main:** the repo uses `branching_strategy: none`; per the orchestrator's sequential-mode dispatch on the main working tree, task commits were made directly on `main` (consistent with plans 01-01..01-05 and 02-01).
- **Shared requirement EAGER-11:** declared by both 02-02 (to_lookup re-verify) and 02-06 (phase docs/gate); the ready-ids gate left its REQUIREMENTS.md checkbox pending 02-06, and the 7 ready IDs were marked complete.

## Threat Flags

None — no new security-relevant surface. Plan mitigations were implemented: T-02-05 untrusted-key HashDoS remains accepted/documented with no runtime guard (no network boundary in Phase 2); T-02-06 NaN-key limitation asserted by explicit `group_by` and `distinct` length-3 tests with no guard; T-02-07 duplicate-key cartesian blow-up is caller-sized and tested without hidden caps; T-02-08 operators never call `Map.remove` and recover owned elements via `Map.into_entries()` bound to a local with first-occurrence ordering tested for all eight methods; T-02-SC manifest/lock untouched (`blood pkg lock --offline` -> 9 verified dependencies).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Grouping, join and set-operation families are implemented and tested without new dependencies, module-level name collisions, or manifest/lock changes; 45 tests pass in dev and release with clean check/lint.
- Ready for 02-03 (numeric/generation/combining), 02-04 (fallible/slice), 02-05 (ordered builder), 02-06 (docs/phase gate; EAGER-11 shared checkbox completes there).
- No blockers.

## Self-Check: PASSED

- Created files exist: `src/group.blood`, `src/set_ops.blood`, `src/group_join_tests.blood`, `src/set_ops_tests.blood`.
- Commits exist and are ancestors of HEAD: `3e8ed6c`, `85fad46`, `e84dd2f`, `b6fb1e7`, `ce748bc`, `6f76dd6` (each GREEN descends from its RED).
- Frontmatter reconciliation: `plan_head_before` 46eb29a..`plan_head_after` 6f76dd6 `git rev-list --count` = 6 = `commits: 6`; `tokens: 4699` = 18795 chars / 4 over the four created files; `tasks: 3`.
- `gsd_run check evaluation-scope --plan 02-02 --commits-only --raw` resolved 6 plan commits (status: resolved).
- Plan verification commands pass: `blood check` ok: check, `blood test` failed=0 (45 passed), `blood test --release` failed=0 (45 passed), `blood lint` ok: 0 lint findings, `blood pkg lock --offline` 9 verified dependencies, required signature/title greps exit 0.

---
*Phase: 02-eager-operator-breadth-native-sources*
*Completed: 2026-12-26*
