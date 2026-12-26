---
phase: 04-method-chain-query-dsl
plan: 02
subsystem: "linq method-chain query DSL: Form Q clause vocabulary, continuations and OrderedQuery<T>"
tags: [blood-0.0.23, linq, query-dsl, method-chain, Query, OrderedQuery, join, group_by, continuations, tdd]

requires:
  - phase: 04-01
    provides: "Query<T> opaque move-only wrapper over linq.Seq<T>, linq.query.from/from_* entries, where/select/select_many clauses and 11 Query terminals with QBang fallible helpers"
  - phase: 01-foundation-semantics-contract-eager-core
    provides: "Seq<T> opaque eager core, linq.from_* constructors, where/select/select_many/terminals and std.NotFound semantics"
  - phase: 02-eager-operator-breadth-native-sources
    provides: "Seq.join/Seq.group_join, Seq.group_by, Seq.distinct/distinct_by, Map.into_entries and Ordered<T> (order_by/then_by and metadata-dropping clauses/terminals)"
provides:
  - "src/query.blood: Query.join and Query.group_join with Query<I> inner delegating to Seq.join/Seq.group_join (exact Clone/Eq+Hash bounds and outer-then-inner/cartesian/None==None semantics)"
  - "src/query.blood: Query.distinct, Query.distinct_by and Query.let_ (tuple projection over Seq.select with no T: Clone bound and no with alias)"
  - "src/query.blood: Query.group_by, Query.group_by_into (form C over group_by.into_entries + linq.from_vec) and Query.into immediate infallible continuations"
  - "src/query.blood: OrderedQuery<T> wrapper over linq.Ordered<T>, Query.order_by/order_by_descending, OrderedQuery then_by/then_by_descending/order_by/order_by_descending and all 9 non-ordering clauses dropping tie metadata"
  - "src/query.blood: OrderedQuery 11 terminals to_vec, count, count_where, any, any_where, all_where, first, first_opt, first_or_default, each, aggregate with ? on fallible delegations"
  - "src/query_tests.blood: QRow/QIn/QOrd/QF fixtures, q_rows/q_inner/q_orows/q_frows/q_opt_code/q_bucket_code/q_ordered_fail_where helpers and six parity/edge/ordered/NaN/fallible tests"
  - "src/query_consumer_tests.blood: QCOrd/qc_orows local fixture and query consumer ordered query test with typed linq.query.OrderedQuery<QCOrd> chain"
affects: [04-03, phase-4, phase-7]

actuals:
  tokens: 10066
  tasks: 2
  commits: 4
  plan_head_before: d73b9862f13a24fa35137d3d2fff5afc5c6ab215
  plan_head_after: bea9d14bd3309275d19096b5cda4ff8f196e4b19

tech-stack:
  added: []
  patterns:
    - "Row clause delegation: Query.join/group_join take inner: Query<I>, move inner.seq into the eager Seq.join/Seq.group_join call and wrap the result in Query; distinct/distinct_by are one-line q.seq.distinct()/distinct_by(key) ticks (D-03, D-06)"
    - "let_ tuple projection: Query.let_ and OrderedQuery.let_ build (original, computed) through Seq.select/Ordered.select with an infallible inline closure, preserving T without Clone and with no with alias (D-06)"
    - "Form C continuation: group_by_into materializes q.seq.group_by(key).into_entries(), rewraps them in Query { seq: linq.from_vec(move entries) } and invokes the inline continuation immediately; into is f(q); both infallible and Query-only (D-04)"
    - "Ordered metadata-drop wrapper: OrderedQuery<T> holds only priv ordered: linq.Ordered<T>; ordering clauses return OrderedQuery<T>, every non-ordering clause delegates to o.ordered.* and wraps Query (or returns Map), dropping tie metadata exactly like eager Ordered (D-05)"

key-files:
  created: []
  modified:
    - src/query.blood
    - src/query_tests.blood
    - src/query_consumer_tests.blood

key-decisions:
  - "Query.group_by_into uses the single form C signature f: (move Query<(K, Vec<T>)>) -> Query<U> built from q.seq.group_by(key).into_entries() rewrapped via linq.from_vec; no alternate continuation forms and no fallible continuation variant (D-04)"
  - "OrderedQuery<T> wraps only priv ordered: linq.Ordered<T> with no accessor and no @derive(Copy); then_by*/order_by* return OrderedQuery while where/select/select_many/join/group_join/distinct/distinct_by/let_ return Query and group_by returns Map (tie metadata dropped), and no into/group_by_into exists on OrderedQuery (D-05)"
  - "Every clause and terminal is a direct delegation to public Seq/Ordered methods (q.seq.* / o.ordered.*) with ? on fallible where/select/first/each/aggregate; no access to Seq.items, Ordered.seq or Ordered.groups; linq.* qualified inside namespace linq.query (D-03, D-04, D-05, D-08)"
  - "Query.let_ and OrderedQuery.let_ project (T, U) through Seq.select/Ordered.select with an infallible inline closure, no T: Clone bound; let_ is canonical and no with alias was added (D-06)"
  - "TDD RED evidence recorded semantically for both tasks: Blood 0.0.23 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02 and 03-01..03-05 and 04-01 precedent"
  - "Shared requirement IDs DSL-02 and DSL-03 (also declared by sibling plan 04-03) stayed blocked by the ready-ids gate; none marked complete here, settling on 04-03"
  - "QOrd test fixture derives std.Hash in addition to the plan-listed Copy/Eq/Show/std.Default so OrderedQuery.distinct() (T: Eq + Hash) can be exercised in the metadata-drop parity test"

patterns-established:
  - "OrderedQuery metadata-drop surface mirrors eager Ordered: ordering clauses stay on OrderedQuery<T>, non-ordering clauses hop to Query/Map and then_by is unavailable afterwards (compile-time)"
  - "Continuation closures stay inline and immediate (invoked at call time, never stored), so capturing locals and chained/nested into and group_by_into all compile and stay infallible"
  - "Multi-line join/group_join/group_by_into signatures use one parameter per line (matching 04-RESEARCH Patterns 2 and 4)"

requirements-completed: [DSL-02, DSL-03]

coverage:
  - id: D1
    description: "Query.join/group_join with Query<I> inner, Query.distinct/distinct_by and Query.let_ tuple projection delegating eagerly to the Seq core with exact D-03/D-06 semantics and no with alias"
    requirement: "DSL-02"
    verification:
      - kind: unit
        ref: "src/query_tests.blood#query join and group_join parity"
        status: pass
      - kind: unit
        ref: "src/query_tests.blood#query distinct and let parity"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 110 passed failed=0 both modes after Task 1; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Query.group_by, Query.group_by_into form C and Query.into continuations, Query.order_by/order_by_descending and OrderedQuery<T> ordering refinements plus metadata-dropping non-ordering clauses (where/select/select_many/join/group_join/distinct/distinct_by/let_/group_by) with eager parity"
    requirement: "DSL-02"
    verification:
      - kind: unit
        ref: "src/query_tests.blood#query group_by and continuations parity"
        status: pass
      - kind: unit
        ref: "src/query_tests.blood#query into continuation captures"
        status: pass
      - kind: unit
        ref: "src/query_tests.blood#query ordered clauses and metadata drop"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 115 passed failed=0 both modes after Task 2; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D3
    description: "OrderedQuery 11 terminals with eager parity, empty/NotFound/default semantics, NaN ordering and fallible propagation, plus the consumer namespace typed linq.query.OrderedQuery<QCOrd> ordered chain"
    requirement: "DSL-03"
    verification:
      - kind: unit
        ref: "src/query_tests.blood#query ordered terminals and NaN"
        status: pass
      - kind: unit
        ref: "src/query_consumer_tests.blood#query consumer ordered query"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 115 passed failed=0 both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false

duration: "4 min (246 s)"
completed: 2026-12-26
status: complete
---

# Phase 04 Plan 02: Form Q Clause Vocabulary, Continuations and OrderedQuery<T> Summary

**Row, grouping/continuation and ordering clauses (`join`/`group_join`/`distinct*`/`let_`, `group_by`/`group_by_into` form C/`into`, `OrderedQuery<T>` with `then_by*` and full metadata-dropping delegates) delegating one-line to the eager `Seq`/`Ordered` core with eager parity across 115 tests**

## Performance

- **Duration:** 4 min (246 s)
- **Started:** 2026-12-26T19:55:04Z
- **Completed:** 2026-12-26T19:59:10Z
- **Tasks:** 2/2 completed
- **Files modified:** 3 (0 created, 3 modified)

## Accomplishments

- Task 1: extended `src/query.blood` with `Query.join`/`Query.group_join` (both taking `move inner: Query<I>`, moving `inner.seq` into the eager `Seq.join`/`Seq.group_join` call, exact `T: Clone + I: Clone` vs `I: Clone` bounds and `result: (move T, move I) -> R` / `(move T, move Vec<I>) -> R`), `Query.distinct`/`Query.distinct_by` and `Query.let_` (`q.seq.select({ move x => let u = f(x); (x, u) })`, no `T: Clone`, no `with` alias), each with `///` docs naming the C# analogue and immediate delegation; appended `QRow`/`QIn` fixtures, `q_rows`/`q_inner`/`q_opt_code`/`q_bucket_code` helpers and tests `query join and group_join parity` (outer-then-inner order, cartesian duplicate keys, empty inner/outer, `Option` key `None == None`, owned bucket order/lengths) and `query distinct and let parity` (first-occurrence distinct, per-key distinct_by, tuple projection, destructuring `each`, capturing `f`, non-Copy `str` element) (DSL-02, D-03, D-06, D-08, D-09).
- Task 2: extended `src/query.blood` with `Query.group_by`, `Query.group_by_into` (form C using `q.seq.group_by(key).into_entries()` + `linq.from_vec` and immediate `f(Query { ... })`), `Query.into` (`f(q)`), `Query.order_by`/`Query.order_by_descending`, `OrderedQuery<T>` (`priv ordered: linq.Ordered<T>`), ordering refinements `then_by`/`then_by_descending`/`order_by`/`order_by_descending`, metadata-dropping clauses `where`/`select`/`select_many`/`join`/`group_join`/`distinct`/`distinct_by`/`let_`/`group_by` (all delegating to `o.ordered.*`, returning `Query` or `Map`), and 11 terminals (`to_vec`, `count`, `count_where`, `any`, `any_where`, `all_where`, `first`, `first_opt`, `first_or_default`, `each`, `aggregate`) with `?` on fallible delegations; appended `QOrd`/`QF` fixtures, `q_orows`/`q_frows`/`q_ordered_fail_where` helpers and tests `query group_by and continuations parity`, `query into continuation captures`, `query ordered clauses and metadata drop`, `query ordered terminals and NaN`; added `QCOrd`/`qc_orows` and `query consumer ordered query` in `namespace consumer` (DSL-02, DSL-03, D-04, D-05, D-07, D-08, D-09).
- Full plan gate green: `blood check` → `ok: check`; `blood test` → `passed=115 failed=0`; `blood test --release` → `passed=115 failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; plan and task grep anchors exit 0; forbidden anchors (`OrderedQuery.into`, `OrderedQuery.group_by_into`, `into_try`, `Query.with`) absent; `package.blood`/`package.lock`/`blood-lint.json`/`AGENTS.md`/`docs/` unchanged; no `fn main` in `src/`.

## Task Commits

Each task was committed atomically (TDD RED → GREEN):

1. **Task 1 RED: Add failing row clause tests** - `72852fb` (test)
2. **Task 1 GREEN: Implement query row clauses** - `4c5fe5b` (feat)
3. **Task 2 RED: Add failing grouping ordered and consumer tests** - `d673acc` (test)
4. **Task 2 GREEN: Implement grouping continuations and ordered query** - `bea9d14` (feat)

**Plan metadata:** commit created after this file (`docs(04-02): complete clause vocabulary and ordered query plan`)

_Note: Both tasks are TDD (`tdd="true"`); each has a separate RED and GREEN commit and no REFACTOR commit was needed._

## TDD Gate Compliance

- Task 1 (`type="auto" tdd="true"`, behavior-adding): RED commit `72852fb` (`test(04-02): add failing row clause tests`) precedes GREEN commit `4c5fe5b` (`feat(04-02): implement query row clauses`).
  - **RED:** appended `QRow`/`QIn`, `q_rows`/`q_inner`/`q_opt_code`/`q_bucket_code` and tests `query join and group_join parity`, `query distinct and let parity`; `blood test` exited 2 with `refused=2` — `dot_call: distinct` at `src/query_tests.blood:374:20` and `dot_call: join` at `297:20` (listed=0 picked=110 executed=1 passed=108 failed=0 skipped=0 refused=2). Semantic assessment: intentional RED, both new tests are refused solely because `Query.join`/`group_join`/`distinct`/`distinct_by`/`let_` do not exist yet; the 108 prior tests passed.
  - **GREEN:** added the five clauses to `src/query.blood`; `blood check` ok, `blood test` 110 passed failed=0, `blood test --release` 110 passed, `blood lint` 0 findings; Task 1 grep anchor exits 0.
  - **RED evidence:** `.gsd/tdd-evidence/04-02/task1-red.json` (`gsd_run check tdd-red-evidence` → `INVALID_RED (invalid_record)` — Blood 0.0.23 output format unsupported, semanticAssessment recorded, matching Phase 1/02 and 03-01..03-05 and 04-01 precedent).
- Task 2 (`type="auto" tdd="true"`, behavior-adding): RED commit `d673acc` (`test(04-02): add failing grouping ordered and consumer tests`) precedes GREEN commit `bea9d14` (`feat(04-02): implement grouping continuations and ordered query`).
  - **RED:** appended `QOrd`/`QF` fixtures, `q_orows`/`q_frows`/`q_ordered_fail_where`, four ordered/continuation tests and the consumer ordered test; `blood test` exited 2 with `refused=1` — `[load] rejected unbound_name: linq.query.OrderedQuery` at `src/query_consumer_tests.blood:78:13` and `src/query_tests.blood:458:38` (listed=0 picked=0 executed=0 passed=0 failed=0 skipped=0 refused=1). Semantic assessment: intentional RED, the loader refuses both files solely because `linq.query.OrderedQuery` and the Task 2 API do not exist yet; no unrelated failures.
  - **GREEN:** added continuations, ordering entries, `OrderedQuery<T>`, its clauses and 11 terminals; `blood check` ok, `blood test` 115 passed failed=0, `blood test --release` 115 passed, `blood lint` 0 findings; Task 2 grep anchor exits 0.
  - **RED evidence:** `.gsd/tdd-evidence/04-02/task2-red.json` (`INVALID_RED (invalid_record)`, semanticAssessment recorded).
- No REFACTOR commit needed for either task.

## Files Created/Modified

- `src/query.blood` - added `Query.join`, `Query.group_join`, `Query.distinct`, `Query.distinct_by`, `Query.let_`, `Query.group_by`, `Query.group_by_into` (form C), `Query.into`, `Query.order_by`, `Query.order_by_descending`, `OrderedQuery<T>` struct, `OrderedQuery.then_by`/`then_by_descending`/`order_by`/`order_by_descending`, non-ordering `OrderedQuery` clauses (`where`, `select`, `select_many`, `join`, `group_join`, `distinct`, `distinct_by`, `let_`, `group_by`) and 11 `OrderedQuery` terminals; all with `///` docs naming C# analogues and immediate delegation/metadata-drop notes
- `src/query_tests.blood` - appended `QRow`/`QIn`/`QOrd`/`QF` fixtures, `q_rows`/`q_inner`/`q_orows`/`q_frows`/`q_opt_code`/`q_bucket_code`/`q_ordered_fail_where` helpers and six tests: `query join and group_join parity`, `query distinct and let parity`, `query group_by and continuations parity`, `query into continuation captures`, `query ordered clauses and metadata drop`, `query ordered terminals and NaN`
- `src/query_consumer_tests.blood` - appended `QCOrd`/`qc_orows` local fixtures and `query consumer ordered query` with typed `linq.query.OrderedQuery<QCOrd>` binding, `.then_by(...).select(...).to_vec()` chain

## Decisions Made

- `Query.group_by_into` uses the single form C signature `f: (move Query<(K, Vec<T>)>) -> Query<U>` built from `q.seq.group_by(key).into_entries()` rewrapped via `linq.from_vec`; no alternate continuation forms and no fallible continuation variant (D-04).
- `OrderedQuery<T>` wraps only `priv ordered: linq.Ordered<T>` with no accessor and no `@derive(Copy)`; `then_by*`/`order_by*` return `OrderedQuery`, while `where`/`select`/`select_many`/`join`/`group_join`/`distinct`/`distinct_by`/`let_` return `Query` and `group_by` returns `Map` (tie metadata dropped), and no `into`/`group_by_into` exists on `OrderedQuery` (D-05).
- Every clause and terminal is a direct delegation to public `Seq`/`Ordered` methods (`q.seq.*`/`o.ordered.*`) with `?` on fallible `where`/`select`/`first`/`each`/`aggregate`; no access to `Seq.items`, `Ordered.seq` or `Ordered.groups`; `linq.*` qualified inside `namespace linq.query` (D-03, D-04, D-05, D-08).
- `Query.let_` and `OrderedQuery.let_` project `(T, U)` through `Seq.select`/`Ordered.select` with an infallible inline closure, no `T: Clone` bound; `let_` is canonical and no `with` alias was added (D-06).
- TDD RED evidence recorded semantically for both tasks: Blood 0.0.23 test output format is unsupported by `gsd_run check tdd-red-evidence` (`INVALID_RED invalid_record`), matching Phase 1/02 and 03-01..03-05 and 04-01 precedent.
- Shared requirement IDs `DSL-02` and `DSL-03` (also declared by sibling plan 04-03) stayed blocked by the ready-ids gate; none marked complete here, settling on 04-03.
- `QOrd` test fixture derives `std.Hash` in addition to the plan-listed `Copy, Eq, Show, std.Default` so `OrderedQuery.distinct()` (`T: Eq + Hash`) can be exercised in the metadata-drop parity test.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 3 - Blocking] Added `std.Hash` derive to the `QOrd` test fixture**
- **Found during:** Task 2 GREEN (`src/query_tests.blood` check after implementing `OrderedQuery`)
- **Issue:** `OrderedQuery.distinct<T: std.Eq + std.Hash>` requires `QOrd: std.Hash`; the plan-listed `@derive(Copy, Eq, Show, std.Default)` on `QOrd` omitted `Hash`, so the `distinct` metadata-drop parity assertion failed `blood check` with `trait_impl: no impl of std.Hash for linq.QOrd` at `src/query_tests.blood:651:14`.
- **Fix:** Added `Hash` to the fixture derive list: `@derive(Copy, Eq, Hash, Show, std.Default)` on `priv struct QOrd`.
- **Files modified:** `src/query_tests.blood`
- **Verification:** `blood check` → `ok: check`; `blood test` and `blood test --release` → `passed=115 failed=0`; `blood lint` → `ok: 0 lint findings`.
- **Committed in:** `bea9d14` (Task 2 GREEN commit)

---

**Total deviations:** 1 auto-fixed (1 blocking)
**Impact on plan:** Negligible — only the test fixture derive list was extended so the plan's metadata-drop `distinct` parity coverage compiles; production API and semantics unchanged.

## Issues Encountered

- **TDD RED classifier format gap (same as Phase 1/02, 03-01..03-05 and 04-01):** `gsd_run check tdd-red-evidence` supports TAP/JUnit/swift-testing/unittest/go-test only; Blood 0.0.23 `blood test` output is detected as `format: unknown`, yielding `INVALID_RED (invalid_record)`. RED was validated semantically for both tasks: Task 1 exited 2 with `refused=2` naming missing `join`/`distinct`; Task 2 exited 2 with `refused=1` naming unbound `linq.query.OrderedQuery`. Evidence records with `semanticAssessment` are at `.gsd/tdd-evidence/04-02/task{1,2}-red.json` (ignored evidence directory).
- **Shared requirements DSL-02 and DSL-03 stayed blocked by ready-ids gate:** both are also declared by sibling plan `04-03` (no SUMMARY yet), so `requirements.ready-ids` returns `ready: []` with both in `blocked`; `REQUIREMENTS.md` is not marked complete here, matching the Phase 2 / 03-01..03-05 / 04-01 shared-ID precedent (settles on 04-03).
- **Sequential execution on main:** the repo uses `branching_strategy: none`; per the orchestrator's sequential-mode dispatch on the main working tree, the task commits were made directly on `main` (consistent with plans 01-01 through 04-01).

## Threat Flags

None — no new security-relevant surface. Plan mitigations implemented: T-04-05 all clauses delegate to the Phase 2 eager core so the inherited unseeded `std.Map`/`Set` HashDoS surface and NaN limitation apply unchanged (parity tests cover outcomes; docs caveat lands in 04-03); T-04-06 `group_by_into` and `into` take inline closures invoked immediately (`f(Query { seq: linq.from_vec(move entries) })` / `f(q)`), never stored, both infallible with no fallible variant, with tests for captured locals, chained/nested `into`, nested continuations, ordered continuation and empty input, and negative gate forbids continuation clauses on `OrderedQuery`; T-04-07 `OrderedQuery<T>` wraps only `linq.Ordered<T>`, `then_by*`/`order_by*` keep `OrderedQuery<T>`, every non-ordering clause delegates to `o.ordered.*` and returns `Query`/`Map` (metadata dropped), with metadata-drop, re-sort, empty and NaN parity tests; T-04-08 every clause is a direct call to a public `Seq`/`Ordered` method with no access to `Seq.items`/`Ordered.seq`/`Ordered.groups`, verified by eager-vs-DSL parity tests for every clause family and terminal; T-04-SC `package.blood`/`package.lock`/`blood-lint.json` untouched, `blood pkg lock --offline` → 9 verified dependencies, no `blood pkg add`, no `ffi`/`std.Unsafe`/`fn main`/`dbg`.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Form Q clause vocabulary is complete and proven on Blood 0.0.23: 115 tests pass in dev and release with 0 lint findings; `Query.join`/`group_join`/`distinct`/`distinct_by`/`let_`, `group_by`/`group_by_into` (form C)/`into`, and `OrderedQuery<T>` with all ordering refinements, metadata-dropping clauses and 11 terminals match eager parity, empty/NaN/fallible semantics and typed consumer usage.
- Ready for `04-03` (Form Q docs sync in `docs/contract.md`, `docs/operators.md`, `README.md` and the full Phase 4 gate), which will also settle the shared requirements `DSL-01`/`DSL-02`/`DSL-03`/`DSL-04`. No blockers.

---

## Self-Check: PASSED

- Created files exist: `src/query.blood`, `src/query_tests.blood`, `src/query_consumer_tests.blood`.
- Commits exist and are ancestors of HEAD: `72852fb`, `4c5fe5b`, `d673acc`, `bea9d14`.
- Frontmatter reconciliation: `plan_head_before` d73b986..`plan_head_after` bea9d14 count 4 = `commits: 4`.
- Plan verification commands pass: `blood check` ok; `blood test` failed=0 (115 passed); `blood test --release` failed=0 (115 passed); `blood lint` ok: 0 lint findings; `blood pkg lock --offline` 9 verified dependencies; plan anchor greps exit 0; forbidden `OrderedQuery.into`/`OrderedQuery.group_by_into`/`into_try`/`Query.with` absent; `package.blood`/`package.lock`/`blood-lint.json`/`AGENTS.md`/`docs/` unchanged; no `fn main` in `src/`.

---
*Phase: 04-method-chain-query-dsl*
*Completed: 2026-12-26*
