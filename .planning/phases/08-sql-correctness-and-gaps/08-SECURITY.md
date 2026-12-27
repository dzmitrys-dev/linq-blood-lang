---
phase: "08"
slug: "sql-correctness-and-gaps"
status: verified
threats_open: 0
asvs_level: 1
created: "2026-12-27"
---

# Phase 08 — Security

## Trust Boundaries

| Boundary | Description | Data Crossing |
|----------|-------------|---------------|
| SQL values -> bound parameters | All predicates/expressions bind `sql.Val`; raw `sql.frag` is trusted text only | User/DB values |
| Live PostgreSQL CI | `LINQ_PG_URL` service in CI; test-only `sql.pg`; unaudited TLS caveat retained | Test DB connection |
| Row-lock/update/source validation | Expression updates, locks and foreign-column checks reject invalid usage before `Db` | Builder metadata |
| Upgrade/release | `docs/upgrade/0.2.md`/`0.2.blood`, API baseline, tag v0.2.0; published v0.1.0 untouched | Public docs/API |

## Threat Register

| Threat ID | Category | Component | Severity | Disposition | Mitigation | Status |
|-----------|----------|-----------|----------|-------------|------------|--------|
| T-08-01 | Tampering | SQL injection via new expressions/excluded/locks | high | mitigate | Expressions use typed `Expr`/`Operand`/`ColumnRef`; `excluded` validates table; locks render fixed tokens; identifiers via `pkg/sql`; all values bound parameters | closed |
| T-08-02 | Tampering / Repudiation | Update renderer drops guards or reintroduces internal APIs | high | mitigate | Own renderer keeps non-empty SET, WHERE/allow_unbounded, duplicate columns, returning/default gates, bind limit, line-comment returning separator; no `sql.internal` usage in `src/` | closed |
| T-08-03 | Denial of Service / wrong answers | `count`/ordering/aggregate casts change results silently | medium | mitigate | Silent changes documented in `docs/upgrade/0.2.md` and CHANGELOG; SQLite + live PostgreSQL shared parity test; EXPLAIN index test | closed |
| T-08-04 | Tampering | Live PG tests connect accidentally or leak credentials | medium | mitigate | Tests only run with `LINQ_PG_URL`; CI uses trust local service; no credentials committed; `sql.pg` remains test-only unaudited | closed |
| T-08-05 | Repudiation | Published v0.1.0 tag changes or release baseline mismatch | high | mitigate | v0.1.0 untouched; new v0.2.0 tag; api snapshot regenerated and clean | closed |

## Security Audit Trail

| Audit Date | Threats Total | Closed | Open | Run By |
|------------|---------------|--------|------|--------|
| 2026-12-27 | 5 | 5 | 0 | autonomous orchestrator |

## Sign-Off

- [x] All threats have a disposition
- [x] Accepted risks documented
- [x] `threats_open: 0`
- [x] `status: verified`
