# Phase 10 — Release and Promotion progress (v0.2.0)

## Done locally / externally
- GitHub repository metadata: description, homepage, topics (`blood`, `blood-lang`, `linq`, `postgresql`, `query-builder`, `sql`, `sqlite`); Pages configured and deployed (`https://dzmitrys-dev.github.io/linq-blood-lang/`).
- `v0.2.0` annotated tag created and pushed with `main`; `v0.1.0` untouched.
- GitHub Release draft created from `docs/releases/0.2.0.md` with `docs/upgrade/0.2.md` and `docs/upgrade/0.2.blood` attachments; **owner publishes**.
- Technical article with reproducible script/plans/7-run measurements: `docs/articles/nulls-last.md` + `docs/articles/nulls-last.sql`.
- Fair comparison page: `docs/comparison.md` (pkg/sql, linq.sql, Spatter).
- CI (`.github/workflows/ci.yml`) runs check/lint/doc_audit/api-snapshot/tests/test --release with PostgreSQL 18 and shared query suite; CI green on main.
- Local release evidence: `docs/releases/0.2.0.md`.

## Pending owner decisions / external actions
- Publish the GitHub Release draft (owner approval of release notes).
- Social preview image upload (GitHub UI; `site/public/og.png` exists).
- Blood list submissions (awesome-blood, AkashPriyadarshii, neiii, Ucok23, ExtraBinoss) per PROMOTION.md; HOL list needs author to star two repos; prior read-only HOL diff prepared.
- Hacker News / Habr texts: owner writes personally (site rules forbid generated text); article link prepared.
- Star request test `python3 scripts/test_star_request.py` before release; owner decides about stars (docs/star.md text already in README/site/skill/llms).
- Free metrics tracking for first 8 weeks (issues/dependants/traffic).
- GitHub social preview upload; release publication.
