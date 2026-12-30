---
phase: quick
plan: 261231-0vf
subsystem: toolchain
tags: [blood, toolchain, 0.0.28, ci, manifest]
provides:
  - "Blood 0.0.28 toolchain/lock/CI support"
  - "Manifest/docs updated for 0.0.28"
key-decisions:
  - "Target Blood 0.0.28 (manifest Grant.source and sql.sqlite Random cap make 0.0.24-0.0.26 manifests incompatible)"
  - "Added ffi: Ffi {} and awslc test deps so live PG tests can provide aws-lc TLS/crypto layers required by sql.pg 0.0.28"
requirements-addressed: []
duration: 15min
completed: 2026-12-31
---

# Quick Task 261231-0vf: Update for Blood v0.0.28 Summary

**Blood toolchain/CI/lock updated to v0.0.28, manifests adjusted for new Grant source + sqlite Random/awslc requirements, and tests pass on 0.0.28.**

## What changed

- Bumped CI/setup-blood to Blood 0.0.28 (release SHA256 pinned).
- Re-locked dependencies with `BLOOD_TOOLCHAIN=0.0.28 blood pkg lock`; lock refs now point to `v0.0.28`.
- Updated `package.blood` for 0.0.28 manifest rules: `Grant` entries include `source: .Blood`; added `ffi: Ffi {}`; added `sql.sqlite` Random cap; added `crypto`/`tls`/`crypto.awslc`/`tls.awslc` test deps.
- Updated tests/examples for 0.0.28: sqlite tests provide `std.sys.Random.Fixed`; live PG tests provide `crypto.awslc`/`tls.awslc` and worker helpers declare `tls.Tls`/`crypto.Crypto` needs.
- Updated docs/site/skill/AGENTS/resource metadata to target Blood 0.0.28 and added an unreleased changelog entry.

## Verification

- `BLOOD_TOOLCHAIN=0.0.28 blood check` — pass
- `BLOOD_TOOLCHAIN=0.0.28 blood lint` — pass
- `BLOOD_TOOLCHAIN=0.0.28 blood test` — 265 passed

## Notes

- Blood 0.0.28 requires `Grant.source` and `sql.sqlite` now requires `Random`; these manifest changes are not backward-compatible with 0.0.24-0.0.26 manifests.
