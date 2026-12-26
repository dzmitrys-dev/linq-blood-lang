# Stack Research

**Domain:** LINQ-style query library for the Blood programming language (package `linq`, namespace `linq`, MIT, Blood 0.0.23)
**Project:** `linq` — `/home/dzmitry/Coding/linq-blood-lang`
**Researched:** 2026-12-26
**Overall confidence:** HIGH — every element was checked against the installed Blood 0.0.23 toolchain (`blood guide`, local `std.sig` / `pkg.sig`) and exercised in throwaway probes in `/tmp/opencode/linq-probe`; HOL/registry and upstream docs corroborate. Items that rely only on web or `dev`-branch docs are tagged MEDIUM.

> **Requirements override (2026-12-26, after research):** Per `REQUIREMENTS.md` (PKG-01, SQL-12) and the user's decision, `sql.pg` IS used in v1: it is the supported PostgreSQL backend (execution through `sql.Db`), and a **test-only** dependency (`test_deps`, not runtime `deps`) with golden SQL for PostgreSQL plus live PG integration when a server/CI is available (with its needed grants/caps). Runtime dependencies of the package remain `pkg/sql` only. Where this research snapshot says `sql.pg` is "never a dependency" or "consumer-supplied only", `REQUIREMENTS.md` supersedes it.

## TL;DR — the 2026 stack

- **Toolchain:** Blood **0.0.23**, pinned with `toolchain: "0.0.23"` in `package.blood`; scaffold with `blood new ... --lib`; validate with `blood check`, `blood test`, `blood lint`, `blood bench`, `blood profile`, `blood pkg`, `blood map`, `blood show`. Host needs **Clang 16+**; no Node/Python/Rust build chain and no C sources in this repo.
- **Runtime dependencies:** **`pkg/sql` 0.1.0 only** (`Dep { name: "sql", source: .Blood, caps: [.Clock] }`). It supplies `sql.Query`, `sql.Col<T>`, the `sql.Table`/`sql.Row`/`sql.Patch` derives, clause helpers and `sql.Update` for the typed SQL builder.
- **Test-only dependencies:** **`pkg/verify` 0.1.0** and **`pkg/sql.sqlite` 0.1.0** (+ transitive `bsqlite`) with a grant for the SQLite test engine. `sql.pg` is never a dependency of `linq`; it stays consumer-provided.
- **Core std APIs:** `std.Iter<T>` (lazy protocol + `for` integration), `std.Vec<T>`/`[T]`/`buf<T>`, `std.Map`/`Set`/`OrderedMap`/`SecureMap`/`VecDeque`, `std.text` (`Chars`, `CharIndices`, `split_views`, …), `std.Range`/`InclusiveRange`, `std.num`, `std.perf` (`Bencher`, `heap_allocs`, `buffer_copies`), `std.test` (`assert_eq`, `TempDir`, `Asserts`), `std.mem` (`take`/`replace`), `std.FieldPatch`.
- **Language features to lean on:** generics + trait bounds, structs implementing `std.Iter<T>`, capture-free `fn(..)` stored pointers, inline (possibly capturing) closures in eager calls, enums for dispatch, `Option`/`Result` + `fails`/`?`, `@derive`, ownership (`move`/`mut`/`get_view`), `loop` + `continue`.
- **Not available / do not use:** `dyn` trait objects, stored capturing closures, generators/`yield`, macros/syntax extension, imports, associated types/generic trait methods, custom operator overloading; `std.Map`/`Set` for untrusted keys; hand-rolled SQL string building or `sql.frag`/`sql.unsafe_raw` with input; `sql.pg`/`pkg/pg`/`tls` in deps; `ffi`/`std.Unsafe`; `caps: []` on `package.blood`; legacy syntax (`let mut`, `region`, `recur(..)`, `as`, …).

## Recommended Stack

### Core Technologies

| Technology | Version | Purpose | Why Recommended |
|------------|---------|---------|-----------------|
| Blood toolchain (`blood`) | 0.0.23 (`#304e45c1`, store vintage `#ce5d0f30`) | Compiler, type/ownership/effect checker, test runner, linter, benchmark runner, profiler, package manager, LSP | Only installed and verified toolchain; the local skill/docs are generated from this exact version. Pre-1.0 has no back-compat, so pin `toolchain: "0.0.23"` and re-check `std.sig`/`pkg.sig` on every bump. |
| Blood `std` | ships with 0.0.23 | Collections, iteration, text, numerics, perf, tests | No runtime third-party deps needed. `std.Iter<T>` is the only iteration trait; std ships no map/filter/take adapters and no `sum`/`group_by`/`reduce` — those are `linq`'s product. |
| `pkg/sql` (`namespace sql`) | 0.1.0 (`source: .Blood`) | Typed SQL value, column/table/row/patch traits and derives, clause helpers, `Update`, transactions, batches, `Recorder` test double | First-party SQL layer; pure std, no FFI/FS/network. Reusing `sql.Query` gives dialect-correct quoting, placeholder rebasing (`?` for SQLite/MySQL, `$1` for PostgreSQL/DuckDB), prepared-statement caching and deferred errors for free. Manifest line printed by `blood pkg add sql`: `Dep { name: "sql", source: .Blood, caps: [.Clock] }`. |
| `pkg/sql.sqlite` + `pkg/bsqlite` | 0.1.0 each (`source: .Blood`) | SQLite `sql.Db` adapter over pure-Blood `bsqlite`; in-memory DB for tests | **Test-only.** `sql.sqlite.Memory` runs real SQL for integration tests with no server and no FFI (`needs { std.sys.Clock }`). Requires `Dep { name: "sql.sqlite", caps: [.Clock, .Fs, .Stdio] }` and `Grant { via: ["sql.sqlite", "bsqlite"], caps: [.Clock, .Fs, .Stdio] }` (verified). `test_caps: [.Clock, .Fs, .Stdio]` is optional (tightens test capability ceiling; verified working). |
| `pkg/verify` | 0.1.0 (`source: .Blood`) | Property tests, shrinking, replay tokens, differential `compare`, model checking | **Test-only**, no caps. Use for algebraic laws and eager↔lazy differential tests. Verified `verify.property(seed:, trials:) { mut t => bool }` with `t.vec(max) { mut t => ... }` under `blood test`. |
| Clang | 16+ (`$BLOOD_CC`) | Native code generation / link back end | Only host build prerequisite; no C sources or `ffi` in `linq`. Needed for native builds/tests on Linux/macOS. |
| GitHub Actions (`ubuntu-24.04`) | pinned action SHA | CI: install exact 0.0.23 archive, verify SHA-256, `blood pkg fetch`, `blood check`, `blood test` (+ `blood lint`) | HOL's guide (checked with Blood 0.0.23, 2026-12-25) supplies a working workflow; committed `package.lock` makes dependency contents reproducible. |

### Supporting Libraries / Std APIs

| API / Package | Version | Purpose | When to Use |
|---|---|---|---|
| `std.Iter<T>` (`std.Iter.next(mut s: Self) -> Option<T>`) | 0.0.23 std | Lazy iteration protocol; any `impl std.Iter<T>` works in `for` | Lazy adapter structs (`FromIter`, `Where`, `Select`, `Take`, `Skip`, `StepBy`, `Zip`, `Chain`, `Enumerate`). One method only — no `size_hint`, no fused flag. Implement `next` on a generic struct: `struct WhereIter<I, T> { inner: I, pred: fn(T) -> bool }`. |
| `std.Range`, `std.InclusiveRange`, `std.iter.{range,range_inclusive,inclusive_bound,filter_map_fold}` | 0.0.23 std | `u64` sources; fused filter+map+fold over `[T]` | Range sources implement `std.Iter<u64>`; `filter_map_fold` avoids intermediate `Vec`s when all you need is a terminal accumulation over a slice. |
| `std.Vec<T>`, slices `[T]` / `[T; N]`, `buf<T>` | 0.0.23 std | Eager storage, outputs, and bulk ops | Eager operators and `.collect()` results. `Vec.map/filter/fold/for_each/any/all/count/find_index/retain/sort/sort_by/sort_by_key/dedup/dedup_by/reverse/truncate/swap_remove`; `view_of`/`view_of_mut`/`get_view`/`get_cloned`/`slice_mut`; `std.slice.any/all/find_index/partition_point/binary_search_by/sort_by_key/chunks_mut_each/to_vec`. No `Vec.first()/last()/iter()` — use `get_view(0)` and `for x in v`. |
| `std.Map<K,V>`, `std.Set<T>`, `std.OrderedMap<K,V>`, `std.SecureMap<K,V>` | 0.0.23 std | Lookup, set algebra, insertion-order grouping, HashDoS-safe maps | `group_by`/`to_map`/join indexes. `Map` keeps insertion order until `.remove`; use `OrderedMap` only when order must survive removal. Use `SecureMap` (`new` needs `std.sys.Random`, or `with_key`) when keys come from untrusted input. `Map` is not `std.Iter` — use `for_each`, `for_each_mut`, `keys_view`, `values_view`, `entries`, `into_entries`, `filter`, `map_values`, `union_with`, `intersection_with`, `difference`. |
| `std.VecDeque<T>` | 0.0.23 std | O(1) front/back queue | Lazy/streaming operators that buffer, `skip`, or drain from the front (`pop_front` avoids `Vec.remove(0)` shifting). |
| `std.text` (`chars`, `char_indices`, `Chars`, `CharIndices`, `split_views`, `lines_views`, `split`, `splitn`, `split_once`, `find`, `replace`, `trim`, `join`) | 0.0.23 std | `str` query sources and helpers | `s.chars()` / `s.char_indices()` implement `std.Iter`; use `split_views`/`lines_views` for zero-copy views; never index a `str` at a non-`is_char_boundary` byte offset. |
| `std.num` (`min`, `max`, `clamp`, `by_key`) | 0.0.23 std | Generic numeric ops | `min_by`/`max_by` via `std.num.by_key(a, b, key)`; bounds via `std.u64.MAX` etc. |
| `std.perf` (`Bencher`, `BenchConfig`, `BenchReport`, `heap_allocs`, `heap_bytes`, `buffer_copies`, `now_ns`, `Span`) | 0.0.23 std | Benchmarks and allocation accounting | `bench_*` harness + zero-allocation tests (`@budget(max_heap_allocs: 0)`). |
| `std.test` (`assert_eq`, `fail_msg`, `Asserts`, `r#test.TempDir`) + `std.sys` test doubles (`Clock.Fixed`, `Clock.Test`, `MemFs`, `Env.Test`, `Stdio.Capture`) | 0.0.23 std | Test assertions, temp dirs, deterministic services | Unit/integration tests; `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }` for SQL tests (verified). |
| `sql.Recorder(dialect)` | in `pkg/sql` 0.1.0 | In-memory `sql.Db` test double recording calls | Assert exact SQL text, bound `Val`s, placeholders, clauses and operation order for both `.Sqlite` and `.Postgres` without a server. |
| `sql.sqlite.Memory` | in `pkg/sql.sqlite` 0.1.0 | In-memory SQLite `sql.Db` layer | End-to-end tests of generated SQL: `RETURNING`, row decoding, `NULL`/type handling, update/patch semantics, transactions. |
| `sql.pg` (with `pg`, `tls`, `pool`) | 0.1.0 | PostgreSQL adapter | **Consumer-supplied only.** Not a `linq` dependency or test dependency: it pulls `.Net/.Fs/.Random` caps and unaudited crypto/TLS. Test PostgreSQL rendering via `Query.build(.Postgres)` and `sql.Recorder(.Postgres)`. |

### Development Tools

| Tool / Command | Purpose | Notes |
|---|---|---|
| `blood new NAME --lib` | Scaffold package (`package.blood`, `lib.blood`, `AGENTS.md`, `.gitattributes`, `.gitignore`) | `--lib` creates no program/entry. Verified layout on 0.0.23. |
| `blood toolchain use 0.0.23` | Write `toolchain: "0.0.23"` into `package.blood` | Verified; pins the compiler per folder. |
| `blood pkg add NAME [--caps ...] [--test]` | Add first-party dep (`source: .Blood`) | Prints the exact `Dep`/`Grant` lines; `sql` needs `--caps Clock`; `sql.sqlite --test` needs `--caps Clock,Fs,Stdio` plus the `bsqlite` grant. |
| `blood pkg lock` / `fetch` / `update` / `why` / `info` | Lock, fetch, update, inspect dependencies | Commit `package.lock`; CI runs `blood pkg fetch` before check/test. |
| `blood check` | Type, ownership, effects check | Finish gate; `--json` yields `{ ok, diagnostics }`. |
| `blood test` | Tests (`-k`, `--tag`, `--skip-tag`, `--list`, `--release`, `--seeds`, `--fuzz`, `--replay`, `--show-output`, `--slowest N`) | Inner loop; tests may `provide` and use `?`; default discovers sibling `*_tests.blood` + 1-hop callers; **exit 2 when zero tests match**. |
| `blood lint [--fix] [--dead]` + `blood-lint.json` | Soundness, style, naming lexicon, dead-code lints | Put `{"lexicon": true, "allow": []}` at manifest root to enforce Blood naming; expect `unmarked_copy` advice on iterator structs (fix with `@derive(Copy)`, `linear struct`, or an `"affine"` entry). |
| `blood bench [-k SUBSTR] [--samples N] [--save PATH] [--compare REF] [--json] [--hw]` | Runs every public `bench_*(mut b: std.perf.Bencher) -> u64` | Verified; `--json` includes `allocs_per_iter`, `heap_bytes_per_iter`, `buffer_copies_per_iter`, `median_ns_per_iter`, `p95_ns_per_iter`. Functions may take no `needs`/`fails`/`requires`/type params. |
| `blood profile ENTRY [--alloc] [--heap-live] [--lines] [--compare TAG]` | Runtime/allocation profile of a program entry | For eager/lazy chain hot spots; profiling a library needs a tiny runnable entry (separate workspace member). |
| `blood map --sig`, `blood show --docs/--sig/--callers`, `blood guide <topic>` | Offline API discovery for std/packages | Local 0.0.23 output is authoritative; prefer over web docs. |
| `blood lsp` | Language server (hover, definition, symbols, folding) | Editor support (VS Code, Zed, Neovim, Sublime). |
| `blood-resource.json` | Optional HOL/awesome-blood project descriptor | `{"$schema": ".../blood-resource-v1.1.0.schema.json", "specVersion": "1.1.0", "name": "linq", "kind": "package", "summary": "...", "url": "https://github.com/dzmitrys-dev/linq-blood-lang"}`. |

## Installation

```bash
# 0. Verify the installed toolchain (2026-12-26: blood 0.0.23 #304e45c1)
blood --version

# 1. Scaffold a library package (if starting from a bare repo, create the same
#    files in place: package.blood, lib.blood, AGENTS.md, .gitattributes, .gitignore)
blood new linq --lib

# 2. Pin the compiler (writes toolchain: "0.0.23" into package.blood)
blood toolchain use 0.0.23

# 3. Runtime dependency: SQL interface only
blood pkg add sql --caps Clock

# 4. Test-only dependencies
blood pkg add verify --test
blood pkg add sql.sqlite --test --caps Clock,Fs,Stdio
#    The first run refuses and prints:
#    Grant { via: ["sql.sqlite", "bsqlite"], caps: [.Clock, .Fs, .Stdio] }
#    Paste that Grant into package.blood, rerun the add command, then lock.

# 5. Lock + verify
blood pkg lock
blood check
blood test
blood lint
blood bench -k linq --json
```

Recommended `package.blood`:

```blood
Package {
    name: "linq"
    version: "0.1.0"
    toolchain: "0.0.23"
    test_caps: [.Clock, .Fs, .Stdio]          // optional test ceiling; verified working
    deps: [
        Dep { name: "sql", source: .Blood, caps: [.Clock] }
    ]
    test_deps: [
        Dep { name: "verify", source: .Blood }
        Dep { name: "sql.sqlite", source: .Blood, caps: [.Clock, .Fs, .Stdio] }
    ]
    grants: [
        Grant { via: ["sql.sqlite", "bsqlite"], caps: [.Clock, .Fs, .Stdio] }
    ]
}
```

- `source: .Blood` resolves at the compiler's own `vX.Y.Z` release tag; `package.lock` pins exact contents and must be committed.
- **Do not add `caps: []`**: verified failure — `bsqlite exceeds its package.blood edge: capability Clock exceeds package 'linq_probe' own caps ceiling`, because the `sql` edge needs `.Clock` and the SQLite test grant needs `.Fs/.Stdio`. Omit `caps` (default), or set a ceiling that covers `.Clock`, `.Fs`, `.Stdio` if you want to tighten later.
- Consumers adding `linq` inherit a transitive `sql` request for `.Clock`; document the grant line in the README (`blood pkg add` prints it; HOL says list powers in the README).
- Do not add an `entry`/`main()` to the library package. Runnable examples belong in a workspace member of their own (or are `test` blocks in `*_tests.blood`).

## Language & Stdlib Features to Use

### 1. Lazy iteration: `std.Iter<T>` + generic adapter structs (verified)

`std.Iter<T>` is the only iteration trait and `for` loops consume any implementation:

```blood
pub trait std.Iter<T>
fn std.Iter.next(mut s: Self) -> Option<T> from {}
```

Std only implements it for `std.Range`, `std.InclusiveRange`, `std.text.Chars`, `std.text.CharIndices`. `linq` must implement the adapters itself. Verified pattern on 0.0.23:

```blood
pub struct WhereIter<I, T> {
    inner: I,
    pred: fn(T) -> bool,          // stored fn pointer: no captures, no needs/fails
}

impl<I: std.Iter<T>, T: std.Clone> std.Iter<T> for WhereIter<I, T> {
    fn next(mut s: Self) -> Option<T> {
        let pred = s.pred          // bind first: `s.pred(x)` parses as a method call, not a field call
        while true {
            if s.inner.next() is .Some(x) {
                if pred(x.clone()) { return .Some(x) }
            } else {
                return .None
            }
        }
        .None                      // `while true` has type `()`; return a tail value
    }
}
```

Facts established by compiling probes:
- A struct can store a generic `fn(T) -> U` pointer and implement `std.Iter<U>`; `for x in it` works on it (auto-borrows the iterator, calls `next(mut s: Self)`).
- Constructor ownership must be explicit: `TakeIter { inner: move inner, ... }` and `fn make<T>(move inner: T, ...)`.
- `.clone()` on a type parameter needs a bound (`T: std.Clone`), as with all generics.
- A capture-free closure literal can be passed where `fn(T) -> R` is expected: `.where({ x => x > 1 })` compiled. Capturing closures cannot be stored — pass them inline to eager methods or terminal calls (`T -> R` params).
- `std.iter.filter_map_fold(xs, init, keep, transform, step)` is the only fused lazy-style helper in std; use it for zero-alloc filter+map+fold over slices when a full adapter chain is overkill.

### 2. Eager operators: `std.Vec` / slices / `Map` / `Set` + inline closures (verified)

```blood
let xs: Vec<u64> = [3, 1, 2]
xs.sort_by { a, b => a.cmp(b) }
let evens = xs.filter { x => x % 2 == 0 }   // captures allowed here: inline closure
let total = xs.fold(0) { acc, x => acc + x }
assert xs.any { x => x > 2 } && xs.all { x => x > 0 }
assert xs.count { x => x % 2 == 0 } == 1
assert xs.find_index { x => x == 2 } is .Some(1)   // index after sorting
```

- Borrow, don't clone: `for x in v` (borrow) vs `for x in mut v` (edit) vs `for x in move v` (consume); `v.get_view(i)` → `Option<view T>`, `v.get_cloned(i)` → `Option<T>`, `m.get_view(k)`/`lookup(k)`, `m.get_cloned(k)`; `v.view_of()`/`v.view_of_mut()` for slices; `m.keys_view()`/`values_view()`/`for_each`/`entries`/`into_entries`.
- `Vec.sort_by`, `sort_by_key` (closure key), `sort_unstable`, `dedup_by`, `retain`; `std.slice.partition_point`, `binary_search_by`; `Map`/`Set` algebra (`union`, `intersection`, `difference`, `symmetric_difference`, `is_subset`, `is_superset`, `is_disjoint`, `union_with`, `intersection_with`, `map_values`, `filter`).
- `std.Ordering` (`.Less`, `.Equal`, `.Greater`) is the comparator return type; `Ord.cmp(a, b)` produces it; `std.Eq`/`Ord` are required if you want `==`/`<` on your types (via `@derive`).
- No `sum`/`avg`/`group_by`/`reduce` in std: build them on `fold`/`Map`/sort. `std.num.min/max/clamp` are generic over `std.Ord`; `std.num.by_key(a, b, key)` makes `min_by`/`max_by` comparators.
- For zero intermediate allocations over a slice, prefer `std.iter.filter_map_fold` or an index loop (`for i in 0..xs.len()`) over building intermediate `Vec`s.

### 3. Types, traits, generics, derives

- Use generic bounds, not trait objects: `<T: std.Eq + std.Hash + std.Clone>`, `<K: std.Ord>`, `<R: sql.Row>`, `<C: sql.Column>`, `<T: sql.ToVal>`, `<T: sql.FromVal>`, `<T: sql.Param>`, `<T: sql.PatchField>`.
- Use `enum` (single concrete type with variants) for heterogeneous sources/plans; use `service` + `layer` only if an extension point is truly needed (probably not for v1).
- Derives available: `@derive(Copy, Eq, Ord, Hash, Show, Default, std.SoA, std.Draw, bind.Pack, cli.Command, abi.C, abi.Metal)` and the SQL derives `@derive(sql.Row)`, `@derive(sql.Table)`, `@derive(sql.Patch)`, `@derive(sql.Params)`. Never derive `Clone` (built in), never implement structural traits manually.
- `Option<T>` for "no element / not found" results (`first`, `last`, `single_or_default` → prefer `Option`); `Result<T, E>`/`fails { E }` for fallible terminals and conversions; `??` for defaults; `?` for propagation. `sql.Error` is the SQL failure enum; `std.NotFound` is the common "missing" error.
- `@derive(Copy)` on small value structs (e.g. `linq` row descriptors); iterator adapters draw `unmarked_copy` advice if they hold only copyable fields — declare `@derive(Copy)` where justified, `linear struct` when single-use, or list them under `"affine"` in `blood-lint.json`.
- Naming follows Blood's lexicon: snake_case functions/fields/files, UpperCamel types/variants, `as_*`/`to_*`/`into_*`/`from_*`, `Error`/`Options`/`Config`/`Context` spelled out, no stutter (`linq.where`, not `linq.linq_where`). Keep System.Linq C# names (`Where`, `Select`, `OrderBy`, `GroupBy`, `Aggregate`, …) only in the documentation mapping table (PROJECT constraint).

### 4. Typed SQL builder over `pkg/sql` (signatures verified in 0.0.23 `pkg.sig`)

Use `pkg/sql`'s existing value/builder types; `linq`'s SQL layer composes them:

- Builders and types: `sql.Query`, `sql.QueryBuilder`, `sql.Col<T>`, `sql.Column` trait, `sql.Table` trait (generated by `@derive(sql.Table)`: `T.table()`, `T.cols()`, `T.cols_as(alias)`, `T.c()`, `T.pk()`, `T.table_name()`, `T.column_defs()`, `T.create_table_sql(dialect)`, `T.find`, `T.insert`, `T.update`, `T.delete`), `sql.Row` (`@derive(sql.Row)`, `@sql.Row(column: "...")`), `sql.FromVal`, `sql.ToVal`, `sql.Param`.
- Clause helpers (all return `sql.Query`): `sql.eq`, `sql.ne`, `sql.lt`, `sql.le`, `sql.gt`, `sql.ge`, `sql.like`, `sql.is_null`, `sql.is_not_null`, `sql.in_list`, `sql.not_in_list`, `sql.assign`, `sql.opt(opt, f)` (drops `None` predicates), `sql.where_all`, `sql.where_any`, `sql.where_clause`, `sql.and_all`, `sql.or_all`, `sql.set_all`, `sql.join_queries(parts, sep)`, `sql.order(col, .Asc, .First)`, `sql.order_by(parts)`, `sql.asc(col)`, `sql.desc(col)`, `sql.list(xs)` (IN list), `sql.ident(name)`, `sql.frag(fixed_sql)`, `sql.bind(x)`, `sql.unsafe_raw(allowlisted_token)`.
- Update path: `sql.Update.new(table)` with `.set(col, val)`, `.set_null(col)`, `.set_if_some(col, opt)`, `.set_patch(col, patch, not_null:)`, `.where_eq(col, val)`, `.where_query(q)`, `.allow_unbounded()`, `.returning(cols)`, `.returning_star()`, `.build(dialect)`, `.exec/returning_one/returning_opt/returning_all`; partial updates via `sql.FieldPatch<T>` + `@derive(sql.Patch)` + `sql.patch_one`/`sql.patch_opt` (`sql.Update.set_default` only where `Dialect.caps().has_set_default`). `sql.Update` refuses to build without a `WHERE` unless `allow_unbounded()` is called.
- Execution: free helpers and methods all end in `needs { sql.Db } fails { sql.Error }`: `query_as<T: Row>`, `query_one<T: Row>`, `query_opt<T: Row>`, `scalar<T: FromVal>`, `scalar_opt`, `exec`, `returning_one/opt/all`. Transactions: `sql.tx`, `sql.tx_write`, `sql.tx_with`, `sql.tx_retry`, `sql.tx_retry_write`, `sql.InTx(tx.id())` when calling `needs { sql.Db }` helpers inside a tx. Batches: `sql.batch()` returns a `linear struct Batch` that must be `run`, `run_in`, or `discard`ed.
- Dialects: `sql.Dialect.{Sqlite, Postgres, Mysql, Duckdb}`; render with `sql.Query.build(dialect) -> (str, Vec<Val>) fails { sql.Error }`; gate optional SQL by `sql.Dialect.caps(dialect)` (`dollar_params`, `max_bind_params`, `has_returning`, `has_on_conflict`, `nulls_first_on_asc`, `has_set_default`, `has_any_array`, …) instead of hardcoding per-dialect branches.
- Safety model: values are always bound params (`sql"..."` interpolation, `QueryBuilder.val`, `sql.bind`, `sql.list`); identifiers go through `sql.ident`/`Col`/`validate_ident` (lowercase ASCII identifier grammar, 128-byte max); `sql.frag` is for fixed SQL text only; `sql.unsafe_raw` for fixed allowlisted tokens (`"ASC"`/`"DESC"`) only. `sql.Query` construction is infallible; the first error is recorded inside the Query and surfaces on `build`/run (`is_ok()` inspects) — `linq`'s builder can mirror this or surface `Result`/`fails` earlier at `build`.
- `sql.Recorder(dialect)` is the test double for exact SQL assertions; `sql.sqlite.Memory` gives execution semantics without a server.

### 5. Testing (`blood test`)

- Files: sibling `*_tests.blood` (also `*_spec.blood`, `tests.blood`, inline `test`); test bodies may `provide` services and use `?`; `assert` is built-in in tests; `std.test.assert_eq("label", got, want)` works in tests (verified; requires `Asserts` available in tests).
- Attributes: `@tag("slow")`, `@skip("why")`, `@timeout(ms: 500)`, `@target(os: "linux"|"macos"|"windows"|"wasm")`; seeded tests: `test "name" (seed: u64) { ... }` run seeds 0..7; `(seed: u64, mut t: std.Tape)` for fuzzing/replay.
- Property tests with `pkg/verify`: `verify.property(seed: 7, trials: 64) { mut t => ... }`; `std.Tape` generators: `t.draw<T>()`, `t.pick(n)`, `t.uint_span(lo, hi)`, `t.vec(max) { mut t => ... }`; `verify.compare` for differential oracles (eager vs lazy, builder vs raw SQL); failing properties print a `--replay TOKEN`.
- SQL integration test pattern (verified):
  ```blood
  @derive(sql.Row)
  pub struct ItemRow { pub id: i64, pub name: str }

  test "sqlite memory works" {
      provide { std.sys.Clock.Fixed, sql.sqlite.Memory } {
          sql.exec_script("CREATE TABLE items(id INTEGER PRIMARY KEY, name TEXT NOT NULL)")?
          let _ = sql"INSERT INTO items(name) VALUES(${"alpha"})".exec()?
          let found = sql"SELECT id, name FROM items WHERE name = ${"alpha"}".query_opt<ItemRow>()?
          assert found is .Some(item) && item.id == 1 && item.name == "alpha"
      }
  }
  ```
- Deterministic services for tests: `provide { std.sys.Clock.Fixed }`, `provide { std.sys.MemFs }`, `Env.Test`, `Stdio.Capture`; `std.r#test.TempDir.with_prefix("t")?` for real temp files (defer close).
- Two test layers: (a) pure builder/unit tests, (b) generated-SQL tests with `sql.Recorder(.Sqlite)`/`sql.Recorder(.Postgres)` and `sql.Query.build(.Postgres)` for PostgreSQL shapes without a server. Keep `sql.pg` out of CI deps.
- CI note: `blood test` exits 2 when zero tests match; use `-k`/`--tag` in scripts deliberately.

### 6. Benchmarks + allocation checks (`blood bench`, `std.perf`)

```blood
pub fn bench_eager_where_sum(mut b: std.perf.Bencher) -> u64 {
    let xs: Vec<u64> = ...            // pre-built outside the timed loop
    let acc: u64 = 0u64
    while b.step() {
        acc = acc.wrapping_add(xs.fold(0u64) { s, x => s + x })
    }
    acc
}
```

- Signature required by `blood bench`: `pub fn bench_<name>(mut b: std.perf.Bencher) -> u64`; no `needs`, `fails`, `requires` or type params (benchmarks declaring `needs` are rejected with `unsupported_service_needs`). `blood bench` runs release `-O3` (verified output `bench: N benchmark (-O3)`).
- `blood bench --json` reports `allocs_per_iter`, `heap_bytes_per_iter`, `buffer_copies_per_iter` alongside `median/p95/min/max_ns_per_iter` — use these as the allocation-measurement record required by the project.
- `blood bench -k linq --save PATH` + `--compare PATH` is the regression gate; `--hw` enables hardware counters where available; `blood profile ENTRY --alloc` / `--heap-live` for deeper allocation analysis.
- Zero-allocation assertions in tests: put `@budget(max_heap_allocs: 0)` on a private wrapper function (verified compiles and passes for a slice loop); `@budget(max_steps: .., max_heap_allocs: .., max_buffer_copies: ..)`; `std.perf.heap_allocs()`/`buffer_copies()`/`now_ns()`; `x.black_box()` to keep a result live; `@overflow(wrap)` only for wrapping checksum math.
- Keep benchmark inputs built before the `step()` loop; use `b.set_bytes_per_iter(n)` if reporting throughput (`bytes_per_iter` / `MB/s`).

### 7. Package, namespace, and file layout

- Package name `linq`, package root at repo root (single-package repo), `namespace linq` in source files. Sub-namespaces in subfolders work without a child manifest (verified `sub/nsprobe.blood` with `namespace linq_probe.sub`; `namespace linq.sql` etc. is fine). The style guide: fold three or more `x_*` files into `x/`; child `package.blood` only marks capability/FFI/optional-dependency boundaries; no imports (callers qualify with `linq.`; only prelude names `Vec`, `Option`, `Result`, `Map`, `Set`, `Ordering`, `NotFound` are bare).
- All root package files share `namespace linq` (folder does not force a different namespace). Keep one namespace per public concept or split `linq.iter` / `linq.sql` if you prefer shorter file names; method calls don't require namespace qualification, free functions do (`linq.from(...)`, `linq.sql.asc(...)`).
- Suggested layout (recommendation, not yet verified as a whole):
  - `package.blood`, `package.lock`, `blood-lint.json`, `blood-resource.json` (optional), `LICENSE` (MIT), `README.md`, `AGENTS.md`
  - `lib.blood` — `namespace linq`; crate-level doc comments/tests or root API pieces
  - `iter.blood` — `std.Iter` sources and lazy adapters (`impl std.Iter<T>` structs), `FromIter`, `ToVec`
  - `ops.blood` (or `ops/` when ≥3 files) — eager operators over `Vec`, `[T]`, `Map`, `Set`, `Option`, `str`, `Range`
  - `dsl.blood` — method-chain query DSL (`from(source).where(...).select(...)`)
  - `sql.blood` (or `sql/` when ≥3 files) — typed SQL builder over `sql.Query`/`sql.Col<T>`/`sql.Table`
  - `*_tests.blood` siblings (`iter_tests.blood`, `ops_tests.blood`, `dsl_tests.blood`, `sql_tests.blood`); benchmark `bench_*` functions in the module they measure or in `bench.blood`
  - `docs/` — `operators.md` (C# System.Linq ↔ `linq` snake_case mapping table), `sql-builder.md`, `examples.md`
- Examples with `main()`: **do not** put a `main` in the library package (a library program has to be granted whatever it needs by every consumer; `entry` also blocks other mains from providing `std.Unsafe`). Either keep examples as tested `test` blocks/README snippets, or create a workspace (`workspace.blood`) with `members: ["linq", "examples"]` and put programs in `examples/`; remember consumers then add the dep with `--path linq` and the `toolchain` pin moves to `workspace.blood`.
- Docs conventions: `///` doc comments on every `pub` item (only `//`/`///` exist); README covers all four API forms, install, capability/grant list, and the C# name mapping table; `blood-resource.json` optional for HOL/awesome-blood; `AGENTS.md` kept from the scaffold (`blood new --lib` generates it).
- Publishing conventions (HOL guide, checked with 0.0.23 on 2026-12-25): raise `version` to match the tag (Blood reads the file, not the tag); `git tag -a v0.1.0 -m "linq 0.1.0"`; consumers use `blood pkg add github:OWNER/linq-blood-lang@v0.1.0 --name linq` because the repo name has hyphens; there is no central registry; list in `awesome-blood` README (alphabetical one-line entry, PR to `hashgraph-online/awesome-blood`) and HOL indexes/scans it.

## Alternatives Considered

| Recommended | Alternative | When to Use Alternative |
|---|---|---|
| `pkg/sql` `Query`/`QueryBuilder` + clause helpers as the SQL core | Hand-written SQL strings in `linq` | Never for v1: `sql.Query` already handles quoting, `?`→`$1` rebasing, placeholder escaping, deferred errors, prepared caching. Only if a dialect feature is missing, extend/fix upstream `pkg/sql`. |
| Hybrid: eager operators over collections + lazy core over `std.Iter` | Eager-only | Only if lazy adapters are blocked; probes show generic `std.Iter` adapters + `fn` pointers work in 0.0.23, so hybrid is feasible. |
| Hybrid: eager + lazy | Lazy-only via `std.Iter` | Lazy-only fails for capturing callbacks (cannot be stored); use eager methods when callbacks capture locals. |
| Generic adapter structs (`WhereIter<I, T>`) | One enum-tag state machine over all iterator kinds | When an opaque single iterator type is worth it (hiding nested generic type names in public APIs); costs one extra enum + match per `next`. |
| `sql.sqlite.Memory` + `sql.Recorder` for tests | `sql.Recorder` only | `Recorder` only when SQL text is the contract; add `Memory` when execution semantics (`RETURNING`, decoding, types) must be proven. |
| `pkg/verify` property tests | Hand-written cases only | Use property tests for laws (`group_by` conservation, sort stability, eager↔lazy equivalence via `verify.compare`), hand-written for fixed examples and error paths. |
| Single root package `linq` | Workspace `linq/` + `examples/` | Only when runnable example binaries are required; otherwise root package keeps `blood pkg add github:...@v0.1.0` simple (no `--path`). |
| `Map<K, Vec<T>>` for `group_by` | Sorted `Vec<(K, Vec<T>)>` | Sorted `Vec` when keys are untrusted or deterministic sorted output is required; `std.SecureMap` when a map is required for untrusted keys. |
| `from(...).where(...)` method-chain DSL | `@derive`/macro-style query syntax | No macros/syntax extension exist in Blood; method-chain is the only option (PROJECT constraint). |
| `pkg/sql` for SQL | Community `spatter` builder | Prior art only; dialect-specific derive API, extra dependency; not needed for v1's dialect-generic `sql.Query`-based builder. |

## What NOT to Use

| Avoid | Why | Use Instead |
|---|---|---|
| `dyn` trait objects / `dyn Trait` | `unsupported_type` — no trait objects in 0.0.23 | Generics + trait bounds, `enum` variants, `service`/`layer` |
| Storing capturing closures (`T -> R` in a struct field) | Only `fn(..)` pointers (no captures, `needs`, `fails`) can be stored; a capture in a stored closure is `unsupported:closure` / `second_class_closure` | Eager methods with inline closures; for lazy adapters, `fn(T) -> U` pointers or terminal calls with inline closure |
| Generators / `yield` | Language has no generators | `struct` state + `impl std.Iter<T>::next`, `loop` + `continue(..)` state machines |
| Macros / syntax extension (`from x where ...` comprehension syntax) | No user macros; only `@derive`/attributes/interpolators provided by the compiler/packages | Method-chain DSL (`from(...).where(...).select(...)`) |
| `Map.iter()`, `Vec.iter()`, `Vec.first()`, `Vec.last()`, `Vec.for_each_mut`, `for x in map` | Not in std (`traps.md`); `Map` is not `std.Iter` | `for x in v`, `v.get_view(0)`, `m.for_each`/`for_each_mut`/`keys_view`/`values_view`/`entries`/`into_entries` |
| `v.get(i)`, `m.get(k)`, `Vec.slice`, `Vec.find`, `Map.keys/values/entries` in hot paths | They clone (or fail `NotFound`); hidden clones break allocation budgets | `get_view`/`get_cloned`/`lookup`/`get_view_str`, `view_of`, `for_each`, `v[i]` only when index is known in bounds |
| `v[i]` on user/untrusted indices | Traps `bounds_check` | `v.get(i)?` / `v.get_view(i)` and handle `None`/`NotFound` |
| `std.Map`/`Set`/`OrderedMap` for untrusted keys | Unseeded hash tables — HashDoS via crafted keys (docs warn) | `std.SecureMap` (SipHash; `new` needs `std.sys.Random`, or `with_key`), or sort-based grouping |
| `std.OrderedMap` by default | Keeps order on remove; slower/less common | `std.Map`; use `OrderedMap` only when order must survive `.remove` |
| `sql.frag`/`sql.unsafe_raw` with dynamic or user input | Puts unvalidated text into SQL → injection | Bound params (`sql"..."`, `sql.bind`, `sql.list`, `sql.opt`), validated `sql.ident`/`sql.Col` |
| Hand-rolled SQL string building / re-implementing placeholder rewriting | Loses dialect quoting, `?`→`$1` rebasing, deferred-error model and prepared caching; risks misquoting | Build `sql.Query` / `sql.Update` via `pkg/sql` helpers and let `build(dialect)` render |
| `sql.pg`, `pkg/pg`, `pkg/tls` as deps or test_deps | Pulls `.Net/.Fs/.Random` caps and **unaudited crypto/TLS** (not for production) | Consumer provides `sql.pg`; test PostgreSQL SQL with `build(.Postgres)` + `sql.Recorder(.Postgres)` |
| `sql.sqlite` as a runtime dep | Ties the library to one adapter; `linq` only needs `sql.Db`/`sql.Query` | Keep `sql` as the only `deps` entry; `sql.sqlite` as `test_deps` only |
| `ffi`, C sources, `std.Unsafe`, `@repr(C)` | Not needed; triggers `ffi`/`allow_ffi` and unsafe surface | Pure Blood std + `pkg/sql` |
| `caps: []` in `package.blood` | Verified error: `sql`'s `.Clock` edge and `sql.sqlite` test grant exceed the ceiling | Omit `caps` (or include `.Clock`, `.Fs`, `.Stdio`) |
| `main()`/`entry` in the library package | Forces grants on every consumer; `entry` also restricts other mains from `std.Unsafe` | Examples as tests/docs, or a separate workspace member `examples` |
| `std.crypto`/`std.hash`/`pkg/jwt`/etc. | Unaudited / out of scope for a query library | Nothing (not needed) |
| Out-of-scope data packages (`arrow`, `parquet`, `kv`, `regex`, `csv`, …) | v1 scope is in-memory + `pkg/sql`; extra packages add caps/deps | std + `pkg/sql` only |
| Community compilers (BloodC, Transfusion) / alternate toolchains | Don't track 0.0.23 stdlib/packages | Official `blood` 0.0.23, pinned via `toolchain` |
| Legacy/removed syntax: `let mut`, `recur(..)`, `region { }`, `/* */`, trailing `;`, `as` casts, `u64::MAX`, pipe closures `|x| ...`, bare `Some(x)` when type unknown, `.len` without `()`, `String`/`Substring`, over-suffixed literals like `10u8` when context fixes type | Refused (`old_syntax`/`syntax_error`/`untyped_literal`) or non-idiomatic on 0.0.23 | `let`, `loop`/`continue(..)`, `provide { std.mem.Arena }`, `//`/`///` (no `;`), `x.to_u8()`, `std.u64.MAX`, braces `{ x => .. }`, `.Some(x)`, `s.len()`, `str`, `.to_u64()` only when ambiguous |
| `@overflow(wrap)` on normal arithmetic | Disables overflow traps for `+ - *`; only intended for wrapping checksums | Default checked arithmetic; `wrapping_add`/`@overflow(wrap)` only in checksum/bench harness |
| `@budget` on hot leaf functions | Budgets prevent inlining and trap on break (docs: put on private wrapper) | Put `@budget(...)` on a private test wrapper |
| `blood build` as library gate | A library package has no binary to build; `build` is for programs | `blood check` + `blood test` + `blood lint` (+ `blood bench`) |
| `blood test` with filters that may match zero tests in CI | Exits `2` on zero matches | Unfiltered `blood test` in CI, or check match count |
| `npx`/npm/pip/cargo/rustc or external build systems as the primary stack | Not part of Blood's toolchain; adds drift and CI cost | `blood` CLI + GitHub Actions workflow from HOL |

## Stack Patterns by Variant

**If the operator is a lazy adapter over `std.Iter<T>`:**
- Prefer a generic struct `<I, ...>` implementing `std.Iter<T>` that stores `fn(..)` pointers + plain state; call through a local binding (`let f = s.f; f(x)`).
- Because callbacks must be capture-free, also provide eager equivalents on `Vec<T>`/`[T]`/etc. for capturing callbacks; document the boundary in `docs/operators.md`.
- Because `std.Iter<T>` has only `next`, no `size_hint`/fused optimization exists — `collect` grows a `Vec` (use `Vec.with_capacity` only if you track hints yourself).

**If the operator is an eager operator over in-memory collections:**
- Compose existing `std.Vec`/`std.slice`/`std.Map`/`std.Set` methods rather than reimplementing loops; add only what std lacks (`sum`, `average`, `group_by`, `distinct`, `min_by`/`max_by`, `join`, `zip`, `take`/`skip` on slices, predicate `index_of`).
- Accept inline closures `T -> R` so callers can capture locals; take `move T` when storing items; return owned `Vec`/`Map`/`Option` (never views into temporaries).
- Keep `T: Clone` bounds only where you must keep an item after testing it; avoid requiring `Clone` for simple predicates (`T -> bool` borrow).

**If the operator is the method-chain DSL (`from(...).where(...).select(...)`):**
- Implement as a plain generic value, e.g. `Query<T, S>` wrapping a source and staged operations; method names `from`, `where`, `select`, `order_by`, `group_by`, `join`, `take`, `skip`, `zip`, `aggregate`, `sum`, `count`, `distinct`, `first`, `any`, `all` are all legal method names on 0.0.23 (verified).
- Terminal methods should evaluate eagerly over the staged plan (since callbacks can capture and stored callbacks can't); returning `Vec`/`Option`/scalar. Defer to `std.Iter` only where callbacks are `fn` pointers.

**If the operator targets SQL:**
- Compose `sql.Query` values (`sql.eq`, `sql.and_all`, `sql.order_by`, `sql.opt`, …) parameterized by `sql.Col<T>` (`T.c().field`) and `T: sql.Table`; expose `.build(dialect)`/`.to_query()` returning `sql.Query`, plus runners that require `sql.Db` (`needs { sql.Db } fails { sql.Error }`).
- Keep `linq` dialect-generic; never branch on a specific database except through `sql.Dialect.caps()`.
- For optional filters/`Option` values use `sql.opt`/`sql.in_list` (which safely handle empties) rather than string concatenation.
- For updates use `sql.Update` + `sql.FieldPatch`/`@derive(sql.Patch)`; respect the no-`WHERE` guard.

**If tests need SQL execution:**
- `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }` for SQLite semantics; `provide { sql.Recorder(.Postgres) }` (with `sql.RecorderCtrl`) to inspect generated PostgreSQL SQL; use `sql.Query.build(.Postgres)` for pure golden-SQL tests.
- CI installs only 0.0.23 + `blood pkg fetch`; no PostgreSQL service needed.

**If benchmarks measure eager/lazy chains:**
- Put `bench_*` functions in the package (they are discovered by `blood bench`), build inputs outside `b.step()`, return a `u64` checksum/black-boxed value; use `--json` `allocs_per_iter`/`buffer_copies_per_iter` to track allocation goals; gate regressions with `--save`/`--compare`.
- Use `@budget(max_heap_allocs: 0)` wrappers in `*_tests.blood` to assert the allocation-free claim directly.

## Version Compatibility

| Package A | Compatible With | Notes |
|---|---|---|
| `linq` 0.1.0 | Blood 0.0.23 (`toolchain: "0.0.23"`) | Pre-1.0: pin toolchain; re-verify `std.sig`/`pkg.sig` and `blood guide` on each compiler bump; no back-compat guarantee. |
| `pkg/sql` 0.1.0 | Blood 0.0.23 | `source: .Blood` resolves at compiler release tag `v0.0.23`; `package.lock` pins; `Dep caps: [.Clock]`. |
| `pkg/sql.sqlite` 0.1.0 | `pkg/bsqlite` 0.1.0 | Test-only; `Dep caps [.Clock, .Fs, .Stdio]` + `Grant { via: ["sql.sqlite", "bsqlite"], caps: [.Clock, .Fs, .Stdio] }`. |
| `pkg/sql.pg` 0.1.0 (consumer) | `pkg/pg`, `pkg/tls`, `pkg/pool` | Not a `linq` dep; `caps [.Clock, .Fs, .Net, .Random]` + grants for `pg`, `tls`, `tls.io`; crypto/TLS unaudited — not production. |
| `pkg/verify` 0.1.0 | Blood 0.0.23 tests | `test_deps` only; no caps; provides `verify.property`/`verify.compare` + `std.Tape`. |
| `blood-lint.json` `{"lexicon": true, "allow": []}` | Blood 0.0.23 `blood lint` | Verified exit 0 with advice `unmarked_copy`; fix via `@derive(Copy)`/`linear struct`/`"affine"` list. |
| Clang 16+ | Native build/test | macOS 15+ arm64; Linux x86-64-v3 (glibc 2.27+); Linux arm64 needs Armv8.2 dotprod or `BLOOD_CPU=generic`; Windows 10/11 x86-64-v3 experimental (MSVC build tools + Windows SDK + lld-link). |
| `pkg/sql` dev-branch docs (`README.md`, `AGENTS.md`) | `pkg/sql` 0.1.0 in 0.0.23 | Fetched from `dev`; every signature cited was cross-checked in local 0.0.23 `pkg.sig`; behavioral prose marked MEDIUM. Re-read local `blood show --docs` when implementing. |
| Context7 `/anomalyco/blood` | Lists `v0.0.19` only | Stale relative to installed 0.0.23; use only as secondary confirmation. |

## Verification Probes (Blood 0.0.23, throwaway `/tmp/opencode/linq-probe`)

All compiled/ran with the installed `blood 0.0.23 (#304e45c1, store vintage #ce5d0f30)`:

| Probe | Result |
|---|---|
| `blood new linq-probe --lib` | Created `package.blood`, `lib.blood`, `AGENTS.md`, `.gitattributes`, `.gitignore`; `blood check`/`test` pass |
| `blood pkg add sql --caps Clock` + `blood pkg add verify --test` + `blood pkg add sql.sqlite --test --caps Clock,Fs,Stdio` + `lock` | Manifest lines as shown above; `capability Clock exceeds package's own caps ceiling` confirmed `caps: []` is wrong |
| Generic `WhereIter<I, T> { inner: I, pred: fn(T) -> bool }` implementing `std.Iter<T>` with `T: std.Clone`; `FnMap<I, U>`; `TakeIter<I>`; `for x in it` | `blood check` ok; tests pass; stored fn called via local binding; closure literal `{ x => x > 1 }` coerced to `fn(u64) -> bool` |
| Method names `from`, `where`, `select`, `order_by`, `group_by`, `join`, `take`, `skip`, `zip`, `distinct`, `first`, `any`, `all`, `aggregate`, `sum`, `count` in a chain | `blood check` ok; test passes |
| `sub/nsprobe.blood` with `namespace linq_probe.sub` (no child manifest) | `blood check`/`blood test` pass |
| `test "sqlite memory works"` with `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }`, `sql"..."` queries, `@derive(sql.Row)` | Test passes |
| `verify.property(seed: 7, trials: 64) { mut t => ... }` using `t.vec(16u64) { mut t => t.uint_span(0, 100) }`, `pkg/verify` as test dep | Test passes |
| `@budget(max_heap_allocs: 0)` on private slice-loop wrapper called from test | Test passes |
| Eager snippet (`sort_by`, `filter`, `fold`, `any`, `all`, `count`, `find_index`) | Test passes (index assertion corrected after sorting) |
| `pub fn bench_probe(mut b: std.perf.Bencher) -> u64` + `blood bench -k probe --json --save ... --compare ...` | Discovered and run in release `-O3`; JSON reports `allocs_per_iter`, `heap_bytes_per_iter`, `buffer_copies_per_iter`; `--save`/`--compare` work |
| `blood toolchain use 0.0.23` | Wrote `toolchain: "0.0.23"` into `package.blood` |
| `blood-lint.json` `{"lexicon": true, "allow": []}` + `blood lint` | Exit 0; only `unmarked_copy` advice on adapter structs; no lexicon complaints for method names |
| `std.test.assert_eq("sum", got, want)` inside a test | Test passes (literals typed first) |

## Gaps / Open Questions for Downstream Research

- **Lazy callback policy:** `std.Iter` adapters can only store `fn(..)` pointers; whether `linq` exposes lazy `select`/`where` accepting only capture-free callbacks (and duplicate eager equivalents for captures) is an API-design decision for the architecture phase (stack allows both; verified).
- **HOL/awesome-blood specifics:** `blood-resource.json` validation and starting checksum/scan expectations were not tested; follow the HOL guide when publishing. The actual `awesome-blood` PR is handled by maintainers.
- **No live PostgreSQL execution tested:** `sql.pg` was deliberately not added; PostgreSQL rendering can be unit-tested via `build(.Postgres)`/`sql.Recorder(.Postgres)` only. If e2e PG tests are wanted, that requires an external PG server and consumer-side grants.
- **Performance of deeply nested generic adapters** (monomorphization/inlining) not benchmarked yet; plan a dedicated bench phase once the adapter design is implemented.
- **Exact `blood lint` lexicon rules for `linq` names** (e.g. `where`/`from` methods, `as_*`/`to_*` naming) should be checked by running `blood lint` with `{"lexicon": true}` early in Phase 1.
- **`pkg/sql` docs drift:** detailed `pkg/sql` behavior came from `dev`-branch README/AGENTS; verify against `blood show --docs` on the 0.0.23 toolchain before implementing the SQL layer.

## Sources

- **Blood 0.0.23 local toolchain (HIGH, authoritative):**
  - `blood --version` → `blood 0.0.23 (#304e45c1, store vintage #ce5d0f30)`
  - `blood guide` topics: `language`, `ownership`, `effects`, `packages`, `testing`, `perf`, `style`, `naming`, `traps`, `std`, `list`
  - `/home/dzmitry/.blood/toolchains/v0.0.23/share/skill/SKILL.md`, `std.sig` (7,053 lines), `pkg.sig` (20,183 lines), `references/{language,errors,traps}.md`
  - `blood map --sig 'std.Iter*'`, `blood show --docs std.Iter`, `blood show --docs std.Range`, `blood show --docs std.iter.filter_map_fold`
- **Throwaway probes in `/tmp/opencode/linq-probe` (HIGH, executed on 0.0.23):** see table above (`iterprobe.blood`, `whereprobe.blood`, `nameprobe.blood`, `sqlprobe.blood`, `budgetprobe.blood`, `eagerprobe.blood`, `sub/nsprobe.blood`, `lib.blood` bench).
- **Context7 `/anomalyco/blood` (MEDIUM; indexed snapshots show `v0.0.19`, not 0.0.23):** `std.Iter<T>` semantics, `package.blood` fields, `sql.Row/FromVal/Param/Column` trait shapes — corroborates 0.0.23 local docs; not relied on for version-specific details.
- **HOL Blood guides (HIGH for process; dated 2026-12-25, "Checked with Blood 0.0.23"):**
  - Publish a package: https://hol.org/blood-lang/guides/publish-a-package
  - List a project (awesome-blood + `blood-resource.json`): https://hol.org/blood-lang/guides/list-a-project
  - Test in GitHub Actions: https://hol.org/blood-lang/guides/test-in-github-actions
  - HOL Blood registry: https://hol.org/blood-lang
- **anomalyco/blood `dev` branch docs (MEDIUM; cross-checked against local 0.0.23 `pkg.sig`):**
  - `pkg/sql/README.md`, `pkg/sql/AGENTS.md`, `pkg/sql/package.blood`, `pkg/sql/sqlite/package.blood`, `pkg/sql/pg/package.blood`
  - https://raw.githubusercontent.com/anomalyco/blood/dev/pkg/sql/README.md
- **awesome-blood (MEDIUM):** `/home/dzmitry/Coding/awesome-blood/README.md` (lists `linq-blood-lang (WIP)`; contributing section; links to `hashgraph-online/awesome-blood`).
- **Prior art (LOW/MEDIUM):** `rvcas/spatter` — Drizzle-like typed SQL query builder over Blood `sql` (https://github.com/rvcas/spatter, MIT).
- **Website:** https://blood-lang.org/llms.txt (notes checked examples on 0.0.19; install pointer).

---

*Stack research for: LINQ-style query library in Blood (package `linq`, Blood 0.0.23)*
*Researched: 2026-12-26*
