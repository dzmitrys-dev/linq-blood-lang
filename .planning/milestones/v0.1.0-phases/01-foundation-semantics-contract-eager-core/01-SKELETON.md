# Walking Skeleton — linq

**Phase:** 1
**Generated:** 2026-12-26
**Phase:** Foundation, Semantics Contract & Eager Core (Mode: mvp)

> Adaptation note: `linq` is a pure Blood 0.0.23 library package, not a web application. This Walking Skeleton records the thinnest end-to-end working library slice (repo scaffold + package manifest/lock + lint config + minimal `Seq<T>` pipeline + passing check/test/lint gates) and explicitly marks routing / UI / database / deployment sections N/A with reasons. No out-of-scope web/UI/DB tasks are invented.

## Capability Proven End-to-End

> A Blood 0.0.23 consumer can resolve the `linq` package and run an eager `Seq<T>` pipeline — `linq.from_vec(std.slice.to_vec([1u64, 2, 3, 4])).where { x => x > 2 }.select { move x => x * 10 }.to_vec()` → `[30, 40]` — with `blood pkg lock --offline` (9 verified dependencies), `blood check`, `blood test`, and `blood lint` green at `ok: 0 lint findings`.

The first proven slice is Plan `01-01`, Task 1 (`type="tracer"`): manifest + generated lock + lint config + `namespace linq` core (`Error.DuplicateKey`, opaque `Seq<T>`, `from_vec` + `Seq.from_vec`, `where`, `select`, `to_vec`) + a real end-to-end test, committed before any expansion task.

## Architectural Decisions

| Decision | Choice | Rationale |
|---|---|---|
| Toolchain | Blood 0.0.23, pinned `toolchain: "0.0.23"` in root `package.blood`; host Clang 16+ (21.1.8 installed) | Only installed/verified toolchain; pre-1.0 has no back-compat, so pin and re-check `std.sig`/`pkg.sig` on bumps |
| Package layout | Single root package `linq` (`package.blood`, `src: "src"`, `namespace linq`), no workspace in Phase 1 | Simplest consumer install (`blood pkg add github:... --name linq`); workspace deferred to Phase 7 for runnable examples |
| Core shape | Opaque `pub struct Seq<T> { priv items: Vec<T> }`; free `linq.from_*` constructors + `Seq.from_*` companions; inherent generic `move s: Seq<T>` methods | Blood forbids extension traits/blanket impls and shadows std inherent names; consuming wrapper gives zero-clone pipelines (D-01, D-06, D-08) |
| Runtime dependency | Only `pkg/sql` (`Dep { name: "sql", source: .Blood, caps: [.Clock] }`) | PKG-01 constraint; future typed SQL builder uses it (Phases 5–6); Phase 1 eager core does not call it |
| Test-only dependencies | `pkg/verify` (no caps), `pkg/sql.sqlite` (`[.Clock,.Fs,.Stdio]`), `pkg/sql.pg` (`[.Clock,.Fs,.Net,.Random]`) + 4 `Grant` rows; all `test_only: true` in `package.lock` | PKG-01 / SQL-12; consumers never fetch test deps; `sql.pg` crypto/TLS is unaudited and test-only |
| Capability ceiling | `caps: [.Clock, .Fs, .Stdio, .Net, .Random]` | Verified minimal non-empty ceiling covering all test-dep grants; `caps: []` is refused; grants exist only for test deps (T-01-02) |
| Error surface | Public non-generic `enum linq.Error { DuplicateKey }` (`@derive(Copy, Eq, Show)`); reuse `std.NotFound` for empty `first`/`last`; `std.Overflow` reserved for Phase 2 `sum` | Single domain error enum with unit variants, no payload (D-11) |
| Naming contract | Canonical `snake_case` System.Linq names, one operator per operation, `_where` predicate suffix, `filter_map` sole addition, no aliases | Frozen in `docs/operators.md`; keeps all four forms aligned (PKG-03, D-15, D-16) |
| Lint policy | `blood-lint.json` = `{"lexicon": true, "allow": []}`; `any`/`all_where` use `for ... else`; test fixtures `@derive(Copy)` (or `"affine"` if a struct is intentionally move-only) | Zero-finding gate includes `unmarked_copy` and `manual_for_else` (PKG-02) |
| Test layout | Sibling `src/source_tests.blood`, `src/pipeline_tests.blood`, `src/terminal_tests.blood`, `src/edge_tests.blood` (+ `src/skeleton_tests.blood`); shared fixtures declared once in `src/source_tests.blood` | `blood test` auto-discovers `*_tests.blood`; zero framework install; unique test titles across files |
| Local gate command | `blood pkg lock --offline && blood check && blood test && blood test --release && blood lint` | Library equivalent of "runs on dev environment": no deploy target; full suite is deterministic and ~30s |

## Stack Touched in Phase 1

- [x] Project scaffold (package manifest + lock + lint config + LICENSE + README) — Plans 01-01, 01-02
- [ ] Routing — **N/A**: pure Blood library package, no HTTP/server/UI routes; public surface is `linq.from_*` + `Seq<T>` methods
- [ ] Database — **N/A**: Phase 1 is a pure in-memory eager core; `pkg/sql` is only a locked runtime dependency for Phases 5–6
- [ ] UI — **N/A**: no user interface; typed library API only
- [x] Deployment — replaced by the documented local gate command above (`blood` library package has no deploy target; publishing is Phase 7)
- [x] Test runner (`blood test`, sibling `*_tests.blood`) and linter (`blood lint`) wired and green
- [x] Contract docs (`docs/contract.md`, `docs/operators.md`) freeze the naming/semantics contract for later phases

## Explicit N/A Sections (library-phase adaptation)

| Generic Walking-Skeleton section | Status | Reason |
|---|---|---|
| Routing (at least one real route) | N/A | A Blood library has no routes; the "entry point" is the public `linq.from_*` / `Seq<T>` API. |
| Database (real read + write) | N/A | Phase 1 has no storage; `sql.sqlite`/`sql.pg` are locked test deps only, exercised from Phase 5–6. |
| UI (interactive element wired to API) | N/A | No user interface exists in a query library. |
| Deployment (dev environment) | Replaced | No deployment target for a library package; the local full-stack run command is `blood pkg lock --offline && blood check && blood test && blood lint`. |
| Auth / session / external service | N/A | No auth, sessions, network, or external services in Phase 1; threat model covers supply chain, capability ceiling, UTF-8 and arithmetic safety. |

## Out of Scope (Deferred to Later Slices)

- **Phase 1 exclusions:** no `linq.from(...)` single entry (the `from_*` family is the entry, D-01); no `from_range(start, end)` (D-04); no `all()` (D-16); no `filter`/`map`/`fold`/`reduce` aliases; no `map_ref`; no `first_or`/`last_or_default`; no `*_cloned` variants; no `linq.Num`, `order_by`, `group_by`, `join`, set operations, `single*`, `element_at*`, `take_while`/`skip_while`, `select_many`, `zip`, `chunk`, `range`/`repeat`/`empty`, fallible callbacks, `[T]` helpers (all Phase 2); no lazy `std.Iter` core (Phase 3); no query DSL (Phase 4); no SQL builder/execution (Phases 5–6); no benchmarks/examples/publish metadata (Phase 7).
- **No `main()` / `entry`** in the library package; runnable examples live outside the library package (Phase 7 workspace/examples).
- **No compiler fork, macros, `dyn`, stored capturing closures, generators, `ffi`, `std.Unsafe`, `dbg`.**

## Subsequent Slice Plan

Each later phase adds one vertical slice on top of this skeleton without altering its architectural decisions:

- **Phase 2 — Eager Operator Breadth & Native Sources:** `order_by`/`then_by`/`reverse`, `group_by`/`to_lookup` ordering, `join`/`group_join`/`zip`, `distinct*`/set ops, `single*`/`element_at*`/`take_while`/`skip_while`, `linq.Num` + `sum`/`average`, `range`/`repeat`/`empty`, fallible callbacks, `collect_result`, `[T]` free functions / scalar extension trait.
- **Phase 3 — Lazy `std.Iter` Core:** `linq.iter.from`, streaming adapters with `@budget(max_heap_allocs: 0)`, buffering adapters, terminals with inline closures, `Lazy<I,T>` one-shot semantics, Result-item core.
- **Phase 4 — Method-Chain Query DSL:** `linq.query.from(...)` clauses (`from`, `where`, `select`, `select_many`, `join`, `group_join`, `group_by`, `order_by`, `let_`, `into`), parity tests with eager `Seq<T>`.
- **Phase 5 — Typed SQL Builder Core:** typed table/column model over `@derive(sql.Table)`/`sql.Col<T>`, typed predicates, SELECT builder, joins, grouping, extended SQL (subqueries/CTEs/set ops/scalar expressions), `build(dialect)`/`to_sql(dialect)`.
- **Phase 6 — SQL Writes, Execution & Transactions:** insert/update/delete/upsert with guards and returning, `exec`/`query_as`/`scalar*`, transactions, SQLite in-memory + PostgreSQL backends, `linq.iter`/`linq.query`/`linq.sql` modules all exposed from one package.
- **Phase 7 — Quality Gates, Docs & Publish Readiness:** full `blood test`/`blood lint` gates, per-operator `///` docs + full C# mapping table, four runnable examples, benchmarks with allocation measurements, README/`blood-resource.json`/MIT/version tag/publish smoke.

## Invariants Later Phases Must Preserve

- `Seq<T>` stays an opaque consuming (`move s: Seq<T>`) zero-clone wrapper; no `*_cloned` variants (D-06, D-08).
- Constructor ownership table (D-05) and callback ownership table (D-07, D-14 key-borrow/value-move) remain as documented in `docs/contract.md`.
- Empty-sequence rules, `std.NotFound` failures, `linq.Error.DuplicateKey`, tie-first ordering and NaN/std semantics stay as tested (D-09..D-14).
- Naming vocabulary: one canonical `snake_case` operator per operation, `_where` predicate suffix, `filter_map` only addition, no aliases (PKG-03, D-15, D-16).
- Manifest boundary stays: runtime dep only `pkg/sql`; `sql.pg`/`pg`/`tls` test-only; non-empty caps ceiling; no `main()`/entry in the library package; `package.lock` committed (PKG-01).
- `blood check`, `blood test`, `blood test --release`, `blood lint` (`ok: 0 lint findings`) stay green (PKG-02).

## Walking Skeleton Plan Map

| Plan | Wave | Skeleton contribution |
|---|---|---|
| `01-01-PLAN.md` | 1 | **Tracer task 01-01-01**: package manifest/lock/lint config + minimal `from_vec → where → select → to_vec` end-to-end with passing gate; task 01-01-02 adds all 8 source constructors |
| `01-02-PLAN.md` | 2 (parallel with 01-03) | `docs/contract.md`, `docs/operators.md`, `README.md` skeleton, MIT `LICENSE` |
| `01-03-PLAN.md` | 2 | pipeline operators `filter_map`/`index`/`take`/`skip` + `any`/`any_where`/`all_where`/`count`/`count_where` |
| `01-04-PLAN.md` | 3 | `first*`/`last*`/`find`/`find_map`/`position` + `min`/`max`/`min_by`/`max_by`/`aggregate` |
| `01-05-PLAN.md` | 4 | `to_map`/`to_set`/`to_lookup`/`each` + edge-coverage suite + full phase gate |
