# Milestones

## v0.1.0 — Initial Release (Shipped: 2026-12-27)

**Phases completed:** 7 phases, 38 plans, 86 tasks
**Closeout:** verified_closeout — all 7 phases verified `passed`, requirements 75/75, cross-phase integration audit clean
**Known deferred items:** 3 — `VALIDATION.md` missing for phases 02–07 (W009 known tech debt); awesome-blood upstream fork/PR manual follow-up (validated read-only diff prepared); historical 0.0.23 comments in `src/lazy_sources*.blood` and workspace-wide `test_only` lock shift from the examples member (consumer resolution unaffected)

**Key accomplishments:**
- linq 0.0.24 package manifest/lock/lint plus opaque `Seq<T>` eager core and all eight native source constructors
- Frozen `linq` semantic contract, canonical naming vocabulary with C# System.Linq mapping frame, README skeleton with consumer `Dep`/caveat, and MIT LICENSE
- Consuming `Seq<T>` pipeline operators (`filter_map`, `index`, `take`, `skip`) and short-circuiting predicate/count terminals (`any`, `any_where`, `all_where`, `count`, `count_where`) with edge and call-counter tests
- `Seq` materializers (`to_map` failing `DuplicateKey` before the value selector, `to_set`, `to_lookup` append, `each`) plus phase-closing edge coverage and a green dev/release check-test-lint-lock gate
- Eager access terminals `element_at`/`element_at_opt`, `single`/`single_opt`, `contains` and `sequence_equal` with `linq.Error.MultipleMatches`, docs sync and clean check/test/lint gates
- `linq.Num` over ten primitive types with checked `sum`/`average`, `range`/`repeat`/`empty` generators and the combining/partitioning operators (`select_many`, `reverse`, `take_while`, `skip_while`, `chunk`, `zip`, `default_if_empty`, `concat`, `append`, `prepend`) with edge tests and clean check/test/lint gates
- `select`/`where`/`aggregate`/`each` accept fallible callbacks in place (implicit `fails E`, propagate via `?`), plus `collect_result`, non-consuming `[T]` free helpers and scalar-only `CountExt<T>`
- `Ordered<T>` stable ordering builder (`order_by`/`order_by_descending`/`then_by`/`then_by_descending`) with 61 delegated `Seq` pipeline operators and terminals, preserving failure rows via `?`
- Complete Phase 2 semantic contract and eager operator vocabulary/C# mapping documented in `docs/contract.md`, `docs/operators.md` and `README.md`, with the full Phase 2 gate green in dev and release (66 tests, 0 lint findings, 9 verified dependencies)
- Lazy<I, T> newtype with linq.iter.from, streaming where/select/filter_map/select_many/take/skip/take_while/skip_while/chain/zip/index/fuse adapters, to_vec and @budget(max_heap_allocs: 0) zero-allocation proofs
- Policy traits `linq.Pred<T>`/`MapFn<T, U>`/`FilterMapper<T, U>`, `_with` streaming adapters (`where_with`/`select_with`/`filter_map_with`/`take_while_with`/`skip_while_with`), copy/non-Copy policy tests, consumer-namespace qualified usage and zero-allocation policy budget wrapper
- Owning `VecIter<T>`/`OptionIter<T>` easing converters (`from_vec`, `from_slice`, `from_map`, `from_set`, `from_option`, `from_str`, `from_chars`, `from_char_indices`) with documented `Storable`/`Clone` ownership, UTF-8 scalar copies and source coverage
- Deferred chunk/distinct/reverse adapters plus call-time buffered order_by/group_by/distinct_by (+ `_with` policy forms) returning VecIter cursors, with explicit timing/allocation docs and measured heap_allocs buffering cost
- Form L lazy `std.Iter` contract and vocabulary docs, README Phase 3 quick-start with policy example, and full Phase 3 gate green in dev and release (100 tests, 0 lint findings, 9 verified dependencies)
- Form Q documentation sync — contract semantics (immediate evaluation, no deferred in-memory plan, no duplicated operator implementations), operators vocabulary/C# query-syntax mapping/omissions, README Phase 4 quick-start — with the full Phase 4 gate green (115 tests dev+release, 0 lint findings, 9 verified deps)
- `namespace linq.sql` typed `@derive(sql.Table)` model, `SelectQ<T>` deferred builder with read-borrow `.Sqlite`/`.Postgres` golden rendering, and full predicate layer with Option/3VL safety and bound-parameter injection resistance
- Scalar expressions, typed aggregates and simple/searched CASE builders rendering parenthesized, bound-parameter SQL for SQLite and PostgreSQL
- Typed `linq.sql` SELECT builder gains alias/identifier-validated `from_as`/`select_as`/`select_query` projections, `distinct`, error-preserving `where_if`, explicit NULLS ordering, bound `limit`/`offset`/`first` with dialect offset-only forms, portable `count()`, `to_query_for`/`with_prepare` and a build-time bind-limit gate
- Типизированные `join`/`left_join` и `group_by`/`having` с агрегатными проекциями, параметризованным SQL и golden-проверкой для SQLite и PostgreSQL
- Расширенный SQL v1 на `SelectQ<T>`: CTE (`WITH`), derived sources (`from_query`/`from_subquery`), `EXISTS`/`IN (SELECT)`, шесть set-операций с compound-рендерингом, SQLite ALL gate и deferred-ошибки мутаторов/лимитов через `to_query_for(dialect)`
- Form S closed end-to-end without a server: SQLite Memory smoke execution, `sql.Recorder(.Postgres)` parity with `build(.Postgres)`, `sql.pg` test-only compile check, external `namespace consumer` tests, complete Form S guide/contract/operators docs, README Phase 5 update and a green full Phase 5 gate (159 tests dev+release, 0 lint findings, 9 verified deps)
- Typed `linq.sql.insert<T>()` / `InsertQ<T>` builder over `pkg/sql` rendering golden `.Sqlite`/`.Postgres` single-row/default/multi-row/returning INSERT SQL with bound `sql.Val` params, deferred `Usage` edges, dialect bind-limit gate and SQLite Memory returning execution
- Typed upsert `on_conflict`/`do_nothing`/`do_update` on `InsertQ` with `has_on_conflict` gate plus a full typed `DeleteQ<T>` builder with mandatory WHERE guard, Option-aware predicates, returning and bind-limit gates, golden SQL on both dialects and SQLite Memory roundtrips
- Typed `linq.sql.update<T>()` / `UpdateQ<T>` delegating wrapper over `pkg/sql` `sql.Update`: set/null/default/if_some, `sql.Patch`/`FieldPatch` interop with `sql.patch_one` parity, mandatory WHERE guard, returning, a neutral `to_query`/`to_query_for` re-encoding bridge with bind-limit gate, golden `.Sqlite`/`.Postgres` SQL and SQLite Memory execution
- SQLite Memory write/transaction/migration lifecycle tests, exhaustive `sql.Recorder`/`RecorderCtrl` + DialectCaps + test-only `sql.pg` tests, and a `namespace consumer_all` test compiling and executing all four API forms from one package
- Complete Phase 6 lifecycle documented across the Form S builder guide, semantic contract, operator vocabulary and README, with the full 196-test gate and a fresh Git consumer smoke green
- Deterministic doc-audit gate (gates A–F + CLI modes), trait-method docs, Form S type names and complete root `linq` `///` docs (C# analogues + `Example:` calls on all 147 pub fn), with baseline/remaining audit counts recorded
- 340 comment-only `///` doc lines across 13 src files clear every doc-audit gap (51 C#, 20 laziness, 10 failure notes, 261 `Example:` calls); full `scripts/doc_audit.py` and `--mapping-only` exit 0, `docs/operators.md` mapping/omissions/cross-links verified, and all Blood gates stay green (220 tests dev+release, lint 0, 9 verified deps)
- Root `workspace.blood` with an `examples` member hosting four runnable E/L/Q/S examples (`eager sum: 6`, `lazy total: 60`, `query evens: 2`, `sql rows: 1`), three example assertion tests in the workspace test suite, and a disclosed 2-line `test_only` lock diff
- Five fixed-input eager↔lazy↔DSL parity/edge tests and six seeded `verify.property` law tests (11 new tests) proving Form E/L/Q agreement and algebraic laws with zero production changes
- Published v0.1.0 from validated README/manifest with a corrected annotated tag on `dda946d`: relocated private benchmarks to the `examples` member so fresh-consumer `blood check` passes, verified `pkg: 2 verified dependencies` + `ok: check` + passing smoke test, validated read-only awesome-blood diff, and left post-verification milestone closure runbook ready

---
