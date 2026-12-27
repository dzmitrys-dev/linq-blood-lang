---
phase: "07"
slug: "quality-gates-docs-publish-readiness"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-27"
---

# Phase 07 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Release artifacts/tag → GitHub origin/consumer | Version tag v0.1.0, push main, fresh consumer pkg add/check/test; no secrets committed | Release metadata/source |
| Examples/bench workspace → library package | Examples outside library package; bench functions moved to examples member (Host capability stays out of library consumer) | Source files |
| Docs/resource manifest → public consumers | blood-resource.json validated; install Dep/Grant documented accurately; awesome-blood diff prepared read-only | Docs/JSON |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-07-01 | Tampering / Repudiation | `scripts/doc_audit.py` false pass or weakened gate | high | mitigate | Gate contract fixes exact checks (A–F) with baseline counts (3/96/8/16/405/5 missing); script must exit non-zero on HEAD content gaps; deterministic parser covers trait methods/fields/variants; tracer verify asserts exit 0 only after real fixes and records baseline (D-02). | closed |
| T-07-02 | Repudiation | Wrong C# analogue / omission claims in `docs/operators.md` and `///` docs | high | mitigate | Mapping/omissions cross-checked against `docs/operators.md`/`docs/contract.md`; `--mapping-only` and anchors require `CompareOp`/`ConflictMode`/`Cte`/`SetOp`/`TextKind` plus `Cast`/`OfType`/`LongCount`/`AsEnumerable`/`AsQueryable`/`ToArray`/`Index`/`Range`; examples use only documented APIs (D-01, D-02, QUAL-01). | closed |
| T-07-03 | Tampering | Doc-comment enrichment accidentally changes signatures, bodies, tests or manifests | high | mitigate | Edits restricted to `///` lines; `blood check && blood test && blood test --release && blood lint && blood pkg lock --offline` green after each task; diff review confirms comment-only changes and no package/lock/lint-config edits (D-02, D-05). | closed |
| T-07-04 | Information Disclosure | Docs/script embed secrets or private data | low | mitigate | Script reads only repository source/docs; examples/doc strings contain public API only, no credentials/emails/URLs beyond public repo docs (D-02). | closed |
| T-07-05 | Denial of Service / Repudiation | Audit script slow/non-deterministic or false negatives on multi-line signatures/attributes | medium | mitigate | stdlib-only line-based parser, deterministic sorting, explicit multi-line signature/`@`-attribute handling, argparse error exit 2 on bad `--files`; runs in <1s over 20k lines; baseline counts recorded and re-run in 07-02 full gate (D-02). | closed |
| T-07-SC | Tampering | dependency/package installs (Blood `.Blood` packages) | high | mitigate | Package-legitimacy gate: no `blood pkg add`, no dependency edits, `package.blood`/`package.lock` unchanged, `blood pkg lock --offline` prints `pkg: 9 verified dependencies`; no `[ASSUMED]`/`[SUS]`/`[SLOP]` entries. | closed |
| T-07-06 | Tampering / Repudiation | Lazy/query/SQL docs drift from implemented semantics; invented APIs (e.g. `SelectQ.exec`, lazy `to_lookup`, recursive CTE, chunked IN) | high | mitigate | Docs only describe real APIs from `docs/operators.md`/`docs/contract.md`/`docs/sql-builder.md`; `scripts/doc_audit.py` enforces content gates; full doc-audit exit 0 is a hard gate; diff stays comment-only (D-02, QUAL-02). | closed |
| T-07-07 | Repudiation | Incomplete C# mapping/omissions or missing overload/laziness notes in `docs/operators.md` | high | mitigate | `--mapping-only` checks 409 fn/method names, 5 Form S type names, required headings and omission terms; final task anchors and cross-link checks; QUAL-01 mapping stays complete (D-01). | closed |
| T-07-08 | Tampering | Comment edits accidentally change signatures/bodies/attributes/tests or manifests | high | mitigate | Only `///` lines edited; `blood check && blood test && blood test --release && blood lint && blood pkg lock --offline` after every task; SUMMARY records comment-only diff and lock 9 verified deps (D-02, D-05). | closed |
| T-07-09 | Repudiation | False laziness/buffering claims (streaming adapters described as allocating or buffering adapters as zero-alloc) | high | mitigate | Gate D requires laziness/buffering wording; task actions preserve streaming-vs-buffering contract (`@budget` wrappers in `src/lazy_budget_tests.blood`, measured buffering in `src/lazy_buffer_tests.blood`); existing semantic docs preserved (D-02, QUAL-02). | closed |
| T-07-10 | Information Disclosure / Elevation | Docs expose secrets/private paths or promise unsupported guarantees (e.g. no live PostgreSQL, no MySQL/DuckDB runtime, `sql.pg` test-only unaudited) | medium | mitigate | Docs use public API only; existing caveats preserved; no dependency/manifest changes; SQL examples bind values via `sql.Val` and never interpolate input (D-01, D-02). | closed |
| T-07-11 | Tampering / Elevation of Privilege | Workspace manifest misplacement: `toolchain`/grants in member `package.blood`, grants in `workspace.blood`, or caps ceiling in root `package.blood` | high | mitigate | Task 1 guards assert workspace members/toolchain, no `grants` in examples, root sql dep intact, no `toolchain` in root `package.blood`; `blood check`/`blood lint`/`blood pkg lock --offline` (9 verified deps) pass; lock diff limited to `test_only` lines and disclosed (D-03, D-05). | closed |
| T-07-12 | Tampering | SQL example or docs use raw SQL / `sql.frag`/`sql.unsafe_raw` with input, or undocumented/private APIs | high | mitigate | SQL example uses only typed `linq.sql.insert/from/where/query_as` with `sql.Col` handles and bound `sql.Val`; no `sql.frag`/`unsafe_raw`; E/L/Q examples use documented public operators; lint `unused_fails`/`needless_clone` clean (D-03). | closed |
| T-07-13 | Repudiation | Example outputs or workspace tests claimed without execution | medium | mitigate | Task 1 verify runs all four `blood run examples.*.main` and asserts exact outputs; Task 2 runs `blood test -k "example "` and unfiltered dev+release tests; observed outputs recorded in SUMMARY (D-03, QUAL-03). | closed |
| T-07-14 | Tampering | Workspace lock changes hide dependency drift or runtime `sql.sqlite` leakage into library non-test src | high | mitigate | `blood pkg lock --offline` prints `pkg: 9 verified dependencies`; SUMMARY records exact diff (only two `test_only: true` lines removed); root `package.blood` deps unchanged; root non-test `src/` still does not import `sql.sqlite`/`sql.pg`; consumer fetch remains 2 deps (linq + sql) (D-03, D-05). | closed |
| T-07-15 | Tampering | Executable entry (`main`/`entry`) added to library package or root `src/` | high | mitigate | Root `package.blood` has no `entry`; guard `! rg -q 'fn main' src` passes (baseline 0 at HEAD, must remain 0); examples mains live only under `examples/src/`; `blood check`/tests verify workspace compiles all members (D-03). | closed |
| T-07-16 | Repudiation | Weak/tautological parity or property assertions produce false quality evidence | high | mitigate | Each parity test asserts concrete equal results/errors across E/L/Q on fixed inputs; each property asserts laws over seeded random `Vec<u64>` (≤24, 0..100) with real comparisons; actions forbid comparing a value to itself, empty-only checks, or `assert true`; verify commands filter the exact test groups and require non-zero matched tests (exit 2 on zero matches) (QUAL-04). | closed |
| T-07-17 | Tampering | Tests modify production code, existing tests, manifest/lock or weaken `verify` to pass | high | mitigate | Only two new files `src/parity_tests.blood`/`src/property_tests.blood` are written; no existing file edits; `blood pkg lock --offline` prints `pkg: 9 verified dependencies`; `verify` stays `test_deps`; unfiltered dev+release test gates and lint 0 confirm no regressions (D-05). | closed |
| T-07-18 | Denial of Service | Property tests flaky/slow or non-deterministic (random seed, large trials/vectors, NaN equality) | medium | mitigate | Fixed `seed: 7, trials: 32`, generator bounds `t.vec(24u64)` + `t.uint_span(0u64, 100u64)`, deterministic u64-only properties (NaN cases stay in fixed parity test), targeted `-k` runtime bounded; no `fails`/network in properties. | closed |
| T-07-19 | Tampering | `pkg/verify` misuse: added to runtime `deps`, new dependency, or non-test usage | medium | mitigate | `verify` remains declared only under `test_deps` in `package.blood`; tests live in `*_tests.blood`; lock unchanged at 9 verified deps; no `blood pkg add` executed (D-05). | closed |
| T-07-20 | Tampering / Repudiation | Overflow/edge tests masked via wrapping arithmetic or permissive expectations | medium | mitigate | Overflow tests assert `Err(std.Overflow)` from `sum` on `[std.u64.MAX, 1]` for both E/L; no `@overflow(wrap)` used; NaN ordering asserted by positions/`is_nan`; empty/one boundaries asserted against contract semantics (D-05). | closed |
| T-07-21 | Tampering / Repudiation | Non-deterministic benchmark checksums break `--compare` or fake regression gate | high | mitigate | Bench functions build inputs outside `b.step()`, return last-iteration `.black_box()` result (no accumulator), fixed N=1024; Task 1 save+compare with equal samples and Task 2 compare against committed baseline must exit 0 with no CHECKSUM_MISMATCH (D-04). | closed |
| T-07-22 | Repudiation | Misleading performance/allocation claims (hiding eager clone cost, claiming zero-alloc for buffering, cross-machine baseline claims) | high | mitigate | `docs/benchmarks.md` documents ownership clone cost in eager per-iter allocs, separates buffering table (allocs measured), links `@budget` streaming proofs (9 wrappers in `src/lazy_budget_tests.blood`) and buffering tests (`src/lazy_buffer_tests.blood`), states same-host baseline caveat; numbers copied from observed `--json` run (D-04, QUAL-05). | closed |
| T-07-23 | Tampering / Elevation of Privilege | Bench code pollutes public API or alters runtime behavior/deps | high | mitigate | All bench fns are private `fn bench_*(mut b: std.perf.Bencher) -> u64` in `src/bench.blood`; guard `! rg -q 'pub fn bench_'`; no `pub`, no deps/main/manifest edits; `blood check`/`blood test`/`blood lint` zero findings (D-04, D-05). | closed |
| T-07-24 | Denial of Service | Benchmark suite too slow/noisy for phase gate | medium | mitigate | Fixed N=1024, small samples (1–3 in verify, 5 for docs), 29 fast ops; `--samples 1` JSON discovery + `--samples 2` save/compare bounded; measured runs <2 min; no network/external service. | closed |
| T-07-25 | Tampering / Repudiation | Stale/invented numbers in docs/benchmarks.md or missing env/caveat | medium | mitigate | Task 2 generates `--json`/`--save`/`--compare` output in the same task, extracts table values from `/tmp/opencode/linq07-bench.json`, anchors require environment (`Blood 0.0.24`, `Clang`, `x86-64-v3`), commands, metrics and `same-host` caveat; SUMMARY records observed outputs (D-04). | closed |
| T-07-26 | Denial of Service / Repudiation | Benchmark `--compare` gate fails due to baseline added with different samples/target | low | mitigate | Compare checksum-based (samples-independent, verified 3 vs 2); verify uses same host and committed baseline generated from this machine; docs note target `x86_64-unknown-linux-gnu` and same-host limitation. | closed |
| T-07-27 | Tampering / Repudiation | README documents a broken manifest (source-less Dep that fails `blood pkg lock`) or over-broad caps/missing Grant | high | mitigate | Task 1 requires the exact working `blood pkg add ... --caps Clock` command, full `.Git` Dep with `tag: "v0.1.0"`, Grant line, adapter manifests; guard `! rg -q 'Dep \{ name: "linq", caps:' README.md` (baseline fails, must pass); consumer smoke in Task 2 exercises the tag-pinned Dep (D-06). | closed |
| T-07-28 | Tampering / Repudiation | Release tag `v0.1.0` on wrong/untested commit or moved after publication | high | mitigate | Tag created only after full gate and Task 1 commit; annotated tag; fast-forward push `HEAD:main` (no force); verify remote ref + peeled `^{}`; closure commits after tag touch `.planning/` only; do not recreate/move tag (D-07, D-08). | closed |
| T-07-29 | Spoofing / Tampering | Supply-chain: consumer fetches wrong repo/tag or over-broad capability grant | high | mitigate | `origin` verified `https://github.com/dzmitrys-dev/linq-blood-lang.git`; `gh auth status` dzmitrys-dev; tag ref checked via `git ls-remote`; consumer `Dep` `.Git url/tag v0.1.0` + `caps: [.Clock]`; `pkg lock` reports exactly `pkg: 2 verified dependencies` and `check` `ok: check`; no external registry packages (D-07). | closed |
| T-07-30 | Elevation of Privilege / Tampering | Unauthorized external mutation: fork/PR/star on `hashgraph-online/awesome-blood` or editing unrelated local clone | high | mitigate | Task 2 uses only a scratch copy `/tmp/opencode/linq07-awesome-check`, runs local `catalog check`/`contribution validate`, records prepared diff + manual follow-up; explicitly prohibits fork/push/star/PR and forbids editing `/home/dzmitry/Coding/awesome-blood` (D-07). | closed |
| T-07-31 | Information Disclosure | Secrets/private URLs/emails leaked into README, `blood-resource.json` or evidence | medium | mitigate | Only public URLs (`github.com/dzmitrys-dev/...`), public maintainer name from LICENSE; no tokens/credentials; manifest validated against closed HOL schema; evidence contains only command outputs (D-06). | closed |
| T-07-32 | Repudiation | Stale verification or false milestone closure claims | high | mitigate | Task 3 records verification statuses; refresh only via execute-phase resume-at-gates; audit-milestone before complete-milestone; runbook records exact commands; no hand-editing VERIFICATION.md; in-phase run records `pending orchestrator` instead of faking closure (D-08). | closed |
| T-07-33 | Tampering / Denial of Service | `state prune`/closure commits corrupt STATE/ROADMAP or break working tree | low | mitigate | `gsd_run state prune` only archives; dry-run `milestone complete v0.1.0` previews archive moves; audit-open clear; final `git status --porcelain` and `HEAD == origin/main` checks; closure changes limited to `.planning/` (D-08). | closed |
| T-07-34 | Tampering / Repudiation | Final push overwrites remote or leaves unpushed/untracked state | high | mitigate | Push only fast-forward `git push origin HEAD:main` (no `--force`), plus `refs/tags/v0.1.0`; verify `git merge-base --is-ancestor origin/main HEAD` pre-flight; post-closure assert clean tree and remote sync; tag/consumer evidence recorded (D-07, D-08). | closed |
| T-07-35 | Repudiation | Invalid/stale `blood-resource.json` or misleading benchmark/publish claims in README | medium | mitigate | Manifest validated by upstream HOL validator (`OK` recorded); README links `docs/benchmarks.md` with same-host caveat and documented limitations; Task 1 full gate + doc-audit re-run before publish (D-06). | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|


---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-27 | 36 | 36 | 0 | autonomous orchestrator / gsd-verifier evidence |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-27
