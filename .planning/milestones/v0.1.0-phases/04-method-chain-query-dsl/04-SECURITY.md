---
phase: "04"
slug: "method-chain-query-dsl"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-26"
---

# Phase 04 — Security

> Per-phase security contract: threat register, accepted risks, and audit trail.

---

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| Caller closures/queries → Query/OrderedQuery clauses | Inline closures execute eagerly over owned Seq; no deferred plan, no network/FS boundary in Phase 4 | Caller-owned elements/keys |
| Blood package manager → package.blood/package.lock | No manifest/lock changes; 9 first-party .Blood deps pinned v0.0.23 | Manifest/lock hashes |

---

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-04-01 | Tampering / Repudiation | `Query<T>` field layout and clause execution model | high | mitigate | `Query<T>` holds only `priv seq: linq.Seq<T>` (no stored closures, no operation list); every clause and terminal executes immediately by delegating to public `Seq` methods and wrapping the result; tests `query tracer immediate evaluation` and parity tests observe capturing-closure calls before the terminal; docs follow in Plan 04-03 (D-01, D-02, D-08, DSL-04). | closed |
| T-04-02 | Tampering | fallible `where`/`select`/`each`/`aggregate` delegation and `first` error row | high | mitigate | Signatures carry the implicit `fails E` row and delegate with `?`; `first` declares `fails { std.NotFound }` with `?`; `query fallible callbacks propagate` and `query terminals parity and empty` test first-failure propagation, traversal stop, `std.NotFound`/`.None`, and infallible callers with no failure row (D-02, D-07, D-08, DSL-03). | closed |
| T-04-03 | Tampering / Elevation of Privilege | namespace visibility and opaque wrapper invariants | medium | mitigate | All root names are qualified `linq.Seq`/`linq.from_*` inside `namespace linq.query`; `Query.seq` is private with no accessor; consumers use only `linq.query.*`; `move q` receivers and single-use `Query` make reuse a compile-time `use_after_move`; consumer test compiles in `namespace consumer` (D-01, D-09, DSL-01). | closed |
| T-04-04 | Tampering | scope drift beyond D-01..D-07 while implementing the Query core | medium | mitigate | Negative grep gates forbid extra `Query` members (`filter_map`, `with`, predicate-less `all`) in `src/query.blood`; only the D-01 entry builders, D-02 clauses and D-07 terminal list are implemented; omissions are documented in Plan 04-03 (D-06, D-07, D-09). | closed |
| T-04-SC | Tampering | pkg dependency installs (Blood `.Blood` packages) | high | mitigate | Package-legitimacy gate: no manifest/lock edits and no `blood pkg add`; `package.blood`/`package.lock` untouched and `blood pkg lock --offline` stays at 9 verified dependencies; no `[ASSUMED]`/`[SUS]`/`[SLOP]` packages. | closed |
| T-04-05 | Tampering / Denial of Service | untrusted keys and NaN values in `join`, `group_join`, `group_by`, `distinct_by` | medium | accept | All clauses delegate to the Phase 2 eager core, so the inherited unseeded `std.Map`/`Set` HashDoS surface and `NaN != NaN` limitation apply unchanged; no new hashing surface or runtime guard is added; parity tests cover outcomes and `docs/contract.md`/`docs/operators.md` restate the caveat and in-memory `None == None` note in Plan 04-03 (D-03, D-04, D-06). | closed |
| T-04-06 | Tampering | continuation closures (`group_by_into`, `into`) and deferred-plan drift | high | mitigate | Both continuations take inline closures invoked immediately (`f(q)` / `f(Query { seq: linq.from_vec(move entries) })`) and never store them; both signatures are infallible with no fallible continuation variant; tests cover captured locals, chained `into`, nested continuations and empty input; negative gate forbids continuation clauses on `OrderedQuery` (D-04, D-05, D-08). | closed |
| T-04-07 | Tampering | ordered tie metadata retention or loss across `OrderedQuery<T>` clauses | high | mitigate | `OrderedQuery<T>` wraps only `linq.Ordered<T>`; `then_by*`/`order_by*` return `OrderedQuery<T>`; every non-ordering clause delegates to `o.ordered.*` and wraps `Query`/`Map` (metadata dropped like eager `Ordered`); `group_by` returns `Map`; tests cover metadata drop, re-sort, empty and NaN parity (D-05, D-08). | closed |
| T-04-08 | Tampering | duplicated or altered join/group/distinct/order logic inside `linq.query` | high | mitigate | Each clause is a direct delegation to a public `Seq`/`Ordered` method (`q.seq.join`, `q.seq.group_join`, `q.seq.group_by`, `o.ordered.then_by`, `q.seq.distinct_by`); no access to `Seq.items`/`Ordered.seq`/`Ordered.groups`; eager-vs-DSL parity tests compare every clause family and terminal against equivalent eager pipelines (D-03, D-04, D-05, D-06, D-08). | closed |
| T-04-09 | Tampering | documentation drift from implemented Form Q semantics | high | mitigate | `docs/contract.md` and `docs/operators.md` are updated from verified 04-RESEARCH and 04-01/04-02 code (immediate evaluation, `no deferred in-memory plan`, `no duplicated operator implementations`, `let_`/`all_where`/`group_by_into` form C, metadata drop, terminal parity, hash/NaN limitations); grep anchors assert the required rules and vocabulary; prose review is recorded in the plan SUMMARY (D-08, D-09, DSL-04). | closed |
| T-04-10 | Tampering / Repudiation | README/manifest mismatch and over-claims about omitted APIs | medium | mitigate | README keeps the exact `Dep { name: "linq", caps: [.Clock] }` line, the transitive `pkg/sql` note and the `sql.pg`/`pg`/`tls`/`tls.io` test-only `unaudited` caveat; anchors assert `Form Q`, `linq.query.from_vec`, `let_`, `group_by_into`, `OrderedQuery`, `no deferred`, `Phase 4 (done)`; omissions state no `with` alias, no predicate-less `all()`, no alternate continuation forms and no fallible continuation variant (D-06, D-07, D-09). | closed |
| T-04-11 | Resource exhaustion / misleading claims | documentation implying deferred/lazy behavior or hidden allocation for Form Q | medium | mitigate | Contract explicitly states Form Q is eager/immediate over `Seq<T>` with no deferred in-memory plan and no duplicated operator implementations; README repeats immediate semantics; both docs disclose inherited unseeded `std.Map`/`std.Set` HashDoS and `NaN != NaN` limitations and caller-sized in-memory inputs (D-08, DSL-04). | closed |

*Status: open · closed · open — below high threshold (non-blocking)*
*Severity: critical > high > medium > low — only open threats at or above workflow.security_block_on count toward threats_open*
*Disposition: mitigate (implementation required) · accept (documented risk) · transfer (third-party)*

---

## Accepted Risks Log

| Risk ID | Threat Ref | Rationale | Accepted By | Date |
|---------|------------|-----------|-------------|------|
| R-01 | T-04-05 | Accepted per Phase 4 threat model; documented limitation/caller responsibility | autonomous-agent (user autonomous directive) | 2026-12-26 |

---

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-26 | 12 | 12 | 0 | autonomous orchestrator / gsd-verifier evidence |

---

## Sign-Off

- [x] All threats have a disposition (mitigate / accept / transfer)
- [x] Accepted risks documented in Accepted Risks Log
- [x] `threats_open: 0` confirmed
- [x] `status: verified` set in frontmatter

**Approval:** verified 2026-12-26
