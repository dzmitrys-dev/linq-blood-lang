---
phase: 07-quality-gates-docs-publish-readiness
plan: 06
subsystem: "release packaging, annotated tag v0.1.0, fresh-consumer smoke, awesome-blood prep and closure runbook"
tags: [blood-0.0.24, linq, release, publish, annotated-tag, consumer-smoke, awesome-blood, docs, quality-gates]

requires:
  - phase: 07-quality-gates-docs-publish-readiness
    provides: "07-01..07-05: doc audit, /// docs, workspace examples, parity/property tests and private benchmark suite/docs/baseline"
provides:
  - "Final README v0.1.0 / Phase 7 (done) with working --caps Clock install recipe, full .Git Dep + Grant, adapters, examples, benchmarks, gates, docs and limitations"
  - "Validated HOL blood-resource.json (spec 1.1.0) accepted by upstream manifest validator"
  - "29 private benchmarks relocated from src/bench.blood to examples/src/bench.blood (same namespace linq), fixing downstream consumer check"
  - "Published main and re-cut annotated tag v0.1.0 on fixed commit dda946d; fresh-consumer smoke green (pkg: 2 verified dependencies, ok: check, 1 test passed)"
  - "Read-only awesome-blood one-line diff validated (catalog check + contribution validate); manual follow-up recorded"
  - "07-RELEASE-EVIDENCE.md with release/tag/consumer/awesome evidence and post-verification closure runbook"
  - "STATE.md pruned with STATE-ARCHIVE.md; validate health W009 tech debt, audit-open clear and milestone dry-run recorded"
affects: [07-06, 07-VERIFICATION, milestone-v0.1.0]

# Actuals (#2632) — chars/4 over realized diff c80832b..b61620c (90,994 chars / 4).
actuals:
  tokens: 22749
  tasks: 3
  commits: 4
  plan_head_before: c80832ba2785dafd04e5a1557df498f6c526c5c5
  plan_head_after: b61620cb9456dae58b327a706a25195b0f7d2fab

tech-stack:
  added: []
  patterns:
    - "Install docs: blood pkg add github:...@v0.1.0 --name linq --caps Clock plus full .Git Dep + Grant; first-run grant message explained"
    - "Benchmark code lives in examples workspace member (program root) because std.perf.Bencher.step needs std.sys.Host, which only roots can grant"
    - "Release tag re-cut only under explicit authorization after fresh-consumer smoke found a tag-content blocker; annotated tag verified via ls-remote peeled ref"
    - "Read-only awesome-blood diff validated in a scratch copy; no fork/push/star/PR and local non-fork clone untouched"
    - "Post-verification milestone closure deferred: safe state prune/health/audit-open/dry-run + exact runbook only until 07-VERIFICATION.md passes"

key-files:
  created:
    - blood-resource.json
    - .planning/phases/07-quality-gates-docs-publish-readiness/07-RELEASE-EVIDENCE.md
    - .planning/STATE-ARCHIVE.md
  modified:
    - README.md
    - docs/benchmarks.md
    - .planning/STATE.md
    - examples/src/bench.blood (moved from src/bench.blood)

key-decisions:
  - "README final v0.1.0 replaces the Phase 6 strip, documents the working `--caps Clock` install command with first-run Grant behavior, full `.Git` Dep + Grant, adapter manifests and unaudited test-only caveat; no source-less Dep snippet remains (D-06, QUAL-06, T-07-27)"
  - "blood-resource.json matches the validated candidate and passed upstream HOL validator: `OK: ... is a valid Blood resource manifest` (D-06)"
  - "Initial publication (main + tag on 0ddf7c3) exposed fresh-consumer `blood check` failure: 29 `[access] rejected service_wiring` errors because src/bench.blood private bench_* call std.perf.Bencher.step, which uses root-only std.sys.Host"
  - "Authorized remediation: moved src/bench.blood to examples/src/bench.blood (same namespace linq, exact 29 benches), updated README/docs/benchmarks.md, committed dda946d; root gates and bench discovery stayed green and fresh consumer check passed"
  - "Explicitly authorized tag correction: recreated annotated v0.1.0 with message `linq 0.1.0` and force-pushed it from old tag object 50ff9b7 (0ddf7c3) to tag object e6dc2b1 (peeled dda946d); final main and peeled tag both equal dda946d9eedf579fe57d4c1becbbffa6440a1dd5"
  - "Fresh consumer /tmp/opencode/linq07-consumer: blood pkg add produced full .Git Dep tag v0.1.0 caps [.Clock]; lock/offline -> pkg: 2 verified dependencies; check -> ok: check; test -> picked=1 passed=1 failed=0"
  - "Awesome-blood prepared diff inserts one linq line between hemocharts and procnet in a scratch copy; upstream catalog check passed 54 entries and contribution validate passed 54 entries, 1 changed; no external mutation performed (D-07, T-07-30)"
  - "Milestone closure gated on missing 07-VERIFICATION.md: only safe steps (state prune, validate health, audit-open, milestone dry-run) and runbook recorded; stale verification refresh/audit-milestone/milestone complete/final closure push intentionally not run (D-08)"
  - "No TDD RED/GREEN commit sequence applies: plan type=execute; all tasks are type=auto without tdd=true (TDD_APPLICABLE gates only tasks marked tdd=true/type=tdd)"
  - "QUAL-06 is declared only by 07-06; requirements.ready-ids returns it ready and marks it complete after SUMMARY"

patterns-established:
  - "Public library packages must not ship benchmark functions needing root-only std.sys.Host; place bench_* in a workspace member and update docs references"
  - "Release evidence records both initial failure and authorized correction, with old/new tag object and peeled commit hashes"
  - "Read-only awesome contribution prep: reset scratch README, insert exact line, save diff, run catalog check + contribution validate, record manual follow-up"

requirements-completed: [QUAL-06]

coverage:
  - id: D1
    description: "Final README v0.1.0 and validated blood-resource.json (HOL manifest)"
    requirement: "QUAL-06"
    verification:
      - kind: other
        ref: "python3 -m json.tool blood-resource.json + field assertions + README rg anchors -> exit 0; upstream manifest validate -> OK"
        status: pass
    human_judgment: false
  - id: D2
    description: "Full Phase 7 quality gate after benchmark relocation (220 tests dev+release, lint 0, doc audit 0, lock 9 deps)"
    requirement: "QUAL-06"
    verification:
      - kind: integration
        ref: "blood check && blood test && blood test --release && blood lint && blood pkg lock --offline && python3 scripts/doc_audit.py -> ok: check; 220 passed failed=0 (dev+release); ok: 0 lint findings; pkg: 9 verified dependencies; doc-audit all zeros"
        status: pass
    human_judgment: false
  - id: D3
    description: "Published annotated tag v0.1.0 and main on fixed commit dda946d plus fresh-consumer smoke from GitHub tag"
    requirement: "QUAL-06"
    verification:
      - kind: integration
        ref: "git ls-remote origin main/tag peeled == dda946d9eedf579fe57d4c1becbbffa6440a1dd5; /tmp/opencode/linq07-consumer blood pkg add github:...@v0.1.0 --caps Clock -> tag v0.1.0 caps [.Clock]; blood pkg lock -> pkg: 2 verified dependencies; blood check -> ok: check; blood test -> picked=1 passed=1 failed=0"
        status: pass
    human_judgment: false
  - id: D4
    description: "29 private benchmarks discoverable and runnable from examples/src/bench.blood after relocating out of library package"
    requirement: "QUAL-06"
    verification:
      - kind: integration
        ref: "blood bench -k bench_ --samples 1 --json -> ok=true count=29; --compare benchmarks/baseline.json exit 0; root check/lint green"
        status: pass
    human_judgment: false
  - id: D5
    description: "Read-only awesome-blood contribution diff and validation outputs plus manual follow-up instructions"
    requirement: "QUAL-06"
    verification:
      - kind: other
        ref: "scratch README diff saved /tmp/opencode/linq07-awesome-diff.txt; BLOOD_TOOLCHAIN=0.0.23 catalog check -> Catalog validation passed for 54 entries.; contribution validate --base-ref origin/main -> Contribution validation passed: 54 catalog entries, 1 added or materially changed entry."
        status: pass
    human_judgment: false
  - id: D6
    description: "Closure evidence/runbook, pruned STATE and recorded W009 known tech debt/dry-run preview (milestone closure pending post-verification)"
    requirement: "QUAL-06"
    verification:
      - kind: other
        ref: "07-RELEASE-EVIDENCE.md rg Closure runbook + W009/known tech debt; gsd_run audit-open -> All artifact types clear; milestone complete v0.1.0 --dry-run exit 0"
        status: pass
    human_judgment: true
    rationale: "Stale-verification refresh phases 01-06, audit-milestone and milestone complete must run only after the Phase 7 verifier produces a passed 07-VERIFICATION.md; this run intentionally stopped at the recorded runbook."

duration: "11 min"
completed: 2026-12-27
status: complete
---

# Phase 07 Plan 06: Release Packaging, Published Tag v0.1.0 and Closure Runbook Summary

**Published v0.1.0 from validated README/manifest with a corrected annotated tag on `dda946d`: relocated private benchmarks to the `examples` member so fresh-consumer `blood check` passes, verified `pkg: 2 verified dependencies` + `ok: check` + passing smoke test, validated read-only awesome-blood diff, and left post-verification milestone closure runbook ready**

## Performance

- **Duration:** 11 min
- **Started:** 2026-12-27T02:50:40Z
- **Completed:** 2026-12-27T03:02:00Z
- **Tasks:** 3/3 completed
- **Files changed:** 7 (3 created, 3 modified, 1 moved)

## Accomplishments

- Task 1: finalized `README.md` as v0.1.0 / `Phase 7 (done)`:
  - working install command `blood pkg add github:dzmitrys-dev/linq-blood-lang@v0.1.0 --name linq --caps Clock`, first-run Grant explanation, full `.Git` Dep with `tag: "v0.1.0"` + `Grant { via: ["linq", "sql"], caps: [.Clock] }`, adapter manifests (SQLite Memory and consumer-supplied test-only unaudited PostgreSQL/TLS), examples, benchmarks, development/doc-audit gates, docs links, roadmap and limitations;
  - removed the source-less Dep snippet (`! rg 'Dep \{ name: "linq", caps:' README.md` passes);
  - created `blood-resource.json` matching the validated HOL candidate; upstream validator printed `OK: /home/dzmitry/Coding/linq-blood-lang/blood-resource.json is a valid Blood resource manifest`;
  - full gate green: `blood check` `ok: check`; `blood test`/`--release` 220 passed `failed=0`; `blood lint` `ok: 0 lint findings`; `blood pkg lock --offline` `pkg: 9 verified dependencies`; `python3 scripts/doc_audit.py` all zeros + `mapping=ok` (exit 0); examples outputs `eager sum: 6`, `lazy total: 60`, `query evens: 2`, `sql rows: 1`; targeted tests `example ` 3/3, `eager lazy parity` 5/5, `property laws` 6/6; bench compare 29 benchmarks exit 0.
- Task 2:
  - pre-flight passed (clean tree, origin URL, ancestor, no existing tags, `gh auth status` as `dzmitrys-dev`);
  - initial publication pushed main and annotated `v0.1.0` on `0ddf7c3`; fresh consumer smoke then exposed 29 `[access] rejected service_wiring` failures for `std.perf.Bencher.step` using root-only `std.sys.Host` from `src/bench.blood`;
  - under explicit orchestrator/user authorization, fixed by moving `src/bench.blood` → `examples/src/bench.blood` (same `namespace linq`, exact 29 benchmark functions), updating `README.md` and `docs/benchmarks.md`, committing `dda946d`; root gates stayed green (`ok: check`, 220 tests dev+release, lint 0, doc audit 0, lock 9 deps, 29 benchmarks discovered/compared);
  - pushed `dda946d` to `origin/main` and re-cut annotated tag `v0.1.0` to `dda946d` (`e6dc2b1` tag object; peeled ref = `dda946d9eedf579fe57d4c1becbbffa6440a1dd5`); verified remote main/tag/peeled;
  - fresh-consumer smoke from scratch: `blood pkg add github:dzmitrys-dev/linq-blood-lang@v0.1.0 --name linq --caps Clock` added full `.Git` Dep with `tag: "v0.1.0"` and `caps: [.Clock]`; `blood pkg lock` → `pkg: 2 verified dependencies`; `blood check` → `ok: check`; `blood test` → `picked=1 passed=1 failed=0`;
  - read-only awesome-blood prep in scratch copy: one-line diff between `hemocharts` and `procnet` saved to `/tmp/opencode/linq07-awesome-diff.txt`; `catalog check README.md` → `Catalog validation passed for 54 entries.`; `contribution validate --base-ref origin/main` → `Contribution validation passed: 54 catalog entries, 1 added or materially changed entry.`; manual follow-up recorded; no fork/push/star/PR; local `/home/dzmitry/Coding/awesome-blood` untouched.
- Task 3:
  - confirmed `.planning/phases/07-quality-gates-docs-publish-readiness/07-VERIFICATION.md` is missing (in-phase run), so milestone closure remains pending orchestrator post-verification run;
  - ran safe steps: `gsd_run state prune` (cutoff phase 4, keep recent 3, 114 entries archived → `STATE-ARCHIVE.md`; W031 cleared), `gsd_run validate health` (`degraded`, `errors: []`, W009 for phases 02–07 recorded as known non-blocking tech debt; phases 02–06 historical missing VALIDATION.md), `gsd_run audit-open` (`All artifact types clear. Safe to proceed.`), `gsd_run milestone complete v0.1.0 --dry-run` (exit 0; stats phases 7 / plans 38 / tasks 83);
  - appended exact `## Closure runbook` to `07-RELEASE-EVIDENCE.md`: refresh stale verifications phases 01–06 via execute-phase verify route (`/gsd-execute-phase 01`…`06`), confirm `planning.inspect` all 7 phases `phase_complete: true` + `verification_status: passed`, run `/gsd-audit-milestone`, `/gsd-complete-milestone v0.1.0` (existing tag skipped, not moved), `git push origin main`, clean-tree/HEAD==origin/main/tag checks;

## Task Commits

Each task was committed atomically:

1. **Task 1: Final README v0.1.0, validated blood-resource.json and full Phase 7 gate** - `0ddf7c3` (docs)
2. **Task 2a: Move private benchmarks to examples member so consumer check passes** - `dda946d` (fix)
3. **Task 2b: Record release tag, fresh consumer smoke and awesome-blood evidence** - `0a42d3b` (docs)
4. **Task 3: Record closure runbook and prune state archive** - `b61620c` (docs)

**Plan metadata:** commit created after this file (`docs(07-06): complete release packaging and closure runbook plan`)

## Files Created/Modified

- `README.md` - final v0.1.0 status, working install recipe + full `.Git` Dep/Grant/adapters, examples/benchmarks/gates/docs/roadmap/limitations, benchmark path update
- `blood-resource.json` - validated HOL resource manifest (spec 1.1.0), upstream validator `OK`
- `docs/benchmarks.md` - updated benchmark source link to `examples/src/bench.blood` and documented why benchmarks live outside the library package
- `examples/src/bench.blood` - moved from `src/bench.blood` (100% content identical; 29 private `bench_*` in `namespace linq`)
- `.planning/phases/07-quality-gates-docs-publish-readiness/07-RELEASE-EVIDENCE.md` - release/fix/tag hashes, gate outputs, consumer smoke, awesome diff/validation/manual follow-up, closure safe-step evidence and runbook
- `.planning/STATE.md` - pruned by required `gsd_run state prune` (and updated in metadata step)
- `.planning/STATE-ARCHIVE.md` - archive created by `state prune` (114 entries)

## Decisions Made

- README documents only a lockable install recipe (`--caps Clock` + full `.Git` source/tag Dep + Grant) and all four forms/examples/benchmarks/gates/limitations; no source-less Dep snippet remains.
- `blood-resource.json` is the exact research-validated candidate; upstream `manifest validate` output is recorded in SUMMARY and evidence.
- Root cause of initial consumer failure: benchmark functions using `std.perf.Bencher.step` require `std.sys.Host`, which only a program root can grant; moving benchmarks to the `examples` workspace member fixes downloaded-consumer `blood check` while preserving `blood bench` discovery of all 29 identical names.
- Tag `v0.1.0` was re-cut only under explicit orchestrator/user authorization after the first tag on `0ddf7c3` failed the fresh-consumer smoke; final annotated tag object `e6dc2b1` peels to `dda946d`, and main/origin/main also equals `dda946d`.
- Awesome-blood is read-only preparation only; the upstream-required fork/PR/stars are recorded as manual follow-up and not performed.
- Milestone closure is intentionally gated on a passed `07-VERIFICATION.md`; no stale verification refresh, `audit-milestone`, `milestone complete`, or final closure push was run.
- No TDD RED/GREEN commit sequence applies: plan frontmatter is `type: execute`; all tasks are `type="auto"` without `tdd="true"`.

## Deviations from Plan

### Auto-fixed Issues

**1. [Rule 1 - Bug] Fresh-consumer `blood check` failed on published tag due to benchmark host access**
- **Found during:** Task 2 (fresh-consumer smoke after initial tag publication)
- **Issue:** `src/bench.blood` (added by 07-05) is compiled when a downstream consumer checks the downloaded library; its private `bench_*` functions call `std.perf.Bencher.step`, which requires `std.sys.Host` (root-only), producing 29 `[access] rejected service_wiring` errors and failing `blood check` for consumers.
- **Fix:** Moved `src/bench.blood` to `examples/src/bench.blood` (same namespace and 29 bench functions), updated `README.md` and `docs/benchmarks.md` references, verified root gates and 29 benchmark discovery, and (with explicit orchestrator/user authorization) pushed fixed main and re-cut annotated tag `v0.1.0` from `0ddf7c3` to `dda946d`; reran fresh-consumer smoke green. This was a plan-prohibition override (`D-07`) explicitly authorized because the tag had just been created by this publication and failed acceptance.
- **Files modified:** `README.md`, `docs/benchmarks.md`, `examples/src/bench.blood` (moved from `src/bench.blood`)
- **Verification:** `blood check` `ok: check`; `blood test`/`--release` 220 passed `failed=0`; `blood lint` `ok: 0 lint findings`; `blood bench -k bench_ --samples 1 --json` 29 benchmarks; fresh consumer `pkg: 2 verified dependencies` + `ok: check` + `picked=1 passed=1 failed=0`.
- **Committed in:** `dda946d` (fix commit; tag re-cut at `dda946d`)

**2. [Rule 2 - Required artifact] `gsd_run state prune` created `STATE-ARCHIVE.md`**
- **Found during:** Task 3 safe closure steps
- **Issue:** Required `state prune` archives removed STATE entries into `.planning/STATE-ARCHIVE.md`, which was not listed in the plan's declared file list.
- **Fix:** Committed the command-generated archive together with pruned `STATE.md` and closure evidence under Task 3.
- **Files modified:** `.planning/STATE.md`, `.planning/STATE-ARCHIVE.md`
- **Verification:** `gsd_run validate health` no W031; archive exists (114 entries archived).
- **Committed in:** `b61620c` (Task 3 commit)

---

**Total deviations:** 2 auto-fixed (1 bug with explicitly authorized tag recut, 1 required command artifact).
**Impact on plan:** Essential for publish readiness; tag now points to a consumer-check-passing release commit, and closure preparation is auditable without forcing milestone completion before verification. No scope creep into library feature work.

## TDD Gate Compliance

Plan frontmatter is `type: execute`; all three tasks are `type="auto"` without `tdd="true"`, so no RED/GREEN/REFACTOR commit sequence applies. Commits: `0ddf7c3` (`docs(07-06)`), `dda946d` (`fix(07-06)`), `0a42d3b` (`docs(07-06)`), `b61620c` (`docs(07-06)`), plus the metadata commit after this file.

## Issues Encountered

- Initial fresh-consumer `blood check` failed on tag `0ddf7c3` with 29 `std.sys.Host` access errors from `src/bench.blood`; resolved by relocating benchmarks to `examples/src/bench.blood` and re-cutting tag under explicit authorization. Final consumer smoke passes.
- `gsd_run validate health` reports W009 for phases 02–07 (missing `VALIDATION.md`; Validation Architecture exists in RESEARCH.md) — known non-blocking tech debt, recorded in `07-RELEASE-EVIDENCE.md`; no VALIDATION.md fabricated. Also I001 for 07-06 without summary cleared once this SUMMARY is committed.
- `07-VERIFICATION.md` does not exist yet; milestone closure steps are intentionally pending the orchestrator post-verification run (runbook recorded).

## Threat Flags

None — no new security-relevant surface beyond the plan's threat model. Implemented mitigations:
- T-07-27: README has working `--caps Clock` command, full `.Git` Dep + Grant, adapter manifests; no source-less Dep snippet; consumer smoke proves tag-pinned Dep/clock caps.
- T-07-28/T-07-34: tag is annotated and verified remote peeled ref; move from initial tag object `50ff9b7` to `e6dc2b1` was explicitly authorized; final main/tag peel = `dda946d`; no force-push to main.
- T-07-29: `origin` verified; fresh consumer from GitHub tag resolves `pkg: 2 verified dependencies` with `.Git tag v0.1.0 caps [.Clock]`, `ok: check`, test pass.
- T-07-30: awesome-blood changed only in scratch copy `/tmp/opencode/linq07-awesome-check`; no fork/push/star/PR; local `/home/dzmitry/Coding/awesome-blood` untouched.
- T-07-31/T-07-35: no secrets/private URLs in release artifacts; manifest validated upstream; README limitations/caveats preserved.
- T-07-32/T-07-33: no fabricated verification; closure safe steps/runbook recorded, destructive closure deferred until Phase 7 verifier passes; STATE pruned and dry-run preview captured.
- T-07-SC: no new package installs/dependency edits; no `blood pkg add` in repo; final lock remains `pkg: 9 verified dependencies`; consumer resolves existing linq + sql only.

## User Setup Required

None - no external service configuration required. Manual external awesome-blood follow-up (fork/PR/stars) is recorded in `07-RELEASE-EVIDENCE.md` and intentionally not performed.

## Next Phase Readiness

- Phase 7 plans 07-01..07-06 all complete and committed; QUAL-01..QUAL-06 complete.
- Release: annotated tag `v0.1.0` (peeled) and `main` on `origin` at `dda946d9eedf579fe57d4c1becbbffa6440a1dd5`; fresh-consumer smoke from GitHub tag passed.
- Pending orchestrator after Phase 7 verification passes: refresh stale verifications phases 01–06 via execute-phase verify route, confirm `planning.inspect` all 7 phases passed, run `/gsd-audit-milestone`, `/gsd-complete-milestone v0.1.0` (existing tag skipped/not moved), push final closure commits, check clean tree/HEAD==origin/main/tag intact. Exact runbook is in `07-RELEASE-EVIDENCE.md`.

---

## Self-Check: PASSED

- Key files exist on disk: `README.md`, `blood-resource.json`, `docs/benchmarks.md`, `examples/src/bench.blood`, `.planning/phases/07-quality-gates-docs-publish-readiness/07-RELEASE-EVIDENCE.md`, `.planning/phases/07-quality-gates-docs-publish-readiness/07-06-SUMMARY.md`, `.planning/STATE-ARCHIVE.md`.
- Task commits exist and are ancestors of HEAD: `0ddf7c3`, `dda946d`, `0a42d3b`, `b61620c`.
- Frontmatter reconciliation: `plan_head_before` `c80832ba2785dafd04e5a1557df498f6c526c5c5` -> `plan_head_after` `b61620cb9456dae58b327a706a25195b0f7d2fab`; `git rev-list --count` = 4 = `commits: 4`; `actuals.tasks: 3`; `actuals.tokens: 22749` (90,994 diff chars / 4 = 22,748.5, rounded up).
- `gsd_run check evaluation-scope --plan "07-06" --commits-only --raw`: `status: resolved`, `source: plan-subjects`, 4 `07-06` commits (`b61620c`, `0a42d3b`, `dda946d`, `0ddf7c3`).
- Task 1 verify exit 0: JSON assertions + README rg anchors; upstream validator `OK`; full gate `ok: check`, 220 passed `failed=0` dev+release, `ok: 0 lint findings`, `pkg: 9 verified dependencies`, doc-audit all zeros exit 0.
- Task 2 verify exit 0: local/remote annotated tag `v0.1.0` present; remote tag peeled = `dda946d` = `origin/main`; fresh consumer `pkg: 2 verified dependencies` + `ok: check` + `picked=1 passed=1 failed=0`; awesome diff anchor and validation outputs in `07-RELEASE-EVIDENCE.md`.
- Task 3 verify exit 0: `gsd_run milestone complete v0.1.0 --dry-run` exit 0; `gsd_run audit-open` contains `All artifact types clear`; `07-RELEASE-EVIDENCE.md` contains `Closure runbook` and W009/known tech debt notes.
- Coverage block classification complete: D1–D5 automated pass (`human_judgment: false`); D6 closure runbook marked `human_judgment: true` because post-verification stale refresh/audit-milestone/milestone-complete are intentionally pending the Phase 7 verifier.
