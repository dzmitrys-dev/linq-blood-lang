# Project Retrospective

*A living document updated after each milestone. Lessons feed forward into future planning.*

## Milestone: v0.1.0 — Initial Release

**Shipped:** 2026-12-27
**Phases:** 7 | **Plans:** 38 | **Tasks:** 86 | **Commits:** 300+ | **Sessions:** multi-agent GSD sessions

### What Was Built
- One `linq` package exposing four API forms for Blood 0.0.24: eager `Seq<T>` (Form E), lazy `Lazy<I,T>` over `std.Iter` (Form L), method-chain `Query<T>`/`OrderedQuery<T>` DSL (Form Q), and typed SQL builder over `pkg/sql` (`SelectQ`/`InsertQ`/`UpdateQ`/`DeleteQ`, execution helpers, transactions) for SQLite and PostgreSQL (Form S).
- 409 public `fn` documented with C# System.Linq mappings/omissions, `///` coverage gated by `scripts/doc_audit.py` (492 items, gates A–F + fail-closed CLI), semantic contract and per-form guides.
- Four runnable examples in an `examples` workspace member, 220 tests (dev + release, incl. parity/property/`@budget` zero-allocation proofs), 0 lint findings, 29 deterministic benchmarks with baseline JSON, `blood-resource.json` manifest, MIT LICENSE, annotated tag `v0.1.0`, and validated fresh-consumer install from GitHub.

### What Worked
- Research-first probes against the installed Blood 0.0.24 toolchain before implementation (nullable `Option`, `sql.Query`, caps/grants, `@budget`, `blood bench`, workspace behavior) prevented dead-end architectures.
- GSD phase loop with verifier + deep code review caught real defects: Phase 6 CR-01/CR-02 (`UpdateQ.to_query_for` scanner/overflow, `DeleteQ` comment swallowing RETURNING) and Phase 7 WR-01..WR-05 (trait methods outside mapping gate, wrong doc examples, missing `--caps Clock`, doc-audit fail-open CLI).
- `@budget(max_heap_allocs: 0)` and `blood bench --json` made allocation claims executable rather than aspirational; `sql.sqlite.Memory` + `sql.Recorder` proved SQL behavior without external servers.
- Fresh-consumer smoke from the real GitHub tag caught a root-only capability leak (`src/bench.blood` requiring `std.sys.Host`), which would have broken every consumer's `blood check`.

### What Was Inefficient
- `src/bench.blood` shipped in the library package on the first tag and had to be moved to `examples/src/bench.blood`, forcing an authorized re-cut of `v0.1.0` and a second consumer smoke.
- Review-driven doc/script fixes after Phase 7 verification made phases 01–06 verification fingerprints stale, requiring six parallel verifier refreshes before milestone close.
- Blood 0.0.24 test output was not parsable by the GSD TDD-red evidence checker; RED evidence had to be recorded semantically across phases.
- Milestone-complete CLI archived phase dirs and wrote `MILESTONES.md` but left final ROADMAP reorganization / `REQUIREMENTS.md` removal / retrospective to manual workflow steps, and generated a duplicated milestone name until corrected.

### Patterns Established
- Consuming `Seq<T>` (`move self`) over owned `Vec<T>`; `linq.from_*` + `Seq.from_*` source constructors; `_where` predicate suffix; no `all()` alias; non-generic `linq.Error` + `std.NotFound`/`std.Overflow`.
- Lazy adapters as concrete generic structs with capture-free `fn` pointers and `Pred`/`MapFn`/`FilterMapper` policy traits; buffering adapters explicit and measured; terminal closures inline (capturing allowed).
- SQL builder composes `pkg/sql` `sql.Query`/`sql.Update`/`sql.Col<T>` with bound params only, deferred first-error-wins, dialect gates via `DialectCaps`, build-time bind-limit checks, and `sql.pg` test-only (never runtime dep).
- Keep runnable examples and benchmarks out of the library package; pin toolchain in workspace root; omit `caps` ceiling so consumers can grant `.Clock`; verify fresh consumers from an actual tag before declaring release ready.
- Doc examples are executable evidence: probe or test each `Example:` output, and enforce coverage via deterministic doc-audit gates with script tests.

### Key Lessons
1. Run a fresh-consumer `blood pkg add` + `blood check` smoke on the release tag *before* announcing/tagging, or be prepared to re-cut the tag; capability requirements of helper code leak to consumers immediately.
2. Any post-verification change to shared docs/manifests invalidates earlier phase fingerprints — batch review fixes before verification refresh, or expect parallel re-verification work.
3. Public trait methods count as public API for documentation/mapping gates; exclude nothing silently and make audit CLIs fail closed.
4. For a pre-alpha language, pin `toolchain` in the root workspace and re-validate package/workspace capability edges with probes on every compiler bump.

### Cost Observations
- Model mix: DeepSeek V4.1 Flash orchestrator with specialist GSD subagents (researcher, planner, executor, verifier, code-reviewer, code-fixer, integration-checker).
- Sessions: 7 phases executed autonomously; 300+ commits over 2026-12-26 → 2026-12-27.
- Notable: parallel verifier refresh (6 agents) and parallel phase waves cut wall-clock time; deep code review + fresh-consumer probes provided the highest bug-finding value per token.

---

## Cross-Milestone Trends

### Process Evolution

| Milestone | Sessions | Phases | Key Change |
|-----------|----------|--------|------------|
| v0.1.0 | multi-agent | 7 | Research-first probes + verifier/review gates + real GitHub-tag consumer smoke |

### Cumulative Quality

| Milestone | Tests | Coverage | Zero-Dep Additions |
|-----------|-------|----------|--------------------|
| v0.1.0 | 220 (dev+release) | doc-audit 492 public items, 0 gaps | runtime deps: only pkg/sql (test-only: verify, sql.sqlite, sql.pg) |

### Top Lessons (Verified Across Milestones)

1. Validate the release artifact from a clean consumer in a real downloaded tag — root-workspace checks cannot catch capability leaks.
2. Keep executable evidence (`@budget`, golden SQL, property tests, runnable doc examples) in the same repo as the claims.
