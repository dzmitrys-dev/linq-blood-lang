---
phase: 07-quality-gates-docs-publish-readiness
fixed_at: 2026-12-27T06:40:00Z
review_path: .planning/phases/07-quality-gates-docs-publish-readiness/07-REVIEW.md
iteration: 1
findings_in_scope: 8
fixed: 8
skipped: 0
status: all_fixed
---

# Phase 07: Code Review Fix Report

**Fixed at:** 2026-12-27T06:40:00Z
**Source review:** `.planning/phases/07-quality-gates-docs-publish-readiness/07-REVIEW.md`
**Iteration:** 1

**Summary:**
- Findings in scope: 8 (5 warnings + 3 info, all findings fixed per directive)
- Fixed: 8
- Skipped: 0

## Fixed Issues

### WR-01: Gate F `doc_audit.py` excludes trait methods; 4 public trait methods missing from mapping

**Files modified:** `scripts/doc_audit.py`, `docs/operators.md`, `scripts/test_doc_audit.py`, `README.md`
**Commit:** `f4abdc0`
**Applied fix:** Gate F now collects both `fn` and `trait_method` names (`ColumnRef.write_column`, `ColumnRef.column_table`, `Operand.write_expr`, `Operand.write_cmp`). Added accurate typed-handle documentation to `docs/operators.md` vocabulary and Form S mapping. Added `scripts/test_doc_audit.py` with a gate-F trait-method regression test and documented the test command in `README.md`.

### WR-02: Wrong `Lazy.min_by` doc example result

**Files modified:** `src/lazy_terms.blood`
**Commit:** `2e05852`
**Applied fix:** Changed the documented result from `.Some(3)` to `.Some(0)` for `min_by({ x => x % 3 })` over `0..4`, matching first-wins tie semantics. Verified with a temporary Blood probe test (`passed=1 failed=0`).

### WR-03: Wrong key order in `Lazy.group_by` doc example

**Files modified:** `src/lazy_buffer.blood`
**Commit:** `1a4e0b2`
**Applied fix:** Changed the example result to first-appearance order `[(1, [1, 3]), (0, [2, 4])]`. Verified with a temporary Blood probe test (`passed=1 failed=0`).

### WR-04: `blood-resource.json` install command missing `--caps Clock`

**Files modified:** `blood-resource.json`
**Commit:** `fb9f322`
**Applied fix:** Synced `usage.commands[0].command` with README (`... --name linq --caps Clock`) and updated `usage.summary` to document the generated `Dep` `caps: [.Clock]`. Validated JSON with `python3 -m json.tool`.

### WR-05: `doc_audit.py` CLI fail-open for unknown `--namespace`, ignored `--files` in `--mapping-only`, misleading `mapping=ok`

**Files modified:** `scripts/doc_audit.py`, `scripts/test_doc_audit.py`
**Commit:** `9d19b23`
**Applied fix:** Validate `--namespace` against parsed namespaces (exit 2 on unknown); validate and apply `--namespace`/`--files` in all modes including `--mapping-only`; fail closed when filters select no public items; report `mapping=skipped` when gate F is not active and `mapping=ok|fail` only when it runs. Added CLI fail-closed tests.

### IN-01: Keyword/regex gates A–F false positives/negatives

**Files modified:** `scripts/doc_audit.py`, `docs/operators.md`, `scripts/test_doc_audit.py`, `src/sql_select.blood`, `src/sql_update.blood`
**Commit:** `e5b0021`
**Applied fix:** Gate F now uses word-boundary matching within the mapping section (not whole-file substring matching) and word boundaries for omission terms; added accurate mapping entries for all previously uncovered public names/type names in Forms E/L/Q/S. Gate C requires canonical `fail`/`fails`/`failure` wording (not just `sql.Error` type mentions); updated `SelectQ.build`/`UpdateQ.build` docs to state `fails sql.Error`. Gate E requires canonical `Example:`; gate D ignores negated laziness/buffering phrases and uses word-boundary laziness wording. Added regression tests for each gate.

### IN-02: Parser fragile to multi-line/inline attributes and indentation

**Files modified:** `scripts/doc_audit.py`, `scripts/test_doc_audit.py`
**Commit:** `8470e99`
**Applied fix:** `doc_above` skips balanced multi-line attribute blocks (including nested parentheses); `parse_sources` strips leading inline attributes before matching declarations/fields/variants/trait methods; top-level `pub` detection accepts leading indentation at depth 0. Added parser tests covering multi-line attributes, inline field attributes, and indented declarations.

### IN-03: Planning-state text out of sync with verifying status

**Files modified:** `.planning/STATE.md`, `.planning/ROADMAP.md`
**Commit:** `4b1014a`
**Applied fix:** Updated `STATE.md` position text and `ROADMAP.md` Phase 7 summary/status text to `VERIFYING` / plans 6/6 complete awaiting `07-VERIFICATION.md` and milestone closure, without changing state schema fields. `gsd-tools validate health` still parses cleanly (only pre-existing W009 warnings).

## Verification

Final gates ran in the **main checkout** `/home/dzmitry/Coding/linq-blood-lang` at HEAD `4b1014a` after the isolated worktree (`gsd-reviewfix/07-301823`) was fast-forwarded and removed:

- `blood check` → `ok: check`
- `blood test` → `picked=220 executed=86 cached=134 passed=220 failed=0`
- `blood test --release` → `picked=220 executed=220 passed=220 failed=0`
- `blood lint` → `ok: 0 lint findings`
- `blood pkg lock --offline` → `pkg: 9 verified dependencies`
- `PYTHONDONTWRITEBYTECODE=1 python3 scripts/doc_audit.py` → `doc-audit: undocumented=0 missing_csharp=0 missing_failure=0 missing_laziness=0 missing_example=0 mapping=ok` (exit 0)
- `PYTHONDONTWRITEBYTECODE=1 python3 -m unittest discover -s scripts -p 'test_*.py'` → 14 tests OK
- Examples in main: `eager sum: 6`, `lazy total: 60`, `query evens: 2`, `sql rows: 1`
- Benchmark comparison (run in the isolated worktree at the same commit before fast-forward): `bench: 29 benchmarks (-O3)` with `--compare benchmarks/baseline.json` exit 0.

---

_Fixed: 2026-12-27T06:40:00Z_
_Fixer: the agent (gsd-code-fixer)_
_Iteration: 1_
