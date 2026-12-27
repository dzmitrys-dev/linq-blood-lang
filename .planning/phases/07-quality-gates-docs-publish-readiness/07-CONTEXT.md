# Phase 7: Quality Gates, Docs & Publish Readiness - Context

**Gathered:** 2026-12-27 (auto mode — `--auto`, recommended defaults)
**Status:** Ready for planning

<domain>
## Phase Boundary

Make `linq` documented, benchmarked, verified, and publish-ready as the standard Blood LINQ library (Blood 0.0.24): per-operator `///` docs and C# System.Linq mapping table, four runnable examples outside the library package, full test/lint/check gates (all four forms + parity/edge cases), reproducible allocation benchmarks (eager vs lazy vs direct loops), and release packaging (README install/Dep+Grant/dialects/limitations, `blood-resource.json`, MIT LICENSE, version tag, HOL/awesome-blood update, fresh-consumer `blood pkg add` smoke). Covers QUAL-01..QUAL-06. No new library functionality beyond doc/test/example/bench/publish artifacts.
</domain>

<decisions>
## Implementation Decisions

### Documentation & C# mapping (QUAL-01, QUAL-02)
- **D-01:** `docs/operators.md` carries the complete C# System.Linq → `linq` mapping table covering all operators across Forms E/L/Q/S, including overload differences, semantic notes, laziness/buffering, and explicit omissions (`Cast`, `OfType`, `LongCount`, `AsEnumerable`/`AsQueryable`, `ToArray`, System `Index`/`Range`); `docs/contract.md`, `docs/sql-builder.md`, README cross-link and stay consistent. `— Reversibility: reversible — docs.`
- **D-02:** Every public `pub` item (functions/methods/types/traits/variants/constants) has `///` documentation with C# analogue (where applicable), forms, laziness/buffering, failures, and a short example; add an automated doc-coverage audit (script/test or Blood tool) to detect undocumented `pub` items and fix gaps. `— Reversibility: reversible — docs/checks.`

### Examples & benchmarks (QUAL-03, QUAL-04, QUAL-05)
- **D-03:** Four runnable examples (E eager, L lazy, Q query DSL, S SQL builder + SQLite Memory execution) live **outside the library package** (workspace member `examples` or standalone example package(s) depending on `linq` by path/Git per probe); each compiles and runs/passes; library root package keeps no `main()`/`entry`; examples use only documented public APIs and required grants. `— Reversibility: reversible — examples.`
- **D-04:** Benchmarks (`bench_*` harness via `blood bench` in release `-O3` + `@budget` zero-allocation proofs) compare eager vs lazy vs direct loops (where/wake: where/select/filter_map/take/skip/map/take/to_vec) with allocation measurements (`--json` allocs/heap bytes/buffer copies, `std.perf` deltas), streaming operations confirmed via `@budget(max_heap_allocs: 0)`, buffering operators measured separately; document reproducible commands, environment (toolchain 0.0.24, Clang, CPU target `x86-64-v3`), and recorded results in `docs/benchmarks.md` (and optional committed baseline JSON via `--save`). `— Reversibility: reversible — benchmarks/docs.`
- **D-05:** Full quality gates: unfiltered `blood test` (dev and `--release`) green across all four forms including eager↔lazy/DSL parity and edge cases (empty/one/many/ties/NaN/overflow/ordering); `blood lint` zero findings; `blood check` clean; `blood pkg lock --offline` 9 verified deps; add missing edge/parity/property tests if audits reveal gaps (pkg/verify test dep already available). `— Reversibility: reversible — tests.`

### Publish readiness (QUAL-06)
- **D-06:** Release packaging: `README.md` covers installation (`blood pkg add github:dzmitrys-dev/linq-blood-lang@v0.1.0 --name linq`), consumer manifest `Dep { name: "linq", caps: [.Clock] }` + `Grant { via: ["linq", "sql"], caps: [.Clock] }` and adapter manifests (`sql.sqlite`, optional `sql.pg` test-only caveat), both dialects, all four forms, limitations, docs links; MIT `LICENSE` present; `package.blood` version `0.1.0`; `blood-resource.json` created per HOL schema and validated if tooling available. `— Reversibility: reversible — packaging/docs.`
- **D-07:** Release execution: annotated git tag `v0.1.0`; push `main` + tag to origin; fresh-consumer smoke in clean temp directory using `blood pkg add github:dzmitrys-dev/linq-blood-lang@v0.1.0 --name linq` (or path fallback only if GitHub fetch unavailable) with `blood check`/tests; update HOL/awesome-blood listing (update local `awesome-blood` clone/README status from WIP to published `linq` package, link tag; if external PR/commit is not possible without separate authorization, record exact prepared change + manual follow-up). `— Reversibility: costly — published tag/commit is public.`
- **D-08:** Milestone closure: complete Phase 7, update STATE/ROADMAP/REQUIREMENTS/PROJECT validations, run milestone completion/audit steps, and ensure git working tree/remote state is clean and pushed. `— Reversibility: costly — final release state.`

### Carried-forward locked decisions
- Phase 1–6 contracts/naming/semantics/ownership remain frozen; project on Blood 0.0.24; package `linq` MIT version 0.1.0; runtime dep only `pkg/sql`, test-only `verify`/`sql.sqlite`/`sql.pg`; `caps` ceiling omitted; no `main()` in library; docs in English for public Blood/HOL audience; `blood-lint.json` lexicon/affine config; `sql.pg` test-only unaudited crypto caveat; no new library features in Phase 7 beyond docs/tests/examples/benches/packaging.
</decisions>

<canonical_refs>
## Canonical References

- `.planning/REQUIREMENTS.md` — QUAL-01..QUAL-06 and all v1 requirements for final audit
- `.planning/ROADMAP.md` — Phase 7 goal/success criteria
- `.planning/STATE.md`, `.planning/PROJECT.md`, `AGENTS.md` — publishing conventions, HOL guide notes, stack/toolchain (0.0.24)
- `.planning/research/{STACK,FEATURES,PITFALLS,SUMMARY}.md` — publishing/CI/benchmark guidance (PITFALLS 16 benchmarks, 15 lint/naming, 10 publish/caps)
- `.planning/phases/01..06` — CONTEXT/RESEARCH/VERIFICATION/docs for full coverage audit
- `README.md`, `docs/operators.md`, `docs/contract.md`, `docs/sql-builder.md`, `LICENSE`, `package.blood`, `package.lock`, `blood-lint.json`, `src/bench*.blood` (if any), `src/*.blood`
- Local `awesome-blood` clone `/home/dzmitry/Coding/awesome-blood/README.md`; `blood-resource.json` schema referenced in AGENTS.md
- Blood 0.0.24 CLI help/guides (`blood bench`, `blood pkg add`, `blood guide packages`, `blood guide perf`)
</canonical_refs>

<code_context>
## Existing Code Insights

- Blood 0.0.24; 206 tests green (dev+release); `blood lint` 0 findings; `blood pkg lock --offline` 9 verified deps; all four forms implemented in `src/*.blood` (`namespace linq`, `linq.iter`, `linq.query`, `linq.sql`); docs `README.md`, `docs/contract.md`, `docs/operators.md`, `docs/sql-builder.md`, MIT `LICENSE`, `package.blood` (version 0.1.0, caps omitted).
- Existing lazy budget tests (`src/lazy_budget_tests.blood`, policy budgets) already use `@budget(max_heap_allocs: 0)`; no `bench_*` functions yet; no workspace/examples directory; no `blood-resource.json`; no v0.1.0 tag yet.
- Integration: add workspace/examples outside library package; optionally `src/bench.blood` in package or bench workspace member (probe which `blood bench` discovers without polluting library public API); docs updates; `blood-resource.json`; release tag/push/consumer smoke/awesome-blood update. `package.blood`/`package.lock` dependency set unchanged.
</code_context>

<specifics>
## Specific Ideas

Auto mode selected recommended defaults; exact 0.0.24 workspace/example layout and path/Git dep syntax, `blood bench` placement/signature behavior, `blood-resource.json` schema validation, benchmark harness/output artifacts, HOL/awesome-blood update mechanics, and fresh Git consumer smoke availability probe-verified in `07-RESEARCH.md` and fixed by planner.
</specifics>

<deferred>
## Deferred Ideas

- CI workflow file/GitHub Actions pipeline (optional; not required by QUAL unless research shows needed); v2 features/backlog; live PostgreSQL CI; advanced SQLX/NETM/CONV items. None added to Phase 7 scope.
</deferred>
