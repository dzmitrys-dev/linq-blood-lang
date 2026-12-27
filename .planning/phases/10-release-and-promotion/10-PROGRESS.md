# Phase 10 — Release and Promotion progress (v0.2.0)

## Done locally / externally
- GitHub repository metadata: description, homepage, topics (`blood`, `blood-lang`, `linq`, `postgresql`, `query-builder`, `sql`, `sqlite`); Pages configured and deployed (`https://dzmitrys-dev.github.io/linq-blood-lang/`).
- `v0.2.0` annotated tag created and pushed with `main`; `v0.1.0` untouched.
- GitHub Release `v0.2.0` published by owner approval 2026-12-27 from `docs/releases/0.2.0.md` with `docs/upgrade/0.2.md` and `docs/upgrade/0.2.blood` attachments.
- Technical article with reproducible script/plans/7-run measurements: `docs/articles/nulls-last.md` + `docs/articles/nulls-last.sql` (published on the site as `/docs/reference/nulls-last/`).
- Fair comparison page: `docs/comparison.md` (pkg/sql, linq.sql, Spatter; published on the site as `/docs/reference/comparison/`).
- CI (`.github/workflows/ci.yml`) runs check/lint/doc_audit/api-snapshot/tests/test --release with PostgreSQL 18 and shared query suite; CI green on main.
- Local release evidence: `docs/releases/0.2.0.md`.

## v0.3.0 / v0.4.0 additions (2026-12-27)
- `v0.3.0` annotated tag pushed (commit `1b30880d8c083c8c86d2613f48e17361b20b9178`), `v0.2.0`/`v0.1.0` untouched; GitHub Release `v0.3.0` published by owner approval 2026-12-27 from `docs/releases/0.3.0.md`; CI green (all 9 jobs).
- `v0.4.0` annotated tag pushed (commit `091436cc957c35fc206c0d84989874b6d803441c`); GitHub Release `v0.4.0` published (latest) by owner approval 2026-12-27 from `docs/releases/0.4.0.md`; CI green (all 10 jobs + Site); `v0.1.0`/`v0.2.0`/`v0.3.0` untouched. Fresh GitHub-tag consumer from `v0.4.0` passed (`pkg: 2 verified dependencies`, `ok: check`, test passed).
- `samples/kardio_app` pinned to `v0.3.0` passes; live site has `/docs/reference/production-proof/`, `/docs/reference/comparison/`, `/docs/reference/nulls-last/` (HTTP 200).
- `blood-resource.json` validated by the upstream HOL manifest validator (`OK`).
- `v0.4.1` patch released 2026-12-27 (commit `14d7214`, tag `v0.4.1`): fixes issue #1 (`KeysetQ.where_required` fail-closed guard, preserved through `SelectQ.keyset()`); CI green, release published, issue closed.
- Star request test `python3 scripts/test_star_request.py 1` attempted 2026-12-27 11:01 local: all 6 cases got `You've hit your 5-hour limit · resets 1:20pm (Europe/Minsk)` from the Claude CLI before any agent action, so no pass/fail was judged (also tried haiku; same limit; codex model unsupported for the account). Re-run after reset; PROMO-05 remains pending and was not claimed for `v0.4.0`.
- Re-run after the reset, 2026-12-27: `python3 scripts/test_star_request.py 1` exited 0, all 6 cases as expected. Together with the longer run the skill passed on the request in 10 of 10 successes, and there were 0 requests in 22 runs with a failure, CI, a short answer, a ban by the user or linq already present; no run called `gh`. Numbers and gaps: `docs/research/star-invitations.md` in the Kardio repository. PROMO-05 stays open: repeat the test before each release.

## Owner-approved completion (2026-12-27)
- Owner approved the linq logo and site (SITE-01, BRAND-01 complete).
- Releases `v0.2.0`, `v0.3.0`, `v0.4.0` published.
- Social preview `site/public/og.png` (1200×630 PNG) uploaded to GitHub repository settings; GraphQL confirms `usesCustomOpenGraphImage: true` (`https://repository-images.githubusercontent.com/1512447601/5f5718f8-f257-412f-a4be-f7097d17bd60`).

## Pending owner decisions / external actions
- Blood list submissions (awesome-blood, AkashPriyadarshii, neiii, Ucok23, ExtraBinoss) per PROMOTION.md; HOL list needs author to star two repos; prior read-only HOL diff prepared.
- Hacker News / Habr texts: owner writes personally (site rules forbid generated text); article link prepared.
- Star request test `python3 scripts/test_star_request.py` before release; owner decides about stars (docs/star.md text already in README/site/skill/llms).
- Free metrics tracking for first 8 weeks (issues/dependants/traffic).
