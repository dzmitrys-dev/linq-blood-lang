---
phase: "01"
slug: "foundation-semantics-contract-eager-core"
# status lifecycle: draft (seeded by plan-phase) → validated (set by validate-phase §6)
# audit-milestone §5.5 distinguishes NOT-VALIDATED (draft) from PARTIAL (validated + nyquist_compliant: false) (#2117)
status: draft
nyquist_compliant: false
wave_0_complete: false
created: "2026-12-26"
---

# Phase 01 — Validation Strategy

> Per-phase validation contract for feedback sampling during execution.

---

## Test Infrastructure

| Property | Value |
|----------|-------|
| **Framework** | Blood 0.0.23 built-in `blood test` (sibling `*_tests.blood`; `assert`, `std.test.assert_eq`; `pkg/verify` test dep resolved for later property tests) |
| **Config file** | None required (Blood auto-discovers `*_tests.blood`); package gate config is `package.blood` (`toolchain: "0.0.23"`) + `blood-lint.json` (`{"lexicon": true, "allow": []}`) |
| **Quick run command** | `blood check && blood test` (fast dev build; ~28 tests in probe execute in seconds) |
| **Full suite command** | `blood check && blood test && blood test --release && blood lint` |
| **Estimated runtime** | ~30 seconds |

---

## Sampling Rate

- **After every task commit:** Run `blood check && blood test` (plus `blood lint` after any source/test/doc-config change)
- **After every plan wave:** Run `blood check && blood test && blood lint`; verify manifest via `blood pkg lock --offline` when `package.blood`/lock changed
- **Before `/gsd-verify-work`:** Full suite must be green (`blood check && blood test && blood test --release && blood lint`) plus manifest/doc grep assertions
- **Max feedback latency:** 30 seconds

---

## Per-Task Verification Map

| Task ID | Plan | Wave | Requirement | Threat Ref | Secure Behavior | Test Type | Automated Command | File Exists | Status |
|---------|------|------|-------------|------------|-----------------|-----------|-------------------|-------------|--------|
| 01-01-01 | 01-01 | 1 | PKG-01 | T-01-01, T-01-02, T-01-04 | Manifest/lock: name/version/src/toolchain; runtime `sql` only; test deps `verify`/`sql.sqlite`/`sql.pg` + exact grants; non-empty caps ceiling; no `main`; 9 verified deps | config/static + gate | `blood pkg lock --offline && blood check && blood test && blood lint` + manifest greps in 01-01 Task 1 | ❌ W1 | ⬜ pending |
| 01-01-01 | 01-01 | 1 | PKG-02 | — | `blood check`, `blood test`, `blood lint` clean; `blood-lint.json` `{"lexicon": true, "allow": []}` | gate | `blood check && blood test && blood lint` (expect `ok: 0 lint findings`) | ❌ W1 | ⬜ pending |
| 01-01-01 | 01-01 | 1 | EAGER-01 | — | `from_vec` + minimal pipeline skeleton (`where`/`select`/`to_vec`) | unit | `blood test` (`src/skeleton_tests.blood`) | ❌ W1 | ⬜ pending |
| 01-01-02 | 01-01 | 1 | EAGER-01 | T-01-03 | All constructors accept native sources + return `Seq<T>`: `from_vec`, `from_slice`, `from_map`, `from_set`, `from_option`, `from_str`, `from_range`, `from_range_inclusive` (free + `Seq.*`) | unit/integration | `blood test` (`src/source_tests.blood`) | ❌ W1 | ⬜ pending |
| 01-02-01 | 01-02 | 2 | PKG-04 | T-01-05 | Semantic contract documented: empty, ties, errors, overflow/NaN, ordering, ownership/move; matches tested behavior | doc/static + manual review | `rg -q '## Ownership' docs/contract.md && rg -q '## Ties, ordering, and NaN' docs/contract.md && rg -q 'DuplicateKey' docs/contract.md` + `<human-check>` | ❌ W2 | ⬜ pending |
| 01-02-02 | 01-02 | 2 | PKG-03 | T-01-06 | Naming contract documented: canonical snake_case, one op per op, `filter_map` only addition, no `all()`/aliases; C# mapping table frame; lexicon clean | doc/static + lint | `blood lint` + `rg -q 'filter_map' docs/operators.md && rg -q 'C# System.Linq' docs/operators.md` | ❌ W2 | ⬜ pending |
| 01-02-02 | 01-02 | 2 | PKG-01 | T-01-07 | README consumer dep/grant (`Dep { name: "linq", caps: [.Clock] }`) + sql.pg test-only caveat; MIT LICENSE | doc/static | `rg -q 'Dep \{ name: "linq", caps: \[\.Clock\] \}' README.md && rg -q 'MIT License' LICENSE` | ❌ W2 | ⬜ pending |
| 01-03-01 | 01-03 | 2 | EAGER-02 | — | `where` filters, captures, preserves order | unit | `blood test` (`src/pipeline_tests.blood`) | ❌ W2 | ⬜ pending |
| 01-03-01 | 01-03 | 2 | EAGER-03 | — | `filter_map` consumes, keeps Some, drops None, preserves order; non-Copy elements | unit | `blood test` (`src/pipeline_tests.blood`) | ❌ W2 | ⬜ pending |
| 01-03-01 | 01-03 | 2 | EAGER-04 | — | `select` projects owned `(move T) -> U`; captures locals | unit | `blood test` (`src/pipeline_tests.blood`) | ❌ W2 | ⬜ pending |
| 01-03-01 | 01-03 | 2 | EAGER-05 | — | `index` yields `(u64, T)` from 0 in order | unit | `blood test` (`src/pipeline_tests.blood`) | ❌ W2 | ⬜ pending |
| 01-03-01 | 01-03 | 2 | EAGER-21 | T-01-08 | `take`/`skip` boundaries: 0, len, >len, `u64::MAX`, empty, composition; no underflow | unit | `blood test` (`src/pipeline_tests.blood`) | ❌ W2 | ⬜ pending |
| 01-03-02 | 01-03 | 2 | EAGER-24 | T-01-09 | `any()`/`any_where(pred)`/`all_where(pred)` short-circuit and empty rules (no `all()`) | unit | `blood test` (`src/terminal_tests.blood`: counter-based short-circuit assertions) | ❌ W2 | ⬜ pending |
| 01-03-02 | 01-03 | 2 | EAGER-31 | — | `count()`/`count_where(pred)` return `u64`; empty 0 | unit | `blood test` (`src/terminal_tests.blood`) | ❌ W2 | ⬜ pending |
| 01-04-01 | 01-04 | 3 | EAGER-26 | T-01-12 | `first`/`first_opt`/`first_or_default`, `last`/`last_opt`; empty first/last fail `std.NotFound`; Default opt-in | unit | `blood test` (`src/terminal_tests.blood`, use `?` and `try`) | ❌ W3 | ⬜ pending |
| 01-04-01 | 01-04 | 3 | EAGER-29 | — | `find`/`find_map`/`position` return `Option`; first match, none, empty; `find_map` skips None/consumes | unit | `blood test` (`src/terminal_tests.blood`) | ❌ W3 | ⬜ pending |
| 01-04-02 | 01-04 | 3 | EAGER-31 | T-01-11 | `min`/`max`/`min_by`/`max_by` empty None, ties first, NaN skip/unordered; `aggregate` left fold/seed | unit | `blood test` (`src/terminal_tests.blood` + `src/edge_tests.blood`) | ❌ W3 | ⬜ pending |
| 01-05-01 | 01-05 | 4 | EAGER-33 | T-01-15 | `to_vec` moves storage; `to_map` duplicate → `linq.Error.DuplicateKey` (before value selector); `to_set` dedup; `to_lookup` append/order; `each` order/capture | unit | `blood test` (`src/terminal_tests.blood`) | ❌ W4 | ⬜ pending |
| 01-05-02 | 01-05 | 4 | EAGER-33 | T-01-14, T-01-17 | Edge coverage: NaN-key limitation, Char conversion, non-Copy flow, empty matrix, ownership table + release mode | unit/integration | `blood check && blood test && blood test --release && blood lint` (`src/edge_tests.blood`) | ❌ W4 | ⬜ pending |
| 01-05-02 | 01-05 | 4 | PKG-02 | — | Full phase gate dev+release, lint `ok: 0 lint findings`, lock `9 verified dependencies`, doc anchors | gate | `blood pkg lock --offline && blood check && blood test && blood test --release && blood lint` | ❌ W4 | ⬜ pending |

*Status: ⬜ pending · ✅ green · ❌ red · ⚠️ flaky*

**Planner adjustments (2026-12-26):** Replaced `TBD` task IDs with the real `{phase}-{plan}-{task}` IDs from the 5 plans. Plan/wave map: `01-01` (wave 1, walking skeleton + sources); `01-02` (wave 2, docs, parallel with `01-03`); `01-03` (wave 2, pipeline + predicate/count terminals); `01-04` (wave 3, access/search + ordering/reduction); `01-05` (wave 4, materializers + edge coverage + full gate). "Wave 0" artifacts below are produced by `01-01` (tracer `01-01-01` + `01-01-02`) and `01-02` (`01-02-01`/`01-02-02`).

---

## Wave 0 Requirements

- [ ] `package.blood` + committed `package.lock` — exact manifest/grants from RESEARCH.md; 9 verified deps; no `main()` — produced by `01-01-01`
- [ ] `blood-lint.json` — `{"lexicon": true, "allow": []}` (and `"affine": [...]` only if a move-only struct must stay non-Copy) — produced by `01-01-01`
- [ ] `src/lib.blood` — `namespace linq` core (`Seq<T>`, `linq.Error`, constructors, operators, terminals) — produced across `01-01-01` / `01-01-02` / `01-03-01` / `01-03-02` / `01-04-01` / `01-04-02` / `01-05-01`
- [ ] `src/skeleton_tests.blood` — tracer end-to-end test — produced by `01-01-01`
- [ ] `src/source_tests.blood` — EAGER-01 constructor/source tests (+ shared fixtures) — produced by `01-01-02`
- [ ] `src/pipeline_tests.blood` — EAGER-02/03/04/05/21 pipeline tests — produced by `01-03-01`
- [ ] `src/terminal_tests.blood` — EAGER-24/26/29/31/33 terminal tests — produced by `01-03-02` / `01-04-01` / `01-04-02` / `01-05-01`
- [ ] `src/edge_tests.blood` — NaN key limitation, `std.text.Char` conversion/comparison, Option/empty inference patterns, empty matrix, ownership table — produced by `01-04-02` / `01-05-02`
- [ ] `docs/contract.md`, `docs/operators.md`, `README.md` skeleton, MIT `LICENSE` — PKG-03/PKG-04 deliverables — produced by `01-02-01` / `01-02-02`
- [ ] Shared test fixtures — `@derive(Copy, Eq, Show, std.Default)` value structs (e.g., `Entry`, `FKey`), unique test titles; avoid `unmarked_copy` advice — produced by `01-01-02`
- [ ] Framework install: **none** — Blood 0.0.23 + Clang 21.1.8 installed; `pkg/verify` only locked for later

*Existing infrastructure covers all phase requirements; Wave 0 creates the package and test files.*

---

## Manual-Only Verifications

| Behavior | Requirement | Why Manual | Test Instructions |
|----------|-------------|------------|-------------------|
| Naming/semantics contract prose completeness and C# mapping frame quality | PKG-03, PKG-04 | Prose/table semantics cannot be fully asserted in Blood; `rg` presence + lint lexicon reduce drift | Read `docs/operators.md` and `docs/contract.md`; verify each operator, mapping frame, empty/ties/errors/NaN/overflow/ordering/ownership rules match implemented behavior and CONTEXT.md decisions (also emitted as `<human-check>` in 01-02 Task 2) |
| Fresh-consumer package install smoke | PKG-01 | Depends on external workspace consumer run (`blood pkg add --path .` or tagged package) | Optional phase-gate check: create temp workspace consumer with `Dep { name: "linq", caps: [.Clock] }`, call `linq.from_vec`, `linq.Seq.from_slice`, `linq.Error.DuplicateKey`, run `blood check` |

*All other phase behaviors have automated verification.*

---

## Validation Sign-Off

- [ ] All tasks have `<automated>` verify or Wave 0 dependencies
- [ ] Sampling continuity: no 3 consecutive tasks without automated verify
- [ ] Wave 0 covers all MISSING references
- [ ] No watch-mode flags
- [ ] Feedback latency < 30s
- [ ] `nyquist_compliant: true` set in frontmatter

**Approval:** pending
