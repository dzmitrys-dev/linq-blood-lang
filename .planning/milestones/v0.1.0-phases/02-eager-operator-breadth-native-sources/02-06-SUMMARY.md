---
phase: 02-eager-operator-breadth-native-sources
plan: 06
subsystem: "linq docs: Phase 2 semantic contract, operator vocabulary, C# mapping and README"
tags: [blood-0.0.23, linq, docs, contract, operators, csharp-mapping, readme, phase-gate]

requires:
  - phase: 01-foundation-semantics-contract-eager-core
    provides: "docs/contract.md + docs/operators.md contract frame, README skeleton with consumer Dep/Grant and test-only crypto/TLS caveat"
  - phase: 02-eager-operator-breadth-native-sources
    provides: "02-01..02-05 sibling modules implementing the full Phase 2 eager surface (access terminals, grouping/joins/set ops, linq.Num/sum/average, generation/combining, fallible callbacks, slice helpers, Ordered builder and delegation; 66 tests)"
provides:
  - "docs/contract.md: complete Phase 2 semantic contract (ownership/callback rows, empty-sequence matrix, Ordered stable ordering/ties/NaN, grouping/join ordering + Option-key SQL caveat, set-op first-occurrence + NaN limitation, errors incl. MultipleMatches, Num/sum/average/overflow/range policy, untrusted keys, borrowed-slice layer)"
  - "docs/operators.md: complete Phase 2 vocabulary (29 pipeline/ordering ops + Ordered builder, 32 terminals, 3 free generators, linq.Num, fallible callbacks, slice layer + CountExt), naming rules, C# System.Linq mapping rows for every new family, updated omissions"
  - "README.md: Phase 2 status strip, verified Phase 2 quick-start examples (order_by/take, then_by, sum/average, group_by), roadmap marking Phase 1 and Phase 2 done while keeping Dep { name: \"linq\", caps: [.Clock] } and the test-only crypto/TLS caveat intact"
  - "Full Phase 2 gate record (check, dev + release tests, lint, lock, doc anchors) — all green"
  - "EAGER-11, EAGER-30, EAGER-32, EAGER-34, EAGER-35 marked complete (shared requirements settled on this final 02-06 plan)"
affects: [phase-3, phase-4, phase-5, phase-6, phase-7]

actuals:
  tokens: 11131
  tasks: 2
  commits: 2
  plan_head_before: 3e7e9eac929c5e8505b9941d69e62917f6a0551d
  plan_head_after: a22eb31185ff20416edd1d5d72eea0ab6549287e

tech-stack:
  added: []
  patterns:
    - "Docs freeze verified Phase 2 semantics (NaN last ascending / first descending per std.Ord, average f64 accumulation with >2^53 precision loss, Option join keys in-memory None == None only, Error.MultipleMatches, Num.div traps, chunk(0) empty) and prove presence with grep anchors"
    - "Operator vocabulary documents the complete Phase 2 eager surface, naming rules (_by/_slice/_opt, no chain/order_by_with/try-aliases), C# mapping rows for every new family and explicit omissions"
    - "README keeps consumer manifest lines (Dep { name: \"linq\", caps: [.Clock] }) and the test-only unaudited crypto/TLS caveat byte-identical while adding Phase 2 examples and roadmap completion"
    - "Full Phase 2 gate run in sequential mode: blood check ok, blood test dev+release 66 passed failed=0, blood lint 0 findings, blood pkg lock --offline 9 verified dependencies, doc anchors and no-fn-main checks exit 0"

key-files:
  created: []
  modified:
    - docs/contract.md
    - docs/operators.md
    - README.md

key-decisions:
  - "docs/contract.md keeps every Phase 1 section and appends Phase 2 rules referencing D-01..D-14: callback ownership rows for take_while/skip_while, select_many, ordering, group_by, join/group_join, set ops, access/quantifiers, sum/average, fallible callbacks and slice layer; empty-sequence additions; Ordered stability/ties/NaN and delegation; join outer-then-inner order and Option-key SQL caveat; set-op first-occurrence order and NaN limitation; typed errors incl. Error.MultipleMatches; Num/sum/average/overflow/Num.div/range/repeat/chunk/zip policy; untrusted keys extension; borrowed-slice layer"
  - "docs/operators.md renews the canonical vocabulary to the complete Phase 2 surface (8 constructors, 29 pipeline/ordering operators, 32 terminals, Ordered<T> builder, 3 free generators, linq.Num, fallible callbacks, slice helpers + scalar-only CountExt<T>), adds naming rules (_by, _slice, no eager chain, no order_by_with, no try aliases, explicit default_if_empty fallback, _opt convention), C# System.Linq mapping rows for every new family and updated omissions (Cast/OfType/LongCount/AsEnumerable/AsQueryable/ToArray/System.Index+Range, no-argument DefaultIfEmpty(), comparator/order_by_with, eager chain, SingleOrDefault implicit default, CountBy/AggregateBy, IEqualityComparer/IComparer); mapping intro now notes Phase 7 extends the table with lazy/DSL/SQL forms (EAGER-11, EAGER-30, EAGER-32, EAGER-34, EAGER-35; D-14)"
  - "README.md moves the status strip to Phase 2 (Form E feature-complete), adds verified Phase 2 quick-start examples after the Phase 1 example and marks Phase 1 and Phase 2 done in the roadmap while leaving Phases 3-7 as roadmap and preserving the consumer Dep/Grant line, transitive pkg/sql explanation and test-only crypto/TLS caveat (D-14)"
  - "Full Phase 2 gate recorded green: blood check ok: check; blood test passed=66 failed=0; blood test --release passed=66 failed=0; blood lint ok: 0 lint findings; blood pkg lock --offline pkg: 9 verified dependencies; doc anchors exit 0; no fn main in src; package.blood/package.lock/blood-lint.json unchanged (T-02-22, T-02-23, T-02-24, T-02-SC)"
  - "No TDD RED/GREEN commits: both tasks are documentation-only type=auto tasks (no tdd=true), so only the two docs task commits were created"

patterns-established:
  - "Phase 2 docs sync treats docs/contract.md as the semantic source of truth and docs/operators.md as the vocabulary/naming/mapping contract, cross-linking both from README.md"
  - "Doc anchors for new vocabulary are verified with rg -q checks alongside the full Blood gate"

requirements-completed: [EAGER-11, EAGER-30, EAGER-32, EAGER-34, EAGER-35]

coverage:
  - id: D1
    description: "docs/contract.md extended with the complete Phase 2 semantic contract (callback ownership, empty-sequence matrix, Ordered ordering/ties/NaN, grouping/join ordering and Option-key SQL caveat, set-op first-occurrence + NaN limitation, errors incl. MultipleMatches, Num/sum/average/overflow/range policy, untrusted keys, borrowed-slice layer)"
    verification:
      - kind: other
        ref: "rg -q 'MultipleMatches' docs/contract.md && rg -q 'CountExt' docs/contract.md && rg -q 'then_by' docs/contract.md && rg -q 'collect_result' docs/contract.md && rg -q 'order_by' docs/contract.md && rg -q 'Num' docs/contract.md (exit 0)"
        status: pass
    human_judgment: false
  - id: D2
    description: "docs/operators.md lists the complete Phase 2 vocabulary, naming rules, C# System.Linq mapping rows for every new family and updated omissions (incl. order_by_with, eager chain, no-argument DefaultIfEmpty())"
    verification:
      - kind: other
        ref: "rg -q 'OrderBy' docs/operators.md && rg -q 'ThenBy' docs/operators.md && rg -q 'GroupBy' docs/operators.md && rg -q 'SelectMany' docs/operators.md && rg -q 'SequenceEqual' docs/operators.md && rg -q 'CountExt' docs/operators.md && rg -q 'order_by_with' docs/operators.md && rg -q 'SingleOrDefault' docs/operators.md (exit 0)"
        status: pass
    human_judgment: false
  - id: D3
    description: "README.md reflects Phase 2: status strip, verified quick-start example using order_by/then_by/sum/average/group_by, roadmap updated; consumer Dep { name: \"linq\", caps: [.Clock] } line and test-only crypto/TLS caveat kept intact"
    verification:
      - kind: other
        ref: "rg -q 'order_by' README.md && rg -q 'then_by' README.md && rg -q 'Dep \\{ name: \"linq\", caps: \\[\\.Clock\\] \\}' README.md && rg -q 'unaudited' README.md (exit 0)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Full Phase 2 gate green: blood check ok, blood test and blood test --release failed=0 (66 passed each), blood lint 0 findings, blood pkg lock --offline 9 verified dependencies, doc anchors pass, no fn main in src, manifest/lock/lint config unchanged"
    verification:
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint && blood pkg lock --offline (ok: check; 66 passed failed=0 dev+release; ok: 0 lint findings; pkg: 9 verified dependencies)"
        status: pass
      - kind: other
        ref: "rg -q 'order_by' README.md && rg -q 'then_by' README.md && rg -q 'MultipleMatches' docs/contract.md && rg -q 'OrderBy' docs/operators.md && test -f package.blood && test -d src && ! rg -q 'fn main' src (exit 0)"
        status: pass
    human_judgment: false

duration: 3 min (185 s)
completed: 2026-12-26
status: complete
---

# Phase 02 Plan 06: Docs Sync and Full Phase 2 Gate Summary

**Complete Phase 2 semantic contract and eager operator vocabulary/C# mapping documented in `docs/contract.md`, `docs/operators.md` and `README.md`, with the full Phase 2 gate green in dev and release (66 tests, 0 lint findings, 9 verified dependencies)**

## Performance

- **Duration:** 3 min (185 s)
- **Started:** 2026-12-26T16:39:29Z
- **Completed:** 2026-12-26T16:42:34Z
- **Tasks:** 2/2 completed
- **Files modified:** 3 (0 created, 3 modified)

## Accomplishments

- Extended `docs/contract.md` (keeping every Phase 1 section intact) to the complete Phase 2 semantic contract: ownership/callback rows for `take_while`/`skip_while`, `select_many`, `order_by*`/`then_by*`, `group_by`, `join`/`group_join`, set ops, `contains`/`sequence_equal`, `single*`/`element_at*`, `sum`/`average`, `collect_result` and the slice layer; empty-sequence table additions (`sum` → `zero()`, `average` → `std.NotFound`, `chunk` empty Seq, `zip`/`concat`/`append`/`prepend`, `default_if_empty(fallback)` → `[fallback]`, `group_by`/`to_lookup` empty Map, set ops empty Seq, `take_while`/`skip_while` empty Seq, `Ordered` empty as `Seq`); stable `Ordered<T>` ordering/ties/NaN rules (`std.Ord.cmp` NaN last ascending / first descending, explicitly differing from C# `Comparer<double>.Default`), grouping/join ordering and `Option`-key SQL caveat, set-op first-occurrence order and NaN limitation, `linq.Error.MultipleMatches` and typed failure surface, `linq.Num`/`sum`/`average`/overflow/`Num.div`/`range`/`repeat`/`chunk`/`zip` policy, untrusted-keys extension and the new Borrowed-slice layer section (EAGER-11, EAGER-30, EAGER-32, EAGER-34, EAGER-35, D-01..D-14).
- Extended `docs/operators.md`: renewed "Canonical vocabulary" to the complete Phase 2 eager surface (8 constructors, 26 `Seq`-returning pipeline ops, `order_by`/`order_by_descending` + `Ordered<T>` builder, `group_by`, 32 terminals, 3 free generators `range`/`repeat`/`empty`, numeric trait `linq.Num`, fallible-callback forms, slice layer `where_slice_copy`/`where_slice_clone`/`select_slice`/`count_where_slice` and `CountExt<T>`); replaced the Phase 1 scope note; added naming rules (`_by`, `_slice`, `_opt`, no eager `chain`, no `order_by_with`, no try aliases, explicit `default_if_empty(fallback)` fallback, `to_lookup` stays `Map<K, Vec<V>>`); added C# System.Linq mapping rows for every new family (`OrderBy`/`ThenBy`, `GroupBy`, `Join`/`GroupJoin`, `SelectMany`, `Zip`, `DefaultIfEmpty`, `Concat`/`Append`/`Prepend`, `Distinct*`/`Union*`/`Intersect*`/`Except*`, `TakeWhile`/`SkipWhile`, `Chunk`, `Sum`, `Average`, `Range`, `Repeat`, `Empty`, fallible notes on `Select`/`Where`/`Aggregate`/`ForEach`, slice-layer row) with differences noted; updated explicit omissions (`Cast`, `OfType`, `LongCount`, `AsEnumerable`, `AsQueryable`, `ToArray`, `System.Index`/`Range`, no-argument `DefaultIfEmpty()`, comparator/`order_by_with`, eager `chain`, `SingleOrDefault` implicit default, `CountBy`/`AggregateBy`, `IEqualityComparer`/`IComparer`) and the mapping-table intro (Phase 7 extends it for lazy/DSL/SQL forms) (D-14).
- Updated `README.md`: status strip `(Phase 1)` → `(Phase 2)` describing Form E as feature-complete while keeping lazy `linq.iter`, query DSL `linq.query` and SQL builder `linq.sql` as later roadmap phases; added a Phase 2 quick-start block after the Phase 1 example (`order_by`/`take`, `Ordered.then_by`, `sum`/`average`, `group_by`); refreshed the roadmap marking Phase 1 and Phase 2 done with Phases 3–7 remaining; kept the `Dep { name: "linq", caps: [.Clock] }` line, transitive `pkg/sql` explanation and test-only unaudited crypto/TLS caveat intact (D-14).
- Ran the full Phase 2 gate: `blood check` → `ok: check`; `blood test` → `ok listed=0 picked=66 executed=0 passed=66 failed=0 skipped=0 refused=0 cached=66` (66 passed, `failed=0`); `blood test --release` → `ok listed=0 picked=66 executed=66 passed=66 failed=0 skipped=0 refused=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies` (exit 0); doc anchors exit 0; `test -f package.blood && test -d src && ! rg -q 'fn main' src` exit 0; `git diff --stat HEAD -- package.blood package.lock blood-lint.json` empty (T-02-22, T-02-23, T-02-24, T-02-SC).
- Settled the five shared requirements declared by earlier plans and this final docs/gate plan: `EAGER-11`, `EAGER-30`, `EAGER-32`, `EAGER-34`, `EAGER-35` are marked complete.

## Task Commits

Each task was committed atomically:

1. **Task 1: Extend `docs/contract.md` and `docs/operators.md` for the complete Phase 2 surface** - `83556bf` (docs)
2. **Task 2: README Phase 2 update and full Phase 2 gate** - `a22eb31` (docs)

**Plan metadata:** commit created after this file (`docs(02-06): complete docs sync and full phase gate plan`)

_Note: both tasks are documentation-only `type=auto` tasks (no `tdd="true"`), so no TDD RED/GREEN cycles were required._

## Files Created/Modified

- `docs/contract.md` — modified: Phase 2 callback ownership rows, fallible-callbacks note, empty-sequence additions, `Ordered<T>` stable ordering/ties/NaN + delegation rules, grouping/join ordering and `Option`-key SQL caveat, set-op first-occurrence order and NaN limitation, updated Errors (`MultipleMatches`, typed failures), implemented `linq.Num`/`sum`/`average`/overflow/`Num.div`/`range`/`repeat`/`chunk`/`zip` policy replacing the stale "will use" wording, untrusted-keys extension and new Borrowed-slice layer section
- `docs/operators.md` — modified: complete Phase 2 canonical vocabulary, `Ordered<T>` builder, free generators, `linq.Num`, fallible callbacks, slice layer + `CountExt<T>`, updated naming rules, full C# System.Linq mapping rows with differences, updated explicit omissions and mapping-table intro
- `README.md` — modified: Phase 2 status strip and intro, Phase 2 quick-start examples (`order_by`/`take`, `then_by`, `sum`/`average`, `group_by`), roadmap marking Phases 1–2 done; consumer `Dep`/Grant line and test-only crypto/TLS caveat preserved

## Decisions Made

- Kept every Phase 1 contract section intact and appended Phase 2 rules referencing D-01..D-14, including the explicit C# NaN-order difference, `average` f64 accumulation precision caveat, `Option`-key in-memory-only `None == None` matching versus SQL `NULL`, `Error.MultipleMatches`, and `Num.div` plain-division traps (D-12, D-14).
- Documented the complete Phase 2 vocabulary and naming contract in `docs/operators.md` (`_by`/`_slice`/`_opt`, no eager `chain`, no `order_by_with`, no try-suffixed aliases, explicit `default_if_empty(fallback)`, `to_lookup` stays `Map<K, Vec<V>>`) with mapping rows for every new family and the updated omissions; the mapping intro now says Phase 7 extends the table with lazy/DSL/SQL forms instead of claiming Phase 2 operators are absent (D-14).
- README quick-start uses only implemented Phase 2 API (`order_by`→`Ordered.take`→`to_vec`, `order_by`→`then_by`, `sum()?`, `average()?`, `group_by`) and keeps the consumer `Dep` line and test-only unaudited crypto/TLS caveat unchanged (T-02-23).
- Full Phase 2 gate was recorded green in dev and release with 66 tests, 0 lint findings, 9 verified dependencies and unchanged manifest/lock/lint config (EAGER-11, EAGER-30, EAGER-32, EAGER-34, EAGER-35; T-02-24, T-02-SC).
- Requirements gate: `requirements.ready-ids` returned `ready: [EAGER-11, EAGER-30, EAGER-32, EAGER-34, EAGER-35]` (all shared IDs now settled by this final plan) and all five were marked complete.

## Deviations from Plan

None - plan executed exactly as written.

## Threat Flags

None — no new security-relevant surface. Plan mitigations implemented: T-02-22 docs updated from verified 02-RESEARCH semantics with grep anchors (`MultipleMatches`, `CountExt`, `OrderBy`, `ThenBy`, `GroupBy`, `SelectMany`, `SequenceEqual`, `order_by_with`, `then_by`, `order_by`, `Num`, `SingleOrDefault`); T-02-23 `blood pkg lock --offline` still reports `pkg: 9 verified dependencies`, manifest/lock/lint config untouched, README keeps the exact `Dep { name: "linq", caps: [.Clock] }` line and test-only crypto/TLS caveat, no `fn main` in `src/`; T-02-24 full gate green (`blood check` ok, `blood test` dev+release 66 passed `failed=0`, `blood lint` 0 findings); T-02-SC no manifest/lock change, no new packages.

## Issues Encountered

- **`gsd_run` not on the default shell PATH:** the GSD runtime binary lives at `/home/dzmitry/.config/opencode/gsd-core/bin/gsd_run`; state/requirements/evaluation-scope queries were invoked with that directory prepended to `PATH`. No impact on the Blood gate.
- **`blood test` dev output reported cached results:** dev mode printed `executed=0 passed=66 failed=0 ... cached=66`, while `blood test --release` executed all 66 tests fresh (`executed=66 passed=66 failed=0`); both modes reported `failed=0` for all 66 Phase 1 + Phase 2 tests.
- **Sequential execution on main:** the repo uses `branching_strategy: none`; per the orchestrator's sequential-mode dispatch on the main working tree, both task commits were made directly on `main` (consistent with plans 01-01..01-05 and 02-01..02-05).
- **Shared requirements settled here:** `requirements.ready-ids` returned all five IDs (`EAGER-11`, `EAGER-30`, `EAGER-32`, `EAGER-34`, `EAGER-35`) as ready once this plan's SUMMARY exists; all were marked complete.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Phase 2 is complete: the full eager surface (implementation + docs + tests) is in place, docs/contract.md, docs/operators.md and README.md are in sync with the shipped API, and the full gate is green (check ok, 66 tests passed failed=0 in dev and release, 0 lint findings, 9 verified dependencies, no `fn main`, manifest/lock untouched).
- All 24 Phase 2 requirements are complete (EAGER-11/30/32/34/35 settled on this plan).
- Ready for phase verification (`/gsd-verify-work 02`) and downstream phases (Phase 4 depends on Phase 2; Phase 3/5 depend on Phase 1 naming/contract which remains intact). No blockers.

---

## Self-Check: PASSED

- Modified files exist: `docs/contract.md`, `docs/operators.md`, `README.md`.
- Commits exist and are ancestors of HEAD: `83556bf`, `a22eb31`.
- Frontmatter reconciliation: `plan_head_before` `3e7e9ea`..`plan_head_after` `a22eb31` `git rev-list --count` = 2 = `commits: 2`; `tokens: 11131` = chars/4 over the three modified files; `tasks: 2`.
- `gsd_run check evaluation-scope --plan 02-06 --commits-only --raw` resolved both plan commits (status: resolved).
- Plan verification commands pass: `blood check` `ok: check`, `blood test` passed=66 `failed=0`, `blood test --release` passed=66 `failed=0`, `blood lint` `ok: 0 lint findings`, `blood pkg lock --offline` `pkg: 9 verified dependencies` exit 0; doc anchors and `test -f package.blood && test -d src && ! rg -q 'fn main' src` exit 0; `package.blood`, `package.lock`, `blood-lint.json` unchanged from HEAD.

---

*Phase: 02-eager-operator-breadth-native-sources*
*Completed: 2026-12-26*
