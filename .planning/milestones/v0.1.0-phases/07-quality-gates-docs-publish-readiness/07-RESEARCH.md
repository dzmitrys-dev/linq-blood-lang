# Phase 07: Quality Gates, Docs & Publish Readiness - Research

**Researched:** 2026-12-27
**Domain:** Blood 0.0.24 library documentation, runnable examples, allocation benchmarks, quality gates, and release/publish readiness
**Confidence:** HIGH (mechanics, commands and outputs probe-verified on installed toolchain; documentation and benchmark content scope contains design choices flagged in Open Questions)

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
- **D-01:** `docs/operators.md` carries the complete C# System.Linq → `linq` mapping table covering all operators across Forms E/L/Q/S, including overload differences, semantic notes, laziness/buffering, and explicit omissions (`Cast`, `OfType`, `LongCount`, `AsEnumerable`/`AsQueryable`, `ToArray`, System `Index`/`Range`); `docs/contract.md`, `docs/sql-builder.md`, README cross-link and stay consistent. `— Reversibility: reversible — docs.`
- **D-02:** Every public `pub` item (functions/methods/types/traits/variants/constants) has `///` documentation with C# analogue (where applicable), forms, laziness/buffering, failures, and a short example; add an automated doc-coverage audit (script/test or Blood tool) to detect undocumented `pub` items and fix gaps. `— Reversibility: reversible — docs/checks.`
- **D-03:** Four runnable examples (E eager, L lazy, Q query DSL, S SQL builder + SQLite Memory execution) live **outside the library package** (workspace member `examples` or standalone example package(s) depending on `linq` by path/Git per probe); each compiles and runs/passes; library root package keeps no `main()`/`entry`; examples use only documented public APIs and required grants. `— Reversibility: reversible — examples.`
- **D-04:** Benchmarks (`bench_*` harness via `blood bench` in release `-O3` + `@budget` zero-allocation proofs) compare eager vs lazy vs direct loops (where/wake: where/select/filter_map/take/skip/map/take/to_vec) with allocation measurements (`--json` allocs/heap bytes/buffer copies, `std.perf` deltas), streaming operations confirmed via `@budget(max_heap_allocs: 0)`, buffering operators measured separately; document reproducible commands, environment (toolchain 0.0.24, Clang, CPU target `x86-64-v3`), and recorded results in `docs/benchmarks.md` (and optional committed baseline JSON via `--save`). `— Reversibility: reversible — benchmarks/docs.`
- **D-05:** Full quality gates: unfiltered `blood test` (dev and `--release`) green across all four forms including eager↔lazy/DSL parity and edge cases (empty/one/many/ties/NaN/overflow/ordering); `blood lint` zero findings; `blood check` clean; `blood pkg lock --offline` 9 verified deps; add missing edge/parity/property tests if audits reveal gaps (pkg/verify test dep already available). `— Reversibility: reversible — tests.`
- **D-06:** Release packaging: `README.md` covers installation (`blood pkg add github:dzmitrys-dev/linq-blood-lang@v0.1.0 --name linq`), consumer manifest `Dep { name: "linq", caps: [.Clock] }` + `Grant { via: ["linq", "sql"], caps: [.Clock] }` and adapter manifests (`sql.sqlite`, optional `sql.pg` test-only caveat), both dialects, all four forms, limitations, docs links; MIT `LICENSE` present; `package.blood` version `0.1.0`; `blood-resource.json` created per HOL schema and validated if tooling available. `— Reversibility: reversible — packaging/docs.`
- **D-07:** Release execution: annotated git tag `v0.1.0`; push `main` + tag to origin; fresh-consumer smoke in clean temp directory using `blood pkg add github:dzmitrys-dev/linq-blood-lang@v0.1.0 --name linq` (or path fallback only if GitHub fetch unavailable) with `blood check`/tests; update HOL/awesome-blood listing (update local `awesome-blood` clone/README status from WIP to published `linq` package, link tag; if external PR/commit is not possible without separate authorization, record exact prepared change + manual follow-up). `— Reversibility: costly — published tag/commit is public.`
- **D-08:** Milestone closure: complete Phase 7, update STATE/ROADMAP/REQUIREMENTS/PROJECT validations, run milestone completion/audit steps, and ensure git working tree/remote state is clean and pushed. `— Reversibility: costly — final release state.`

### Carried-forward locked decisions
- Phase 1–6 contracts/naming/semantics/ownership remain frozen; project on Blood 0.0.24; package `linq` MIT version 0.1.0; runtime dep only `pkg/sql`, test-only `verify`/`sql.sqlite`/`sql.pg`; `caps` ceiling omitted; no `main()` in library; docs in English for public Blood/HOL audience; `blood-lint.json` lexicon/affine config; `sql.pg` test-only unaudited crypto caveat; no new library features in Phase 7 beyond docs/tests/examples/benches/packaging.

### the agent's Discretion
CONTEXT.md has no separate Discretion section (auto mode locked D-01..D-08). Probe-verified layout/mechanism choices and recommendations are recorded below and in `## Open Questions`.

### Deferred Ideas (OUT OF SCOPE)
- CI workflow file/GitHub Actions pipeline (optional; not required by QUAL unless research shows needed); v2 features/backlog; live PostgreSQL CI; advanced SQLX/NETM/CONV items. None added to Phase 7 scope.
</user_constraints>

<phase_requirements>
## Phase Requirements

| ID | Description | Research Support |
|----|-------------|------------------|
| QUAL-01 | Таблица соответствия C# System.Linq → `linq` в документации, включая отличия перегрузок, семантические заметки и omissions (`Cast`, `OfType`, `LongCount`, `AsEnumerable`/`AsQueryable`, `ToArray`, `Index`/`Range`) | Mapping/omissions already present in `docs/operators.md`; probe-audit shows all 409 public functions appear, only 5 Form S type names (`CompareOp`, `ConflictMode`, `Cte`, `SetOp`, `TextKind`) are absent. Final cross-link/anchor audit needed. See `## Code Examples`/`## Validation Architecture`. |
| QUAL-02 | `///`-документация на каждый публичный оператор (C#-аналог, формы, laziness/buffering, failures, пример) | Full quantitative gap audit below: 459 top-level pub items + 16 trait methods; 3 trait methods undocumented; 96 items lack C# mention; 8 failing fns lack failure notes; 16/72 lazy items lack laziness/buffering wording; 455/459 lack an example; zero fenced examples. Automated audit mechanism designed (script or Blood test). |
| QUAL-03 | Четыре запускаемых примера (E/L/Q/S), компилируются и проходят; живут вне библиотечного пакета (tests/workspace) | Workspace layout probed end-to-end: root `workspace.blood` with `members: [".", "examples"]`, examples `.Path { path: ".." }` dep, SQLite Memory SQL example runs (`sql rows: 1`), eager example runs (`eager sum: 6`); root check/test/lint/lock remain green; consumer fetch unchanged (2 deps). See Architecture Patterns. |
| QUAL-04 | Тесты: `blood test` проходит по всем формам, parity-тесты (eager vs lazy/DSL), edge-cases (empty/one/many/ties/NaN/overflow/ordering), `blood lint` чистый | Current gates 206/206 dev+release, lint 0; Query DSL↔eager parity has 59 assertions; **no** eager↔lazy parity tests and **no** `verify.property` tests (verify test dep unused). Verified property-test syntax works on 0.0.24. See Validation Architecture + gaps. |
| QUAL-05 | Бенчмарки с замерами аллокаций: eager vs lazy vs прямые циклы; streaming-операции подтверждены `@budget`, буферизующие измеряются отдельно; воспроизводимо через `blood bench`/`profile` | `blood bench` probe-verified: private `bench_*` in `src/bench.blood` discovered; `--json` reports `allocs_per_iter`/`heap_bytes_per_iter`/`buffer_copies_per_iter`; `--save`/`--compare` works with deterministic checksum; existing 9 `@budget(max_heap_allocs: 0)` wrappers and buffering allocation assertions exist. See Code Examples/Patterns. |
| QUAL-06 | Готовность к публикации: README (установка, manifest `Dep`/`Grant`, оба диалекта, ограничения), `blood-resource.json`, MIT `LICENSE`, версионный тег, обновление HOL/awesome-blood, smoke-тест `blood pkg add` у свежего потребителя | GitHub auth/push dry-run works; tag `v0.1.0` absent (expected); `blood pkg add github:` flow probed (Grant approval required first; `--caps Clock` needed to emit `caps`); source-less `Dep { name: "linq", caps: [.Clock] }` **fails** without `.Git` source — README fix required; `blood-resource.json` candidate validated OK by upstream HOL validator; upstream awesome-blood checks passed with prepared line; local awesome-blood clone is unrelated non-fork. |
</phase_requirements>

## Summary

Phase 7 closes the quality bar on top of a complete implementation: all four forms (Form E eager, Form L lazy `linq.iter`, Form Q query DSL `linq.query`, Form S typed SQL `linq.sql`) are implemented in `src/*.blood` on Blood 0.0.24, with 206/206 tests green in dev and `--release`, `blood check` `ok: check`, `blood lint` `ok: 0 lint findings`, and `blood pkg lock --offline` `pkg: 9 verified dependencies` `[VERIFIED: command outputs 2026-12-27]`. The remaining work is documentation depth, four runnable examples, benchmark harness/docs, parity/property tests, and release mechanics.

The probes establish every uncertain mechanism. A root `workspace.blood` with `members: [".", "examples"]` + `toolchain: "0.0.24"` works for a root package while keeping `package.blood` at the repo root; examples use `Dep { name: "linq", source: .Path { path: ".." }, caps: [.Clock] }` and run on Blood 0.0.24 (`blood run examples.eager.main` → `eager sum: 6`; `blood run examples.sql.main` → `sql rows: 1`). Costs: `toolchain` moves out of `package.blood` into `workspace.blood`, and if the SQL example depends on `sql.sqlite` as a runtime member dep, `package.lock` drops `test_only: true` on `bsqlite`/`sql.sqlite` (still 9 verified deps); consumer fetch still reports `pkg: 2 verified dependencies` + `ok: check`. Private `fn bench_*(mut b: std.perf.Bencher) -> u64` in `src/bench.blood` is discovered by `blood bench` without adding public API. The HOL `blood-resource.json` schema and offline validator are available in an upstream clone of `hashgraph-online/awesome-blood`; a candidate manifest validates `OK`. The local `/home/dzmitry/Coding/awesome-blood` clone is NOT a fork of upstream and cannot open the listing PR; the official list (`hashgraph-online/awesome-blood`, read-only to us) needs a README line added in `Standard Library & Packages` between `hemocharts` and `procnet`, which passes upstream `catalog check` and `contribution validate --base-ref origin/main`.

**Primary recommendation:** Plan Phase 7 as six workstreams in this order: (1) docs overhaul + doc-audit script; (2) root workspace + `examples` member with four examples (E/L/Q/S) + example tests; (3) private `bench_*` suite in `src/bench.blood` + `docs/benchmarks.md` + optional `benchmarks/baseline.json`; (4) parity + `pkg/verify` property tests; (5) `blood-resource.json`, README/limitations/install fixes, annotated tag `v0.1.0`, push, fresh-consumer smoke, awesome-blood PR/diff (explicit authorization checkpoint); (6) milestone closure — refresh stale verifications for phases 1–6 after docs/manifest edits, run audit-milestone, then `milestone complete v0.1.0 --confirm`, final clean push.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|--------------|----------------|-----------|
| Per-operator `///` docs + C# mapping tables | Library source (`src/*.blood`) + `docs/operators.md` | README/docs links | Docs live beside declarations (compiler-retrievable via `blood show --docs`) and in the human mapping table; audit script reads both. |
| Automated doc-coverage audit | Repo dev script (`scripts/doc_audit.py`) or Blood test | Phase gate command | No Blood lint rule exists for missing docs; independent text parser is deterministic and fast. |
| Four runnable examples (E/L/Q/S) | Workspace member `examples` (program package) | Root workspace + path dep | Library package must stay free of `main`/`entry`; examples are programs under their own `package.blood`. |
| Allocation benchmarks | Library package `src/bench.blood` (`bench_*` functions) | `docs/benchmarks.md` + optional baseline JSON | `blood bench` discovers `bench_*` in package sources (including private fns); benchmark inputs/results documented in docs. |
| Streaming zero-allocation proofs | Existing `src/lazy_budget_tests.blood` (`@budget`) | `blood test` | Budgets must stay in test suite; proven zero allocation for streaming adapters. |
| Buffering allocation measurements | Existing `src/lazy_buffer_tests.blood` (`std.perf.heap_allocs()` deltas) | Benchmark docs | Buffering adapters explicitly allocate; measured not claimed. |
| Parity/property tests | `src/*_tests.blood` (new parity/property files) | `pkg/verify` test dep | Differential and algebraic laws use existing test framework; `verify.property` works on 0.0.24. |
| Release packaging (`blood-resource.json`, README, LICENSE) | Repository root | HOL/awesome-blood listing | Root manifest is read by HOL/awesome-blood; README is public install surface. |
| Release tag / consumer smoke | Git remote `origin` (`github.com/dzmitrys-dev/linq-blood-lang`) | Fresh temp consumer package | Annotated `v0.1.0` tag is the package manager reference; consumer smoke proves `blood pkg add`. |
| HOL/awesome-blood update | External repo `hashgraph-online/awesome-blood` (fork/PR) | Prepared diff in repo docs/SUMMARY | We have no write access to upstream; PR requires fork + stars + explicit authorization. |
| Milestone closure | `.planning/` artifacts + GSD CLI (`phase complete`, `milestone complete`) | Git push / clean tree | GSD commands enforce verification and archive rules; prior verification digests must be refreshed. |

## Standard Stack

### Core
| Tool / Library | Version | Purpose | Why Standard |
|--------------|---------|---------|--------------|
| Blood toolchain (`blood`) | 0.0.24 (`store vintage #e480e909`) | Compiler, check/test/lint/bench/profile/pkg | Only installed and verified toolchain; `toolchain: "0.0.24"` is pinned in `package.blood` `[VERIFIED: package.blood:6 "toolchain: \"0.0.24\""]`. |
| Blood `std` + `std.perf` | ships with 0.0.24 | `Bencher`, `heap_allocs`, `buffer_copies`, `black_box`, `Stdio`, `Fs` | Benchmark harness and example output; no new dependencies. `[VERIFIED: blood guide perf]` |
| `pkg/sql` | 0.1.0 (`source: .Blood`) | Typed SQL builder/execution substrate | Runtime dep only; `Dep { name: "sql", source: .Blood, caps: [.Clock] }` `[VERIFIED: package.blood:8]`. |
| `pkg/sql.sqlite` (+ `bsqlite`) | 0.1.0 (`source: .Blood`) | SQLite Memory execution for S example/tests | Test-only in library; examples member can declare it as runtime `Dep` (probe proven). `[VERIFIED: package.blood:12; package.lock:56-64]` |
| `pkg/verify` | 0.1.0 (`source: .Blood`) | Property tests (`verify.property`) | Test-only dep already in manifest/lock `[VERIFIED: package.blood:11; package.lock:89-97]`; currently unused in `src/`, probe shows it works. |
| `pkg/sql.pg` (+ `pg`,`pool`,`tls`,`tls.io`) | 0.1.0 (`source: .Blood`) | PostgreSQL golden/Recorder/compile smoke | Test-only, unaudited crypto/TLS caveat; never runtime. `[VERIFIED: package.blood:13,17-19]` |
| Clang | 21.1.8 (Ubuntu; requirement 16+) | Native backend | Host build prerequisite only; no C sources added. |
| git + GitHub CLI (`gh`) | git 2.53.0; gh authenticated `dzmitrys-dev` (repo scope) | Tag/push/PR/fork/API read | Push dry-run succeeded `30b7666..12a3507 main -> main`; remote HTTPS `https://github.com/dzmitrys-dev/linq-blood-lang.git` `[VERIFIED: probe]`. |
| Python 3 | 3.14.4 | Proposed `scripts/doc_audit.py` dev tool | D-02 explicitly permits "script/test"; no Blood lint doc rule exists. Alternative: Blood test reading files (see Open Questions). |

### Supporting
| Tool / API | Version | Purpose | When to Use |
|------------|---------|---------|-------------|
| `blood test [-k] [--release] [--list]` | 0.0.24 | Stage gate (dev + release), test discovery | Every task commit (quick dev), wave merge (dev+release), phase gate (both). Exits 2 on zero matches — never filter in CI. `[VERIFIED: blood --help; 206 picked]` |
| `blood bench [-k] [--samples] [--json] [--save PATH] [--compare REF]` | 0.0.24 | Benchmark harness (`-O3` release) | Benchmark tasks; `--json` allocation fields, `--save/--compare` regression gate. |
| `blood profile ENTRY --alloc` | 0.0.24 | Allocation profile of a program entry | Document reproducible profiling command (e.g. `blood profile examples.eager.main --alloc` worked in workspace; alloc sites listed). |
| `blood pkg add github:... [--name] [--caps] [--tag/--branch/--rev]` | 0.0.24 | Consumer install/lock; fresh-consumer smoke | Release smoke; requires Grant line present or prints "authority approval required". |
| HOL `blood-resource.json` schema/validator | spec `1.1.0`, upstream clone `hashgraph-online/awesome-blood` @ `251cbab` | Validate release manifest | `BLOOD_TOOLCHAIN=0.0.23 blood run --release awesome_blood.main -- manifest validate <file>` after `blood pkg fetch` in upstream clone. `[CITED: https://hol.org/blood-lang/guides/list-a-project ; https://raw.githubusercontent.com/hashgraph-online/awesome-blood/main/docs/resource-manifest.md]` |

### Alternatives Considered
| Recommended | Alternative | When to Use Alternative |
|-------------|-------------|-------------------------|
| Root workspace (`workspace.blood` at repo root, `members: [".", "examples"]`, toolchain in workspace) | Standalone `examples/` package with `.Git { url: "https://github.com/dzmitrys-dev/linq-blood-lang", branch: "main" }` dep | Standalone Git-dep package also works (probed `pkg: 2/4 verified dependencies`, check ok), but requires network, pins old commit `30b7666`, and cannot reference `v0.1.0` tag before release (chicken-and-egg). Only choose if workspace manifest/lock edits are forbidden. |
| Workspace-root `package.blood` stays at repo root (consumer command unchanged) | Move library into `linq/` subdir with workspace at root | Rejected: breaks `blood pkg add github:...@v0.1.0 --name linq` without `--path` (D-06/D-07). |
| Private `fn bench_*` in root `src/bench.blood` (discovered by `blood bench`) | `bench` workspace member with `pub fn bench_*` | Member works and `blood bench` at root discovers it too, but adds another package and path dep; no benefit for v1. |
| Python `scripts/doc_audit.py` | Blood test with `provide { std.sys.Host }` + `std.sys.Fs.read_text` (path relative to workspace root) | Blood test works from repo root (probed `src/eager.blood` path) and keeps zero extra runtime, but cwd-sensitive and heavier to implement string parsing; choose only if "Blood-only repo" is a hard rule. |
| `Dep { name: "linq", caps: [.Clock] }` shorthand in README | Full `Dep { name: "linq", source: .Git { url: "https://github.com/dzmitrys-dev/linq-blood-lang.git", tag: "v0.1.0" }, caps: [.Clock] }` + Grant | Evidence: source-less `Dep { name: "linq", caps: [.Clock] }` fails `blood pkg lock` with `dependency 'linq' is not a workspace member; add it to workspace.blood or specify a source (.Blood, .Git, .Path)`. Recommend documenting `blood pkg add github:...` plus the generated `.Git` Dep line and Grant. |

**Version verification (performed 2026-12-27):**
```text
blood 0.0.24 (store vintage #e480e909)
clang version 21.1.8
git version 2.53.0
Python 3.14.4
blood toolchain list -> 0.0.23, * 0.0.24 (default)
blood pkg lock --offline -> pkg: 9 verified dependencies
```
`[VERIFIED: command outputs in this session]`

## Package Legitimacy Audit

**No new external packages are installed by Phase 7.** The dependency set is unchanged: nine first-party `.Blood` packages pinned by `package.lock` to Blood `v0.0.24` commit `41b020de0f8213cccfbd1d538d937ca0eb4b9c1a` (`sql`, `verify`, `sql.sqlite`, `bsqlite`, `sql.pg`, `pg`, `pool`, `tls`, `tls.io`) `[VERIFIED: package.lock; blood pkg lock --offline "pkg: 9 verified dependencies"]`.

| Package | Registry | Status | Verdict | Disposition |
|---------|----------|--------|---------|-------------|
| `sql`, `verify`, `sql.sqlite`, `bsqlite`, `sql.pg`, `pg`, `pool`, `tls`, `tls.io` | first-party Blood `.Blood` (pinned `refs/tags/v0.0.24`) | Existing; lock unchanged in dependency set | OK | Approved — no `blood pkg add` of external/registry packages in Phase 7 |
| (examples member dep) `sql.sqlite` | first-party `.Blood` already in lock | Reused by workspace `examples` member (if workspace layout chosen); flips `test_only` flags in `package.lock` only | OK | Approved with lock-diff disclosure (see Open Questions) |

**Packages removed [SLOP]:** none. **Flagged [SUS]:** none. No npm/PyPI/crates packages, no `postinstall` surface, no `[ASSUMED]` package names.

## Architecture Patterns

### System Architecture Diagram

```text
                +--------------------------- docs/operators.md C# mapping + omissions
                |                           docs/contract.md + docs/sql-builder.md
                v
  src/*.blood --+--> per-item /// docs --> scripts/doc_audit.py (or Blood test) --> gate: 0 gaps
  (pub API)     |
                +--> examples/ workspace member (E/L/Q/S mains + tests)
                |        |  .Path dep '..' + Dep sql.sqlite (for S Memory)
                |        +--> blood check (workspace) / blood test / blood run examples.<form>.main
                |
                +--> src/bench.blood (private bench_*) 
                         +--> blood bench --json --save benchmarks/baseline.json
                         +--> blood bench --compare benchmarks/baseline.json
                         +--> docs/benchmarks.md (commands, env, tables)

  docs/package.blood --> blood-resource.json --(upstream validator)--> OK
  git tag v0.1.0 + push main/tag --> fresh temp consumer
        | blood pkg add github:...@v0.1.0 --name linq (Grant + --caps Clock)
        +--> blood pkg lock -> pkg: 2 verified dependencies ; blood check -> ok: check

  awesome-blood (hashgraph-online/awesome-blood, read-only) --fork+branch--> PR (README.md line only)
        +--> catalog check + contribution validate (offline, verified locally)

  Phase 7 complete -> refresh stale verifications (phases 1-6) -> audit-milestone
        -> milestone complete v0.1.0 --confirm -> push -> clean tree
```

### Recommended Project Structure
```text
/ (repo root = `linq` package member ".")
├── package.blood        # version "0.1.0"; toolchain removed if workspace.blood is present
├── workspace.blood      # NEW: Workspace { members: [".", "examples"], toolchain: "0.0.24" }
├── package.lock         # 9 deps; sql.sqlite/bsqlite test_only flags flip if examples uses sql.sqlite
├── blood-resource.json  # NEW: validated HOL manifest (spec 1.1.0)
├── README.md            # updated: install cmd, limitations, examples/benches, Phase 7 status
├── LICENSE              # MIT (unchanged)
├── blood-lint.json      # lexicon/affine config (unchanged)
├── docs/
│   ├── contract.md
│   ├── operators.md      # mapping audit + 5 missing type names
│   ├── sql-builder.md
│   └── benchmarks.md     # NEW: methodology, env, results, commands
├── benchmarks/
│   └── baseline.json     # OPTIONAL: committed `blood bench --save` JSON
├── scripts/
│   └── doc_audit.py      # NEW (or Blood test alternative): doc coverage gate
├── examples/"           # NEW workspace member (program package)
│   ├── package.blood     # name "examples", src "src", entry e.g. "examples.eager.main", deps linq .Path + sql.sqlite
│   └── src/
│       ├── eager.blood   # namespace examples.eager; pub fn main()
│       ├── lazy.blood    # namespace examples.lazy; pub fn main()
│       ├── query.blood   # namespace examples.query; pub fn main()
│       ├── sql.blood     # namespace examples.sql; pub fn main() + sql.sqlite.Memory
│       └── *_tests.blood # OPTIONAL example assertions (picked up by workspace blood test)
└── src/
    ├── bench.blood       # NEW: private fn bench_*(mut b: std.perf.Bencher) -> u64
    ├── parity_tests.blood / property_tests.blood  # NEW: eager<->lazy parity + verify.property
    └── *.blood, *_tests.blood  (existing 206 tests)
```

### Pattern 1: Root workspace + `examples` member (probe-verified)
**What:** Root `workspace.blood` makes `.Path` dependency resolution legal while `package.blood` remains at repo root for `blood pkg add github:...@v0.1.0 --name linq`.
**When to use:** Chosen layout for D-03 examples (preferred over standalone Git dep; see Alternatives).
**Verified facts:**
- `Workspace { members: [".", "examples"], toolchain: "0.0.24" }` — `.` is accepted as root package member; root `package.blood` must **not** contain `toolchain` (`field 'toolchain' is root-only and must be declared in workspace.blood, not in a member package.blood`). `[VERIFIED: /tmp/opencode/p7-real probe]`
- Root `package.blood` currently has `toolchain: "0.0.24"` at line 6; moving it is required if workspace is chosen (`[VERIFIED: package.blood:3-6]` quotes: `name: "linq"`, `version: "0.1.0"`, `src: "src"`, `toolchain: "0.0.24"`).
- `examples/package.blood` with `Dep { name: "linq", source: .Path { path: ".." }, caps: [.Clock] }` works; **do not** put `grants` in `examples/package.blood` (`grants are approved only in the root workspace.blood or package.blood`), and **do not** add `Grant { via: ["linq", "sql"], caps: [.Clock] }` to `workspace.blood` (conflicts with root package's direct `sql` dep: `` `sql` exceeds its package.blood edge: a direct dependency's authority stays on its Dep edge, not a grant ``). The probe compiled and ran without any extra grant. `[VERIFIED: probes]`
- Root `blood check` compiles examples; root `blood test` includes member tests (`207` after adding one example test); root `blood lint` lints examples too (`unused_fails` advice caught in probe); root `blood run examples.eager.main` prints `eager sum: 6`; `blood run examples.sql.main` prints `sql rows: 1`. `[VERIFIED: probes]`
- SQL example: `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }` inside `main()`; `main() needs { std.sys.Stdio } fails { sql.Error, std.sys.IoError }`; seed table with `sql.exec_script(ExUser.create_table_sql(.Sqlite))?` then `linq.sql.insert`/`from` typed queries. Putting `sql.Db` in `main`'s `needs` is rejected (`program root needs sql.Db, which has no default layer`); provide it instead. `[VERIFIED: probes]`
- Examples member with `Dep { name: "sql.sqlite", source: .Blood, caps: [.Clock, .Fs, .Stdio] }` causes `blood pkg lock` to remove `test_only: true` from `bsqlite` and `sql.sqlite` in root `package.lock` (still `pkg: 9 verified dependencies`; diff shown in probe). `[VERIFIED: /tmp/opencode/p7-real diff]`
- Consumer fetch of repo with root `workspace.blood` + `examples` works: `.Git { url: "file:///...", tag: "v0.1.0" }` → `blood pkg lock` `pkg: 2 verified dependencies`, `blood check` `ok: check` `[VERIFIED: p7-consumer2 probe]`.

### Pattern 2: Private `bench_*` in `src/bench.blood`
**What:** `blood bench` discovers `bench_*` functions even when they are **private** (`fn bench_private_probe`), including in `src/bench.blood`; therefore benchmarks need not pollute public API and do not need a separate workspace member.
**Required signature:** `fn bench_name(mut b: std.perf.Bencher) -> u64` (no `needs`, `fails`, `requires`, or type params). `[VERIFIED: blood guide perf + probes]`
**Deterministic checksum:** return the last iteration's `black_box()`ed result (not an accumulator over iteration count), otherwise `--compare` fails with `CHECKSUM_MISMATCH` when iteration counts differ. `[VERIFIED: probe mismatch then fix]`
**Fallible calls:** `bench_*` has no `fails` row; use `?? fallback` (probe: `(seq.sum() ?? 0u64).black_box()`) or `try/catch`. `[VERIFIED: probe]`
**Observed `--json` shape:** `{ ok, benchmarks: [{ name, stats: { samples, iters_per_sample, total_iters, total_ns, min_ns_per_iter, median_ns_per_iter, mean_ns_per_iter, p95_ns_per_iter, max_ns_per_iter, allocs_per_iter, heap_bytes_per_iter, buffer_copies_per_iter }, bytes_per_iter, mb_per_sec, hw, rss_bytes, peak_rss_bytes, checksum, batch_ns }] }` and saved baseline `{ "v": 1, "head": "", "target": "x86_64-unknown-linux-gnu", "rows": [{ name, ck, ips, batch_ns, median_ns, p95_ns, insts, cycles, allocs, heap_bytes, buffer_copies, peak_rss_bytes, ... }] }`. `[VERIFIED: probes]`
**Observed allocation contrast (probe, 8-element input):** direct loop `allocs_per_iter: 0.0`, eager `from_vec(xs.clone()).where(...).select(...).sum()` `allocs_per_iter: 3.0, heap_bytes_per_iter: 200.0, buffer_copies_per_iter: 1.0`, lazy `iter.from(0..8).where(...).select(...).sum()` `allocs_per_iter: 0.0`. `[VERIFIED: probe]` Input setup before `while b.step()` is excluded from per-iter allocation counts; eager consumes its input so per-iteration `Vec.clone()` costs one allocation — document this or use slice helpers for fairness.

### Pattern 3: Automated doc coverage audit
**What:** No Blood lint rule checks missing `///`. Implement a deterministic parser over non-test `src/*.blood` that finds top-level `pub fn|struct|enum|trait|const`, `pub` struct fields, enum variants, and trait method declarations; looks backwards over `@` attribute lines for a contiguous `///` block; then enforces content gates.
**Verified parse results (2026-12-27):**
- 459 top-level `pub` declarations: 409 `fn`, 38 `struct`, 8 `trait`, 4 `enum`; plus 16 trait methods, 38 `pub` struct fields, 17 enum variants. `[VERIFIED: python audit probe]`
- Missing `///`: **0** top-level items/fields/variants; **3** trait methods: `Pred.check` (`src/lazy_traits.blood:12`), `MapFn.apply` (`src/lazy_traits.blood:22`), `FilterMapper.apply` (`src/lazy_traits.blood:32`) `[VERIFIED: src/lazy_traits.blood:11-33]`.
- Content gaps: C#/analogue mention 363/459 (96 missing: 42 `linq` fns incl. Phase 1 core constructors/terminals in `src/lib.blood`, 25 `linq.sql` fns, 3 `linq.iter` fns, 19 lazy adapter/iterator structs, 3 other `linq` structs, 2 SQL structs, 1 enum, 1 trait); explicit `example`/`e.g.` 4/459 (zero fenced examples); form/kind words 119/459; failure words 144/459; lazy/buffer words 139/459. `[VERIFIED: python audit probe]`
- Failing `pub fn` signatures lacking failure notes: **8** (`Expr.build`, `Expr.to_sql`, `InsertQ.build`, `InsertQ.to_sql`, `SelectQ.to_sql`, `UpdateQ.returning_one`, `UpdateQ.returning_opt`, `UpdateQ.returning_all`). `[VERIFIED: python audit probe]`
- `linq.iter` namespace: 72 top-level pub items; 16 lack laziness/buffering wording; 72 lack example. `[VERIFIED: python audit probe]`
- `docs/operators.md`: all 409 public function/method names appear; missing only Form S type names `CompareOp`, `ConflictMode`, `Cte`, `SetOp`, `TextKind`. `[VERIFIED: python/operators probe]`
**Gate design:** script returns non-zero when any of: undocumented public item/field/variant/trait method > 0; failing `pub fn` lacks failure keyword; lazy namespace fn lacks lazy/streaming/buffering/zero-alloc/one-shot wording; `pub fn` lacks `Example`/code block (define exact required marker before enforcing). Also add `--check-mapping` optionally verifying operators.md coverage. Document command in README/dev docs and include in phase gate / wave verify. `[ASSUMED: Python script accepted; see Open Questions]`

### Pattern 4: Release + awesome-blood flow
**What:** Tag and push first (D-07), then consumer smoke, then external listing PR; then milestone closure (D-08).
**Verified mechanics:**
- `origin` = `https://github.com/dzmitrys-dev/linq-blood-lang.git`, branch `main`; local ahead 1 commit (`12a3507 docs(07): capture phase context`; remote main `30b76660fa232848111ce2070d1003aa18e5a729`); no local or remote tags; `git push --dry-run origin main` succeeds. `[VERIFIED: git probes]`
- Tag: `git tag -a v0.1.0 -m "linq 0.1.0"`; push main and tag (`git push origin main && git push origin v0.1.0`); no tag exists yet. `[VERIFIED: git probes]`
- `blood pkg add github:dzmitrys-dev/linq-blood-lang@v0.1.0 --name linq` **before tag** fails: `pkg: Git revision 'refs/tags/v0.1.0' not found in https://github.com/dzmitrys-dev/linq-blood-lang.git`. `[VERIFIED: probe]`
- `blood pkg add github:dzmitrys-dev/linq-blood-lang --branch main --name linq --caps Clock` **without Grant** in consumer: `pkg: authority approval required (no files modified)` + prints `Grant { via: ["linq", "sql"], caps: [.Clock] }`; after pasting Grant and rerunning, it adds `Dep { name: "linq", source: .Git { url: "https://github.com/dzmitrys-dev/linq-blood-lang.git", branch: "main" }, caps: [.Clock] }` and reports `pkg: added linq` + `+ linq 0.1.0` + `+ sql 0.1.0`; `blood pkg lock` → `pkg: 2 verified dependencies`; `blood check` → `ok: check`. Without `--caps`, the added Dep omits `caps:` (weaker than documented `caps: [.Clock]`). `[VERIFIED: probes]`
- `blood-resource.json`: candidate validated `OK: /tmp/opencode/linq-blood-resource.json is a valid Blood resource manifest` with upstream validator (`BLOOD_TOOLCHAIN=0.0.23 blood run --release awesome_blood.main -- manifest validate ...` in clone + `blood pkg fetch`). Required fields: `specVersion`, `name`, `kind`, `summary` (20–280 chars ending `.`), `url` (HTTPS, no shortener/IP/tracking); optional `$schema`, `version`, `repository`, `documentation`, `license`, `blood.testedVersions`, `platforms`, `maturity`, `topics`, `maintainers`, `usage`, `safety`, `links`. `[CITED: https://raw.githubusercontent.com/hashgraph-online/awesome-blood/main/docs/resource-manifest.md ; schema blood-resource-v1.1.0.schema.json]` + `[VERIFIED: validator run]`.
- Official awesome-blood: upstream `hashgraph-online/awesome-blood` at `251cbabed…`; GitHub permissions `pull:true, push:false`; no linq entry yet; sections are `Standard Library & Packages` etc.; PR must change only `README.md`, be alphabetical (case-insensitive), format `- [Name](URL) - One factual sentence.`, and contributor must star `hashgraph-online/awesome-blood` and `hashgraph-online/blood-scanner` (API check returned 404 = not starred). Local `/home/dzmitry/Coding/awesome-blood` is a separate repo (`isFork:false`, 3 commits, old list line 222 `- [linq-blood-lang](...) **(WIP)** - Work-in-progress LINQ-style query library for Blood.`) — editing it does not update upstream. Prepared line:
  `- [linq](https://github.com/dzmitrys-dev/linq-blood-lang) - LINQ-style query library for Blood with eager, lazy, query DSL and typed SQL builder forms over \`pkg/sql\`.`
  inserted after `hemocharts` line 118 and before `procnet` line 119; passed upstream `catalog check README.md` (`Catalog validation passed for 54 entries.`) and `contribution validate --base-ref origin/main` (`Contribution validation passed: 54 catalog entries, 1 added or materially changed entry.`). `[VERIFIED: /tmp/opencode/awesome-upstream probes]`
  PR path: fork `hashgraph-online/awesome-blood` under `dzmitrys-dev` (e.g. `gh repo fork hashgraph-online/awesome-blood`), create branch with the one README line, push to fork, `gh pr create --repo hashgraph-online/awesome-blood --base main --head dzmitrys-dev:<branch> --title ... --body ...` including optional manifest URL and `closes`; requires explicit user authorization (external public action) and stars. If not authorized: record prepared diff (path below) and manual follow-up in SUMMARY/STATE. `[ASSUMED: user authorizes PR; otherwise documented fallback per D-07]`

### Anti-Patterns to Avoid
- **Benchmark accumulator checksum:** returning `acc = acc.wrapping_add(...)` across `b.step()` breaks `--compare` with `CHECKSUM_MISMATCH`; return the last iteration result. `[VERIFIED: probe]`
- **Benchmark `?` propagation:** `bench_*` cannot have `fails`; use `??`/`try/catch`; also no stored `let mut`.
- **Workspace member `grants` or `toolchain`:** both rejected in member `package.blood` (verified loader/runtime errors).
- **Root `package.blood` with `caps: []`:** old verified error (`capability Clock exceeds package's own caps ceiling`); do not add.
- **`Dep { name: "linq", caps: [.Clock] }` alone in README:** fails to lock without `source: .Git {...}`; show `blood pkg add` command + full manifest.
- **Tagging before content is final / consumer smoke before tag exists:** `refs/tags/v0.1.0` must exist on remote before `blood pkg add github:...@v0.1.0`.
- **Editing local `awesome-blood` as if it were upstream:** it is not a fork; upstream PR must target `hashgraph-online/awesome-blood`.
- **Forgetting stale verification refresh before milestone close:** phases 1–5 already `stale`; Phase 7 edits make phases 1–6 stale (see Open Questions #4).
- **Committing `.blood/` or `.gsd/tdd-evidence/`:** both ignored; keep tree clean.

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---------|-------------|-------------|-----|
| Docs coverage detection | Ad-hoc `grep -c '///'` with no awareness of fields/variants/trait methods/attributes | Doc audit script with real parser + content gates | Script must not produce false gaps/passes; verified parse reveals 3 hidden missing trait docs and 455 missing examples. |
| Example package dependency management | Copying library sources into examples or converting to `Vec` without linq | Workspace member with `.Path { path: ".." }` dep | Preserves one package install; examples are real consumer programs. |
| Benchmark measurement | Custom timer loops / manual `now_ns` arithmetic | `blood bench` `Bencher` + `--json` + `std.perf.heap_allocs`/`buffer_copies`/`black_box` | Harness handles warmup/samples/regression/alloc stats; `@budget` handles zero-alloc proofs. |
| Benchmark regression gate | Hand parsing JSON diffs | `blood bench --save benchmarks/baseline.json` then `--compare benchmarks/baseline.json` | Built-in checksum/stat regression gate; exit 0 verified. |
| Release manifest schema | Hand-rolled JSON validation | HOL `blood-resource-v1.1.0.schema.json` + upstream `manifest validate` command | Official constraints (summary length/period, URL policy, closed object, integer bounds). |
| Consumer smoke | Simulated manifest reasoning | `blood pkg add` + `blood pkg lock` + `blood check` in clean temp dir | Actual dependency resolution/capability grant validation (probed). |
| SQL examples | Raw SQL strings | `linq.sql` builders + bound params + `sql.sqlite.Memory` | Invariant “all values bound params” and existing integration patterns. |
| Property/differential tests | Hand-written fixed cases only | `pkg/verify` `verify.property` + existing `src/*_tests.blood` | Verified syntax works on 0.0.24; lawful coverage over generated `Vec<u64>`. |
| External list PR | Assuming local clone is upstream | Fork `hashgraph-online/awesome-blood` + PR, or upstream web submit form | Different repos; upstream checks only README line. |

## Common Pitfalls

### Pitfall 1: Source-less `Dep { name: "linq" }` in README
**What goes wrong:** Fresh consumer copies README lines into `package.blood`; `blood pkg lock` fails with `dependency 'linq' is not a workspace member; add it to workspace.blood or specify a source (.Blood, .Git, .Path)`. `[VERIFIED: probe]`
**Why it happens:** Current README shows `Dep { name: "linq", caps: [.Clock] }` without `.Git` source and does not show the `blood pkg add` command (lines 37-38, 41).
**How to avoid:** README install section must show `blood pkg add github:dzmitrys-dev/linq-blood-lang@v0.1.0 --name linq --caps Clock` and/or full `.Git` Dep line plus Grant; state that first run prints `Grant` and modifies nothing until the Grant is added.
**Warning signs:** Grep README for `Dep { name: "linq", caps:` without nearby `source: .Git`.

### Pitfall 2: Workspace conversion side effects
**What goes wrong:** Adding `workspace.blood` while leaving `toolchain` in `package.blood` refuses load (`field 'toolchain' is root-only...`); adding `grants` to examples member refuses; adding `Grant via ["linq","sql"]` to workspace grants conflicts with root's direct `sql` dep; `sql.sqlite` runtime dep flips `package.lock` `test_only` flags for `bsqlite`/`sql.sqlite`. `[VERIFIED: probes]`
**How to avoid:** Move toolchain to `workspace.blood`, keep grants only in root `package.blood`, don't add workspace grants, accept/document the expected `package.lock` diff (still 9 deps), re-run `blood pkg lock` and verify `pkg: 9 verified dependencies`.
**Warning signs:** `blood check` error about root-only toolchain/grants; diff on package.lock unexpected keys.

### Pitfall 3: Examples lint failure and service wiring
**What goes wrong:** Examples without `needs { std.sys.Stdio }` fail service wiring; extra `fails` entries trigger `unused_fails` lint advice; `sql.Db` in `main` needs is rejected without provided layer; output via `std.io.println` doesn't exist on 0.0.24. `[VERIFIED: probes]`
**How to avoid:** `main() needs { std.sys.Stdio } fails { ...exact errors... }`; use `std.sys.Stdio.write_out("...")?`; put SQLite Memory in `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }`; create table before insert; run `blood lint` on workspace.
**Warning signs:** `advice lint[unused_fails]`; `program root needs sql.Db, which has no default layer`.

### Pitfall 4: `blood bench` discovery/compile/checksum traps
**What goes wrong:** `bench_*` with `fails`/`?` refuses; `let mut` old syntax rejects; accumulator checksum causes `--compare` `CHECKSUM_MISMATCH`; benchmarks in `*_tests.blood` are discovered too (probe) — do not accidentally define test-file bench helpers. `[VERIFIED: probes]`
**How to avoid:** Private `bench_*` in `src/bench.blood`; handle fallible ops with `??`; deterministic final-result checksum; build inputs outside `b.step()`; test `--save`/`--compare` before committing baseline.
**Warning signs:** `old_syntax`, `CHECKSUM_MISMATCH`, benchmark name not in `--json` `benchmarks`.

### Pitfall 5: Doc audit false confidence
**What goes wrong:** Counting `///` lines only reports 0 missing while 3 trait methods lack docs and 455/459 lack examples/96 lack C# mentions; `blood lint` does not flag missing docs. `[VERIFIED: audit probe]`
**How to avoid:** Audit fields/variants/trait methods too; content gates for failure/laziness/example; include current counts in research/plan acceptance; re-run script after each docs wave.
**Warning signs:** Script reports zero while `grep 'fn check' src/lazy_traits.blood` shows no doc above line.

### Pitfall 6: Stale verification blocks milestone closure
**What goes wrong:** `planning inspect` now reports phases 1–5 `verification.status: stale` (changed covered files) and `phase_complete: false`; Phase 7 edits `README.md`/`docs`/`package.blood`/`package.lock` make phase 6 stale as well; `milestone complete` readiness requires all phases `phase_complete === true` and `verification_status === 'passed'`, so it will demand override unless refreshed. `[VERIFIED: planning inspect / verification status probes]`
**How to avoid:** After all Phase 7 source/doc/manifest edits and phase 7 verification, re-run `execute-phase` verification route for phases 1–6 (`/gsd-execute-phase 01` … `06`, which resumes at verification gates; `verify-work` alone cannot refresh stale), then `audit-milestone`, then `milestone complete v0.1.0 --confirm`. Do not edit docs/manifest after refreshing verifications, or refresh again.
**Warning signs:** `validate health` W009; `planning inspect` shows `stale`; `milestone complete` readiness `all_phases_verified` false.

### Pitfall 7: Release ordering / tag & consumer smoke
**What goes wrong:** Running consumer smoke before pushing tag fails `refs/tags/v0.1.0 not found`; pushing tag before final library commits tags wrong content; `blood pkg add` without Grant modifies nothing and without `--caps Clock` adds a Dep without cap ceiling. `[VERIFIED: probes]`
**How to avoid:** Commit all library/docs/examples/bench changes → push `main` → tag annotated `v0.1.0` → push tag → consumer smoke with explicit `Grant` + `blood pkg add ... --name linq --caps Clock` (or full `.Git` manifest) → `blood pkg lock` (`pkg: 2 verified dependencies`) → `blood check` (`ok: check`) → then milestone closure commits (tag stays on release commit; final main push in D-08).
**Warning signs:** `Git revision 'refs/tags/v0.1.0' not found`; `authority approval required`; missing `caps` in generated Dep.

### Pitfall 8: External listing repo confusion
**What goes wrong:** Updating local `/home/dzmitry/Coding/awesome-blood` does not update the official HOL list; upstream requires new line in rewritten README (`Standard Library & Packages`) and only README.md changed; contributor star requirement enforced.
**How to avoid:** Fork upstream, prepare exact one-line patch, run upstream `catalog check` + `contribution validate`, create PR with explicit authorization; otherwise record prepared diff + manual follow-up.
**Warning signs:** `gh api repos/hashgraph-online/awesome-blood` `push:false`; local clone `isFork:false`; upstream grep for linq returns empty.

## Code Examples

### Verified property test (`pkg/verify` works on 0.0.24)
```blood
// Source: probe in /tmp/opencode/p7-real/src/prop_probe_tests.blood — passed (picked=1 passed=1)
namespace linq

test "property probe eager lazy parity" {
    verify.property(seed: 7, trials: 32) { mut t =>
        let xs = t.vec(16u64) { mut t => t.uint_span(0u64, 50u64) }
        let eager = linq.from_vec(xs.clone()).where({ x => x % 2 == 0 }).to_vec()
        let lazy = linq.iter.from_vec(xs.clone()).where({ x => x % 2 == 0 }).to_vec()
        eager == lazy
    }
}
```
Run: `blood test -k "property probe"`. `[VERIFIED: probe output "picked=1 passed=1 failed=0"]`

### Verified benchmark skeleton (private, deterministic checksum)
```blood
// Source: probe in /tmp/opencode/p7-real/src/bench_demo.blood — JSON ok, compare exit 0
namespace linq

fn bench_demo_direct_sum(mut b: std.perf.Bencher) -> u64 {
    let xs: Vec<u64> = std.slice.to_vec([1u64, 2, 3, 4, 5, 6, 7, 8])
    let out: u64 = 0u64
    while b.step() {
        let sum: u64 = 0u64
        for x in xs {
            sum = sum + x
        }
        out = sum.black_box()
    }
    out
}

fn bench_demo_lazy_sum(mut b: std.perf.Bencher) -> u64 {
    let out: u64 = 0u64
    while b.step() {
        let it = linq.iter.from(0u64..8u64).where({ x => x % 2 == 0 }).select({ move x => x * 2 })
        out = (it.sum() ?? 0u64).black_box()
    }
    out
}
```
Commands: `blood bench -k bench_demo --json`, `blood bench -k bench_demo --samples 3 --save benchmarks/baseline.json`, `blood bench -k bench_demo --samples 3 --compare benchmarks/baseline.json`. `[VERIFIED: probe JSON fields and EXIT=0]`

### Verified examples layout and snippets (workspace member)
```blood
// workspace.blood (new; toolchain moved here from package.blood)
Workspace {
    members: [".", "examples"]
    toolchain: "0.0.24"
}
```
```blood
// examples/package.blood (new; NO grants here — approved only in root package.blood/workspace.blood)
Package {
    name: "examples"
    version: "0.1.0"
    src: "src"
    entry: "examples.eager.main"
    deps: [
        Dep { name: "linq", source: .Path { path: ".." }, caps: [.Clock] }
        Dep { name: "sql.sqlite", source: .Blood, caps: [.Clock, .Fs, .Stdio] }
    ]
}
```
```blood
// examples/src/sql.blood (probed: compiles, runs "sql rows: 1", lint clean)
namespace examples.sql

@derive(sql.Table, Eq, Show)
@sql.Table(name: "exusers")
pub struct ExUser {
    pub id: i64,
    pub email: str,
    pub bio: Option<str>,
    pub age: i64
}

pub fn main() needs { std.sys.Stdio } fails { sql.Error, std.sys.IoError } {
    provide { std.sys.Clock.Fixed, sql.sqlite.Memory } {
        sql.exec_script(ExUser.create_table_sql(.Sqlite))?
        linq.sql.insert<ExUser>()
            .set(ExUser.c().id, 1i64)
            .set(ExUser.c().email, "a@example.com")
            .set(ExUser.c().bio, Option<str>.None)
            .set(ExUser.c().age, 30i64)
            .exec()?
        let rows: Vec<ExUser> = linq.sql.from<ExUser>()
            .where(linq.sql.eq(ExUser.c().age, 30i64))
            .query_as()?
        std.sys.Stdio.write_out("sql rows: ${rows.len()}\n")?
    }
}
```
```blood
// examples/src/eager.blood (probed: runs "eager sum: 6")
namespace examples.eager

pub fn main() needs { std.sys.Stdio } fails { std.Overflow, std.sys.IoError } {
    let total = linq.from_vec(std.slice.to_vec([1u64, 2, 3, 4]))
        .where { x => x % 2 == 0 }
        .sum()?
    std.sys.Stdio.write_out("eager sum: $total\n")?
}
```
Lazy (`examples/src/lazy.blood`) uses `linq.iter.from(0u64..10u64).where(...).take(3).to_vec()`; query (`examples/src/query.blood`) uses `linq.query.from_vec(...).where(...).select(...).to_vec()`. All must avoid unused `fails` entries. `[VERIFIED: probes /tmp/opencode/p7-real]`

### Verified consumer/release commands
```bash
# release (from repo root, after all library/docs changes committed)
git push origin main
git tag -a v0.1.0 -m "linq 0.1.0"
git push origin v0.1.0

# fresh consumer smoke (new temp package with toolchain "0.0.24")
# 1) add Grant { via: ["linq", "sql"], caps: [.Clock] } to package.blood
# 2) run:
blood pkg add github:dzmitrys-dev/linq-blood-lang@v0.1.0 --name linq --caps Clock
blood pkg lock    # expect: pkg: 2 verified dependencies
blood check       # expect: ok: check
```
Probed on main branch: first run without Grant prints `Grant { via: ["linq", "sql"], caps: [.Clock] }` and says `authority approval required (no files modified)`; second run adds `Dep { name: "linq", source: .Git { url: "...", tag: "v0.1.0" }, caps: [.Clock] }`; `blood pkg lock` → `pkg: 2 verified dependencies`; `blood check` → `ok: check`. `[VERIFIED: probes]`

### Validated candidate `blood-resource.json` (accepted by upstream validator)
```json
{
  "$schema": "https://raw.githubusercontent.com/hashgraph-online/awesome-blood/main/schema/blood-resource-v1.1.0.schema.json",
  "specVersion": "1.1.0",
  "name": "linq",
  "version": "0.1.0",
  "kind": "package",
  "summary": "LINQ-style query library for Blood with eager, lazy, query DSL and typed SQL forms over pkg/sql.",
  "url": "https://github.com/dzmitrys-dev/linq-blood-lang",
  "repository": { "type": "git", "url": "https://github.com/dzmitrys-dev/linq-blood-lang" },
  "documentation": "https://github.com/dzmitrys-dev/linq-blood-lang/blob/main/README.md",
  "license": "MIT",
  "blood": {
    "testedVersions": ["0.0.24"],
    "notes": "Targets Blood 0.0.24 pre-alpha with no backward-compatibility guarantee before 1.0."
  },
  "platforms": ["linux", "macos", "windows"],
  "maturity": "experimental",
  "topics": ["linq", "query", "sql", "collections"],
  "maintainers": [{ "github": "dzmitrys-dev", "name": "Dzmitry Sukhau" }],
  "usage": {
    "summary": "Add linq to a Blood package with the printed Dep and Grant lines, then use linq, linq.iter, linq.query or linq.sql.",
    "commands": [
      { "label": "Add dependency", "command": "blood pkg add github:dzmitrys-dev/linq-blood-lang@v0.1.0 --name linq" }
    ]
  },
  "safety": {
    "notes": [
      "Blood 0.0.24 and this package are pre-alpha; pkg/sql PostgreSQL/TLS adapters are unaudited and test-only in this repository."
    ]
  }
}
```
Validation command (from a clone of `hashgraph-online/awesome-blood` with Blood 0.0.23): `BLOOD_TOOLCHAIN=0.0.23 blood pkg fetch && BLOOD_TOOLCHAIN=0.0.23 blood run --release awesome_blood.main -- manifest validate /path/to/blood-resource.json` → `OK: /path/to/blood-resource.json is a valid Blood resource manifest`. `[VERIFIED: /tmp/opencode/awesome-upstream probe]`

### Verified awesome-blood one-line patch (upstream README only)
```diff
 - [hemocharts](https://github.com/fcaravaca/hemocharts) - Data visualization library for Blood with 35 chart types and a zero-dependency core.
+- [linq](https://github.com/dzmitrys-dev/linq-blood-lang) - LINQ-style query library for Blood with eager, lazy, query DSL and typed SQL builder forms over `pkg/sql`.
 - [procnet](https://github.com/ebastos/blood-procnet) - Process and TCP socket introspection for macOS (libproc) and Linux (/proc), in the spirit of gopsutil.
```
`catalog check README.md` → `Catalog validation passed for 54 entries.`; `contribution validate --base-ref origin/main` → `Contribution validation passed: 54 catalog entries, 1 added or materially changed entry.` `[VERIFIED: /tmp/opencode/awesome-upstream probe]`

## State of the Art

| Old Approach | Current Approach | When Changed | Impact |
|--------------|------------------|--------------|--------|
| Per-phase docs only in `docs/contract.md` / `docs/operators.md` | Full `///` docs on every public item + automated audit | Phase 7 (to do) | Current docs exist on 100% top-level items but lack examples (455/459), C# mention (96/459), failure notes (8), laziness notes (16 lazy items) |
| No runnable examples | Workspace member `examples` (E/L/Q/S) | Phase 7 (to do) | `blood check`/`test` cover them; `blood run` executes them; library stays `main`-free |
| No benchmarks | `src/bench.blood` private `bench_*` + `docs/benchmarks.md` | Phase 7 (to do) | `blood bench --json`/`--save`/`--compare`; allocations already probed (eager 3 vs lazy 0 allocs/iter) |
| No `verify.property` tests | `verify.property` differential tests | Phase 7 (to do) | Verified syntax works; test dep `verify` currently unused |
| No release manifest/tag | `blood-resource.json` + annotated `v0.1.0` tag | Phase 7 (to do) | Official schema validated; tag/consumer smoke pending |
| Old local awesome-blood WIP entry | Upstream `hashgraph-online/awesome-blood` `Standard Library & Packages` line | Upstream rewritten before 2026-12-27 | Local clone is separate non-fork; use upstream PR/fork flow |

**Deprecated/outdated:**
- `README.md:37-38` source-less `Dep { name: "linq", caps: [.Clock] }` snippet without `.Git` source or `blood pkg add` command.
- `README.md:8` `Status: pre-alpha (Phase 6)` and roadmap line 361 `Phase 7` pending.
- Local `/home/dzmitry/Coding/awesome-blood` README entry `(WIP)` is not the official upstream list.

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | A Python 3 dev script under `scripts/doc_audit.py` is acceptable as the D-02 audit mechanism (D-02 says "script/test or Blood tool"; repo stack is Blood-only for build) | Architecture Patterns / Open Questions | Low — replaceable with a Blood test using `provide { std.sys.Host }` + `std.sys.Fs.read_text` (probed working from workspace root) |
| A2 | Doc example gate can require a short `Example:` on every public function while type/trait/field docs may have terse `///` (strict D-02 wording says every public `pub` item has example) | Open Questions #3 | Medium — if strict, 459 items need hand-written examples, much larger docs task |
| A3 | Workspace layout (`members: [".", "examples"]`) is acceptable even though it moves `toolchain` from `package.blood` to `workspace.blood` and flips `bsqlite`/`sql.sqlite` `test_only` flags in `package.lock` | Open Questions #1/#9 | Medium — if forbidden, fall back to standalone Git-dep examples package (probed working, but network/tag-pinning friction) |
| A4 | Candidate `blood-resource.json` wording/fields (summary, topics, platforms, maintainers name, safety note) are acceptable/have owner approval | Code Examples | Low — validator passes; wording may need owner edit |
| A5 | Proposed benchmark operation set/sizes and committed `benchmarks/baseline.json` are appropriate; baseline is machine-specific (document environment) | D-04 / Open Questions | Low — results depend on CPU; `--compare` across machines may fail by design |
| A6 | `milestone complete` version argument should be `v0.1.0` (matching tag/package); dry-run accepts it and `v1.0` | Milestone closure | Low — GSD milestone version is an archive label; not the release tag, but aligning avoids confusion |
| A7 | Re-running `execute-phase` verification route for phases 1–6 (after Phase 7 edits) resumes at verification gates and completes quickly (documented behavior, not executed in this research) | Open Questions #4 | Medium — if it re-runs plans or takes long, record override or schedule separately |

## Open Questions

1. **Workspace vs standalone examples package**
   - What we know: Workspace layout works end-to-end (root check/test/lint/lock + consumer fetch 2 deps); costs are `toolchain` relocation and `package.lock` `test_only` flag changes if examples uses `sql.sqlite`; standalone Git-dep package works too but needs network/pins old commit and can't point at `v0.1.0` before tag exists. `[VERIFIED: probes]`
   - What's unclear: Whether "package.blood/package.lock dependency set unchanged" (CONTEXT code_context) tolerates `package.lock` test_only flag changes and `package.blood` toolchain relocation.
   - Recommendation: Choose **workspace root** (`members: [".", "examples"]`, toolchain in `workspace.blood`); explicitly document expected diff (9 deps, `bsqlite`/`sql.sqlite` lose `test_only: true`) in SUMMARY; verify consumer smoke still 2 deps. If any diff on package.lock/package.blood is disallowed, fall back to standalone `examples/` Git-dep package.

2. **README manifest snippet vs D-06 literal text**
   - What we know: Source-less `Dep { name: "linq", caps: [.Clock] }` fails `blood pkg lock`; `blood pkg add github:...` with `--caps Clock` emits `Dep { name: "linq", source: .Git { url: "...", tag: "v0.1.0" }, caps: [.Clock] }`; Grant must already be in manifest or first run refuses. `[VERIFIED]`
   - What's unclear: Whether D-06's literal `Dep { name: "linq", caps: [.Clock] }` line is intended as shorthand or exact snippet.
   - Recommendation: README shows `blood pkg add github:dzmitrys-dev/linq-blood-lang@v0.1.0 --name linq --caps Clock` (with note first run prints Grant; paste it) and the full generated `.Git` Dep + Grant lines; also show exact manual manifest block. Flag in plan as interpretation of D-06.

3. **Scope of per-item examples in `///` docs (QUAL-02/D-02)**
   - What we know: Only 4/459 docs even mention "example"; none has a fenced example; 96 lack C#; 8 failing fns lack failure notes; 3 trait methods lack docs; 16 lazy items lack laziness wording. `[VERIFIED: audit probe]`
   - What's unclear: Whether every public item (structs, fields, variants, trait methods) needs its own code example or only public operator functions need one (with types/fields getting terse docs).
   - Recommendation: Plan docs work in namespace waves (E `linq` 155 items, L `linq.iter` 89, Q `linq.query` 59, S `linq.sql` 156); fix 3 missing trait docs, 8 failure notes, lazy wording; add short `Example:` block to all public operator functions (~409 fns, minus pure data types if user accepts). Confirm exact gate with user; audit script can report tiers rather than blocking on every struct field example.

4. **Stale verifications for phases 1–6 before milestone close**
   - What we know: `planning inspect` reports phases 1–5 `verification.status: stale`, `phase_complete: false`; phase 6 passed; phase 7 missing; `validate health` warns W009 for 02–06; `milestone complete` readiness requires all phases `phase_complete === true` and `verification_status === 'passed'`; route for stale is `/gsd-execute-phase <NN>` (verify-work cannot refresh). Phase 7 edits README/docs/package.blood/package.lock, so phase 6 becomes stale too. `[VERIFIED]`
   - What's unclear: Whether the user accepts an override closeout or wants refreshed verifications; time cost of `execute-phase` verify route for 6 phases.
   - Recommendation: Include an explicit final task to run `/gsd-execute-phase 01`…`06` (or confirm override with user) **after** all Phase 7 content/manifest commits and before `audit-milestone`/`milestone complete`; record re-verification results. Also run `audit-milestone` before `milestone complete v0.1.0 --confirm`.

5. **Awesome-blood PR authorization and target**
   - What we know: official upstream is `hashgraph-online/awesome-blood` (push false); local clone is unrelated non-fork; exact README line validated; PR requires fork, only README.md change, and stars on upstream + blood-scanner; `gh` authenticated with repo scope. `[VERIFIED]`
   - What's unclear: Whether the user authorizes creating a fork/PR during execution (external public action) and starring repos on their behalf.
   - Recommendation: Treat as a human checkpoint: prepare exact diff (saved in SUMMARY), fork/PR only on explicit confirmation; otherwise record prepared diff + manual follow-up instructions (`gh repo fork`, branch, push, `gh pr create`, star links). Do not touch local unrelated clone as release evidence.

6. **Missing VALIDATION.md for phases 2–6 and STATE.md length warning**
   - What we know: `validate health` is `degraded` with W031 (STATE.md 320 lines > 3x target) and W009 ×5 (phases 2–6 have Validation Architecture in RESEARCH.md but no VALIDATION.md); `audit-open` is clear; `audit-milestone` Nyquist discovery skips only if hook inactive, but validate-phase hook is active (`workflow.nyquist_validation: true`), so missing VALIDATION phases will be listed. `[VERIFIED: validate health / hooks output]`
   - What's unclear: Whether retroactive `/gsd-validate-phase 2..6` is desired or just tech-debt notes.
   - Recommendation: Non-blocking; optionally run `gsd-tools state prune` before close and record Nyquist missing phases as known tech debt in milestone audit; only run `/gsd-validate-phase` for 2–6 if user wants a "clean" Nyquist report (could add tests, overlaps QUAL-04). Ensure Phase 7 plan-phase creates `07-VALIDATION.md` (nyquist enabled requires it).

7. **`blood-resource.json` optional fields / owner identity**
   - What we know: Candidate manifest validated OK; `maintainers` name "Dzmitry Sukhau" from LICENSE copyright line 3; `platforms` Linux/macOS/Windows; `maturity` experimental; `icon`/`screenshots` omitted. `[VERIFIED: LICENSE:3 "Copyright (c) 2026 Dzmitry Sukhau"; validator OK]`
   - What's unclear: Whether to include optional `icon`/`screenshots`/`links` or different topics/platforms (wasm? not supported/tested).
   - Recommendation: Commit the validated minimal manifest; omit media fields for v0.1.0; adjust summary/wording only if it still passes schema (summary pattern requires trailing period, 20–280 chars).

8. **Benchmark set, sizes, and committed baseline**
   - What we know: `bench_*` harness works; allocation contrast verified; `--save`/`--compare` works; environment is x86_64 Linux, Clang 21.1.8, Blood 0.0.24, default `x86-64-v3`. `[VERIFIED: probes]`
   - What's unclear: Exact op list/sizes and whether baseline JSON should be committed (machine-dependent noise across CI/other hosts).
   - Recommendation: Implement representative suite per D-04 (where/select/filter_map/take/skip/to_vec/sum/order_by/group_by/chunk; eager/lazy/direct variants; use N=64/1024/65536 where useful); record one local run in `docs/benchmarks.md` with env metadata; commit `benchmarks/baseline.json` as a reference baseline with a clear "same-host compare only" caveat.

9. **`package.lock` test_only flags if workspace + examples SQLite dep**
   - What we know: `blood pkg lock` removes `test_only: true` from `bsqlite` and `sql.sqlite` when `examples` declares `sql.sqlite` runtime dep; count remains 9. `[VERIFIED]`
   - What's unclear: Whether this counts as an allowed lock change vs "package.lock unchanged" wording in earlier summaries.
   - Recommendation: Accept and explicitly disclose the 2-line diff in SUMMARY/VERIFICATION; if lock must stay byte-identical, standalone examples package avoids it (but has other costs).

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|------------|-------------|-----------|---------|----------|
| Blood toolchain | All gates/examples/bench/validator | ✓ | 0.0.24 (default), 0.0.23 also installed | — (pinned `0.0.24`) |
| Clang | Native builds/tests | ✓ | 21.1.8 (Ubuntu) | — |
| git | Tag/push/verify | ✓ | 2.53.0 | — |
| GitHub CLI `gh` auth | Fork/PR/API checks | ✓ | account `dzmitrys-dev`, scopes include `repo` | Manual browser/GitHub web |
| GitHub network | `blood pkg add github:` smoke/tag push | ✓ | HTTPS reachable; `blood pkg add` fetched main | Local `file://` `.Git` tag (probe verified) |
| Python 3 | `scripts/doc_audit.py` (proposed) | ✓ | 3.14.4 | AWK/shell script or Blood test with `std.sys.Host` + Fs |
| Upstream awesome-blood clone/validator | `blood-resource.json` validation | ✓ (cloned to `/tmp/opencode/awesome-upstream`) | upstream HEAD `251cbab`; requires `BLOOD_TOOLCHAIN=0.0.23 blood pkg fetch` | Inline JSON schema check / Python jsonschema (not installed?) — upstream validator worked |
| Local `/home/dzmitry/Coding/awesome-blood` clone | Reference only | ✓ but unrelated non-fork, old 3-commit list | origin `git@github.com:dzmitrys-dev/awesome-blood.git` | Ignore for PR; use upstream fork flow |
| `blood-resource.json` remote tag `v0.1.0` | Consumer smoke after release | ✗ currently (expected) | — | Create/push tag during D-07; local file:// tag verified for mechanism |
| `.planning` GSD tooling | Closure | ✓ | `gsd-tools.cjs` via `~/.config/opencode/gsd-core/bin/gsd_run`; `gsd_run` not on PATH (invoke shim path) | Use `node .../gsd-tools.cjs` |

**Missing dependencies with no fallback:** none (tag is an action item, not missing dependency).
**Missing dependencies with fallback:** GitHub PR authorization (fallback: prepared diff + manual follow-up); Python (fallback: shell/awk or Blood test).

## Validation Architecture

> Enabled: `.planning/config.json` contains `"nyquist_validation": true` and `"security_enforcement": true` (read this session; neither is `false`).

### Test Framework
| Property | Value |
|----------|-------|
| Framework | Blood 0.0.24 built-in `blood test` + `pkg/verify` property tests; `blood bench` for benchmarks |
| Config file | None for tests (auto-discovers sibling `*_tests.blood`); `package.blood` (toolchain pin, deps/lock), `blood-lint.json`, optional `workspace.blood` |
| Quick run command | `blood check && blood test` (current: **206** tests, ~3 s dev; expected count grows with new parity/property/example tests) |
| Full suite command | `blood check && blood test && blood test --release && blood lint && blood pkg lock --offline` |
| Estimated runtime | ~6–10 s for full test gate (measured dev 2.8 s, release 3.0 s); benchmarks add seconds/minutes depending on `--samples` |

### Phase Requirements → Test Map
| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|--------|----------|-----------|-------------------|-------------|
| QUAL-01 | C# mapping table covers all operators/forms + explicit omissions; docs cross-links consistent | doc anchor + script check | `python3 scripts/doc_audit.py --check-mapping` (new) + `rg` anchors for `## C# System.Linq mapping`, `## Explicit omissions`, `Cast`/`OfType`/`LongCount`/`AsEnumerable`/`AsQueryable`/`ToArray`/`System.Index` | ⚠️ partially (docs exist; audit script to add) |
| QUAL-02 | Every public item documented with required content | doc audit static | `python3 scripts/doc_audit.py` (expect 0 undocumented, 0 missing failure/laziness/example gates) + `blood show linq.from_vec --docs` smoke | ❌ new script + doc edits |
| QUAL-03 | Four examples compile, run, pass; outside library package | integration + program smoke | `blood check` (workspace; compiles examples); `blood test` (includes example tests); `blood run examples.eager.main`, `examples.lazy.main`, `examples.query.main`, `examples.sql.main`; `rg -n '^\s*(pub\s+)?fn main' src/` must be empty | ❌ new examples package |
| QUAL-04 | All forms + eager↔lazy/DSL parity + edge cases; lint clean | unit/integration/property | `blood test` (dev), `blood test --release`, `blood lint` (expect `ok: 0 lint findings`), `blood pkg lock --offline` (`pkg: 9 verified dependencies`) + new `src/parity_tests.blood` / `src/property_tests.blood` | ⚠️ existing 206 cover E/L/Q/S/edge; parity(lazy)/property missing |
| QUAL-05 | Benchmarks eager vs lazy vs direct; allocs; @budget streaming; buffering separate; reproducible | benchmark + budget tests + docs anchors | `blood bench -k bench_ --json`, `blood bench -k bench_ --save benchmarks/baseline.json`, `blood bench -k bench_ --compare benchmarks/baseline.json`; `blood test -k "lazy zero allocation"`; `blood test -k "lazy buffering allocates"`; `blood profile examples.eager.main --alloc`; docs/benchmarks.md anchors | ⚠️ @budget/buffering tests exist; bench suite/docs missing |
| QUAL-06 | README install/manifest/dialects/limitations, `blood-resource.json`, MIT, tag, HOL/awesome, consumer smoke | release/static/integration | `rg` README anchors; upstream validator `manifest validate blood-resource.json` → `OK`; `git tag -l v0.1.0`; fresh temp consumer: `blood pkg add github:dzmitrys-dev/linq-blood-lang@v0.1.0 --name linq --caps Clock` + `blood pkg lock` (`pkg: 2 verified dependencies`) + `blood check` (`ok: check`); upstream awesome-blood `catalog check` + `contribution validate` | ❌ new manifest/README/tag/PR |

### Sampling Rate
- **Per task commit:** `blood check && blood test` (+ `blood lint` after source/doc/test changes; doc audit after docs changes; `blood pkg lock --offline` after manifest/lock changes)
- **Per wave merge:** `blood check && blood test && blood test --release && blood lint && blood pkg lock --offline`; plus benchmark compare when benchmark code changed
- **Phase gate:** Full suite green + doc audit 0 gaps + all four `blood run examples.*.main` outputs recorded + benchmark JSON/compare captured into `docs/benchmarks.md` + release tag/consumer smoke/awesome checks recorded in 07-VERIFICATION.md; no `fn main` in `src/`; `git status` clean
- **Max feedback latency:** ≤ 30 s for test gate; benchmark commands with `--samples` chosen for < 2 min

### Wave 0 Gaps
- [ ] `workspace.blood` — root workspace `members: [".", "examples"]`, toolchain `"0.0.24"`; remove `toolchain` from `package.blood` (if workspace option chosen)
- [ ] `examples/package.blood` + `examples/src/{eager,lazy,query,sql}.blood` — four runnable examples; example tests (`_tests.blood`) optional but supports `blood test` count/pass gate; S example needs `sql.sqlite` dep + Memory fixture
- [ ] `src/bench.blood` — private `bench_*` suite (direct/eager/lazy; where/select/filter_map/take/skip/to_vec/sum/order_by/group_by/chunk), deterministic checksums
- [ ] `docs/benchmarks.md` — methodology, environment, commands, observed result tables, `@budget`/buffering references, noise caveats
- [ ] `benchmarks/baseline.json` — optional committed `blood bench --save` JSON (document same-host compare caveat)
- [ ] `scripts/doc_audit.py` (or Blood audit test) — parse `src/*.blood`, enforce `///` presence + failure/laziness/example content gates
- [ ] `src/parity_tests.blood` / `src/property_tests.blood` — eager↔lazy parity + `verify.property` laws (verified syntax)
- [ ] `blood-resource.json` — validated HOL manifest (validated candidate above)
- [ ] Docs: `docs/operators.md` add 5 missing Form S type names (`CompareOp`, `ConflictMode`, `Cte`, `SetOp`, `TextKind`); `README.md` fix status/install/limitations/examples/bench links; docs cross-links
- [ ] `package.lock` — re-run `blood pkg lock`; expected diff only `test_only` flags if workspace+sql.sqlite (still 9 deps)
- [ ] `git tag -a v0.1.0` + push main/tag; fresh-consumer smoke; awesome-blood prepared diff/PR; refresh stale verifications phases 1–6; audit-milestone; milestone complete

## Security Domain

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---------------|---------|-----------------|
| V2 Authentication | no | No user/auth feature added; GitHub publishing uses operator's `gh` auth (not stored in repo). |
| V3 Session Management | no | No sessions/tokens in library or examples. |
| V4 Access Control | no (repo process) | Push/tag/PR are human-controlled; no secrets in manifest/docs; awesome-blood fork/PR needs explicit authorization. |
| V5 Input Validation | yes (docs/examples) | Examples/tests use typed `linq.sql` builders with bound `sql.Val` parameters and never interpolate input into `sql.frag`; `blood-resource.json` validated against closed schema (no control chars/HTML/tracking URLs); identifiers via `sql.Col`/validated aliases. |
| V6 Cryptography | no new crypto | Do not add crypto/TLS; preserve `sql.pg`/`tls` test-only unaudited caveat in README and `blood-resource.json` safety notes. |

### Known Threat Patterns for Blood 0.0.24 library/docs/release
| Pattern | STRIDE | Standard Mitigation |
|---------|--------|---------------------|
| Secret/token leakage into README/examples/`blood-resource.json` | Information Disclosure | No credentials/private URLs/emails; manifest validator forbids control chars/private patterns; `git diff` review before push; `.gsd` and `.blood` ignored. |
| SQL injection in new examples/docs snippets | Tampering | Use `linq.sql` typed predicates/bound params only; never `sql.frag`/`unsafe_raw` with dynamic input; keep existing injection tests green. |
| Supply-chain/tag tampering ("install what was tested") | Tampering / Repudiation | Annotated tag `v0.1.0` on audited commit; commit SHA + `package.lock` pinned `blake3` hashes; fresh-consumer smoke against exact tag; record observed `pkg: 2 verified dependencies` + `ok: check`. |
| False/misleading quality or performance claims in docs | Repudiation | Record only observed command outputs (test counts, bench medians/allocs with environment); cite `@budget`/buffering evidence; keep limitations section explicit (live PG optional, MySQL/DuckDB untested, to_query caveat). |
| Unauthorized external repo modification (awesome-blood) | Elevation of Privilege | Read-only upstream; fork + PR only with explicit user confirmation; PR changes only `README.md`; never star/claim on user's behalf without asking (upstream AGENTS.md says ask). |
| Stale verification / unverified milestone claims | Repudiation | Refresh verifier reports after doc/manifest edits; run audit-milestone before `milestone complete`; keep raw outputs in `07-VERIFICATION.md`/SUMMARY. |
| Stale/invalid `blood-resource.json` or wrong install snippet | Tampering | Validate manifest with upstream validator (`OK`); README manifest tested via fresh consumer lock/check (source-less Dep pitfall avoided). |

## Sources

### Primary (HIGH confidence)
- **Installed Blood 0.0.24 toolchain/docs (authoritative):** `blood --help`, `blood lint -h`, `blood pkg add -h`, `blood bench -h`, `blood guide packages`, `blood guide perf`, `std.sig` (`Bencher`, `Stdio`, `Fs`, `verify`), `blood toolchain list` (0.0.23 + 0.0.24).
- **Repository files read with line numbers this session:** `package.blood:1-21`; `package.lock`; `blood-lint.json:1-11`; `README.md:8,33-75,311-364`; `docs/operators.md:574-830` (mapping, omissions `:740-750`); `docs/contract.md`, `docs/sql-builder.md` headings; `src/lib.blood:1-80`; `src/lazy_core.blood:1-70`; `src/lazy_traits.blood:1-36`; `src/order.blood:1-60`; `src/sql_select.blood:1-70`; `src/lazy_budget_tests.blood` (9 `@budget` wrappers); `src/lazy_buffer_tests.blood` (buffering allocations); `src/query_tests.blood` parity lines; `src/sql_forms_consumer_tests.blood`; `src/sql_sqlite_write_tests.blood`; `LICENSE:1-21`; `ROADMAP.md:166-192`; `REQUIREMENTS.md:94-101,233-243`; `STATE.md`; `PROJECT.md`.
- **Executed probes (HIGH — actual outputs):**
  - Baseline gates: `blood check` `ok: check`; `blood lint` `ok: 0 lint findings`; `blood test` `passed=206 failed=0` (dev), `blood test --release` `passed=206 failed=0`; `blood pkg lock --offline` `pkg: 9 verified dependencies`; `blood test --list` `listed=206`.
  - Doc audit Python probe across non-test `src/*.blood`: 459 top-level pub items (409 fn/38 struct/8 trait/4 enum), 16 trait methods (3 missing docs), 38 pub fields + 17 enum variants all documented, 96 missing C#, 8 failing fns missing failure notes, 455/459 no example, 16/72 lazy items no laziness wording, 5 Form S type names absent from `docs/operators.md`.
  - Workspace probes `/tmp/opencode/p7-real`: root workspace check ok; examples `blood run` outputs; workspace test 207 after example test; `blood lint` 0 after fixing example fails; lock 9 deps with `test_only` removed from `bsqlite`/`sql.sqlite`; consumer `.Git` file:// tag `pkg: 2 verified dependencies` + `ok: check`.
  - `blood pkg add` probes: source-less Dep fails; Grant approval required; `--caps Clock` emits caps; missing `v0.1.0` tag error; GitHub main fetch works (`pkg: 2 verified dependencies`).
  - Benchmark probes: `blood bench --json` shape/alloc fields (`allocs_per_iter` 0 vs 3, `heap_bytes_per_iter` 200, `buffer_copies_per_iter` 1), private `bench_*` discovered, `--save`/`--compare` exit 0 with deterministic checksum; `blood profile examples.eager.main --alloc` worked.
  - Property probe: `verify.property(seed: 7, trials: 32)` test passed.
  - GSD probes: `planning inspect` (phases 1–5 `stale`, 6 `passed`, 7 `missing`; progress 1/7 accepted); `validate health` (W031 + W009 ×5, no errors); `audit-open` all clear; `milestone complete v0.1.0 --dry-run` succeeds; `phase complete 7` refuses due missing verification (expected); `verification status` stale route `/gsd-execute-phase 01`.
  - Git: `origin` HTTPS, `git push --dry-run` ok, no tags, local ahead 1 (`12a3507`), remote main `30b76660fa232848111ce2070d1003aa18e5a729`; `gh auth status` logged in `dzmitrys-dev` with `repo`; local awesome-blood clone `isFork:false`.
  - Upstream awesome-blood `/tmp/opencode/awesome-upstream`: `manifest validate` candidate `OK`; patched README `catalog check README.md` `Catalog validation passed for 54 entries.`; `contribution validate --base-ref origin/main` `Contribution validation passed: 54 catalog entries, 1 added or materially changed entry.`; upstream permissions `pull:true,push:false`; both star checks 404 (not starred).
- **HOL website / schema (authoritative external, CITED):** https://hol.org/blood-lang/guides/list-a-project ; https://raw.githubusercontent.com/hashgraph-online/awesome-blood/main/schema/blood-resource-v1.1.0.schema.json ; https://raw.githubusercontent.com/hashgraph-online/awesome-blood/main/docs/resource-manifest.md ; https://raw.githubusercontent.com/hashgraph-online/awesome-blood/main/README.md ; https://raw.githubusercontent.com/hashgraph-online/awesome-blood/main/CONTRIBUTING.md ; https://github.com/hashgraph-online/awesome-blood (`AGENTS.md` rules).
- **Existing research docs:** `.planning/research/{STACK,FEATURES,PITFALLS,SUMMARY}.md` (pitfalls 15 lint/naming, 16 benchmarks; STACK bench/publish guidance) — corroborates probe findings.

### Secondary (MEDIUM confidence)
- Local `/home/dzmitry/Coding/awesome-blood/README.md:222` old WIP entry and CONTRIBUTING.md — only describes the local non-fork clone; not authoritative for upstream listing mechanics.

### Tertiary (LOW confidence)
- None relied on; no unverified web-only claims used for plan decisions.

## Metadata

**Confidence breakdown:**
- Standard stack: **HIGH** — all tools/versions/commands verified on installed Blood 0.0.24 and live GitHub; dependency set unchanged.
- Architecture: **HIGH** for mechanics (workspace layout, bench discovery, docs audit parse, validator, release flow all probed); **MEDIUM** for design choices (workspace vs standalone, doc-example scope, benchmark set) recorded as Open Questions.
- Pitfalls: **HIGH** — every pitfall stems from observed failures/errors in this session (source-less Dep, workspace grants/toolchain, `unused_fails`, checksum mismatch, stale verification, tag ordering, local awesome clone).
- Scope sizing: **MEDIUM** — doc content gap numbers are precise, but writing ~455 examples and refreshing 6 stale verifications is a large effort estimate not yet measured.

**Research date:** 2026-12-27
**Valid until:** ~30 days for stable repo/release mechanics; re-probe if Blood toolchain changes (pre-alpha, no backward compatibility), remote/tag state changes, or GSD CLI version changes.
