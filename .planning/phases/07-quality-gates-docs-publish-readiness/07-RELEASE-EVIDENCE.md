# Phase 7 Release Evidence — linq v0.1.0

**Milestone:** linq v0.1.0  
**Date:** 2026-12-27  
**Plan:** `07-06` (Task 2 release evidence; Task 3 closure evidence appended below)

## Release Identity

| Item | Value |
|---|---|
| Repository | `https://github.com/dzmitrys-dev/linq-blood-lang` |
| Branch | `main` |
| Final content commit / tagged commit | `dda946d9eedf579fe57d4c1becbbffa6440a1dd5` |
| Annotated tag | `v0.1.0` (tag object `e6dc2b1940f05cff8f40c77909dc253abfff0789`) |
| Touched commit | `dda946d` — `fix(07-06): move private benchmarks to examples member so consumer check passes` |
| Previous README/manifest commit | `0ddf7c37584bd3548a02b1bedc97a4cd40f9af52` — `docs(07-06): finalize README and validated blood-resource manifest` |
| `origin/main` remote ref | `dda946d9eedf579fe57d4c1becbbffa6440a1dd5` |
| `origin` tag peeled (`refs/tags/v0.1.0^{}`) | `dda946d9eedf579fe57d4c1becbbffa6440a1dd5` |

### Pre-flight (Task 2)

- `git status --porcelain` was clean before publication.
- `git remote get-url origin` → `https://github.com/dzmitrys-dev/linq-blood-lang.git`.
- `gh auth status` → logged in to `github.com` as `dzmitrys-dev` with `repo` scope.
- `git fetch origin`; `git merge-base --is-ancestor origin/main HEAD` → fast-forward possible.
- Local tag `v0.1.0` absent and remote `refs/tags/v0.1.0` absent before publishing.
- `git push origin HEAD:main` (no force) → `30b7666..0ddf7c3 HEAD -> main`.

### Authorized tag correction (consumer-check fix)

The first fresh-consumer smoke on tag `0ddf7c3` (tag object `50ff9b7636ac17e50270e61ede48cb34331c26b3`) exposed a release blocker:
`blood check` failed with 29 `[access] rejected service_wiring` errors because the library
package contained `src/bench.blood`; its private `bench_*` functions call
`std.perf.Bencher.step`, which uses the machine itself (`std.sys.Host`, granted only to a
program root). Root workspace checks passed because the repository root has host access;
a downloaded consumer cannot satisfy that check.

Authorized remediation (orchestrator approval under the user directive): move
`src/bench.blood` → `examples/src/bench.blood` (same `namespace linq`, exact content),
update the path references in `README.md` and `docs/benchmarks.md`, verify all gates and
29 benchmarks, commit `dda946d`, then explicitly authorized re-cut of our just-created
annotated tag `v0.1.0` onto the fixed commit.

Correction outputs:

```text
$ git push origin HEAD:main
To https://github.com/dzmitrys-dev/linq-blood-lang.git
   0ddf7c3..dda946d  HEAD -> main

$ git tag -d v0.1.0
Deleted tag 'v0.1.0' (was 50ff9b7)

$ git tag -a v0.1.0 -m "linq 0.1.0"

$ git push --force origin refs/tags/v0.1.0
To https://github.com/dzmitrys-dev/linq-blood-lang.git
 + 50ff9b7...e6dc2b1 v0.1.0 -> v0.1.0 (forced update)
```

Post-fix remote verification:

```text
$ git ls-remote origin refs/heads/main refs/tags/v0.1.0 refs/tags/v0.1.0^{}
dda946d9eedf579fe57d4c1becbbffa6440a1dd5	refs/heads/main
e6dc2b1940f05cff8f40c77909dc253abfff0789	refs/tags/v0.1.0
dda946d9eedf579fe57d4c1becbbffa6440a1dd5	refs/tags/v0.1.0^{}

$ git rev-parse HEAD
dda946d9eedf579fe57d4c1becbbffa6440a1dd5
```

## Phase 7 Quality Gates (post-fix, pre-release content)

Run from `/home/dzmitry/Coding/linq-blood-lang` (Blood 0.0.24):

```text
$ blood check
ok: check

$ blood test
ok listed=0 picked=220 executed=86 passed=220 failed=0 skipped=0 refused=0 cached=134

$ blood test --release
ok listed=0 picked=220 executed=220 passed=220 failed=0 skipped=0 refused=0

$ blood lint
ok: 0 lint findings

$ blood pkg lock --offline
pkg: 9 verified dependencies

$ python3 scripts/doc_audit.py
doc-audit: undocumented=0 missing_csharp=0 missing_failure=0 missing_laziness=0 missing_example=0 mapping=ok
```

Examples and benchmarks (post-fix):

```text
$ blood run examples.eager.main
eager sum: 6
$ blood run examples.lazy.main
lazy total: 60
$ blood run examples.query.main
query evens: 2
$ blood run examples.sql.main
sql rows: 1

$ blood bench -k bench_ --samples 1 --json
ok=true, 29 benchmarks; first names: linq.bench_chunk_eager, linq.bench_chunk_lazy, linq.bench_distinct_eager
$ blood bench -k bench_ --samples 1 --compare benchmarks/baseline.json
bench: 29 benchmarks (-O3)
```

HOL manifest validation (upstream tooling, `/tmp/opencode/awesome-upstream`):

```text
$ BLOOD_TOOLCHAIN=0.0.23 blood run --release awesome_blood.main -- manifest validate /home/dzmitry/Coding/linq-blood-lang/blood-resource.json
OK: /home/dzmitry/Coding/linq-blood-lang/blood-resource.json is a valid Blood resource manifest
```

## Fresh-Consumer Smoke (from GitHub tag v0.1.0)

Clean directory: `/tmp/opencode/linq07-consumer` (outside the repository).

`package.blood` executed with pre-added grant (required Grant printed on first run):

```text
Package {
    name: "linq_consumer"
    version: "0.1.0"
    src: "src"
    toolchain: "0.0.24"
    grants: [
        Grant { via: ["linq", "sql"], caps: [.Clock] }
    ]
}
```

Consumer source: `src/lib.blood` (`sample_count` = Form E even count) and
`src/consumer_tests.blood` (`consumer linq smoke` asserts Form E count `2`, Form L
`iter.from` evens `[0, 2, 4]`, Form Q query DSL `[20, 40]`).

```text
$ blood pkg add github:dzmitrys-dev/linq-blood-lang@v0.1.0 --name linq --caps Clock
pkg: added linq
  Dep { name: "linq", source: .Git { url: "https://github.com/dzmitrys-dev/linq-blood-lang.git", tag: "v0.1.0" }, caps: [.Clock] }
  + linq 0.1.0 (dda946d9eedf)
  + sql 0.1.0 (41b020de0f82)

$ cat package.blood (deps line after add)
deps: [Dep { name: "linq", source: .Git { url: "https://github.com/dzmitrys-dev/linq-blood-lang.git", tag: "v0.1.0" }, caps: [.Clock] }]

$ blood pkg lock
pkg: 2 verified dependencies

$ blood pkg lock --offline
pkg: 2 verified dependencies

$ blood check
ok: check

$ blood test
ok listed=0 picked=1 executed=1 passed=1 failed=0 skipped=0 refused=0
```

Consumer smoke passes on the re-cut annotated tag: `.Git` Dep carries
`tag: "v0.1.0"` + `caps: [.Clock]`, lock resolves exactly `linq` + `sql`, check is
`ok: check`, and the smoke test passes.

## Awesome-Blood Contribution (Read-Only Preparation)

Scratch copy: `/tmp/opencode/linq07-awesome-check` (copied from upstream clone
`/tmp/opencode/awesome-upstream`, upstream HEAD `251cbab`; README reset with
`git checkout -- README.md` before applying the prepared one-line insertion).
Local `/home/dzmitry/Coding/awesome-blood` was not touched (it is not an upstream fork).

Prepared diff (saved at `/tmp/opencode/linq07-awesome-diff.txt`):

```diff
diff --git a/README.md b/README.md
index b5a1e51..3fa1ca2 100644
--- a/README.md
+++ b/README.md
@@ -116,6 +116,7 @@ The ecosystem is new, so this list intentionally starts small and authoritative.
 - [First-Party Packages](https://github.com/anomalyco/blood/blob/dev/pkg/README.md) - Inventory of official packages for UI, databases, networking, data formats, compression, media, math, testing, and systems integration.
 - [Heme](https://github.com/carlosxfelipe/heme) - FastAPI-inspired HTTP API framework for Blood with compile-time OpenAPI 3.1 schemas and Scalar docs.
 - [hemocharts](https://github.com/fcaravaca/hemocharts) - Data visualization library for Blood with 35 chart types and a zero-dependency core.
+- [linq](https://github.com/dzmitrys-dev/linq-blood-lang) - LINQ-style query library for Blood with eager, lazy, query DSL and typed SQL builder forms over `pkg/sql`.
 - [procnet](https://github.com/ebastos/blood-procnet) - Process and TCP socket introspection for macOS (libproc) and Linux (/proc), in the spirit of gopsutil.
 - [Spatter](https://github.com/rvcas/spatter) - A Drizzle-like type-safe SQL query builder for Blood.
 - [Standard Library](https://github.com/anomalyco/blood/blob/dev/std/README.md) - Core standard library source and layout for collections, text, math, compression, host services, concurrency, runtime, and testing.
```

Validation in the scratch copy (`BLOOD_TOOLCHAIN=0.0.23`):

```text
$ blood pkg fetch
pkg: 2 verified dependencies

$ BLOOD_TOOLCHAIN=0.0.23 blood run --release awesome_blood.main -- catalog check README.md
Catalog validation passed for 54 entries.

$ BLOOD_TOOLCHAIN=0.0.23 blood run --release awesome_blood.main -- contribution validate --base-ref origin/main
Contribution validation passed: 54 catalog entries, 1 added or materially changed entry.
```

Manual follow-up (not performed; requires explicit external authorization):

1. Fork `hashgraph-online/awesome-blood` under `dzmitrys-dev` (e.g. `gh repo fork hashgraph-online/awesome-blood`).
2. Create a branch, apply only the one-line `README.md` diff above, commit and push the branch to the fork.
3. Open a PR: `gh pr create --repo hashgraph-online/awesome-blood --base main --head dzmitrys-dev:<branch> --title "Add linq to Standard Library & Packages" --body "..."`
4. Star `hashgraph-online/awesome-blood` and `hashgraph-online/blood-scanner` (upstream contribution requirements).
5. Do not edit `/home/dzmitry/Coding/awesome-blood` as a substitute for the upstream fork/PR.
