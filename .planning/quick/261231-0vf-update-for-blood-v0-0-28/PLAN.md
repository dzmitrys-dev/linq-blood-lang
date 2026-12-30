---
phase: quick
plan: 261231-0vf
type: execute
wave: 1
depends_on: []
files_modified:
  - .github/actions/setup-blood/action.yml
  - package.lock
  - blood-resource.json
  - AGENTS.md
  - README.md
  - STABILITY.md
  - skills/linq/SKILL.md
  - docs/contract.md
  - docs/operators.md
  - docs/sql-builder.md
  - docs/benchmarks.md
  - docs/comparison.md
  - docs/production-proof.md
  - docs/releases/0.5.0.md
  - docs/upgrade/0.5.md
  - site/src/content/docs/docs/index.mdx
  - site/src/content/docs/docs/quickstart.mdx
  - site/src/content/docs/docs/status.mdx
  - site/src/pages/index.astro
  - site/src/pages/llms.txt.ts
  - .planning/research/STACK.md
autonomous: true
requirements: []
must_haves:
  truths:
    - "CI installs Blood 0.0.28"
    - "Lockfile resolves against Blood 0.0.28"
    - "Tests pass on Blood 0.0.28"
    - "Public docs/manifests name 0.0.28 as supported/tested version"
  artifacts:
    - path: ".github/actions/setup-blood/action.yml"
      provides: "Pinned Blood 0.0.28 install"
    - path: "package.lock"
      provides: "Dependencies locked for Blood 0.0.28"
    - path: "blood-resource.json"
      provides: "testedVersions includes 0.0.28"
---

<objective>
Update linq for Blood v0.0.28.

Purpose: keep the package current with the latest Blood release (v0.0.28) and make CI/tests/docs truthful.
Output: updated lock/CI/docs/manifests and passing verification on Blood 0.0.28.
</objective>

<tasks>

<task type="auto">
  <name>Task 1: Bump Blood toolchain/lock to v0.0.28</name>
  <files>.github/actions/setup-blood/action.yml, package.lock</files>
  <action>
    Update setup-blood action to Blood 0.0.28 with the official linux-x86_64 SHA256 from the v0.0.28 release.
    Re-lock dependencies using Blood 0.0.28 so refs/hashes match v0.0.28.
  </action>
  <verify>
    <automated>BLOOD_TOOLCHAIN=0.0.28 blood pkg lock --offline && BLOOD_TOOLCHAIN=0.0.28 blood check</automated>
  </verify>
  <done>Lock and setup action reference v0.0.28 and package checks with Blood 0.0.28.</done>
</task>

<task type="auto">
  <name>Task 2: Update docs/manifests and verify</name>
  <files>blood-resource.json, AGENTS.md, README.md, STABILITY.md, skills/linq/SKILL.md, docs/*.md, site/src/**, .planning/research/STACK.md</files>
  <action>
    Add Blood 0.0.28 to supported/tested versions where 0.0.24-0.0.26 are listed, and update "current toolchain" references from 0.0.26 to 0.0.28 where they mean the latest tested toolchain.
    Keep claims truthful (only claim versions actually verified). Update changelog/release note context if needed by presentation checks.
  </action>
  <verify>
    <automated>cd /home/dzmitry/Coding/linq-blood-lang && BLOOD_TOOLCHAIN=0.0.28 blood test && BLOOD_TOOLCHAIN=0.0.28 blood lint && python3 scripts/doc_audit.py && node scripts/api-snapshot.mjs && npm run record:check --prefix site && npm run build --prefix site && node scripts/check-presentation.mjs origin/main</automated>
  </verify>
  <done>Docs/manifests reflect 0.0.28 and verification passes.</done>
</task>

</tasks>
