---
phase: 07-quality-gates-docs-publish-readiness
plan: 01
subsystem: "linq doc-coverage audit script, root namespace /// docs, Form S type names and trait-method docs"
tags: [blood-0.0.24, linq, docs, doc-audit, python, csharp-mapping, operators, lazy-traits, quality-gates, tracer, tdd-not-applicable]

requires:
  - phase: 03-lazy-std-iter-core
    provides: "Form L lazy surface and policy traits Pred/MapFn/FilterMapper"
  - phase: 05-typed-sql-builder-core
    provides: "Form S typed SQL builder and SQL types (CompareOp, ConflictMode, Cte, SetOp, TextKind)"
  - phase: 06-sql-writes-execution-transactions
    provides: "All four API forms complete and documented (206 tests green, lint 0 findings, 9 verified deps)"
provides:
  - "scripts/doc_audit.py deterministic read-only doc-coverage audit: public-surface parser (top-level pub items, pub fields, enum variants, trait methods), gates A-F and CLI modes --structure-only/--mapping-only/--namespace/--files"
  - "src/lazy_traits.blood /// docs for Pred.check, MapFn.apply and FilterMapper.apply"
  - "docs/operators.md Form S type names CompareOp, TextKind, ConflictMode, Cte and SetOp"
  - "Root namespace linq /// docs enriched with C# analogues, Example: calls on all 147 pub fn and preserved failure notes across lib/access/slice/fallible/order/group/set_ops/ops_more/generate/num"
  - "Recorded doc-audit baseline and remaining counts (lazy/query/sql pending 07-02)"
affects: [07-01, phase-7, 07-02]

# Actuals (#2632) — chars/4 over the realized diff (93,609 diff chars / 4).
actuals:
  tokens: 23402
  tasks: 3
  commits: 3
  plan_head_before: bec0e88fd07289cad692f288209743616abc7c75
  plan_head_after: 87afea3b5e9b771f57abce539e6d97b963e2ee60

tech-stack:
  added: ["scripts/doc_audit.py (Python 3 stdlib read-only doc-coverage audit tool)"]
  patterns:
    - "Line-based Blood parser: top-level pub fn/struct/enum/trait/const at column 0; pub fields inside pub struct; enum variants inside pub enum; fn methods inside pub trait; contiguous /// block collected above declarations skipping @attributes"
    - "Multi-line signature collection to the body-opening { while treating needs { ... } and fails { ... } clauses as part of the signature"
    - "Mode-scoped audit gates: --structure-only (A), --mapping-only (F without A-E), --namespace/--files (A-E only), default all gates A-F; deterministic sorted issues and summary line"

key-files:
  created:
    - scripts/doc_audit.py
  modified:
    - src/lazy_traits.blood
    - docs/operators.md
    - src/lib.blood
    - src/access.blood
    - src/slice.blood
    - src/fallible.blood
    - src/order.blood
    - src/group.blood
    - src/set_ops.blood
    - src/ops_more.blood
    - src/generate.blood
    - src/num.blood

key-decisions:
  - "scripts/doc_audit.py implements the six documented gates with exact prescribed regexes, stdlib only, read-only, root-relative via the script location (works from any cwd), sorted issue output, exit 1 on active failures and exit 2 on unknown --files; no gate weakened under HEAD (D-01, D-02, QUAL-01, QUAL-02, T-07-01)"
  - "Observed baseline on HEAD bec0e88: structure-only undocumented=3 (Pred.check, MapFn.apply, FilterMapper.apply); mapping-only fail with missing CompareOp/ConflictMode/Cte/SetOp/TextKind; default undocumented=3 missing_csharp=96 missing_failure=10 missing_laziness=20 missing_example=408 mapping=fail (research floors differed: its probe counted e.g. for example and used other failure/laziness probes; strict script surfaces two extra SQL to_sql failure notes and 20 lazy wording gaps without weakening gates)"
  - "Root /// docs edits are comment-only (/// lines): C# analogues appended without rewriting existing semantics, Example: calls use documented public APIs, existing failure notes preserved (fails stays explicit on fallible fns); no code/signature/test/manifest changes (D-02, T-07-03, T-07-05)"
  - "docs/operators.md adds only the five missing Form S type names in meaningful vocabulary sections: CompareOp/TextKind in Predicates, ConflictMode in Write builders, Cte/SetOp in Extended SQL; mapping/omissions sections untouched (D-01, T-07-02)"
  - "Tracer feedback gate: auto mode active (workflow.auto_advance=true), Task 1 verify re-run green and logged '⚡ Tracer verified end-to-end — expanding' before Task 2"
  - "No TDD RED/GREEN commit sequence applies: plan type=execute; tasks are type tracer/auto without tdd=true (TDD_APPLICABLE covers only tasks marked tdd=true/type=tdd)"
  - "Shared requirements QUAL-01 and QUAL-02 (also declared by 07-02) remain blocked by requirements.ready-ids until 07-02 produces its SUMMARY; REQUIREMENTS.md rows stay Pending after this plan"

patterns-established:
  - "Doc-coverage audit gate: parser over non-test src/*.blood plus docs/operators.md mapping check, run with --structure-only/--mapping-only/--namespace/--files during doc waves"
  - "Per-item /// enrichment convention: keep existing text, append (C# `Mapping`) and Example: `real call` lines; fallible fns state their fails clause"
  - "Comment-only diff verification by filtering git diff +/- lines to /// only"

requirements-completed: [QUAL-01, QUAL-02]

coverage:
  - id: D1
    description: "scripts/doc_audit.py deterministic read-only doc-coverage audit (public-surface parser, gates A-F, CLI modes --structure-only/--mapping-only/--namespace/--files, deterministic issue lines + doc-audit summary)"
    requirement: "QUAL-02"
    verification:
      - kind: other
        ref: "Task 1 verify: python3 scripts/doc_audit.py --structure-only && python3 scripts/doc_audit.py --mapping-only (exit 0 after fixes)"
        status: pass
      - kind: other
        ref: "Task 1 verify: rg anchors for CLI flags, summary line and Form S type names in docs/operators.md (exit 0)"
        status: pass
    human_judgment: false
  - id: D2
    description: "src/lazy_traits.blood /// docs for trait methods Pred.check, MapFn.apply, FilterMapper.apply"
    requirement: "QUAL-02"
    verification:
      - kind: other
        ref: "python3 scripts/doc_audit.py --structure-only -> undocumented=0 exit 0"
        status: pass
    human_judgment: false
  - id: D3
    description: "docs/operators.md Form S type names CompareOp, TextKind, ConflictMode, Cte and SetOp in Predicates/Write builders/Extended SQL"
    requirement: "QUAL-01"
    verification:
      - kind: other
        ref: "python3 scripts/doc_audit.py --mapping-only -> mapping=ok exit 0; rg type names in docs/operators.md exit 0"
        status: pass
    human_judgment: false
  - id: D4
    description: "Root linq core /// docs enriched (lib, access, slice, fallible): C# analogues and Example: calls on all 56 pub fn; comment-only diff"
    requirement: "QUAL-02"
    verification:
      - kind: other
        ref: "python3 scripts/doc_audit.py --files src/lib.blood src/access.blood src/slice.blood src/fallible.blood -> all gates 0 exit 0"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 206 passed failed=0 in dev and release; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D5
    description: "Root linq remaining /// docs enriched (order, group, set_ops, ops_more, generate, num): C# note for Ordered.collect_result and Example: calls on all 91 pub fn; comment-only diff"
    requirement: "QUAL-02"
    verification:
      - kind: other
        ref: "python3 scripts/doc_audit.py --files src/order.blood src/group.blood src/set_ops.blood src/ops_more.blood src/generate.blood src/num.blood && python3 scripts/doc_audit.py --namespace linq -> all gates 0 exit 0"
        status: pass
      - kind: other
        ref: "blood check; blood test; blood test --release; blood lint; blood pkg lock --offline (ok: check; 206 passed failed=0; ok: 0 lint findings; pkg: 9 verified dependencies)"
        status: pass
    human_judgment: false
  - id: D6
    description: "Recorded doc-audit baseline and post-plan remaining counts; full default audit remains non-zero only for pending 07-02 namespaces (lazy/query/sql)"
    requirement: "QUAL-01"
    verification:
      - kind: other
        ref: "python3 scripts/doc_audit.py after plan -> undocumented=0 missing_csharp=51 missing_failure=10 missing_laziness=20 missing_example=261 mapping=ok exit 1 (linq.iter/linq.query/linq.sql pending 07-02)"
        status: pass
    human_judgment: false

duration: "10 min (632 s)"
completed: 2026-12-27
status: complete
---

# Phase 07 Plan 01: Tracer Doc Audit, Root `linq` `///` Docs and Form S Type Names Summary

**Deterministic doc-audit gate (gates A–F + CLI modes), trait-method docs, Form S type names and complete root `linq` `///` docs (C# analogues + `Example:` calls on all 147 pub fn), with baseline/remaining audit counts recorded**

## Performance

- **Duration:** 10 min (632 s)
- **Started:** 2026-12-27T02:02:29Z
- **Completed:** 2026-12-27T02:13:01Z
- **Tasks:** 3/3 completed
- **Files modified:** 13 (1 created, 12 modified)

## Accomplishments

- Task 1: created `scripts/doc_audit.py` (Python 3 stdlib, read-only, cwd-independent) — parses non-test `src/*.blood` top-level `pub fn|struct|enum|trait|const` (including `Seq.from_vec`), `pub` struct fields, enum variants and `pub trait` methods; collects contiguous `///` blocks skipping `@` attributes; collects multi-line `pub fn` signatures including `needs { ... }`/`fails { ... }` clauses; implements gates A–F with deterministic `<file>:<line>: <item>: <gate>` output and `doc-audit: undocumented=<n> missing_csharp=<n> missing_failure=<n> missing_laziness=<n> missing_example=<n> mapping=<ok|fail>` summary; CLI `--structure-only`, `--mapping-only`, `--namespace <name>`, `--files <paths...>` (unknown file exits 2), default gates A–F.
- Task 1 baseline observed on HEAD `bec0e88`: `--structure-only` → `undocumented=3` (`Pred.check` line 12, `MapFn.apply` line 22, `FilterMapper.apply` line 32, exit 1); `--mapping-only` → `mapping=fail` with missing `CompareOp`, `ConflictMode`, `Cte`, `SetOp`, `TextKind`; default → `undocumented=3 missing_csharp=96 missing_failure=10 missing_laziness=20 missing_example=408 mapping=fail` (exit 1).
- Task 1 fixes: added `///` docs above `Pred.check`, `MapFn.apply`, `FilterMapper.apply` in `src/lazy_traits.blood` (read-borrow policy, owned result `from {}`, no stored closure/effect, no signature/body change); added `CompareOp`/`TextKind` to `### Predicates`, `ConflictMode` to `### Write builders`, `Cte`/`SetOp` to `### Extended SQL` in `docs/operators.md`; `--structure-only` and `--mapping-only` both exit 0.
- Tracer feedback gate: auto mode active (`workflow.auto_advance=true`); Task 1 verify re-run green (`--structure-only`, `--mapping-only`, rg anchors, `blood check`/`blood test`/`blood lint`) and logged `⚡ Tracer verified end-to-end — expanding` before Task 2.
- Task 2: enriched `///` docs in `src/lib.blood` (45 `pub fn` + `Error`/`Seq` C# analogues), `src/access.blood` (6 fn examples), `src/slice.blood` (`select_slice`/`CountExt` C# analogues + 4 fn examples), `src/fallible.blood` (1 fn example): cleared 44 `missing_csharp` and 56 `missing_example`; `python3 scripts/doc_audit.py --files src/lib.blood src/access.blood src/slice.blood src/fallible.blood` exit 0; diff comment-only.
- Task 3: enriched `///` docs in `src/order.blood` (65 `pub fn` examples + C# note for `Ordered.collect_result`), `src/group.blood` (3 fn), `src/set_ops.blood` (8 fn), `src/ops_more.blood` (10 fn), `src/generate.blood` (3 fn), `src/num.blood` (2 fn): cleared 1 `missing_csharp` and 91 `missing_example`; `--files` six files and `--namespace linq` both exit 0; diff comment-only.
- Full default audit after plan: `doc-audit: undocumented=0 missing_csharp=51 missing_failure=10 missing_laziness=20 missing_example=261 mapping=ok` (exit 1; remaining only pending 07-02 namespaces — `linq.iter`: 24 missing_csharp, 20 missing_laziness, 64 missing_example; `linq.query`: 57 missing_example; `linq.sql`: 27 missing_csharp, 10 missing_failure, 140 missing_example).
- Gates observed green: `blood check` → `ok: check`; `blood test` → `ok listed=0 picked=206 executed=86 passed=206 failed=0 skipped=0 refused=0 cached=120`; `blood test --release` → `ok listed=0 picked=206 executed=206 passed=206 failed=0 skipped=0 refused=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`.

## Task Commits

Each task was committed atomically:

1. **Task 1: Tracer — doc-audit script, trait-method `///` docs and Form S type names in operators.md** - `cfa55ea` (feat)
2. **Task 2: Root `linq` core `///` docs — lib, access, slice, fallible** - `927e695` (docs)
3. **Task 3: Root `linq` remaining `///` docs — order, group, set_ops, ops_more, generate, num + namespace gate** - `87afea3` (docs)

**Plan metadata:** commit created after this file (`docs(07-01): complete doc-audit script, root docs and Form S type names plan`)

## Files Created/Modified

- `scripts/doc_audit.py` - deterministic read-only doc-coverage audit (Blood public-surface parser, gates A–F, CLI modes `--structure-only`/`--mapping-only`/`--namespace`/`--files`, exit 1 on active failures and 2 on unknown `--files`)
- `src/lazy_traits.blood` - `///` docs for `Pred.check`, `MapFn.apply`, `FilterMapper.apply`
- `docs/operators.md` - added `CompareOp` and `TextKind` (Predicates), `ConflictMode` (Write builders), `Cte` and `SetOp` (Extended SQL)
- `src/lib.blood` - C# analogues for `Error`/`Seq`/constructors/operators/terminals and `Example:` calls on all 45 `pub fn`
- `src/access.blood` - `Example:` calls on all 6 access terminals
- `src/slice.blood` - C# analogues for `select_slice`/`CountExt` and `Example:` calls on 4 helpers
- `src/fallible.blood` - `Example:` call for `collect_result`
- `src/order.blood` - `Ordered.collect_result` C# note and `Example:` calls on all 65 `pub fn` (`Ordered` delegates, `order_by*`, `then_by*`)
- `src/group.blood` - `Example:` calls on `group_by`, `join`, `group_join`
- `src/set_ops.blood` - `Example:` calls on `distinct*`, `union*`, `intersect*`, `except*`
- `src/ops_more.blood` - `Example:` calls on `select_many`, `reverse`, `take_while`, `skip_while`, `chunk`, `zip`, `default_if_empty`, `concat`, `append`, `prepend`
- `src/generate.blood` - `Example:` calls on `range`, `repeat`, `empty`
- `src/num.blood` - `Example:` calls on `sum`, `average`

## Decisions Made

- `scripts/doc_audit.py` implements the six documented gates with the exact prescribed regexes (`C#` literal; failure `(?i)\b(fail|fails|failure|error|errors)\b`; laziness `(?i)(lazy|stream|defer|buffer|allocat|zero-alloc|one-shot|single-pass)`; example `(?i)\bexample\b`) using stdlib only, read-only, root-relative via `__file__`, deterministic sorted output, exit 1 on active failures and exit 2 on unknown `--files`; no gate was weakened under HEAD (D-01, D-02, QUAL-01, QUAL-02, T-07-01).
- Strict-script baseline observed on HEAD (`bec0e88`): `undocumented=3`, `missing_csharp=96`, `missing_failure=10`, `missing_laziness=20`, `missing_example=408`, `mapping=fail`. Research floors differed (8/16/405): the research probe counted `e.g.` as `example`, its failure/laziness probes used different scopes, and the strict script additionally surfaces `DeleteQ.to_sql`/`UpdateQ.to_sql` failure notes and 20 `linq.iter` wording gaps; gates stay strict and 07-02 will address the non-root remaining items (D-02).
- Root `///` edits are comment-only: existing semantic wording preserved; C# analogues appended; `Example:` calls use real public APIs from `docs/operators.md`/`docs/contract.md`; fallible `pub fn` keep explicit `fails` notes; no runtime code, signatures, tests, `package.blood`, `package.lock`, `blood-lint.json`, README or `docs/contract.md` changes (D-02, T-07-02, T-07-03, T-07-05, T-07-SC).
- `docs/operators.md` adds only the five missing Form S type names in their vocabulary sections; mapping/omissions sections are unchanged; `--mapping-only` exits 0 (D-01, T-07-02).
- Tracer feedback gate: auto mode active (`workflow.auto_advance=true`); Task 1 verify re-run passed and `⚡ Tracer verified end-to-end — expanding` was logged before Task 2 (no human checkpoint needed; all verifies automated).
- No TDD RED/GREEN commit sequence applies: plan frontmatter is `type: execute`; tasks are `type="tracer"`/`type="auto"` without `tdd="true"` (TDD_APPLICABLE gates only tasks marked tdd=true/type=tdd); commits are `feat(07-01)` + two `docs(07-01)` commits.
- Shared requirements `QUAL-01`, `QUAL-02` (also declared by 07-02) remain blocked by `requirements.ready-ids` until 07-02 SUMMARY exists; not marked complete in `REQUIREMENTS.md` here.

## Deviations from Plan

None - plan executed exactly as written.

## TDD Gate Compliance

- Plan frontmatter is `type: execute`; tasks are `type="tracer"` and `type="auto"` without `tdd="true"` and are documentation/tooling-only. No RED/GREEN TDD commit sequence applies; task commits are `cfa55ea` (`feat(07-01)`), `927e695` (`docs(07-01)`) and `87afea3` (`docs(07-01)`).

## Issues Encountered

- None — baseline count nuances versus research (strict `\bexample\b` gives 408 missing vs research 405 counting `e.g.`; strict failure/laziness gates report 10/20 vs research 8/16) are documented in Decisions; no gates removed or weakened.

## Threat Flags

None — no new security-relevant surface beyond the plan's threat model. Implemented mitigations: T-07-01 audit script fails non-zero on HEAD content gaps before fixes and only passes after real docs (no weakened gates); T-07-02 Form S type names added to meaningful mapping/vocabulary locations without rewriting mapping/omissions; T-07-03 comment-only src diffs confirmed and full blood gates run; T-07-04 script reads repository text only and examples use public API only; T-07-05 stdlib line-based parser handles multi-line signatures/`@` attributes, deterministic sorted output, exit 2 on unknown `--files`; T-07-SC no dependency/package changes (`blood pkg lock --offline` `pkg: 9 verified dependencies`).

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Root namespace `linq` is fully documented: `python3 scripts/doc_audit.py --namespace linq` exits 0; `--files` on all 10 root files exits 0; `--structure-only` and `--mapping-only` exit 0.
- Remaining full-audit debt is isolated to pending 07-02 namespaces: `doc-audit: undocumented=0 missing_csharp=51 missing_failure=10 missing_laziness=20 missing_example=261 mapping=ok` (exit 1); `linq.iter` 24 C#/20 laziness/64 examples, `linq.query` 57 examples, `linq.sql` 27 C#/10 failure/140 examples.
- Blood base gates green on 0.0.24: `blood check` `ok: check`; `blood test` and `--release` 206 passed `failed=0`; `blood lint` `ok: 0 lint findings`; `blood pkg lock --offline` `pkg: 9 verified dependencies`.
- Ready for 07-02: Form L/Q/S `///` docs, complete C# System.Linq mapping/omissions and full `python3 scripts/doc_audit.py` gate.

---
*Phase: 07-quality-gates-docs-publish-readiness*
*Completed: 2026-12-27*

---

## Self-Check: PASSED

- Modified/created files exist on disk: `scripts/doc_audit.py`, `.planning/phases/07-quality-gates-docs-publish-readiness/07-01-SUMMARY.md`, `src/lazy_traits.blood`, `docs/operators.md`, `src/lib.blood`, `src/access.blood`, `src/slice.blood`, `src/fallible.blood`, `src/order.blood`, `src/group.blood`, `src/set_ops.blood`, `src/ops_more.blood`, `src/generate.blood`, `src/num.blood`.
- Commits exist and are ancestors of HEAD: `cfa55ea`, `927e695`, `87afea3`.
- Frontmatter reconciliation: `plan_head_before` `bec0e88fd07289cad692f288209743616abc7c75` -> `plan_head_after` `87afea3b5e9b771f57abce539e6d97b963e2ee60`, count 3 = `commits: 3`; `actuals.tasks: 3`; `actuals.tokens: 23402` (93,609 diff chars / 4 = 23,402.25, rounded).
- `gsd_run check evaluation-scope --plan "07-01" --commits-only --raw`: resolved `plan-subjects` with 3 `07-01` commits (`87afea3`, `927e695`, `cfa55ea`).
- Task 1 verify exit 0: `python3 scripts/doc_audit.py --structure-only && python3 scripts/doc_audit.py --mapping-only`; anchor rg chain exit 0; `blood check` `ok: check`, `blood test` 206 passed `failed=0`, `blood lint` `ok: 0 lint findings`.
- Task 2 verify exit 0: `python3 scripts/doc_audit.py --files src/lib.blood src/access.blood src/slice.blood src/fallible.blood`; Example/C# rg chain exit 0; `blood check && blood test && blood test --release && blood lint` (`ok: check`, 206 passed `failed=0` in both modes, `ok: 0 lint findings`); comment-only diff check empty.
- Task 3 verify exit 0: `python3 scripts/doc_audit.py --files src/order.blood src/group.blood src/set_ops.blood src/ops_more.blood src/generate.blood src/num.blood && python3 scripts/doc_audit.py --namespace linq`; Example rg chain exit 0; `blood check && blood test && blood test --release && blood lint && blood pkg lock --offline` (`ok: check`, 206 passed `failed=0` dev+release, `ok: 0 lint findings`, `pkg: 9 verified dependencies`); comment-only diff check empty.
- Plan verification: `--structure-only` -> exit 0; `--mapping-only` -> exit 0; `--namespace linq` -> exit 0; full default audit -> `undocumented=0 missing_csharp=51 missing_failure=10 missing_laziness=20 missing_example=261 mapping=ok` exit 1 (expected pending 07-02 lazy/query/sql); `git diff --name-only bec0e88..HEAD` limited to the 13 declared files; src diffs are `///`-only.
- Coverage block classification complete (D1–D6 all `human_judgment: false` with passing automated verification).
