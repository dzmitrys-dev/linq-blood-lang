
> **Toolchain update (2026-12-26):** Project migrated from Blood 0.0.23 to **Blood 0.0.24** (`package.blood` toolchain 0.0.24, `package.lock` deps bumped to v0.0.24 tag, `blood rewrite --to 0.0.24 --from 0.0.23` applied). The Phase 5 probe was re-run on 0.0.24 (`blood pkg update` + rewrite + `blood check`/`blood test`): 161/161 tests pass, `pkg/sql` 0.1.0 API signatures are unchanged. Note new 0.0.24 lint rule `needless_clone` may flag literal `.clone()` in tests.

# Phase 5: Typed SQL Builder Core - Research

**Researched:** 2026-12-26
**Domain:** Blood 0.0.23 first-party package `linq` — Form S build path: typed SQL expressions/predicates, SELECT/joins/grouping, extended SQL (CTEs, subqueries, set ops, scalar expressions), dialect-aware rendering over `pkg/sql` 0.1.0 (`sql.Query`/`QueryBuilder`/`Col<T>`/`Table`), без БД
**Confidence:** HIGH — полный прототип построен и прогнан на установленном Blood 0.0.23 в `/tmp/opencode/linq5probe` (копия `package.blood`, `package.lock`, `blood-lint.json`, baseline `src/` + 2 prototype-файла `src/sql_core_probe.blood`, `src/sql_select_probe.blood` + 5 test-файлов): `blood check` → `ok: check`; **161/161** тестов в dev (`blood test`) и **161/161** в `--release` (119 baseline + 42 новых); production-lint по `linq.sql.*` → **0 findings** (только advice `unmarked_copy` на тестовых row-фикстурах); `blood pkg lock --offline` → `pkg: 9 verified dependencies`. Отрицательные компиляционные кейсы проверены в `/tmp/opencode/linq5neg` (`blood check` → `type_argument` / `trait_impl` rejection). Каждая сигнатура/пример ниже — из реально скомпилированного и прошедшего тесты кода, если не указано иное. Внешние `pkg/sql` факты перепроверены по локальному 0.0.23 `pkg.sig` и исходникам `pkg/sql` из `~/.cache/blood/v1/pkgs/` (lock hash `4629c754…`, `refs/tags/v0.0.23`), **не** по старым research-заметкам.

> Сокращения путей (используются в тегах провенанса ниже):
> - `$SQLSRC` = `~/.cache/blood/v1/pkgs/4629c754a6534ac50d9d9d8a9594e36ab065b7bf7fc43f170ddf542333f7a7a1` (pkg/sql 0.1.0, v0.0.23)
> - `$PGSRC` = `~/.cache/blood/v1/pkgs/9c3396d6ae5032aa44dfe56be954b821ab473029bc9c308bf1d0df88603edfe1` (pkg/sql.pg 0.1.0)
> - `$SQLITESRC` = `~/.cache/blood/v1/pkgs/d847546362231a253a3e6ef11ee8c8d556d2ee35797b451dc00de36ea1424ee5` (pkg/sql.sqlite 0.1.0)
> - `$PROBE` = `/tmp/opencode/linq5probe`, `$NEG` = `/tmp/opencode/linq5neg`

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
[VERIFIED: .planning/phases/05-typed-sql-builder-core/05-CONTEXT.md:16-27 — скопировано дословно]

- **D-01:** Module `namespace linq.sql` (new `src/sql*.blood` files); reuse `@derive(sql.Table)`/`sql.Col<T>`/`sql.Table`/`sql.Row`/`sql.Column` — no second schema/migration system and no new derive. Table/column handles come from `T.c()`/`T.cols_as(alias)`/`T.table()`; aliases and any dynamic identifiers validated through pkg/sql (`sql.ident`/`validate_ident` rules, 128-byte lowercase ASCII grammar). `— Reversibility: costly — public SQL model entry.`
- **D-02:** Builder type `SelectQ<T>` (name final per research) holds `Vec<sql.Query>` fragments + `from`/clauses + deferred `err: Option<sql.Error>`; `to_query() -> sql.Query`, `build(dialect: sql.Dialect) -> (str, Vec<sql.Val>) fails sql.Error`, `to_sql(dialect) -> str fails sql.Error` (or preview string) render via `sql.QueryBuilder`/`sql.Query.build(dialect)` only — never hand-built SQL strings. `— Reversibility: costly — builder API/build contract.`
- **D-03:** Typed predicate helpers in `linq.sql` over `sql.Col<T>` with operand type tied to `T`: `eq`, `ne`, `lt`, `le`, `gt`, `ge`, `like`, `not_like`, `in_list`, `not_in_list`, `is_null`, `is_not_null`, `between`, `and`, `or`, `not`, column-to-column comparisons, plus `opt(opt, f)`/`where_if` optional filters. All values bound as `sql.Val` parameters; `eq(col, None)` must never render `= NULL` — Option helpers map `None` to `IS NULL`/`IS NOT NULL` or reject explicitly (3VL documented); `in_list` empty → `1 = 0`, `not_in_list` empty → `1 = 1` per pkg/sql; LIKE wildcard/escaping caveat documented. `— Reversibility: costly — predicate surface/safety invariant.`
- **D-04:** SELECT builder: typed projections with aliases, `from`, `distinct`, `where`, `order_by` (asc/desc + explicit nulls placement via `sql.order(col, dir, nulls)` / DialectCaps), `limit`/`offset` (SQLite requires `LIMIT -1 OFFSET n` when offset without limit), `first()` (auto `LIMIT 1`), `count()` helper. Output row decoding/projections compatible with `sql.Row` (execution in Phase 6); pure build remains DB-free. `— Reversibility: costly — SELECT API.`
- **D-05:** Joins: inner and left joins with typed `on` predicate and table aliases (`join`/`inner_join`, `left_join`); right/full joins out of v1 (Phase SQLX-01/dialect limits); each alias validated by pkg/sql; join clauses compose in order. `— Reversibility: costly — join API.`
- **D-06:** Grouping/aggregates: `group_by(cols)` + `having(pred)` + typed aggregate expressions `count`/`sum`/`avg`/`min`/`max` over columns/expressions (typed by column/expression), usable in projections/order with aliases; grouped column validation documented; SQL NULL/empty semantics documented (e.g. `count(*)` vs `count(col)`). `— Reversibility: costly — aggregate API.`
- **D-07:** Extended SQL v1 (SQL-13): subqueries (`EXISTS`, `IN (SELECT)`), CTEs (`WITH`, single/multiple), set operations (`UNION`/`INTERSECT`/`EXCEPT`, ALL variants if supported/gated), and scalar expressions (arithmetic `+ - * /`, `lower`/`upper`, `coalesce`, `CASE` simple/searched with bound params). Built only via `sql.Query` composition/`QueryBuilder` public API; no raw string concatenation; capability gates via `sql.Dialect.caps(...)` where pkg/sql requires. `— Reversibility: costly — v1 extended SQL surface.`
- **D-08:** Rendering & safety: placeholders `?` vs `$1` from `sql.Query.build(dialect)`; identifier quoting/validation via pkg/sql; every value bound as parameter (invariant: no literal values leak into SQL text); IN-list bind-limit handling/chunking per `DialectCaps.max_bind_params` (SQLite 32,766 / PG 65,535) or explicit documented behavior; deferred `sql.Error` surfaces at `build`/`to_sql`; identifiers only from typed `Col`/`Table` or `sql.ident` validated input. `— Reversibility: costly — safety invariant.`
- **D-09:** Tests: golden SQL for both `.Sqlite` and `.Postgres` (exact SQL text + bound `Vec<sql.Val>`) through the pure build path with no database; `sql.Recorder(dialect)` assertions where useful; dialect capability behavior tests (nulls ordering, LIKE case, placeholder style, `LIMIT -1 OFFSET n`, bind limits); edge tests for empty IN/NOT IN, Option equality/NULL 3VL, quote/identifier validation, empty predicate list semantics (no silent predicate loss — explicit opt/document), CTEs/subqueries/set ops/scalar expressions, joins/grouping/aggregates; keep all existing 119 tests green; no SQLite/PG server needed. `— Reversibility: reversible — tests.`
- **D-10:** Docs & gates: create/extend SQL builder docs (README Form S build example + `docs/sql-builder.md` or equivalent, docs/operators.md C#/SQL mapping notes as appropriate), document safety/bind/3VL/dialect differences and boundaries with `sql.migrate`/`@derive(sql.Table)`; `blood check`, `blood test` dev/release, `blood lint`, `blood pkg lock --offline` stay green; no new deps (runtime `pkg/sql` only; test deps unchanged). `— Reversibility: reversible — docs.`

### Carried-forward locked decisions
[VERIFIED: .planning/phases/05-typed-sql-builder-core/05-CONTEXT.md:29-30 — скопировано дословно]

- Phase 1–4 naming/contract/ownership remain; SQL is an independent layer sharing only naming/docs; tests use `sql.Recorder`/`build(dialect)` with no server; `sql.pg` stays test-only (manifest already has it); no raw `sql.frag`/`unsafe_raw` with dynamic input; no `main()`/`caps: []`; no `ffi`/std.Unsafe; no `dbg`.

### the agent's Discretion
[VERIFIED: .planning/phases/05-typed-sql-builder-core/05-CONTEXT.md:54-58]

05-CONTEXT.md не содержит отдельного раздела `## the agent's Discretion` (auto mode, single-pass). В `<specifics>` зафиксировано (дословно): «Auto mode selected recommended defaults; exact local 0.0.23 `pkg/sql` signatures, `DialectCaps` fields, QueryBuilder capabilities for CTE/subquery/set-op/scalar expressions, identifier/alias validation, `in_list`/`between`/`order` semantics, and sql.pg grant/caps ceiling verification are probe-verified in `05-RESEARCH.md` and fixed by planner.» Имена вспомогательных типов/функций, не названных дословно в D-01..D-10 (например `Expr<T>`, `Operand<T>`, `ColumnRef<T>`, `Cte`, `SetOp`, `SimpleCase*`/`SearchedCase`), внутренняя раскладка файлов, тестовая организация и формулировки docs — discretion планировщика в рамках locked decisions и этого research.

### Deferred Ideas (OUT OF SCOPE)
[VERIFIED: .planning/phases/05-typed-sql-builder-core/05-CONTEXT.md:60-64 — скопировано дословно]

- INSERT/UPDATE/DELETE/upsert/returning, execution, transactions (Phase 6); SQLX-01 (`distinct_on`, `ilike`, `for_update`, JSON, right/full joins), SQLX-02 (typed projection structs, compile-time dialect markers, Batch/Template) — v2; MySQL/DuckDB — out of v1. None added to Phase 5.
</user_constraints>

## Project Constraints (from AGENTS.md)

- **Технологический стек:** Blood **0.0.23** (`blood 0.0.23 (#304e45c1, store vintage #ce5d0f30)`, проверено `blood --version` в этой сессии); запрещены форк/патч компилятора и `npx`/npm/pip/cargo как build-chain. [`AGENTS.md:13`; VERIFIED: `blood --version`]
- **Package identity/manifest:** `package.blood` не меняется. Quote [`package.blood:1-22`]:
  ```
  /// Foundation package for linq.
  Package {
      name: "linq"
      version: "0.1.0"
      src: "src"
      toolchain: "0.0.23"
      caps: [.Clock, .Fs, .Stdio, .Net, .Random]
      deps: [
          Dep { name: "sql", source: .Blood, caps: [.Clock] }
      ]
      test_deps: [
          Dep { name: "verify", source: .Blood }
          Dep { name: "sql.sqlite", source: .Blood, caps: [.Clock, .Fs, .Stdio] }
          Dep { name: "sql.pg", source: .Blood, caps: [.Clock, .Fs, .Net, .Random] }
      ]
      grants: [
          Grant { via: ["sql.sqlite", "bsqlite"], caps: [.Clock, .Fs, .Stdio] }
          Grant { via: ["sql.pg", "pg"], caps: [.Clock, .Fs, .Net, .Random] }
          Grant { via: ["sql.pg", "tls"], caps: [.Fs] }
          Grant { via: ["sql.pg", "pg", "tls.io"], caps: [.Fs, .Net] }
      ]
  }
  ```
  [VERIFIED: package.blood:1-22]. **Уточнение к STATE blocker:** `sql.pg` уже в `test_deps` с caps `[.Clock, .Fs, .Net, .Random]` и grants на `pg`/`tls`/`tls.io`; package `caps` ceiling `[.Clock, .Fs, .Stdio, .Net, .Random]` покрывает и sqlite, и pg. `blood check` → `ok: check`, `blood pkg lock --offline` → `pkg: 9 verified dependencies`; probe-тест `sql.pg.DEFAULT_MAX_SIZE == 10u64` компилируется и проходит под `blood test`. В non-test `src/` упоминаний `sql.pg`/`sql.sqlite` нет (`grep` пуст). Старые фразы в `AGENTS.md`/`STACK.md` («`sql.pg` is never a dependency / consumer-supplied only») устарели относительно текущего манифеста и REQUIREMENTS PKG-01/SQL-12; в новых docs Phase 5 следует писать «test-only dependency» (runtime dep остаётся только `sql`).
- **Нет новых зависимостей:** runtime — только `pkg/sql`; `sql.pg`/`pg`/`tls`/`tls.io` — test-only с предупреждением об unaudited crypto/TLS; Phase 5 не устанавливает пакетов и не трогает `package.blood`/`package.lock`; `blood pkg lock --offline` должен остаться `pkg: 9 verified dependencies`. [`AGENTS.md:16,29-30`; VERIFIED: repo `blood pkg lock --offline` output; `$PROBE` lock output]
- **Naming:** Blood `snake_case`; один канонический System.Linq-derived оператор на операцию (без дублей); `_where` суффикс для predicate-вариантов; `_by` для key-селекторов; C#-имена — только в docs mapping. [`AGENTS.md:15`; `docs/operators.md:310-329`]
- **Pkg/sql reuse (locked D-01):** typed модель — только `@derive(sql.Table)`/`sql.Col<T>`/`sql.Table`/`sql.Row`; никакой второй schema/migration системы; boundaries с `sql.migrate` документируются. [`AGENTS.md:16`; 05-CONTEXT.md:16]
- **Lint policy:** `blood-lint.json` менять не требуется. Quote [`blood-lint.json:1-11`]: `{"lexicon": true, "allow": [], "affine": [` … `"linq.iter.ErrValuesIt"` `]}`. Probe production-файлы `namespace linq.sql` с исходным `blood-lint.json`: 0 findings/advice; `SelectQ`, `Expr`, `Cte`, `SimpleCase*`, `SearchedCase` содержат `Vec`/`sql.Query` (не copy-only) и не требуют `"affine"`-записей. Тестовые row-фикстуры с copy-only полями должны иметь `@derive(Copy)` (иначе `unmarked_copy` advice). [VERIFIED: `$PROBE` `blood lint`; `blood-lint.json:1-11`]
- **Blood 0.0.23 language limits:** no `dyn`/trait objects; no stored capturing/effectful closures; no generators/`yield`; no macros/syntax extension; **no blanket impls** (`impl<T: ToVal> Operand<T> for T` запрещён — impls пишутся для конкретных типов); no generic trait methods; no associated types; no operator overloading; no imports (qualify `std.`/`linq.`/`sql.`; prelude `Vec`/`Option`/`Result`/`Map`/`Set`/`Ordering`/`NotFound` bare); no `;`; `let` is mutable (no `let mut`); explicit generic args пишутся `f<T>(...)` (не `::<T>`); `fails { E }` (фигурные скобки); `@derive(Copy)` — only derive; `str` конкатенации `+` нет. [`AGENTS.md:33`; `$NEG` probe diagnostics]
- **Ownership conventions (probe-verified):** read-параметр нельзя move-нуть в owned result (`moved_read_param`) — либо `move` параметр, либо `.clone()`; поэтому построители (`SelectQ.*`, `and`/`or`/`not`, `case_when`, `with`) берут `move` там, где значение перемещается в контейнер, а `build`/`to_query`/`to_sql` — read-borrow, чтобы один `SelectQ` рендерился в оба диалекта без clone. [`$PROBE` compile fixes]
- **Test/doc conventions:** sibling `*_tests.blood`; `assert`/`std.test.assert_eq`; test titles уникальны; `@derive(Copy)` на copy-only row-фикстурах; `priv fn` виден в sibling-файлах того же package+namespace; `blood test` exit 2 на zero matches; `///` doc comment на каждом `pub` item; `blood test -k` фильтрует по подстроке имени теста. [`AGENTS.md:147-155`; `$PROBE`]
- **No `main()`/`dbg`/`ffi`/`std.Unsafe`; caps ceiling не `[]`.** [`AGENTS.md:206-208,331-332`]
- **SECURITY note:** `sql.pg`/`pkg/pg`/`pkg/tls` содержат EARLY PRE-ALPHA UNAUDITED криптографию/TLS; остаются test-only; Phase 5 не добавляет сетевых/крипто-путей. [`$PGSRC/package.blood:1-3`]

<phase_requirements>
## Phase Requirements

Описания соответствуют REQUIREMENTS.md (SQL-01..SQL-05, SQL-10, SQL-13; SQL-15 — interop-заметки, реализация в Phase 6) [VERIFIED: .planning/REQUIREMENTS.md:78-92]; колонка Research Support указывает probe-verified API/тесты.

| ID | Description | Research Support |
|----|-------------|------------------|
| SQL-01 | Typed-модель таблиц/колонок на `@derive(sql.Table)`/`sql.Col<T>` с алиасами и валидацией идентификаторов; без собственной schema/migration системы | `from<T: sql.Table>()`/`from_as<T>(alias)`/`from_cte<T>`/`from_query<T>`; `T.c()`, `T.table()`, `T.cols()`, `T.cols_as(alias)`, `T.pk()`; `linq.sql.col`/`col_as` строят `Expr<T>` из `sql.Col<T>` (bare `"name"` / alias `"a"."name"`); alias-validation через `push_ident`/`validate_ident` (deferred `Usage`); невалидные alias (пробел, `;`, `.`, кавычка, цифра в начале, non-ASCII, 129 байт) → build error; 128-байтный/`U_1` alias валиден; `T.cols_as`/`Col.of` static-shape, `push_ident` dynamic-shape. |
| SQL-02 | Typed-предикаты `eq`..`between`, `like`/`not_like`, `in_list`/`not_in_list`, `is_null`/`is_not_null`, `and`/`or`/`not`, column-to-column, `opt`/`where_if`; тип операнда привязан к `Col<T>`; все значения — bind-параметры | `Operand<T>`/`ColumnRef<T>` traits: `eq/ne/lt/le/gt/ge<T, C: ColumnRef<T>, X: Operand<T>>`; `Option<U>` impl: `eq(None)`→`IS NULL`, `ne(None)`→`IS NOT NULL`, ordering-компараторы с `None` → deferred `Error.Usage`; `between` NULL → Usage; `like/not_like` (`TextKind` = `str`/`Option<str>`); `in_list`/`not_in_list` делегируют pkg/sql (empty → `1 = 0`/`1 = 1`, NULL элементы → 3VL bind); `and`/`or` → `sql.and_all`/`or_all`; `not` → `NOT (...)`; column-to-column/expression-to-expression — второй операнд `sql.Col<T>`/`Expr<T>` (тот же `Operand<T>`); `opt(Option, closure)` и `where_if(cond, pred)`; negative compile-check: `eq(Col<i64>, "x")`, `eq(Col<Option<str>>, "x")`, `eq(Col<i64>, Option<i64>.None)` отклоняются компилятором; все значения — `Val`-holes; malicious value остаётся параметром (`se.contains("DROP") == false`). |
| SQL-03 | SELECT builder: typed projections/алиасы, `from`, `distinct`, `where`, `order_by` (asc/desc + nulls placement), `limit`/`offset`, `first()` (auto `LIMIT 1`), `count()` | `SelectQ<T>` move-chain: `select(col)`/`select_as(col, alias)` (первый explicit select заменяет default `T.cols()`, последующие добавляют), `select_query(raw)`; `from<T>()` default cols; `from_as<T>(alias)`; `distinct()`; `where(pred)`/`where_if(cond, pred)`; `order_by(asc/desc/order(col, sql.Dir, sql.Nulls))`; `limit(n)`/`offset(n)` (bind-параметры); `first()` → limit 1; `count()` → `SelectQ<u64>` (`COUNT(*)`, очищает distinct/order/limit/offset); `build(dialect)`/`to_sql(dialect)`/`to_query()`; offset-only: SQLite `LIMIT -1 OFFSET ?`, PG `OFFSET $1`; golden SQL для обоих диалектов. |
| SQL-04 | Joins: inner/left с typed `on`-предикатом и алиасами таблиц | `SelectQ.join(table: sql.Query, alias, on)` → `INNER JOIN <table> AS "alias" ON <on>`; `left_join` → `LEFT JOIN ...`; table handle `Other.table()` или `sql.ident("cte")`; aliases валидируются `push_ident`; порядок join-клауз сохраняется; typed `on` через `col_as(...)` + `eq`; golden SQL Sqlite/PG + `sql.sqlite.Memory` исполнение (3 строки join). |
| SQL-05 | Grouping/агрегаты: `group_by`, `having`, `count`/`sum`/`avg`/`min`/`max`-выражения, типизированные по колонке/выражению | `group_by(col)` (chain добавляет колонки), `having(pred)` (AND через `sql.and_all`); `Expr<T>` агрегаты: `count_all() -> Expr<u64>` (`COUNT(*)`), `count(expr) -> Expr<u64>`, `sum/min/max<T>(expr) -> Expr<T>`, `avg<T>(expr) -> Expr<f64>`; принимают `ColumnRef<T>` (колонка или `Expr<T>`); используются в `select`/`select_as` и `order_by(asc(expr))`; golden SQL + Memory execution (`GROUP BY`/`HAVING COUNT(*) > ?`); NULL/empty semantics и grouped-column caveats документируются. |
| SQL-10 | Render/bind: `build(dialect) -> (str, Vec<Val>)`, `to_sql(dialect)`, `?`/`$1` через `pkg/sql`, `DialectCaps`-проверки, IN-list bind-limit chunking, identifier quoting, инвариант «все значения — параметры» | `build(dialect)` → `render_full(Some(dialect)).build(dialect)`; `?`/`$1` из `sql.Query.build`; identifiers quoting из `Query.build` (двойные кавычки SQLite/PG); deferred errors (invalid ident/alias, `u64 > i64::MAX`, NULL в ordering/between, пустой source) → `sql.Error` (`Usage`) при build; bind-limit: `params.len() > dialect.caps().max_bind_params` → `Error.Usage` (probe: 32,767 значений — SQLite fail, PG ok; 32,766 — SQLite ok); `to_query_for(dialect)`/`with_prepare(mode)`; golden SQL обоих диалектов. |
| SQL-13 | Расширенный SQL v1: subqueries (`EXISTS`, `IN (SELECT)`), CTEs (`WITH`), set ops (`UNION`/`INTERSECT`/`EXCEPT`), scalar expressions (арифметика, `lower`/`upper`, `coalesce`, `CASE`) | `exists(sub: SelectQ<U>) -> sql.Query`, `in_subquery(col, sub) -> sql.Query` (коррелированные — через `col_as(..., outer_alias)`, исполнено в SQLite); `cte(name, SelectQ)` + `SelectQ.with(Cte)` (single/multiple, порядок `WITH`; исполнено в SQLite); `union`/`union_all`/`intersect`/`intersect_all`/`except`/`except_all` (compound-arm ограничения; `INTERSECT ALL`/`EXCEPT ALL` на `.Sqlite` gated `Usage`, `.Postgres` рендерится; `UNION ALL` на обоих); `Expr<T>`: `add/sub/mul/div<T>` (скобки), `lower/upper<T: TextKind>`, `coalesce<T>`, `case_of`/`case_when` (`.when`, `.else_`, `.end()` → `Expr<Option<T>>`; simple + searched; все WHEN/THEN/ELSE — bind-параметры); golden SQL + Memory execution. |
| SQL-15 (interop notes, Phase 6) | Совместимость с `pkg/sql`: `sql.Row` decode, `sql.Patch`/`FieldPatch`, `sql.Recorder`, `sql.Tx`; coexistence и границы с `sql.migrate`/`@derive(sql.Table)` | Phase 5 не пишет Row/Patch/execution, но: `SelectQ<T>` совместим с `sql.Row` (алиасы колонок; `COUNT(*)` колоночное имя различается SQLite `COUNT(*)` vs PG `count` — использовать `scalar` или alias вручную); `sql.Recorder(.Postgres)` зафиксировал `RecordedCall.Query{sql, params}`, совпадающие с `build(.Postgres)`; `@derive(sql.Table)` остаётся единственным schema-источником, `sql.migrate`/`sql.Patch` не дублируются; Phase 6 execution должна использовать `to_query_for(Db.dialect())` (а не `to_query()`), чтобы сохранить dialect-native offset и `PrepareMode`. |
</phase_requirements>

## Summary

Phase 5 — новый greenfield-модуль `namespace linq.sql`, который строит типизированные SQL-запросы поверх `pkg/sql` 0.1.0 и рендерит их в `(str, Vec<sql.Val>)` для `sql.Dialect.Sqlite`/`sql.Dialect.Postgres` **без БД**. Манифест, lock, lint-конфиг и 119 baseline-тестов не меняются. Полный прототип API (expression/predicate слой + `SelectQ<T>` + joins/CTE/set ops/subqueries + golden SQL + SQLite Memory smoke) собран и прогнан в `/tmp/opencode/linq5probe`: `blood check` ok, **161/161** тестов dev и release, production lint 0 findings, `blood pkg lock --offline` 9 deps.

Ключевые находки, определяющие форму Phase 5:

1. **`pkg/sql` 0.1.0 (локальный 0.0.23) уже даёт** `sql.Query` (dialect-neutral holes/params, deferred `err`, `static_shape`, `PrepareMode`), `sql.QueryBuilder` (`begin`/`lit`/`val`/`col`/`push_val`/`push_ident`/`push_to_val`/`push_query`/`record_error`/`finish`), `sql.Col<T>`/`sql.Table`/`@derive(sql.Table)` (выводит `T.c()`, `T.pk()`, `T.table()`, `T.cols()`, `T.cols_as(alias)`, `T.table_name()`, `T.pk_column()`, `T.column_defs()`, `T.create_table_sql(dialect)`, CRUD, `impl sql.Row`), `sql.ident`/`validate_ident`, `sql.frag`/`sql.list`/`sql.bind`, clause helpers (`eq/ne/lt/le/gt/ge/like/is_null/is_not_null/assign/in_list/not_in_list/and_all/or_all/where_all/where_any/where_clause/opt/order/asc/desc/order_by/join_queries/set_all`), `sql.Dialect`/`DialectCaps`, `sql.Error`, `sql.Recorder(dialect)`/`RecorderCtrl`. **НЕТ** (подтверждено grep по non-test исходникам): CTE (`WITH`), `EXISTS`, `IN (SELECT)`, `UNION`/`INTERSECT`/`EXCEPT`, `COALESCE`/`LOWER`/`UPPER`/`CASE`, агрегатов `COUNT/SUM/AVG/MIN/MAX`, `NOT LIKE`, `BETWEEN`, `NOT`, а также `not_in_subquery`; всё это Phase 5 строит через public `QueryBuilder`/`Query` API без ручной сборки SQL-строк.
2. **Критичная поправка к CONTEXT/PITFALLS:** `DialectCaps.max_bind_params` у PostgreSQL = **32,767**, а не 65,535 (65,535 — у MySQL/DuckDB); SQLite = 32,766. `has_returning` = `true` и у SQLite, и у PostgreSQL; `nulls_first_on_asc` = `true` (SQLite) / `false` (Postgres); `has_set_default` = `false` (SQLite) / `true` (Postgres); `quote_byte` = 34 (SQLite/PG), 96 (Mysql). Подтверждено `$SQLSRC/error.blood:29-76`, `$PGSRC/convert.blood:4-6,254-260` и probe-тестом caps.
3. **`namespace linq` shadowing (важно для тестов):** внутри `namespace linq` вызов `sql.eq(...)`/`sql.asc(...)`/`sql.like(...)` разрешается в `linq.sql.*` (дочерний namespace), а не в пакет `sql.*`, если имя есть в `linq.sql`. Внутри `namespace linq.sql` и в `namespace consumer` `sql.*` указывает на пакет `sql`. Probe-тесты в `namespace linq` должны явно писать `linq.sql.*` для builder-функций и помнить, что `sql.eq` там — это уже `linq.sql.eq` (маппит `None` → `IS NULL`), а `sql.asc` имеет 2 type-параметра.
4. **`sql.Col<T>` рендерится как bare `"name"`** (`impl Column for Col<T>` игнорирует поле `table`). Для join/алиасов нужны alias-qualified `linq.sql.col_as(c, alias)` (через `sql.Col.of` → `"alias"."name"`, static-shape) или `T.cols_as(alias)`. `T.cols_as`/`Col.of` сохраняют static-shape (auto prepared caching), а alias-ы таблиц/алиасы проекций/CTE-имена через `push_ident`/`sql.ident` помечают `Query` dynamic-shape (кэш под `PrepareMode.Auto` пропускается; лечится `SelectQ.with_prepare(sql.PrepareMode.Always)`).
5. **`sql.Query` deferred-errors и сборка:** `sql.eq(col, None)` из пакета рендерит `= ?` с `Val.Null` (3VL-ловушка); `linq.sql.eq` через trait `Operand<T>` мапит `None` → `IS NULL`/`IS NOT NULL` (для nullable `Col<Option<U>>`), а ordering-компараторы/`between` с `None` отклоняют deferred `Error.Usage`. Пустой `in_list` → `1 = 0`, `not_in_list` → `1 = 1` (pkg/sql). Пустой пакетный `where_all([])` молча опускает `WHERE` — поэтому builder предлагает `.where(pred)`/`.where_if(cond, pred)`/`opt(opt, f)` как явные формы, а документация фиксирует семантику пустых предикатов.
6. **Offset-only dialect split:** SQLite требует `LIMIT -1 OFFSET n` (verified: bare `OFFSET` ошибка; `LIMIT NULL` тоже ошибка); PostgreSQL допускает `OFFSET` без `LIMIT` и `LIMIT NULL = LIMIT ALL` (официальная документация PG). `build(.Sqlite)` рендерит `LIMIT -1 OFFSET ?` (literal `-1`, offset bind), `build(.Postgres)` → `OFFSET $n`; `to_query()` без диалекта использует переносимую форму `LIMIT ? OFFSET ?` с bind-сентеинлом `Val.Int(9223372036854775807)` (проверено на SQLite; PG принимает bigint). Добавлен `to_query_for(dialect)` для dialect-correct `sql.Query` (Phase 6 execution).
7. **Set ops:** SQLite **не поддерживает** `INTERSECT ALL`/`EXCEPT ALL` (verified: raw-запрос в `sql.sqlite.Memory` возвращает ошибку); `UNION ALL` поддержан. `SelectQ.intersect_all`/`except_all` на `.Sqlite` → deferred `Error.Usage`, на `.Postgres` рендерятся; `DialectCaps` не имеет подходящего флага, поэтому gating — явный match по `sql.Dialect` (документированное исключение из «only via caps»).
8. **`sql.pg` test-only dependency разрешён и уже настроен:** `package.blood:14,18-20` содержит `sql.pg` в `test_deps` и grants; caps ceiling достаточен; probe-тест с `sql.pg.DEFAULT_MAX_SIZE` компилируется и проходит; `blood pkg lock --offline` — 9 verified deps. PostgreSQL-сервера в окружении нет (`psql`/`postgres` отсутствуют) — live-тесты не нужны/невозможны; golden SQL через `build(.Postgres)` + `sql.Recorder(.Postgres)` без сервера. **Важно для Phase 6:** `sql.pg` декодирует PG `NUMERIC` как `Val.Text` (`$PGSRC/convert.blood:271-273,323-326`), поэтому `SUM(bigint)`/`AVG(...)` на PostgreSQL вернёт NUMERIC → `Decode` в `i64`/`f64` без cast/иного подхода; зафиксировано в caveats.

**Primary recommendation:** Реализовать Phase 5 как `namespace linq.sql` в двух исходниках — `src/sql_expr.blood` (типы `Expr<T>`, traits `ColumnRef<T>`/`Operand<T>`/`TextKind`, предикаты, `col`/`col_as`/`val`, арифметика, `lower`/`upper`/`coalesce`, агрегаты, `CASE`-билдеры) и `src/sql_select.blood` (`SelectQ<T>`, `from*`/`from_cte`/`from_subquery`, `cte`/`with`, `join`/`left_join`, `union*`/`intersect*`/`except*`, `exists`/`in_subquery`, рендер `build`/`to_sql`/`to_query`/`to_query_for`, `with_prepare`, ordering helpers) — с golden-тестами обоих диалектов, SQLite `Memory` smoke-тестами, `sql.Recorder`-тестом и consumer-namespace тестом; сигнатуры и поведение — как в этом документе; `package.blood`/`package.lock`/`blood-lint.json` не менять (только `@derive(Copy)` на copy-only row-фикстурах). Планировщику зафиксировать Open Questions (ниже), главные: имя `join` vs `inner_join`, `count()` alias/очистка, трактовка «bind-limit chunking» как build-time cap enforcement, `to_query()` neutral form.

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|--------------|----------------|-----------|
| Typed schema/table/column model (`@derive(sql.Table)`, `Col<T>`, aliases) | `pkg/sql` derive/metadata (`sql.Table`, `sql.Col<T>`, `Col.of`, `T.c()/cols_as/table`) | `linq.sql` entry helpers (`from<T>`, `from_as<T>`, `col`, `col_as`, `SelectQ<T>`) | D-01: никакой второй schema-системы; derive и валидация идентификаторов остаются в pkg/sql; linq только типизирует построение. |
| Typed predicates & scalar/aggregate/CASE expressions | `linq.sql` expression layer (`Expr<T>`, `ColumnRef<T>`, `Operand<T>`, predicates, functions, aggregates) | `pkg/sql` clause helpers (`sql.eq..`, `sql.and_all/or_all/opt/in_list/not_in_list/order`) + `QueryBuilder` primitives | pkg/sql не типизирует `Col<T>` и не покрывает `not_like`/`between`/`not`/выражения/агрегаты; linq добавляет тип-связь `T` и семантику Option/3VL поверх pkg/sql-композиции. |
| SELECT statement assembly (`SelectQ<T>`: projections, from, joins, distinct, where, group/having, order, limit/offset, count/first) | `linq.sql` `SelectQ<T>` + `QueryBuilder` public API | `pkg/sql` `sql.Query`/`QueryBuilder`/`sql.ident`/`sql.Dialect.caps` | pkg/sql не имеет SELECT-builder; сборка идёт только через public `begin`/`lit`/`push_query`/`push_to_val`/`push_ident`/`finish`, без SQL-конкатенации. |
| Extended SQL (CTEs, EXISTS/IN subqueries, set ops, derived subquery) | `linq.sql` `Cte`/`SetOp`/`SelectQ` compound & subquery functions | `pkg/sql` `Query` splice (`push_query` placeholder rebasing) + `sql.ident` | pkg/sql не имеет CTE/set-op/subquery-хелперов; композиция `sql.Query` даёт rebasing `$n`/`?`, guard-проверки и deferred errors бесплатно. |
| Dialect-aware rendering, identifier quoting, bind params, capability/bind-limit gates | `pkg/sql` `sql.Query.build(dialect)` / `DialectCaps` / `validate_ident` / `push_ident` | `linq.sql` `build`/`to_sql`/`to_query`/`to_query_for`/`with_prepare` (offset-only форма, set-op ALL gate, `max_bind_params` enforcement) | D-02/D-07/D-08: placeholders/quoting — только pkg/sql; linq добавляет только dialect-specific синтаксис, который pkg/sql не умеет (offset-only, set-op ALL), и проверки лимитов. |
| Tests/docs (golden SQL, dialect caps, edge cases, consumer) | `src/sql*_tests.blood` (`blood test` dev/release), `docs/sql-builder.md` + contract/operators/README | `sql.Recorder(dialect)`/`RecorderCtrl`, `sql.sqlite.Memory` (`provide { std.sys.Clock.Fixed, sql.sqlite.Memory }`), `sql.pg` compile/test-only | D-09/D-10: pure build без БД; Recorder проверяет SQL/params на future execution path; Memory — smoke-семантика SQLite; PG server не нужен. |

## Standard Stack

### Core
| Library / Type | Version | Purpose | Why Standard |
|---|---|---|---|
| Blood toolchain (`blood`) | 0.0.23 (`#304e45c1`, store vintage `#ce5d0f30`) | Компилятор, type/ownership/effect checker, test runner, lint, pkg manager | Единственный установленный toolchain; pinned `toolchain: "0.0.23"` в `package.blood:6`; probe-only. [VERIFIED: `blood --version`; package.blood:1-22] |
| `pkg/sql` (`namespace sql`) | 0.1.0 (`source: .Blood`, lock `ref: "refs/tags/v0.0.23"`, hash `blake3:4629c754…`) | `sql.Query`/`QueryBuilder`, `sql.Col<T>`, `sql.Table`/`Row` derives, clause helpers, `sql.ident`/`validate_ident`, `sql.Dialect`/`DialectCaps`, `sql.Error`, `sql.Val`, `sql.Recorder` | Единственная runtime-зависимость (`Dep { name: "sql", source: .Blood, caps: [.Clock] }`); даёт dialect-neutral holes/params, quoting, deferred errors, static-shape caching, lexical guards. [VERIFIED: package.blood:8-10; package.lock:24-32; `$SQLSRC/query.blood`] |
| `linq.sql` (new prototype) | Phase 5 API | `Expr<T>`, `ColumnRef<T>`, `Operand<T>`, `TextKind`, predicates, expressions/aggregates/CASE, `SelectQ<T>`, `Cte`, `SetOp`, `join`/`left_join`, `union*`/`intersect*`/`except*`, `exists`/`in_subquery`, `build`/`to_sql`/`to_query`/`to_query_for`/`with_prepare` | D-01..D-08; ноль новых зависимостей; всё строится через public `sql.QueryBuilder`/`sql.Query` API. [VERIFIED: `$PROBE/src/sql_core_probe.blood`; `$PROBE/src/sql_select_probe.blood`] |
| `std` 0.0.23 (`Vec`, `Option`, `Result`, `Map`, `Set`, `str`, `std.slice`, `std.test`, `std.sys.Clock.Fixed`) | 0.0.23 | Контейнеры/тест-ассерты/deterministic clock в тестах | Без внешних зависимостей; `sql.sqlite.Memory` требует `std.sys.Clock` в `provide`. [VERIFIED: `$PROBE/src/sql_sqlite_probe_tests.blood`] |

### Supporting
| Library | Version | Purpose | When to Use |
|---|---|---|---|
| `pkg/sql.sqlite` (`sql.sqlite.Memory`) | 0.1.0 test-only (`caps: [.Clock, .Fs, .Stdio]`, grant via `sql.sqlite`+`bsqlite`) | In-process SQLite для smoke-исполнения сгенерированного SQL | Phase 5 — только как probe/smoke-проверка валидности форм (CTE, EXISTS, IN subquery, UNION, offset-only, NULLS ordering, LIKE); тесты pure-build в БД не нуждаются. [VERIFIED: package.blood:13,17; `$PROBE` SQLite tests] |
| `pkg/sql.pg` | 0.1.0 test-only (`caps: [.Clock, .Fs, .Net, .Random]`; grants `pg`/`tls`/`tls.io`) | Компиляционная проверка test-only доступности; в Phase 5 не нужен для golden (golden — `build(.Postgres)`); Phase 6 — golden + optional live PG | Не импортировать в non-test `src/`; `sql.pg` содержит unaudited crypto/TLS (README предупреждение). [VERIFIED: package.blood:14,18-20; `$PROBE/src/sql_probe_tests.blood` test `probe sqlpg test dep available`]; `$PGSRC/package.blood:1-3`] |
| `pkg/verify` | 0.1.0 test-only | Property/differential тесты | В Phase 5 не обязателен (golden/edge достаточно); можно использовать для differential (e.g. builder vs raw SQL) в Phase 6/7. [VERIFIED: package.blood:12] |
| `sql.Recorder(dialect)` + `sql.RecorderCtrl` | in `pkg/sql` 0.1.0 | In-memory `Db` double: записывает `RecordedCall.Query{sql, params}` | Проверка, что `SelectQ.to_query()` исполняется с теми же SQL/params, что golden `build(dialect)` (probe: `calls.len() == 2` — `Dialect` + `Query`). [VERIFIED: `$SQLSRC/recorder.blood:4-55,185-201`; `$PROBE` test `select probe recorder`] |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|---|---|---|
| `sql.Query`/`QueryBuilder` + `sql.Query.build(dialect)` | Ручная сборка SQL-строк в `linq.sql` | Отклонено: потеря dialect quoting, `?`→`$1` rebasing, deferred errors, lexical guards, prepared-cache shape; нарушает D-02 и STACK. [VERIFIED: STACK.md; $SQLSRC] |
| Reuse `@derive(sql.Table)`/`sql.Col<T>` | Собственная typed schema/derive | Отклонено D-01: drift с `sql.migrate`, второй schema-мир. [VERIFIED: 05-CONTEXT.md:16] |
| `Operand<T>` trait с impl для примитивов + `Option<U>` + `Expr<T>` + `sql.Col<T>` | Просто `T: sql.ToVal` + отдельные `eq_opt`/`reject` | Trait даёт compile-time привязку операнда к `Col<T>` и автоматический `IS NULL` для nullable-колонок (`Col<Option<U>>`); цена — 15 primitive impls + Option impl + 2 impl для Expr/Col (проверено компилируется; blanket impl запрещён языком). [VERIFIED: `$PROBE/src/sql_core_probe.blood`; `$NEG` diagnostics] |
| Единый `SelectQ<T>` для compound set-ops | Отдельный `CompoundQ<T>`/`UnionQ<T>` | Единый тип уменьшает поверхность; в probe реализовано через `first_arm: Option<Query>` + `rest: Vec<(SetOp, Query)>`; single-select мутаторы на compound дают deferred `Error.Usage`? В прототипе `.select/.where` после union не блокируются (меняют только пустые single-поля) — **рекомендация планировщику:** либо запретить (Usage), либо документировать; см. Open Questions. [VERIFIED: `$PROBE/src/sql_select_probe.blood:300-330`] |
| `sql.Dir`/`sql.Nulls` enums | Собственные `Dir`/`Nulls` в `linq.sql` | Дублирование без пользы; используем `sql.Dir.Asc/.Desc`, `sql.Nulls.First/.Last` напрямую (имена в namespace `sql`; в `namespace linq` — `sql.Dir.Asc`, т.к. `linq.sql` не экспортирует `Dir`). [VERIFIED: `$SQLSRC/clause.blood:300-313`] |
| `group_by(col)` chain + `select(col)`/`select_as(col, alias)` chain | Heterogeneous `[Proj]`/`[Query]` slice API | Chain не требует type-erased projection-типа и позволяет смешивать типы колонок; первый explicit `select` заменяет default `T.cols()`. Минус: многострочный chain; альтернатива с `Proj` потребовала бы публичный erased type. См. Open Questions. [VERIFIED: `$PROBE`] |
| `ColumnRef`/`Operand` traits как public API | Закрыть типы (`priv`) в сигнатурах | Public traits нужны в public fn bounds; скрыть нельзя. Имена прошли lint (`SqlArg` дал advice `lex_stutter_type` → переименован в `Operand`). [VERIFIED: `$PROBE` lint output before/after rename] |
| `build(dialect)` using `to_query()` always | Dialect-specific `render_full(Some(dialect))` | Offset-only и set-op ALL требуют диалектной формы; `to_query()` остаётся dialect-neutral для композиции/подзапросов; `to_query_for(dialect)` отдаёт dialect-correct Query для Phase 6. [VERIFIED: `$PROBE` offset tests] |

**Installation:** новых установок нет. Команды проверки (repo root / probe):
```bash
blood check
blood test            # dev; probe: 161/161
blood test --release  # probe: 161/161
blood lint            # production linq.sql -> 0 findings
blood pkg lock --offline   # pkg: 9 verified dependencies
```

**Version verification:** `blood --version` → `blood 0.0.23 (#304e45c1, store vintage #ce5d0f30)`; `package.lock` pins `sql` 0.1.0 (`ref: "refs/tags/v0.0.23"`, commit `f3fc22cb0beab5bef698feaf274a7d472deb61af`, hash `blake3:4629c754…`), `sql.sqlite` 0.1.0, `sql.pg` 0.1.0, `verify` 0.1.0; `blood pkg lock --offline` → `pkg: 9 verified dependencies` (в repo и в probe). [VERIFIED: package.lock:1-79; `blood --version`; `blood pkg lock --offline`]

## Package Legitimacy Audit

**Не применимо:** Phase 5 не устанавливает внешних пакетов и не меняет `package.blood`/`package.lock`; все зависимости — уже зафиксированные first-party `pkg/*` из toolchain-репозитория Blood (`source: .Blood`, `refs/tags/v0.0.23`, lock hash) и `verify`. `blood pkg lock --offline` подтверждает `pkg: 9 verified dependencies`; npm/pip/cargo установки отсутствуют (стек Blood). Новых пакетов с verdict `SLOP`/`SUS` нет.

## Verified `pkg/sql` 0.1.0 API (Blood 0.0.23, authoritative local)

Все сигнатуры ниже сверены с `$SQLSRC` (исходники pkg/sql 0.1.0, hash из `package.lock` = `4629c754…`) и `~/.blood/toolchains/v0.0.23/share/skill/pkg.sig`; поведение — probe-проверено в `$PROBE`.

### Core types & traits
| Symbol | Exact shape (verbatim excerpts) | Source |
|---|---|---|
| `sql.Query` | `pub struct Query { priv sql: str, priv holes: Vec<QueryHole>, priv param_count: u64, priv err: Option<Error>, priv prepare: PrepareMode = PrepareMode.Auto, priv static_shape: bool = true }` | [VERIFIED: `$SQLSRC/query.blood:53-60`] |
| `sql.QueryBuilder` | `pub struct QueryBuilder { priv sql: str, priv holes: Vec<QueryHole>, priv param_count: u64, priv err: Option<Error>, priv static_shape: bool }` | [VERIFIED: `$SQLSRC/query.blood:64-70`] |
| `sql.Param` / `sql.Column` | `pub trait Param { fn write_sql(x: Self, mut b: QueryBuilder) from {} }`; `pub trait Column { fn write_col(x: Self, mut b: QueryBuilder) from {} }`; `Column` implemented only for `Query` and `Col<T>` so bare strings are compile errors | [VERIFIED: `$SQLSRC/query.blood:108-123`] |
| `sql.Col<T>` | `pub struct Col<T> { priv table: str, priv name: str }`; `pub fn Col.new<T>(table: str, name: str) -> Col<T> fails { Error }`; `Col.name()/table()`; `pub fn Col.of<T>(c: Col<T>, alias: str) -> Query from {}`; `impl<T> Column for Col<T> { builder_push_static_ident(mut b, x.name) }` | [VERIFIED: `$SQLSRC/table.blood:20-32,49-57,64-82`] |
| `sql.Table` derive outputs | `outputs: ["default", "struct {T}.Cols", "fn {T}.c", "fn {T}.pk", "fn {T}.table", "fn {T}.cols", "fn {T}.cols_as", "fn {T}.table_name", "fn {T}.pk_column", "fn {T}.column_defs", "fn {T}.create_table_sql", "fn {T}.find", "fn {T}.insert", "fn {T}.update", "fn {T}.delete", "impl sql.Row for {T}"]` | [VERIFIED: `$SQLSRC/table.blood:394-438`] |
| `sql.Table` trait | `fn table_name() -> str`, `fn pk_column() -> str`, `fn table() -> Query`, `fn cols() -> Query`, `fn cols_as(alias: str) -> Query`, `fn column_defs() -> Vec<ColumnDef>`, `fn create_table_sql(dialect: Dialect) -> str` (all `from {}`) | [VERIFIED: `$SQLSRC/table.blood:439-447`] |
| `sql.Dialect` | `pub enum Dialect { Sqlite, Postgres, Mysql, Duckdb }` | [VERIFIED: `$SQLSRC/error.blood:6-11`] |
| `sql.DialectCaps` | `pub struct DialectCaps { pub dialect: Dialect, pub dollar_params: bool, pub quote_byte: u8, pub max_bind_params: u64, pub has_returning: bool, pub has_any_array: bool, pub has_on_conflict: bool, pub nulls_first_on_asc: bool, pub has_set_default: bool }` | [VERIFIED: `$SQLSRC/error.blood:15-25`] |
| `sql.Error` | `pub enum Error { Connection, Busy, Timeout, UniqueViolation, ForeignKeyViolation, Constraint, Syntax { at: u64 }, NotFound, Decode, Transaction, MigrationMismatch { version: i64 }, Usage, Internal }` | [VERIFIED: `$SQLSRC/error.blood:88-103`] |
| `sql.Val` | `pub enum Val { Null, Bool(bool), Int(i64), Real(f64), Text(str), Bytes(Vec<u8>), Ext { dialect: Dialect, tag: u32, binary: bool, bytes: Vec<u8> } }` | [VERIFIED: `$SQLSRC/value.blood:7-15`] |
| `sql.ToVal` / `sql.FromVal` | `trait ToVal { fn to_val(v: Self) -> Val from {} fails { Error } }`; `trait FromVal { fn from_val(v: Val) -> Self from {} fails { Error } }`; impls for `bool,i8..i64,u8..u64,f32,f64,str,Vec<u8>` + `Option<T>` | [VERIFIED: `$SQLSRC/value.blood:117-119,221-228`; `pkg.sig`] |
| `sql.Row` | `trait Row { fn columns() -> Vec<str>; fn from_indexed(r: Record, map: [u32]) -> Self from {} fails { Error } }`; `@derive(sql.Row)`; `@sql.Row(column: "...")` | [VERIFIED: `$SQLSRC/row.blood`; `pkg.sig`] |

### `QueryBuilder` methods and `Query` helpers (public, callable from `linq.sql`)
```blood
// exact signatures [VERIFIED: $SQLSRC/query.blood:139-149,155-160,166-177,182-186,205-211,233-259,283-295,375-377,392-394,403-427,435-461,577]
pub fn begin(holes: u64, static_bytes: u64) -> QueryBuilder
pub fn QueryBuilder.lit(mut b: QueryBuilder, s: str)
pub fn QueryBuilder.val<T: Param>(mut b: QueryBuilder, x: T)
pub fn QueryBuilder.col<C: Column>(mut b: QueryBuilder, x: C)
pub fn QueryBuilder.push_val(mut b: QueryBuilder, move v: Val)
pub fn QueryBuilder.push_ident(mut b: QueryBuilder, name: str)   // validate + dialect-quoted ident; marks dynamic-shape
pub fn QueryBuilder.push_to_val<T: ToVal>(mut b: QueryBuilder, x: T)  // ToVal -> Val hole (deferred error on fail)
pub fn QueryBuilder.push_query(mut b: QueryBuilder, q: Query)    // splice + rebase holes/cuts + propagate error/static_shape
pub fn QueryBuilder.record_error(mut b: QueryBuilder, err: Error)
pub fn QueryBuilder.finish(move b: QueryBuilder) -> Query
pub fn frag(s: str) -> Query            // trusted static text, static-shape
pub fn ident(name: str) -> Query        // validated, quoted at build, dynamic-shape
pub fn list<T: ToVal>(xs: [T]) -> Query // (?, ...) for IN; empty -> Error.Usage
pub fn bind<T: ToVal>(x: T) -> Query
pub fn Query.with_prepare(move q: Query, mode: PrepareMode) -> Query
pub fn Query.prepare_mode(q: Query) -> PrepareMode
pub fn Query.is_ok(q: Query) -> bool
pub fn Query.param_count(q: Query) -> u64
pub fn Query.is_empty(q: Query) -> bool
pub fn Query.build(q: Query, dialect: Dialect) -> (str, Vec<Val>) fails { Error }
```
`QueryBuilder` construction is infallible; first encoding/validation error is stored and later appends become no-ops; `build`/execution surface it. `push_query` propagates deferred error, rebases holes and `static_shape = b.static_shape && q.static_shape`, and does NOT copy `prepare` (resets to Auto). `Query.build` emits `?` for Sqlite/Mysql, `$1,$2,…` for Postgres/Duckdb, double quotes identifiers for Sqlite/Postgres/Duckdb and backticks for Mysql. [VERIFIED: `$SQLSRC/query.blood:44-51,246-279,289-295,562-622` — quotes above in table]

### Clause helpers present in `pkg/sql` (`$SQLSRC/clause.blood`)
- `join_queries(parts: [Query], sep: str) -> Query` (skips empty parts; empty→empty; guard delimiters at build) [VERIFIED: `$SQLSRC/clause.blood:140-148`]
- `and_all(parts)`, `or_all(parts)` — skip empty; single unwrapped; 2+ wrapped `(p1) AND (p2)` / `(p1) OR (p2)`; first error propagates [VERIFIED: `$SQLSRC/clause.blood:150-168`]
- `where_clause/where_all/where_any` — same semantics with `WHERE ` prefix; **empty parts → empty Query (no WHERE emitted)** [VERIFIED: `$SQLSRC/clause.blood:170-193`]
- `set_all(parts)` → `SET ` for dynamic UPDATE [VERIFIED: `$SQLSRC/clause.blood:195-202`]
- `opt<T>(val: Option<T>, f: T -> Query from { f }) -> Query` — `None → frag("")`, `Some → f(value)` [VERIFIED: `$SQLSRC/clause.blood:204-213`]
- `eq/ne/lt/le/gt/ge<C: Column, T: ToVal>(col, x) -> Query` — `col = ?` etc.; **`Option.None` binds SQL NULL (`= ?` with `Val.Null`) — not `IS NULL`** [VERIFIED: `$SQLSRC/clause.blood:215-251`]
- `like<C: Column>(col, pat: str)` — `col LIKE ?` (pat bound as text) [VERIFIED: `$SQLSRC/clause.blood:253-257`]
- `is_null/is_not_null<C: Column>(col)` — suffix `IS NULL`/`IS NOT NULL` [VERIFIED: `$SQLSRC/clause.blood:259-269`]
- `assign<C: Column, T: ToVal>(col, x)` — `col = ?` for `set_all` [VERIFIED: `$SQLSRC/clause.blood:271-275`]
- `in_list<C: Column, T: ToVal>(col, xs)` — empty → `1 = 0`; NULL elements 3VL; dynamic-shape [VERIFIED: `$SQLSRC/clause.blood:277-287`]
- `not_in_list` — empty → `1 = 1`; NULL elements 3VL; dynamic-shape [VERIFIED: `$SQLSRC/clause.blood:289-298`]
- `Dir { Asc, Desc }`, `Nulls { First, Last }` [VERIFIED: `$SQLSRC/clause.blood:300-313`]
- `order<C: Column>(col, dir: Dir, nulls: Nulls) -> Query` — emits ` ASC/DESC NULLS FIRST/LAST`; explicit NULLS not supported by MySQL [VERIFIED: `$SQLSRC/clause.blood:315-331`]
- `asc(col)`/`desc(col)` — delegate `order(col, .Asc/.Desc, .Last)` (explicit `NULLS LAST`) [VERIFIED: `$SQLSRC/clause.blood:333-345`]
- `order_by(parts)` — joins non-empty ordering items with `", "` prefixed `ORDER BY ` [VERIFIED: `$SQLSRC/clause.blood:347-354`]
- `unsafe_raw(s)` — verbatim dynamic fragment, escape hatch only [VERIFIED: `$SQLSRC/clause.blood:356-364`]

### `Dialect.caps()` exact values (verbatim)
```blood
// [VERIFIED: $SQLSRC/error.blood:29-76]
Dialect.Sqlite => DialectCaps { dialect: Dialect.Sqlite, dollar_params: false, quote_byte: 34u8,
    max_bind_params: 32_766u64, has_returning: true, has_any_array: false, has_on_conflict: true,
    nulls_first_on_asc: true, has_set_default: false }
Dialect.Postgres => DialectCaps { dialect: Dialect.Postgres, dollar_params: true, quote_byte: 34u8,
    max_bind_params: 32_767u64, has_returning: true, has_any_array: true, has_on_conflict: true,
    nulls_first_on_asc: false, has_set_default: true }
Dialect.Mysql => DialectCaps { dialect: Dialect.Mysql, dollar_params: false, quote_byte: 96u8,
    max_bind_params: 65_535u64, has_returning: false, has_any_array: false, has_on_conflict: false,
    nulls_first_on_asc: true, has_set_default: true }
Dialect.Duckdb => DialectCaps { dialect: Dialect.Duckdb, dollar_params: true, quote_byte: 34u8,
    max_bind_params: 65_535u64, has_returning: true, has_any_array: true, has_on_conflict: true,
    nulls_first_on_asc: false, has_set_default: true }
```
Probe asserts all of these on installed 0.0.23 (`$PROBE/src/sql_probe_tests.blood` test `probe caps`). **Correction:** D-08/PITFALLS say PG 65,535 — actual PG = 32,767 (also hard-coded in `$PGSRC/convert.blood:4-6`: «signed 16-bit max ... Matches `sql.Dialect.Postgres.caps().max_bind_params` (32,767 ...)»). `max_bind_params` для MySQL/DuckDB = 65,535.

### Identifier validation (`$SQLSRC/lex.blood`)
```blood
pub const MAX_IDENT_LEN: u64 = 128u64           // line 5
/// Validate that `name` is a non-empty ASCII SQL identifier matching `^[A-Za-z_][A-Za-z0-9_]*$`
/// with length at most `MAX_IDENT_LEN` (128 bytes).
/// Rejects whitespace, quotes, semicolons, dots, NUL bytes, comment markers, and non-ASCII bytes
/// with `Error.Usage`.
pub fn validate_ident(name: str) fails { Error } { if !is_valid_ident(name) { fail Error.Usage } }  // lines 77-84
```
Actual grammar allows **both** uppercase and lowercase ASCII (classify returns `1` for uppercase, still `< 2` valid); D-01's «lowercase ASCII grammar» is imprecise — quote `^[A-Za-z_][A-Za-z0-9_]*$`, max 128 bytes. Aliases `"U_1"`, 128-byte `"a"*128` valid; `""`, space, `;`, `.`, `"`, leading digit, non-ASCII, 129 bytes rejected with deferred `Error.Usage` (probe `more probe identifiers`). Quoting is deferred to `Query.build` (double quotes Sqlite/PG/Duckdb, backticks Mysql). [VERIFIED: `$SQLSRC/lex.blood:5,77-84`; `$PROBE/src/sql_more_probe_tests.blood`]

### What `pkg/sql` does NOT provide (grep over non-test sources, `$SQLSRC`)
| Missing feature | Evidence | Phase 5 replacement (probe-verified) |
|---|---|---|
| CTE `WITH` | 0 hits for SQL `WITH`/`RECURSIVE` in pkg/sql (only `with_prepare`/`tx_with` Rust-y names) | `linq.sql.Cte`, `cte(name, SelectQ)`, `SelectQ.with(Cte)`, `from_cte<T>(name)` |
| `EXISTS`, `IN (SELECT)`, derived-table subqueries | only `CREATE TABLE IF NOT EXISTS` in DDL strings (derive/table.blood:191, migrate.blood:426-427); no query helpers | `exists(sub)`, `in_subquery(col, sub)`, optional `from_subquery<T,U>(sub, alias)` |
| Set operations (`UNION/INTERSECT/EXCEPT`, ALL) | 0 hits | `SelectQ.union/union_all/intersect/intersect_all/except/except_all`; compound arms; `.Sqlite` gate for INTERSECT/EXCEPT ALL |
| Scalar functions (`LOWER`, `UPPER`, `COALESCE`), `CASE`, arithmetic | 0 hits (`CASE` only in migrate lexical comment/docs) | `lower`, `upper`, `coalesce`, `add/sub/mul/div`, `case_of`/`case_when` |
| Aggregates (`COUNT/SUM/AVG/MIN/MAX`) | 0 hits in query builders | `count_all`, `count`, `sum`, `avg`, `min`, `max` |
| `NOT LIKE`, `BETWEEN`, `NOT` | 0 hits (`NOT LIKE`/`BETWEEN` absent; `not` absent) | `not_like`, `between`, `not` |
| `not_in_subquery` | absent | `not(in_subquery(...))` (or optional helper) |
| `SELECT` statement builder | absent (`Update` only for UPDATE) | `SelectQ<T>` |
| Structural `Query` field access from external packages | `Query`/`QueryBuilder` fields `priv`; public API only (`begin`/`lit`/…/`build`) | всё строится через public API; `push_query`/`push_to_val`/`push_ident`/`lit` |

[VERIFIED: grep `$SQLSRC` non-test `*.blood`: `EXISTS`=3 (DDL), `COALESCE`=0, `LOWER(`=0, `UPPER(`=0, `UNION`=0, `INTERSECT`=0, `EXCEPT`=0, `CASE `=1 (migrate comment), `NOT LIKE`=0, `BETWEEN`=0, `COUNT(`=0, `AVG(`=0, `SUM(`=0]

### Behavior verified on installed Blood 0.0.23 (probe facts)
- `sql.Query` clone works (`@derive(Eq, Show)` + built-in clone); `sql.eq(...).build(.Sqlite)` → `"id" = ?` + `Val.Int`; `Option<None>` из пакета → `"bio" = ?` + `Val.Null`; `sql.in_list(empty)` → `1 = 0`; `sql.not_in_list(empty)` → `1 = 1`; `sql.order(col, .Asc, .Last)` → `"email" ASC NULLS LAST`; `sql.asc/desc` default `NULLS LAST`; `sql.ident("bad name")` → `!is_ok()`, build fails. [VERIFIED: `$PROBE/src/sql_probe_tests.blood`]
- **SQLite (via `sql.sqlite.Memory`)**: `LIMIT NULL OFFSET ?` → error; `LIMIT -1 OFFSET ?` → ok (1 row); `LIMIT ? OFFSET ?` с bind `-1` → ok; с bind `NULL` → error; `LIMIT 9223372036854775807 OFFSET ?` (literal и bind `i64::MAX`) → ok; bare `OFFSET ?` → error; `SELECT 1 INTERSECT ALL SELECT 1` → error; `SELECT ... UNION ... ORDER BY "id" ASC NULLS LAST LIMIT ?` → ok; `HAVING COUNT(*) > ?` без `GROUP BY` → ok; `LIKE "ALICE%"` совпал с `alice@example.com` (ASCII case-insensitive). [VERIFIED: `$PROBE/src/sql_probe_tests.blood`; `$PROBE/src/sql_sqlite_probe_tests.blood`; `$PROBE/src/sql_more_probe_tests.blood`]
- **PostgreSQL (docs only, server отсутствует)**: `LIMIT ALL is the same as omitting the LIMIT clause, as is LIMIT with a NULL argument`; `OFFSET` допустим самостоятельно; `LIMIT -1` не проверялся на сервере (по стандарту/доке отрицательный лимит не описан как допустимый — избегаем). [CITED: https://www.postgresql.org/docs/current/queries-limit.html]
- **`sql.sqlite.Memory`** требует `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }`; pure `build`/`to_sql`/`to_query` не требует `provide`. [VERIFIED: `$PROBE`]
- **`sql.Recorder(dialect)`**: `provide { sql.Recorder(.Postgres) } { ... }`: `sql.RecorderCtrl.calls()` после `q.to_query().query_as<T>()?` вернул 2 вызова: `RecordedCall.Dialect` и `RecordedCall.Query { sql, params }`, где `sql/params` совпадают с `q.build(.Postgres)` (для запроса без offset-only). [VERIFIED: `$PROBE` test `select probe recorder`; `$SQLSRC/recorder.blood:4-55,185-201`]
- **`sql.pg`**: `sql.pg.DEFAULT_MAX_SIZE == 10u64` компилируется/работает под `blood test` → test_dep/grants активны; `sql.pg` `MAX_PARAMS = sql.Dialect.Postgres.caps().max_bind_params`; `pg_cell_to_val` maps `NUMERIC` (и прочие OID) → `Val.Text`, только `FLOAT4/FLOAT8` → `Val.Real`. [VERIFIED: `$PGSRC/package.blood`; `$PROBE/src/sql_probe_tests.blood`; `$PGSRC/convert.blood:4-6,254-260,271-273,323-326`]

### Namespace resolution caveat (`sql.` vs `linq.sql.`)
В `namespace linq` (root) `sql.eq(...)`/`sql.like(...)`/`sql.asc(...)`/`sql.order(...)`/`sql.in_list(...)`/`sql.opt(...)` разрешаются в `linq.sql.*` (дочерний namespace), если имя там определено; `sql.Val`, `sql.Dialect`, `sql.Query`, `sql.Recorder`, `sql.and_all` и пр. — в пакет `sql` (в `linq.sql` таких имён нет). В `namespace linq.sql` (исходники модуля) и `namespace consumer` `sql.*` — всегда пакет `sql`. [VERIFIED: `$PROBE/src/sql_probe_tests.blood` (первый прогон `sql.eq(col, None)` дал `IS NULL`, т.е. `linq.sql.eq`); `$NEG` diagnostic «`sql.asc` takes 2 type arguments»; consumer test прошёл с `sql.PrepareMode`/`sql.Dialect` и `linq.sql.*`]

## Architecture Patterns

### System Architecture Diagram
```
@derive(sql.Table) struct User / Order        (pkg/sql derive: T.c() -> {T}.Cols{ Col<FieldTy> }, T.table()/cols()/cols_as(a), T.pk())
          │
          ▼
linq.sql typed expression layer                 (namespace linq.sql, src/sql_expr.blood)
  sql.Col<T> ──col/col_as──▶ Expr<T>            val<T>(x) ─▶ Expr<T> (? bound)
  predicates: eq/ne/lt/le/gt/ge/like/not_like/is_null/is_not_null/
              in_list/not_in_list/between/and/or/not/opt/where_if
              col-to-col & expr-to-expr: second arg sql.Col<T>/Expr<T> (Operand<T>)
  scalar: add/sub/mul/div, lower/upper, coalesce, CASE (simple/searched)
  aggregates: count_all/count/sum/avg/min/max -> Expr<T>
          │  (fragments are sql.Query values built only via sql.begin/lit/push_query/push_to_val/push_ident/finish)
          ▼
SelectQ<T> builder                              (src/sql_select.blood)
  from/from_as/from_query/from_cte/from_subquery ─▶ from: sql.Query
  select/select_as/select_query · distinct · where/where_if · order_by
  join/left_join (table: sql.Query, alias, on) · group_by · having · limit/offset/first/count
  with(Cte) · union*/intersect*/except* · exists/in_subquery (sql.Query)
          │
          ▼
render_full(q, Option<Dialect>)  —  sql.QueryBuilder public API only
  SELECT [DISTINCT] projs FROM base [INNER/LEFT JOIN ... ON ...] [WHERE ...] [GROUP BY ...] [HAVING ...]
    [ORDER BY ...] [LIMIT/OFFSET dialect-aware]     (CTEs prefix; compound arms; outer tail)
          │
          ├── to_query()      -> sql.Query (dialect-neutral; offset-only portable sentinel)
          ├── to_query_for(d) -> sql.Query (dialect-native offset form; carries PrepareMode)
          ├── build(dialect)  -> (str, Vec<sql.Val>) fails { sql.Error }   // gates + Query.build(dialect)
          └── to_sql(dialect) -> str fails { sql.Error }
                    │                              │
                    ▼                              ▼
       golden SQL tests both dialects      Phase 6 execution: sql.Query.query_as<T>/scalar/... needs { sql.Db }
       (no DB)                             sql.Recorder(dialect) / sql.sqlite.Memory / sql.pg (test-only)
```

### Recommended Project Structure
```text
src/
├── sql_expr.blood            # namespace linq.sql: Expr<T>, CompareOp, ColumnRef<T>, Operand<T>, TextKind,
│                             #   col/col_as/val, predicates, add/sub/mul/div, lower/upper/coalesce,
│                             #   aggregates, case_of/case_when + SimpleCase*/SearchedCase, Expr.to_query/build/to_sql
├── sql_select.blood          # namespace linq.sql: SetOp, Cte, SelectQ<T>, from*/cte/with, joins,
│                             #   select/where/order/group/having/limit/offset/first/count,
│                             #   union*/intersect*/except*, exists/in_subquery, asc/desc/order,
│                             #   to_query/to_query_for/build/to_sql/with_prepare
├── sql_expr_tests.blood      # namespace linq: predicates/scalar/aggregates/CASE golden (Sqlite+Postgres), edge/3VL
├── sql_select_tests.blood    # namespace linq: SELECT builder/joins/group/CTE/set ops/subqueries golden
├── sql_sqlite_tests.blood    # namespace linq: sql.sqlite.Memory smoke (optional but recommended; provide Clock.Fixed)
├── sql_consumer_tests.blood  # namespace consumer: qualified linq.sql.* usage/types + sql.* pkg types
docs/
├── sql-builder.md            # Form S guide: typed model, predicates, SELECT, extended SQL, safety, dialect table, limits
├── contract.md               # Form S contract section (semantics, NULL/3VL, aliases, cache shape)
├── operators.md              # Form S vocabulary + C# / SQL mapping rows + omissions
└── README.md                 # Form S quick-start (build-only example), Dep/Grant note, sql.pg test-only caveat
```
**Facts about layout (probe-verified):** все файлы `namespace linq.sql` — один package, один namespace; `priv` поля `SelectQ`/`Expr`/`Cte` видны между файлами того же namespace (как `Query`/`QueryBuilder` поля в pkg/sql `query.blood`/`clause.blood`). Тесты живут в `namespace linq` (root; видят `linq.sql` и `sql`), consumer-тест — в `namespace consumer` (видит `linq.sql.*` и пакет `sql.*`). Функции `linq.sql` не требуют root `linq` (нет зависимости от eager/lazy/DSL). `blood-lint.json` не меняется; в тестах copy-only row-структуры помечать `@derive(Copy)` (иначе `unmarked_copy` advice). [VERIFIED: `$PROBE/src/sql_core_probe.blood`, `sql_select_probe.blood`, `sql_*_probe_tests.blood`; `blood lint`; `blood test --list` 161]

### Recommended public API (probe-verified signatures)

#### Expression & predicate layer (`src/sql_expr.blood`, `namespace linq.sql`)
```blood
pub struct Expr<T> { priv q: sql.Query }

@derive(Copy, Eq, Show)
pub enum CompareOp { Eq, Ne, Lt, Le, Gt, Ge }

pub trait ColumnRef<T> { fn write_column(x: Self, mut b: sql.QueryBuilder) from {} }
pub trait Operand<T> {
    fn write_expr(x: Self, mut b: sql.QueryBuilder) from {}
    fn write_cmp(x: Self, op: CompareOp, mut b: sql.QueryBuilder) from {}
}
pub trait TextKind {}   // impl for str, Option<str>

// Operand<T> impls: bool, i8, i16, i32, i64, u8, u16, u32, u64, f32, f64, str, Vec<u8>, sql.Val
//                   Option<U: sql.ToVal> (None -> IS NULL / IS NOT NULL for Eq/Ne; ordering -> Error.Usage; write_expr None -> Val.Null)
//                   Expr<T> (write_expr = query text; write_cmp = op text + query text)
//                   sql.Col<T> (write_expr = col; write_cmp = op text + col)
// ColumnRef<T> impls: Expr<T>, sql.Col<T>

pub fn col<T>(c: sql.Col<T>) -> Expr<T>                  // bare "name" (static-shape)
pub fn col_as<T>(c: sql.Col<T>, alias: str) -> Expr<T>   // "alias"."name" via Col.of (static-shape)
pub fn val<T: sql.ToVal>(x: T) -> Expr<T>                // bound parameter expression "?"

pub fn eq<T, C: ColumnRef<T>, X: Operand<T>>(col: C, x: X) -> sql.Query
pub fn ne<T, C: ColumnRef<T>, X: Operand<T>>(col: C, x: X) -> sql.Query
pub fn lt<T, C: ColumnRef<T>, X: Operand<T>>(col: C, x: X) -> sql.Query
pub fn le<T, C: ColumnRef<T>, X: Operand<T>>(col: C, x: X) -> sql.Query
pub fn gt<T, C: ColumnRef<T>, X: Operand<T>>(col: C, x: X) -> sql.Query
pub fn ge<T, C: ColumnRef<T>, X: Operand<T>>(col: C, x: X) -> sql.Query
pub fn like<T: TextKind, C: ColumnRef<T>>(col: C, pat: str) -> sql.Query
pub fn not_like<T: TextKind, C: ColumnRef<T>>(col: C, pat: str) -> sql.Query
pub fn is_null<T, C: ColumnRef<T>>(col: C) -> sql.Query
pub fn is_not_null<T, C: ColumnRef<T>>(col: C) -> sql.Query
pub fn in_list<T: sql.ToVal, C: ColumnRef<T>>(col: C, xs: [T]) -> sql.Query
pub fn not_in_list<T: sql.ToVal, C: ColumnRef<T>>(col: C, xs: [T]) -> sql.Query
pub fn between<T: sql.ToVal, C: ColumnRef<T>>(col: C, lo: T, hi: T) -> sql.Query
pub fn and(move a: sql.Query, move b: sql.Query) -> sql.Query
pub fn or(move a: sql.Query, move b: sql.Query) -> sql.Query
pub fn not(move q: sql.Query) -> sql.Query
pub fn opt<T>(v: Option<T>, f: T -> sql.Query from { f }) -> sql.Query
pub fn where_if(cond: bool, move pred: sql.Query) -> sql.Query

pub fn add<T, A: Operand<T>, B: Operand<T>>(a: A, b: B) -> Expr<T>   // also sub, mul, div
pub fn lower<T: TextKind, C: ColumnRef<T>>(c: C) -> Expr<T>        // also upper
pub fn coalesce<T, A: Operand<T>, B: Operand<T>>(a: A, b: B) -> Expr<T>

pub fn count_all() -> Expr<u64>                                      // COUNT(*)
pub fn count<T, C: ColumnRef<T>>(c: C) -> Expr<u64>                  // COUNT(col/expr)
pub fn sum<T: sql.ToVal, C: ColumnRef<T>>(c: C) -> Expr<T>           // also min, max
pub fn avg<T: sql.ToVal, C: ColumnRef<T>>(c: C) -> Expr<f64>

pub struct SimpleCase<T>   { /* base + when/result pairs */ }
pub struct SimpleCaseR<T, U> { /* same */ }
pub struct SearchedCase<T> { /* branches */ }
pub fn case_of<T, A: ColumnRef<T>>(base: A) -> SimpleCase<T>
pub fn SimpleCase.when<T, U, V: Operand<T>, R: Operand<U>>(move c: SimpleCase<T>, v: V, r: R) -> SimpleCaseR<T, U>
pub fn SimpleCaseR.when<T, U, V: Operand<T>, R: Operand<U>>(move c: SimpleCaseR<T, U>, v: V, r: R) -> SimpleCaseR<T, U>
pub fn SimpleCaseR.else_<T, U, R: Operand<U>>(move c: SimpleCaseR<T, U>, r: R) -> Expr<U>
pub fn SimpleCaseR.end<T, U>(move c: SimpleCaseR<T, U>) -> Expr<Option<U>>
pub fn case_when<T, R: Operand<T>>(move cond: sql.Query, result: R) -> SearchedCase<T>
pub fn SearchedCase.when<T, R: Operand<T>>(move c: SearchedCase<T>, move cond: sql.Query, result: R) -> SearchedCase<T>
pub fn SearchedCase.else_<T, R: Operand<T>>(move c: SearchedCase<T>, result: R) -> Expr<T>
pub fn SearchedCase.end<T>(move c: SearchedCase<T>) -> Expr<Option<T>>

pub fn Expr.to_query<T>(move e: Expr<T>) -> sql.Query
pub fn Expr.build<T>(e: Expr<T>, dialect: sql.Dialect) -> (str, Vec<sql.Val>) fails { sql.Error }
pub fn Expr.to_sql<T>(e: Expr<T>, dialect: sql.Dialect) -> str fails { sql.Error }
```
[VERIFIED: компиляция и 16 golden/edge тестов в `$PROBE/src/sql_expr_probe_tests.blood` + `$PROBE/src/sql_more_probe_tests.blood`; negative-type checks в `$NEG`]

#### SELECT / extended layer (`src/sql_select.blood`, `namespace linq.sql`)
```blood
@derive(Copy, Eq, Show)
pub enum SetOp { Union, UnionAll, Intersect, IntersectAll, Except, ExceptAll }

pub struct Cte { priv name: str, priv body: sql.Query }

pub struct SelectQ<T> {
    priv default_projs: sql.Query, priv projs: Vec<sql.Query>, priv from: sql.Query,
    priv joins: Vec<sql.Query>, priv distinct_flag: bool, priv wheres: Vec<sql.Query>,
    priv groups: Vec<sql.Query>, priv havings: Vec<sql.Query>, priv orders: Vec<sql.Query>,
    priv limit_n: Option<u64>, priv offset_n: Option<u64>, priv ctes: Vec<Cte>,
    priv first_arm: Option<sql.Query>, priv rest: Vec<(SetOp, sql.Query)>,
    priv prepare_mode: sql.PrepareMode, priv err: Option<sql.Error>
}

pub fn from<T: sql.Table>() -> SelectQ<T>                    // FROM T.table(); default select T.cols()
pub fn from_as<T: sql.Table>(alias: str) -> SelectQ<T>       // FROM T.table() AS "alias"; default select T.cols_as(alias)
pub fn from_query<T>(move source: sql.Query) -> SelectQ<T>  // FROM source; default select *; empty source -> deferred Usage
pub fn from_cte<T>(name: str) -> SelectQ<T>                  // FROM "name"; default select *; name via push_ident
pub fn from_subquery<T, U>(sub: SelectQ<U>, alias: str) -> SelectQ<T>  // FROM (<sub>) AS "alias"; default *
pub fn cte<U>(name: str, sub: SelectQ<U>) -> Cte             // name cloned; body = sub.to_query()

pub fn SelectQ.select<T, U, C: ColumnRef<U>>(move q: SelectQ<T>, col: C) -> SelectQ<T>
pub fn SelectQ.select_as<T, U, C: ColumnRef<U>>(move q: SelectQ<T>, col: C, alias: str) -> SelectQ<T>
pub fn SelectQ.select_query<T>(move q: SelectQ<T>, move proj: sql.Query) -> SelectQ<T>
pub fn SelectQ.distinct<T>(move q: SelectQ<T>) -> SelectQ<T>
pub fn SelectQ.where<T>(move q: SelectQ<T>, move pred: sql.Query) -> SelectQ<T>
pub fn SelectQ.where_if<T>(move q: SelectQ<T>, cond: bool, move pred: sql.Query) -> SelectQ<T>
pub fn SelectQ.order_by<T>(move q: SelectQ<T>, move ord: sql.Query) -> SelectQ<T>
pub fn SelectQ.group_by<T, U, C: ColumnRef<U>>(move q: SelectQ<T>, col: C) -> SelectQ<T>
pub fn SelectQ.having<T>(move q: SelectQ<T>, move pred: sql.Query) -> SelectQ<T>
pub fn SelectQ.limit<T>(move q: SelectQ<T>, n: u64) -> SelectQ<T>
pub fn SelectQ.offset<T>(move q: SelectQ<T>, n: u64) -> SelectQ<T>
pub fn SelectQ.first<T>(move q: SelectQ<T>) -> SelectQ<T>          // sets limit = 1
pub fn SelectQ.count<T>(move q: SelectQ<T>) -> SelectQ<u64>        // COUNT(*); clears distinct/order/limit/offset; compound -> Usage
pub fn SelectQ.join<T>(move q: SelectQ<T>, table: sql.Query, alias: str, on: sql.Query) -> SelectQ<T>       // INNER JOIN
pub fn SelectQ.left_join<T>(move q: SelectQ<T>, table: sql.Query, alias: str, on: sql.Query) -> SelectQ<T>  // LEFT JOIN
pub fn SelectQ.with<T>(move q: SelectQ<T>, move cte_def: Cte) -> SelectQ<T>
pub fn SelectQ.union<T>(move q: SelectQ<T>, other: SelectQ<T>) -> SelectQ<T>         // also union_all, intersect, intersect_all, except, except_all
pub fn SelectQ.with_prepare<T>(move q: SelectQ<T>, mode: sql.PrepareMode) -> SelectQ<T>

pub fn asc<T, C: ColumnRef<T>>(col: C) -> sql.Query          // sql.asc -> explicit NULLS LAST
pub fn desc<T, C: ColumnRef<T>>(col: C) -> sql.Query         // sql.desc -> explicit NULLS LAST
pub fn order<T, C: ColumnRef<T>>(col: C, dir: sql.Dir, nulls: sql.Nulls) -> sql.Query
pub fn exists<U>(sub: SelectQ<U>) -> sql.Query
pub fn in_subquery<T, C: ColumnRef<T>, U>(col: C, sub: SelectQ<U>) -> sql.Query

pub fn SelectQ.to_query<T>(q: SelectQ<T>) -> sql.Query
pub fn SelectQ.to_query_for<T>(q: SelectQ<T>, dialect: sql.Dialect) -> sql.Query
pub fn SelectQ.build<T>(q: SelectQ<T>, dialect: sql.Dialect) -> (str, Vec<sql.Val>) fails { sql.Error }
pub fn SelectQ.to_sql<T>(q: SelectQ<T>, dialect: sql.Dialect) -> str fails { sql.Error }
```
[VERIFIED: `$PROBE/src/sql_select_probe.blood` + 25 golden/edge/SQLite-исполняемых тестов в `sql_select_probe_tests.blood`, `sql_more_probe_tests.blood`, `sql_sqlite_probe_tests.blood`, `sql_consumer_probe_tests.blood`]

#### Решения по семантике API (probe-verified)
- **`select`/`select_as`:** первый explicit вызов заменяет default-проекции (просто потому что `projs` пуст до первого вызова, а render использует `projs`, если непуст, иначе `default_projs`); последующие добавляют. Поэтому `from_as("u").select(col_as(...))` не дублирует `cols_as`. `select_query` добавляет сырой `sql.Query` (escape hatch; например `T.cols_as("u")` одной проекцией).
- **`.where`/`.having`/`.order_by`/`.group_by`:** `.where`/`.having` пустой `Query` (`is_empty()`) игнорируют; errored Query не пуст → попадает в список и даёт deferred ошибку на build. `.order_by(empty)` игнорируется на render (`sql.order_by` возвращает пустой). `.group_by(col)` добавочный (chain = несколько колонок).
- **`first()`** ставит `limit_n = Some(1)` (перекрывает ранее заданный limit). **`count()`** возвращает `SelectQ<u64>`, проекция = `COUNT(*)`, очищает `distinct_flag`, `orders`, `limit_n`, `offset_n`; сохраняет `from`, `joins`, `wheres`, `groups`, `havings`, `ctes`; для compound (`first_arm` Some) — deferred `Error.Usage`. [VERIFIED: `$PROBE/src/sql_more_probe_tests.blood` test `more probe limits overflow and count`]
- **Compound set ops:** `union(q, other)`/... рендерит `other` через `render_body` (без его order/limit/cte) и кладёт в `rest`; первый arm — `render_body(q)`. Ограничения operand: `other.first_arm`/`other.ctes`/`has_tail(other)` → deferred `Usage`; `has_tail(q)` (при single mode) → `Usage`; `other` compound → `Usage` (не вкладываем). Внешние `order_by`/`limit`/`offset` применяются ко всему compound. `to_query_for`/`build` рендерят `arm1 <op> arm2 ... [ORDER BY ...] [LIMIT/OFFSET ...]`. [VERIFIED: `$PROBE/src/sql_select_probe_tests.blood`]
- **Dialect gates в `build`:** `check_gates` (deferred `q.err` → fail; `IntersectAll`/`ExceptAll` + `Dialect.Sqlite` → `Error.Usage`), затем `render_full(Some(dialect)).build(dialect)?`, затем `params.len() > dialect.caps().max_bind_params` → `Error.Usage`. `to_sql` = `build(...)` без params. `build`/`to_query`/`to_sql` берут `q` read-borrow — один `SelectQ` можно рендерить в оба диалекта без clone. `build` не применяет `with_prepare` к возвращаемой строке (mode хранится в Query из `to_query()`/`to_query_for(dialect)`). [VERIFIED: `$PROBE`]
- **Offset-only:** `build(.Sqlite)` → ` LIMIT -1 OFFSET ` + bind(u64); `build(.Postgres)`/`.Duckdb` → ` OFFSET ` + bind; `build(.Mysql)` → ` LIMIT 18446744073709551615 OFFSET ` + bind (literal; вне v1); `to_query()` (dialect-neutral) → ` LIMIT ` + bind(i64::MAX `9223372036854775807`) + ` OFFSET ` + bind(offset). `limit`+`offset` → ` LIMIT ? OFFSET ?` (оба bind) на всех диалектах. `limit`/`offset` значения связываются через `push_to_val(u64)`; `u64 > i64::MAX` → deferred `Error.Usage`. [VERIFIED: `$PROBE`]
- **NULL/Option semantics (document in docs/contract.md):**
  - `eq(col_nullable, Option.None)` → `col IS NULL`; `ne(col_nullable, Option.None)` → `col IS NOT NULL`; `Some(v)` → `op ?` bound `v`.
  - `lt/le/gt/ge(col_nullable, Option.None)` → deferred `Error.Usage` (никогда не рендерит `op NULL`); `between` с любым `None` → deferred `Usage`; `Some` связывается.
  - `eq/ne` для non-nullable `Col<T>` с `Option<...>` не компилируются (type_argument); `Col<Option<U>>` с голым `U` не компилируется (нужно `Option.Some(v)`/`Option.None`) — строгая привязка типа (D-03). `in_list(col_nullable, [Option<U>])` связывает `NULL`-элементы (стандартная 3VL pkg/sql); пустой `[]` → `1 = 0`/`1 = 1`.
  - `col`-to-`col`: второй аргумент `sql.Col<T>`/`Expr<T>` реализует `Operand<T>` → `col1 = col2` (без bind). Требуется одинаковый `T` (nullable vs non-nullable колонки напрямую не сравниваются; см. Open Questions).
  - `and`/`or` используют `sql.and_all`/`or_all` (2+ части → `(p1) AND (p2)`; одна — без скобок; пустые пропускаются); `not(empty)` → empty; errored → error preserved; `where_if(cond, pred)` при `false` возвращает empty (или errored pred, если pred errored — ошибка не теряется); `opt(None, f)` не вызывает `f`.
  - `not_like` строит `col NOT LIKE ?` (валидирует `col` через `ColumnRef`, паттерн bind).
- **`CASE`:** `case_of(base)` → simple: `CASE <base> WHEN <v> THEN <r> ... [ELSE <e>] END`; `case_when(cond, r)` → searched: `CASE WHEN <cond> THEN <r> ... [ELSE <e>] END`; `end()` → `Expr<Option<T>>` (без ELSE, SQL NULL-able); `else_(r)` → `Expr<T>`. Все WHEN-значения/THEN/ELSE рендерятся через `Operand<T>.write_expr` (литералы → `?`, колонки/выражения → текст). [VERIFIED: `$PROBE`]
- **Subquery/CTE composition:** `exists`/`in_subquery` принимают `SelectQ<U>` и вставляют `sub.to_query()` (dialect-neutral portable); коррелированные запросы используют `col_as(col, "outer_alias")`; `Cte.body` хранит `sub.to_query()`; `with` order = order in `WITH`; `from_cte` name валидируется `push_ident`. [VERIFIED: `$PROBE`]

### Pattern 1: Typed expression + operand traits over `sql.Query`
**What:** `Expr<T>`/`sql.Col<T>` реализуют `ColumnRef<T>` (левая часть предиката, проекция, group, aggregate) и `Operand<T>` (правая часть предиката/арифметика/аргументы CASE). `sql.Col<T>` даёт `"name"`; `col_as` — `"alias"."name"` (через `Col.of`, static-shape); `val(x)` — bind `?`; `Option<U>` — null-aware сравнение.
**When to use:** любой typed predicate/expression; custom `ToVal` тип может реализовать `Operand<T>`/`ColumnRef<T>` или обернуться `val(x)`.
**Example (probe-verified):**
```blood
let pred = linq.sql.and(
    linq.sql.eq(PUser.c().bio, Option<str>.None),        // "bio" IS NULL
    linq.sql.gt(linq.sql.lower(PUser.c().email), "a")    // LOWER("email") > ?
)
let e = linq.sql.coalesce(PUser.c().bio, Option<str>.Some("n/a"))   // COALESCE("bio", ?)
let c = linq.sql.case_when(linq.sql.gt(PUser.c().age, 18i64), "adult")
    .when(linq.sql.lt(PUser.c().age, 13i64), "child")
    .else_("teen")
```
**Note:** trait `Operand<T>` объявлен с `write_expr` и `write_cmp`; primitive impls вызывают `b.push_to_val(x)` через 1-line helper; `Option<U>` impl мапит `Eq/Ne` None на `IS NULL`/`IS NOT NULL`, ordering None → `record_error(sql.Error.Usage)`, `write_expr` None → `push_val(sql.Val.Null)`. [VERIFIED: `$PROBE/src/sql_core_probe.blood:42-125` golden SQL in `sql_expr_probe_tests.blood`]

### Pattern 2: Move-chain `SelectQ<T>` with deferred errors
**What:** `SelectQ<T>` — affine move-only builder (не `Copy`), методы возвращают новый/тот же move-owner; `build`/`to_query`/`to_sql` — read-borrow, поэтому `q.build(.Sqlite)` и `q.build(.Postgres)` работают на одном `q`. Ошибки не прерывают построение: `sql.Query` несёт deferred `err`, `SelectQ.err` хранит собственные проверки (`Usage`); первая ошибка проявляется на `build`/`to_sql` (или `to_query().is_ok() == false`).
**Example:**
```blood
let q: linq.sql.SelectQ<PUser> = linq.sql.from<PUser>()
    .select(PUser.c().id)
    .select_as(linq.sql.lower(PUser.c().email), "email_lower")
    .where(linq.sql.eq(PUser.c().bio, Option<str>.None))
    .where(linq.sql.in_list(PUser.c().id, [1i64, 2i64]))
    .order_by(linq.sql.desc(PUser.c().id))
    .limit(5)
let (sqlite_sql, sqlite_params) = q.build(.Sqlite)?    // q читается (не move)
let (pg_sql, pg_params) = q.build(.Postgres)?
```
[VERIFIED: `$PROBE/src/sql_select_probe_tests.blood` test `select probe basic`]

### Pattern 3: Rendering only through public `QueryBuilder`/`Query.build`
**What:** `render_full`/`render_body`/`join_query`/базовые предикаты используют `sql.begin(holes_hint, bytes_hint)` + `.lit(fixed_token)` + `.push_query(q)` + `.push_to_val(x)`/`.push_val(Val)` + `.push_ident(name)` + `.record_error(err)` + `.finish()`. Никаких `str`-конкатенаций SQL/placeholder-ов; placeholder rebasing и quoting — целиком `sql.Query.build(dialect)`. Фиксированные SQL-токены (`SELECT `, ` FROM `, `INNER JOIN `, ` ON `, ` UNION ALL `, ` CASE `, ` WHEN `, и т.п.) — статические литералы; пользовательские значения — только holes; идентификаторы — `Col`/`Col.of`/`push_ident`/`sql.ident`.
**Note:** `sql.frag` в linq-реализации используется только для `*` (`sql.frag("*")` в `from_query`/`from_cte`/`from_subquery`) и `COUNT(*)` (`sql.frag("COUNT(*)")`); `sql.unsafe_raw` не используется вовсе. `sql.frag("")` — пустой Query для `opt`/`where_if`/`not(empty)`. [VERIFIED: `$PROBE/src/sql_select_probe.blood`; `$PROBE/src/sql_core_probe.blood`]

### Pattern 4: Composition for CTE / subquery / set-op
**What:** Всё расширение строится вставкой готовых `sql.Query` (`push_query`) либо хранением `first_arm`/`rest` (set ops) в `SelectQ<T>`; никаких новых `Query`-полей. `push_query` сам перебазирует `$n` и индексы holes, проверяет инварианты и пробрасывает deferred error; `Query.build` применяет clause-joiner guard-ы и quote-ит ident-holes. [VERIFIED: `$SQLSRC/query.blood:246-279`; `$PROBE` golden CTE/subquery/union]

### Pattern 5: Golden SQL + compile-fail + silent-noop edge tests
**What:** Для каждой формы — таблица ожидаемого SQL + `Vec<sql.Val>` для `.Sqlite` и `.Postgres` (pure build, без `provide`); edge-тесты (`None`, empty IN/NOT IN, invalid alias, empty clauses, compound restrictions, bind-limit boundary); smoke-исполнение части форм через `sql.sqlite.Memory`; `sql.Recorder(.Postgres)` сверяет recorded SQL/params с golden; отдельный `namespace consumer` тест — qualified `linq.sql.*` доступен снаружи.
**Compile-fail (negative) проверки:** `$NEG` показывает, что `eq(Col<i64>, "x")`, `eq(Col<Option<str>>, "x")`, `eq(Col<i64>, Option<i64>.None)`, `like(Col<i64>, ...)`, `lower(Col<i64>)`, `gt(count_all(), 1i64)`, `add(Col<i64>, "x")` не компилируются (`type_argument` / `trait_impl: no impl of linq.sql.TextKind for i64`). В проектном `blood test` нет compile-fail harness, поэтому эти ограничения фиксируются в docs + probe-отчёте (или в тестах через type-level комментарий; не обязательно автоматизировать). [VERIFIED: `$NEG`; `$PROBE`]

### Anti-Patterns to Avoid
- **String-concatenated SQL / ручной placeholder counter:** теряет quoting, `$n` rebasing, deferred errors и lexical guards; всегда `sql.QueryBuilder`/`Query.build`. [VERIFIED: `$SQLSRC`; STACK]
- **`sql.frag`/`unsafe_raw` с динамическим/пользовательским вводом:** только фиксированные токены; идентификаторы — `Col`/`Col.of`/`push_ident` (валидированы). [VERIFIED: `$SQLSRC/query.blood:370-394`; 05-CONTEXT.md:30]
- **`sql.eq(col, Option.None)` из pkg/sql напрямую:** рендерит `= ?` с `Val.Null` (всегда UNKNOWN); в `linq.sql` — только `linq.sql.eq`/`Operand`/`eq_opt`-семантика. [VERIFIED: `$SQLSRC/clause.blood:215-220`; probe]
- **Bare `T.c().col` в alias/join запросе:** `sql.Col<T>` рендерит только `"name"` (без table/alias) → ambiguous column в join; использовать `col_as(c, alias)`/`Col.of`. [VERIFIED: `$SQLSRC/table.blood:72-82`; probe golden]
- **`sql.in_list(...)` с переменным списком без учёта `max_bind_params`:** build должен отклонять превышение (наша проверка) или Phase 6 — chunked execution (`sql.load_many_chunked`). [VERIFIED: probe bind-limit test; `$PGSRC/convert.blood:254-260`]
- **Полагаться на `ORDER BY` без `NULLS`/tie-breaker:** `sql.asc/desc` задают `NULLS LAST`, но SQL-порядок без уникального `ORDER BY` недетерминирован; для пагинации добавлять tie-breaker (например, PK). [VERIFIED: `$SQLSRC/clause.blood:333-345`; PITFALLS 8]
- **`SELECT *`/duplicate column names для `sql.Row`:** `@derive(sql.Row)` падает `Decode` на дубликатах/пропущенных колонках; в join/CTE/подзапросах — явные проекции с алиасами (`col_as`, `select_as`). [VERIFIED: PITFALLS 9; `$SQLSRC/row.blood`]
- **Ожидать auto prepared-cache для alias/CTE/IN-list:** `push_ident`/`sql.ident`/`in_list` dynamic-shape; использовать типизированные `Col`/`Col.of`/`T.cols_as` (static) и `with_prepare(Always)` где нужно. [VERIFIED: `$SQLSRC/query.blood:200-211,392-418`; `$SQLSRC/table.blood:59-70`]

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---|---|---|---|
| SQL text/placeholder/quoting/dialect rendering | Своя сборка строк, quote-функции, конвертация `?`→`$1` | `sql.QueryBuilder` (`begin`/`lit`/`push_query`/`push_to_val`/`push_ident`/`finish`) + `sql.Query.build(dialect)` | pkg/sql уже даёт deferred errors, holes rebasing, guard-проверки комментариев/кавычек, MySQL/SQLite/PG quoting; протестировано в 0.0.23. [VERIFIED: `$SQLSRC/query.blood`] |
| Identifier validation/quoting | Своя regex/quote | `sql.validate_ident` (через `push_ident`/`sql.ident`/`Col.of`/`T.cols_as`) | Единая грамматика `^[A-Za-z_][A-Za-z0-9_]*$` ≤128, deferred `Error.Usage`, dialect quotes. [VERIFIED: `$SQLSRC/lex.blood:5,77-84`; `$SQLSRC/table.blood:59-70`] |
| Parameter encoding (`Val`, Option, u64 range, BLOB) | Свой `Val`/конвертеры | `sql.ToVal` + `push_to_val`/`push_val` (`sql.Val`) | `u64 > i64::MAX` → `Usage`, `Option.None` → `Val.Null`, `Vec<u8>` → single BLOB; единый тип для Golden params. [VERIFIED: `$SQLSRC/value.blood`; `pkg.sig`] |
| Typed table/column metadata, DDL, migrations | Второй schema/derive/migrate | `@derive(sql.Table)` + `sql.migrate` | D-01; `T.c()/pk()/table()/cols()/cols_as()/table_name()/pk_column()/create_table_sql()` генерируются pkg/sql. [VERIFIED: `$SQLSRC/table.blood:394-447`] |
| Empty IN / NOT IN semantics, `and_all`/`or_all` parenthesization, `where_all` skip-empty, `opt`, order suffix | Свои условия/склейка «вручную» | `sql.in_list`/`not_in_list`/`and_all`/`or_all`/`where_all`/`opt`/`order`/`asc`/`desc`/`order_by`/`join_queries` | pkg/sql уже обрабатывает `1 = 0`/`1 = 1`, 3VL-NULL, guard-маркеры, `NULLS LAST`; лин-слой только типизирует и добавляет Option-маппинг/`between`/`not_like`/`not`. [VERIFIED: `$SQLSRC/clause.blood`] |
| Row decode (`sql.Row`) / Patch / Tx / Recorder / Db | Свой row decoder/test double/tx | `@derive(sql.Row)`/Table (Phase 6 execution), `sql.Patch`/`FieldPatch` (Phase 6), `sql.Recorder(dialect)` (Phase 5 tests) | pkg/sql 0.1.0 уже имеет всё; Phase 5 только golden build + Recorder assertions. [VERIFIED: `$SQLSRC`; 05-CONTEXT.md:30] |
| Prepared-statement cache shape | Свой флаг кэша | `sql.Query` `static_shape`/`PrepareMode`, `SelectQ.with_prepare` | pkg/sql сам решает `stmt_id`; `with_prepare(Always/Never/Auto)` доступен на Query и проброшен в `SelectQ.with_prepare`. [VERIFIED: `$SQLSRC/query.blood:429-442,668-674`; `$PROBE` consumer prepare test] |

## Golden SQL Probe Results (exact SQL + params; pure build)

Ниже — фактические результаты `q.build(dialect)` из `$PROBE` (params сокращены: `I(n)=Val.Int(n)`, `T(s)=Val.Text(s)`, `R(f)=Val.Real(f)`; `?`/`$n` — по диалекту). Полные ожидания — в тест-файлах probe (`sql_expr_probe_tests.blood`, `sql_select_probe_tests.blood`, `sql_more_probe_tests.blood`). [VERIFIED: `$PROBE` — 161/161 dev+release]

| Shape | `.Sqlite` SQL | `.Sqlite` params | `.Postgres` SQL | `.Postgres` params |
|---|---|---|---|---|
| `from<PUser>()` default | `SELECT "id", "email", "bio", "age" FROM "users"` | `[]` | same (no placeholders) | `[]` |
| `where(eq(id, 7i64))` | `SELECT "id", "email", "bio", "age" FROM "users" WHERE "id" = ?` | `[I(7)]` | `... WHERE "id" = $1` | `[I(7)]` |
| 2× `where` | `... FROM "users" WHERE ("id" = ?) AND ("age" > ?)` | `[I(7), I(18)]` | `... WHERE ("id" = $1) AND ("age" > $2)` | same values |
| `eq(bio, None)` / `ne(bio, None)` | `"bio" IS NULL` / `"bio" IS NOT NULL` | `[]` | same | `[]` |
| `eq(bio, Some("x"))` | `"bio" = ?` | `[T("x")]` | `"bio" = $1` | `[T("x")]` |
| `gt(bio, None)` (ordering) | build error `sql.Error.Usage` | — | build error `sql.Error.Usage` | — |
| `in_list(id, [1,2,3])` | `"id" IN (?, ?, ?)` | `[I(1),I(2),I(3)]` | `"id" IN ($1, $2, $3)` | same |
| `in_list(id, [])` / `not_in_list(id, [])` | `1 = 0` / `1 = 1` | `[]` | same | `[]` |
| `between(age, 18, 30)` | `"age" BETWEEN ? AND ?` | `[I(18),I(30)]` | `"age" BETWEEN $1 AND $2` | same |
| `between(bio, None, Some("z"))` | build error `Usage` | — | build error `Usage` | — |
| `like(email, "%a%")` / `not_like(email, "%a%")` | `"email" LIKE ?` / `"email" NOT LIKE ?` | `[T("%a%")]` | `... $1` | same |
| `is_null(bio)` / `is_not_null(email)` | `"bio" IS NULL` / `"email" IS NOT NULL` | `[]` | same | `[]` |
| `and(eq(id,1), gt(age,18))` | `("id" = ?) AND ("age" > ?)` | `[I(1),I(18)]` | `("id" = $1) AND ("age" > $2)` | same |
| `or(...)` / `not(eq(id,1))` | `("id" = ?) OR ("id" = ?)` / `NOT ("id" = ?)` | — | `... $1 ...` / `NOT ("id" = $1)` | — |
| `select(id).select_as(email, "e_mail").distinct()` | `SELECT DISTINCT "id", "email" AS "e_mail" FROM "users"` | `[]` | same | `[]` |
| `from_as<PUser>("u")` | `SELECT "u"."id", "u"."email", "u"."bio", "u"."age" FROM "users" AS "u"` | `[]` | same | `[]` |
| `from_as("u")` + `where(eq(col_as(id,"u"), 3i64))` | `... WHERE "u"."id" = ?` | `[I(3)]` | `... WHERE "u"."id" = $1` | `[I(3)]` |
| `order_by(order(bio, .Desc, .First)).order_by(desc(age))` | `... ORDER BY "bio" DESC NULLS FIRST, "age" DESC NULLS LAST` | `[]` | same | `[]` |
| `limit(10).offset(20)` | `... LIMIT ? OFFSET ?` | `[I(10), I(20)]` | `... LIMIT $1 OFFSET $2` | same |
| `offset(5)` (offset-only) | `... LIMIT -1 OFFSET ?` | `[I(5)]` | `... OFFSET $1` | `[I(5)]` |
| `q.to_query()` for `offset(5)` | `... LIMIT ? OFFSET ?` | `[I(9223372036854775807), I(5)]` | `... LIMIT $1 OFFSET $2` | same |
| `first()` | `... LIMIT ?` | `[I(1)]` | `... LIMIT $1` | `[I(1)]` |
| `count()` helper | `SELECT COUNT(*) FROM "users" WHERE "age" > ?` | `[I(18)]` | `... WHERE "age" > $1` | `[I(18)]` |
| inner join (aliases `u`,`o`, typed on) | `SELECT "u"."email", "o"."total" AS "total" FROM "users" AS "u" INNER JOIN "orders" AS "o" ON "o"."user_id" = "u"."id"` | `[]` | same | `[]` |
| left join with `and(...)` + param | `... LEFT JOIN "orders" AS "o" ON ("o"."user_id" = "u"."id") AND ("o"."total" > ?)` | `[R(10.0)]` | `... > $1` | `[R(10.0)]` |
| `group_by(user_id)` + `having(count_all()>1u64)` + `having(sum(total)>100.0)` + `select_as(sum,"total_sum")` + `select_as(count_all,"n")` | `SELECT "user_id", SUM("total") AS "total_sum", COUNT(*) AS "n" FROM "orders" GROUP BY "user_id" HAVING (COUNT(*) > ?) AND (SUM("total") > ?)` | `[I(1), R(100.0)]` | `... HAVING (COUNT(*) > $1) AND (SUM("total") > $2)` | same |
| CTE single (`active`) | `WITH "active" AS (SELECT "id", "email" AS "email" FROM "users" WHERE "age" = ?) SELECT "id", "email" FROM "active" WHERE "id" = ?` | `[I(18), I(5)]` | `... WHERE "age" = $1) ... WHERE "id" = $2` | same |
| CTE multiple (`a` then `b` referencing `a`) | `WITH "a" AS (SELECT "id" FROM "users" WHERE "age" > ?), "b" AS (SELECT "id" FROM "a") SELECT "id" FROM "b"` | `[I(18)]` | `... $1 ...` | same |
| `IN (SELECT ...)` | `SELECT "id", "email", "bio", "age" FROM "users" WHERE "id" IN (SELECT "user_id" FROM "orders" WHERE "total" > ?)` | `[R(10.0)]` | `... IN (... > $1)` | same |
| `EXISTS` correlated | `SELECT "u"."id" FROM "users" AS "u" WHERE EXISTS (SELECT "id" FROM "orders" AS "o" WHERE "o"."user_id" = "u"."id")` | `[]` | same | `[]` |
| `not(exists(...))` | `... WHERE NOT (EXISTS (...))` | — | same | — |
| `union` / `union_all` / `intersect` / `except` | `SELECT "id" FROM "users" UNION SELECT "id" FROM "orders"` (etc.) | `[]` | same | `[]` |
| `union(...).order_by(asc(id)).limit(5)` | `... UNION ... ORDER BY "id" ASC NULLS LAST LIMIT ?` | `[I(5)]` | `... LIMIT $1` | `[I(5)]` |
| `intersect_all`/`except_all` | build error `Usage` на `.Sqlite` (SQLite не поддерживает ALL для INTERSECT/EXCEPT) | — | `SELECT ... INTERSECT ALL SELECT ...` / `EXCEPT ALL` | `[]` |
| arithmetic `add(age, 1i64)`; `mul(add(age,1),2)` | `("age" + ?)`; `(("age" + ?) * ?)` | `[I(1)]`; `[I(1), I(2)]` | same with `$n` | same |
| `lower(email)`, `upper(bio)`, `coalesce(bio, Some("n/a"))` | `LOWER("email")`, `UPPER("bio")`, `COALESCE("bio", ?)` | `[T("n/a")]` | `... $1` | same |
| searched `CASE` (`gt(age,18)->"adult"`, `lt(age,13)->"child"`, else "teen") | `CASE WHEN "age" > ? THEN ? WHEN "age" < ? THEN ? ELSE ? END` | `[I(18),T("adult"),I(13),T("child"),T("teen")]` | `$1..$5` | same |
| simple `CASE` (`case_of(age).when(18,"adult").when(13,"teen").else_("child")`) | `CASE "age" WHEN ? THEN ? WHEN ? THEN ? ELSE ? END` | `[I(18),T("adult"),I(13),T("teen"),T("child")]` | `$1..$5` | same |
| `case_when(...).end()` / `SimpleCaseR.end()` | `CASE ... END` (без ELSE); тип `Expr<Option<T>>` | — | same | — |
| aggregate over expression `sum(add(age,1i64))` | `SUM(("age" + ?))` | `[I(1)]` | `SUM(("age" + $1))` | same |

## Code Examples (compiled on Blood 0.0.23)

### 1) Typed table + SELECT build (no DB)
```blood
@derive(sql.Table, Eq, Show)
@sql.Table(name: "users")
pub struct User {
    pub id: i64,
    pub email: str,
    pub bio: Option<str>,
    pub age: i64
}

let q: linq.sql.SelectQ<User> = linq.sql.from<User>()
    .select(User.c().id)
    .select_as(User.c().email, "email")
    .where(linq.sql.eq(User.c().bio, Option<str>.None))
    .where(linq.sql.ge(User.c().age, 18i64))
    .order_by(linq.sql.desc(User.c().id))
    .limit(10)
let (sql_text, params) = q.build(.Sqlite)?          // pure build, no provide, no DB
let preview: str = q.to_sql(.Postgres)?             // SELECT ... LIMIT $3
```
[VERIFIED: `$PROBE/src/sql_select_probe_tests.blood` + `sql_probe_tests.blood` fixtures]

### 2) Predicates, Option/3VL, `opt` / `where_if`
```blood
let p1 = linq.sql.eq(User.c().bio, Option<str>.Some("bio"))      // "bio" = ?
let p2 = linq.sql.eq(User.c().bio, Option<str>.None)             // "bio" IS NULL
let p3 = linq.sql.ne(User.c().bio, Option<str>.None)             // "bio" IS NOT NULL
let p4 = linq.sql.between(User.c().age, 18i64, 30i64)            // "age" BETWEEN ? AND ?
let p5 = linq.sql.in_list(User.c().id, [1i64, 2i64])             // "id" IN (?, ?)
let empty: [i64] = []
let p6 = linq.sql.in_list(User.c().id, empty)                    // 1 = 0
let p7 = linq.sql.not_in_list(User.c().id, empty)                // 1 = 1
let p8 = linq.sql.not_like(User.c().email, "%a%")                // "email" NOT LIKE ?
let p9 = linq.sql.and(p1, linq.sql.gt(User.c().age, 18i64))      // ("bio" = ?) AND ("age" > ?)

// column-to-column (same T): second operand is sql.Col<T> / Expr<T>
let join_pred = linq.sql.eq(
    linq.sql.col_as(Order.c().user_id, "o"),
    linq.sql.col_as(User.c().id, "u")
)                                                                // "o"."user_id" = "u"."id"
let no_filter = linq.sql.opt(Option<i64>.None, { v => linq.sql.eq(User.c().age, v) }) // empty Query
let maybe = linq.sql.opt(Option<i64>.Some(5), { v => linq.sql.eq(User.c().age, v) })  // "age" = ? [5]
let cond = linq.sql.where_if(false, linq.sql.eq(User.c().id, 1i64))                   // empty Query
```
(Все выражения выше компилировались и проверялись golden-тестами в `$PROBE/src/sql_expr_probe_tests.blood`; `join_pred` — в `sql_select_probe_tests.blood`.)

### 3) Joins, grouping/aggregates, CTE, subqueries, set ops
```blood
let on_cond = linq.sql.eq(
    linq.sql.col_as(Order.c().user_id, "o"),
    linq.sql.col_as(User.c().id, "u")
)
let joined = linq.sql.from_as<User>("u")
    .join(Order.table(), "o", on_cond)
    .select(linq.sql.col_as(User.c().email, "u"))
    .select_as(linq.sql.col_as(Order.c().total, "o"), "total")

let grouped = linq.sql.from<Order>()
    .select(Order.c().user_id)
    .select_as(linq.sql.sum(Order.c().total), "total_sum")
    .select_as(linq.sql.count_all(), "n")
    .group_by(Order.c().user_id)
    .having(linq.sql.gt(linq.sql.count_all(), 1u64))
    .order_by(linq.sql.desc(linq.sql.count_all()))

let active = linq.sql.from<User>()
    .select(User.c().id)
    .where(linq.sql.gt(User.c().age, 18i64))
let cte_q = linq.sql.from_cte<User>("active")
    .select(User.c().id)
    .with(linq.sql.cte("active", active))

let sub = linq.sql.from<Order>()
    .select(Order.c().user_id)
    .group_by(Order.c().user_id)
let in_q = linq.sql.from<User>()
    .select(User.c().id)
    .where(linq.sql.in_subquery(User.c().id, sub))
let ex = linq.sql.from_as<Order>("o")
    .select(Order.c().id)
    .where(linq.sql.eq(linq.sql.col_as(Order.c().user_id, "o"), linq.sql.col_as(User.c().id, "u")))
let exists_q = linq.sql.from_as<User>("u")
    .select(linq.sql.col_as(User.c().id, "u"))
    .where(linq.sql.exists(ex))

let q1 = linq.sql.from<User>().select(User.c().id)
let q2: linq.sql.SelectQ<User> = linq.sql.from_query<User>(Order.table()).select(Order.c().user_id)
let union_q = q1.union(q2).order_by(linq.sql.asc(User.c().id)).limit(10)
```
[VERIFIED: `$PROBE/src/sql_select_probe_tests.blood`, `sql_more_probe_tests.blood`, `sql_sqlite_probe_tests.blood` (SQLite execution of join/group/CTE/in-subquery/EXISTS/union/intersect/except)]

### 4) `sql.Recorder` verification (no DB) + SQLite Memory smoke
```blood
test "recorder" {
    provide { sql.Recorder(.Postgres) } {
        let q = linq.sql.from<User>().where(linq.sql.eq(User.c().id, 11i64)).first()
        let rows: Vec<User> = q.to_query().query_as<User>()?      // Recorder returns empty Rows
        let calls: Vec<sql.RecordedCall> = sql.RecorderCtrl.calls()  // [Dialect, Query{sql, params}]
        match calls[1] {
            sql.RecordedCall.Query { sql: got_s, params: got_p } => {
                let (want_s, want_p) = q.build(.Postgres)?
                std.test.assert_eq("recorder sql", got_s, want_s)     // SELECT ... WHERE "id" = $1 LIMIT $2
                std.test.assert_eq("recorder params", got_p, want_p)
            },
            _ => assert false
        }
    }
}

test "sqlite smoke" {
    provide { std.sys.Clock.Fixed, sql.sqlite.Memory } {
        sql.exec_script(User.create_table_sql(.Sqlite))?
        // INSERT ...; затем:
        let q = linq.sql.from<User>().where(linq.sql.eq(User.c().bio, Option<str>.None))
        let (s, p) = q.build(.Sqlite)?
        let rows = sql.query_as<User>(s, p)?   // free helper takes (str, [Val]); Query.query_as<T>() needs { sql.Db }
    }
}
```
[VERIFIED: `$PROBE/src/sql_select_probe_tests.blood` test `select probe recorder`; `$PROBE/src/sql_sqlite_probe_tests.blood`; `$SQLSRC/recorder.blood:4-55,185-201`]

### 5) CASE / scalar / aggregate expressions
```blood
let adult = linq.sql.case_when(linq.sql.gt(User.c().age, 18i64), "adult")
    .when(linq.sql.lt(User.c().age, 13i64), "child")
    .else_("teen")                                          // CASE WHEN "age" > ? THEN ? ... ELSE ? END
let age_band = linq.sql.case_of(User.c().age)
    .when(18i64, "adult").when(13i64, "teen").else_("child")
let nullable_case = linq.sql.case_when(linq.sql.gt(User.c().age, 18i64), "adult").end() // Expr<Option<str>>
let total = linq.sql.add(linq.sql.col(User.c().age), 1i64)   // ("age" + ?)
let name = linq.sql.coalesce(linq.sql.lower(User.c().email), "n/a") // COALESCE(LOWER("email"), ?) — оба str
let cnt = linq.sql.count_all()                                // COUNT(*)
let by_user = linq.sql.from<Order>()
    .select_as(linq.sql.sum(linq.sql.add(Order.c().total, 0.0f64)), "s")
    .group_by(Order.c().user_id)
```
[VERIFIED: `$PROBE/src/sql_expr_probe_tests.blood`, `sql_more_probe_tests.blood`]

## State of the Art

| Old / stale statement | Current 0.0.23 truth | Impact |
|---|---|---|
| `STACK.md`/`AGENTS.md`: `sql.pg` «never a dependency / consumer-supplied only» | `package.blood:14` has `sql.pg` in `test_deps` with caps `[.Clock,.Fs,.Net,.Random]` + grants; `blood check`/lock/test green; runtime `deps` only `sql` | Docs Phase 5 must say test-only (golden/live), not consumer-only; no manifest change needed. [VERIFIED: package.blood:1-22; `$PROBE`] |
| D-08 / PITFALLS 11: PostgreSQL `max_bind_params` = 65,535 | PostgreSQL = **32,767** (`error.blood:46`; `$PGSRC/convert.blood:4-6` signed 16-bit max); MySQL/DuckDB = 65,535; SQLite = 32,766 | Bind-limit tests/gates must use 32,767 for PG (probe: 32,767 in_list passes PG, fails SQLite; 32,766 passes SQLite). |
| PITFALLS 11 wording «SQLite 32,766; PostgreSQL 65,535» | same correction above | docs/sql-builder.md table must be right. |
| PITFALLS 8: SQLite `LIKE` case-insensitive, PG case-sensitive | verified SQLite `ALICE%` matches `alice@…`; PG behavior from docs (case-sensitive; no `ILIKE` in v1) | Keep caveat in docs; no helper for `ilike` (SQLX-01). |
| old note: `sql.pg` needed for PostgreSQL tests | No server (`psql`/`postgres` absent); pure build `.Postgres` golden + `sql.Recorder(.Postgres)` suffice; `sql.pg` only compile-checked test dep | CI/no-server friendly; live PG optional Phase 6/CI. |
| old note: `sql.list([])` error, pkg has no `between`/`not_like` | confirmed; linq adds `between`/`not_like`/`not`/`eq` Option mapping via public QueryBuilder | design in this research. |
| `sql.Query` fields `priv` (clause.blood accesses internally) | external packages cannot access `Query`/`QueryBuilder` fields; only public methods; our builder never touches them | confirms D-02 «render via public QueryBuilder/Query.build only». [VERIFIED: `$SQLSRC/query.blood:53-70`; `$PROBE` compile] |

**Deprecated/outdated:** `sql.frag`/`unsafe_raw` с динамическим вводом; ручная сборка SQL; собственные schema/migrate; `sql.pg`/`pg`/`tls` как runtime deps; `caps: []`; `.` as cast syntax; `let mut`; `::<>` turbofish (в Blood 0.0.23 generic args пишутся `f<T>()`); `?` inside literal SQL via `.lit("...?")` (всегда holes). [VERIFIED: `$NEG`; `$PROBE`; AGENTS.md:212]

## Common Pitfalls

### Pitfall 1: `sql` vs `linq.sql` name shadowing внутри `namespace linq`
**What goes wrong:** в `namespace linq` (root, где живут тесты) вызовы `sql.eq(...)`, `sql.like(...)`, `sql.asc(...)`, `sql.order(...)`, `sql.in_list(...)`, `sql.opt(...)` разрешаются в **`linq.sql.*`** (дочерний namespace), а не в пакет `sql.*`; `sql.asc(sql.ident("u"))` даёт диагностику «this target takes 2 type arguments» (потому что `linq.sql.asc<T, C>` имеет 2 type-параметра), а `sql.eq(col, None)` рендерит `IS NULL` вместо `= ?`. В `namespace linq.sql` (исходники модуля) и `namespace consumer` `sql.*` — это пакет `sql`.
**Why:** relative namespace lookup сначала ищет дочерний namespace `linq.sql`, затем пакет `sql`.
**How to avoid:** в root-level тестах писать `linq.sql.*` для builder-функций и `sql.Val`/`sql.Dialect`/`sql.Query`/`sql.Recorder` для типов пакета; не вызывать pkg-функции с коллидирующими именами из `namespace linq` (или вынести такие проверки в `namespace consumer`). В `src/sql_*.blood` (`namespace linq.sql`) `sql.*` безопасно указывает на пакет.
**Warning signs:** непонятная `type_argument` ошибка про «2 type arguments»; неожиданный `IS NULL` вместо `= ?`; тест `sql_probe` может не компилироваться.
[VERIFIED: `$PROBE` initial failures; `$NEG`; `$PROBE/src/sql_probe_tests.blood` fixed expectation]

### Pitfall 2: `sql.eq(col, None)` рендерит `= ?` с `Val.Null` (3VL)
**What goes wrong:** `pkg/sql` `eq/ne/lt/...` принимает `Option<T>: ToVal`; `None` → `Val.Null` → `col = ?` (никогда не TRUE в WHERE). `ne(col, None)` исключает NULL-строки; `not_in_list` с NULL-элементом → UNKNOWN.
**Why:** pkg/sql `bin_op` не различает Option; документировано в `clause.blood:215-227`.
**How to avoid:** использовать `linq.sql.eq/ne` с `Operand<T>`: для `Col<Option<U>>` `None` → `IS NULL`/`IS NOT NULL`; `Some` → `op ?`; для ordering/between `None` → deferred `Error.Usage`. `in_list`/`not_in_list` оставляют 3VL-семантику pkg/sql (документировать; для исключения NULL использовать non-optional тип или фильтр `is_not_null`). Явно документировать 3VL в `docs/contract.md`.
**Warning signs:** в golden SQL `"col" = ?` с `Val.Null`; `NOT IN` с NULL-элементом; `ne` не возвращает NULL-строки (ожидаемо для SQL, но не для C# LINQ в памяти).
[VERIFIED: `$SQLSRC/clause.blood:215-227,277-298`; `$PROBE` Option tests]

### Pitfall 3: Bare `T.c().col` в joins/aliases (ambiguous column)
**What goes wrong:** `impl Column for Col<T>` emits `x.name` only (`builder_push_static_ident(mut b, x.name)`); поле `table` не используется. В `from_as("u").join(Order.table(), "o", eq(Order.c().user_id, User.c().id))` SQL будет `"user_id" = "id"` (ambiguous при одинаковых именах колонок). `from_as` default projections используют `T.cols_as("u")` (квалифицированы), но явный `.select(User.c().id)` после `from_as` даст bare `"id"`.
**Why:** `Col<T>` хранит table для метаданных; `Column` impl исторически рендерит только имя.
**How to avoid:** для alias/join-запросов использовать `linq.sql.col_as(c, "alias")` (static-shape `"alias"."name"` через `Col.of`) или `T.cols_as(alias)`/`select_query`; в `join` `on`-предикате — только `col_as(...)`; в golden тестах проверять, что `"o"."user_id" = "u"."id"`.
**Warning signs:** SQL без alias-префиксов в join; `ambiguous column name` при исполнении; неожиданное `"id"` в `select` после `from_as`.
[VERIFIED: `$SQLSRC/table.blood:59-82`; `$PROBE` join golden tests]

### Pitfall 4: Offset без LIMIT — диалектный синтаксис; `LIMIT NULL` не работает в SQLite
**What goes wrong:** `SELECT ... OFFSET n` — ошибка SQLite; `LIMIT NULL OFFSET n` — ошибка SQLite (проверено `sql.sqlite.Memory`), хотя PostgreSQL трактует `LIMIT NULL` как `LIMIT ALL`. `LIMIT -1` принимается SQLite (и bound `-1` тоже), но PostgreSQL отрицательный LIMIT не принимает на исполнении.
**Why:** SQLite grammar требует LIMIT вместе с OFFSET; PG отклоняет отрицательные значения.
**How to avoid:** `build(.Sqlite)` → `LIMIT -1 OFFSET ?`; `build(.Postgres)` → `OFFSET $n`; `to_query()` (neutral) → `LIMIT ? OFFSET ?` с bind `Val.Int(9223372036854775807)` (проверено SQLite; PG bigint max). Для исполнения в Phase 6 использовать `to_query_for(Db.dialect())`/dialect-aware build, не `to_query()`.
**Warning signs:** `OFFSET` или `LIMIT NULL` в `.Sqlite` SQL; negative `$1` в PG params.
[VERIFIED: `$PROBE/src/sql_probe_tests.blood` SQLite limit forms; `$PROBE/src/sql_select_probe_tests.blood` offset-only; CITED PG LIMIT docs]

### Pitfall 5: Bind-limit: реальные лимиты и бесполезность внутризапросного chunking
**What goes wrong:** `DialectCaps.max_bind_params`: SQLite **32,766**, PostgreSQL **32,767** (не 65,535!), MySQL/DuckDB 65,535. Разбиение одного `IN` на OR-чанки не уменьшает общее число параметров запроса (лимит SQLite/PG — на statement), поэтому не спасает от превышения; pkg/sql `in_list` сам лимит не проверяет.
**Why:** SQLite `SQLITE_MAX_VARIABLE_NUMBER` и PG wire 16-bit счётчик — на весь statement; `sql.pg` `MAX_PARAMS = 32,767` (`$PGSRC/convert.blood:4-6,254-260`).
**How to avoid:** `SelectQ.build(dialect)` проверяет `params.len() > caps.max_bind_params` → `Error.Usage` (probe: 32,767 значений → `.Sqlite` Err, `.Postgres` Ok; 32,766 → `.Sqlite` Ok). Документировать: большие наборы — Phase 6 chunked execution (`sql.load_many_chunked`/`insert_many_chunked`) или несколько запросов; в Phase 5 — явный build-time отказ. См. Open Questions #4.
**Warning signs:** тесты с «chunking» ожидают один SQL, но общий params всё равно > лимита; PG golden с 65,535.
[VERIFIED: `$SQLSRC/error.blood:29-76`; `$PGSRC/convert.blood:4-6,254-260`; `$PROBE` `select probe bind limit`]

### Pitfall 6: Set ops — SQLite не поддерживает `INTERSECT ALL`/`EXCEPT ALL`; precedence различается
**What goes wrong:** SQLite grammar: `UNION [ALL] | INTERSECT | EXCEPT` (ALL только у UNION); `SELECT 1 INTERSECT ALL SELECT 1` → ошибка (проверено). PG поддерживает все ALL. Смешанные `UNION`/`INTERSECT` без скобок имеют разный приоритет: SQLite left-to-right, PostgreSQL `INTERSECT` связывает сильнее `UNION`/`EXCEPT`.
**Why:** диалектные различия grammar; `DialectCaps` не содержит флага set-op ALL.
**How to avoid:** `union_all` — оба диалекта; `intersect_all`/`except_all` gated: `.Sqlite` → deferred `Error.Usage`, `.Postgres` рендерится. Не смешивать разные set-ops без явной группировки (subquery) или документировать precedence; builder не добавляет скобки. Не давать operand-запросам order/limit/cte/compound — `add_set_op` записывает `Usage`; внешние order/limit применяются ко всему compound.
**Warning signs:** golden `.Sqlite` с `INTERSECT ALL`; неожиданный порядок смешанного compound на PG vs SQLite.
[VERIFIED: `$PROBE/src/sql_sqlite_probe_tests.blood` raw INTERSECT ALL error; `$PROBE/src/sql_select_probe_tests.blood` set ops; CITED/standard SQL precedence]

### Pitfall 7: Static-shape / prepared cache — алиасы и IN-списки делают query dynamic-shape
**What goes wrong:** `push_ident`/`sql.ident`/`sql.list`/`in_list`/`not_in_list`/`unsafe_raw` ставят `static_shape = false`; под `PrepareMode.Auto` при исполнении `stmt_id = 0` (кэш пропущен). Наш `from_as`, `join`, `select_as` alias, `from_cte`, имена CTE (`push_ident`) и `in_list` — dynamic-shape. Типизированные `Col`, `Col.of`, `T.table()`, `T.cols()`, `T.cols_as(alias)` — static-shape.
**Why:** pkg/sql помечает run-time-переменные идентификаторы/списки как dynamic, чтобы не забивать кэш разными shape-ами; `Col.of`/`cols_as` используют `builder_push_static_ident`.
**How to avoid:** для статичных запросов — типизированные handles; где нужен кэш алиасных запросов — `SelectQ.with_prepare(sql.PrepareMode.Always)` (проверено: `to_query().prepare_mode()` меняется); фиксированные alias-литералы всё равно считаются dynamic через `push_ident` (публичного static-alias builder в pkg/sql нет). Задокументировать в `docs/sql-builder.md`/`docs/contract.md`.
**Warning signs:** ожидание auto-cache для alias/CTE/IN; `prepare_mode` не проверен; попытка обойти `push_ident` строковой подстановкой alias (нельзя — SQL injection).
[VERIFIED: `$SQLSRC/query.blood:200-211,379-418`; `$SQLSRC/table.blood:59-90`; `$PROBE` consumer prepare-mode test]

### Pitfall 8: Deferred errors не видны до `build`/`to_sql` (и не должны теряться)
**What goes wrong:** invalid alias/CTE name, `u64 > i64::MAX`, NULL ordering/between, empty `from_query`, invalid `ident` не бросают ошибку при вызове метода — `Query`/`SelectQ` строятся infallibly; ошибка всплывает на `build`/`to_sql`. Пустой `Query` (`where_all([])`, `opt(None)`, `where_if(false, ok)`) молча опускается — можно потерять обязательный фильтр. `where_if(false, errored_query)` возвращает errored query, чтобы ошибка не исчезла.
**Why:** pkg/sql Query построение infallible (первая ошибка в `err`, последующие append no-op); linq следует этой модели.
**How to avoid:** тесты на deferred errors (`build` → `sql.Error.Usage`), не полагаться на метод-исключение; для обязательных фильтров не оборачивать в `opt`/`where_if` без явного намерения; документировать, что `.where(frag(""))`/пустой `and_all` — no-op; `to_query().is_ok()` для проверки. Проверять `sql.Query.is_ok()`/`param_count()` в тестах.
**Warning signs:** тест ожидает ошибку на `.select_as(..., "bad alias")` до build; запрос без `WHERE` после динамического списка фильтров.
[VERIFIED: `$SQLSRC/query.blood:44-47,444-461`; `$PROBE` invalid alias/empty/where_if tests]

### Pitfall 9: `sql.Row` decode — duplicate/missing column names; COUNT(*) name differs; NULL vs Option; PG NUMERIC
**What goes wrong:** `@derive(sql.Row)` матчит по имени колонки; duplicate columns/`SELECT *` joins → `Error.Decode`; missing column → `Decode`; `Option<T>` декодирует SQL NULL, а не отсутствие колонки. `COUNT(*)` имя в SQLite `COUNT(*)`, в PG `count` (разные имена) — `query_as<CountRow{count}>` не портативен без alias. `SUM/AVG` на PostgreSQL возвращает `NUMERIC` (декодируется pkg/sql.pg как `Val.Text`, не `Real`/`Int`), т.е. агрегаты по integer-колонкам в PG могут дать `Decode` при `f64`/`i64` без cast. `AVG` SQLite возвращает REAL (f64) — ok.
**Why:** pkg/sql Row resolution strict; PG type mapping NUMERIC→Text.
**How to avoid:** явные проекции с `select_as(..., "alias")`; для `.count()` использовать `scalar<u64>`/`scalar_opt` (Phase 6) или добавить alias `AS "count"` (Open Question #3); документировать PG numeric caveat для Phase 6 (возможные cast-выражения/`sql.Val.Ext`); в Phase 5 typed aggregates — только построение SQL.
**Warning signs:** `SELECT *` в golden-row тестах; CountRow без alias; `AVG(bigint)` live PG Decode.
[VERIFIED: PITFALLS 9; `$PGSRC/convert.blood:271-273,323-330`; `$SQLSRC/value.blood`; probe `sql.scalar<i64>` на SQLite]

### Pitfall 10: `NOT IN`/empty predicates/`NOT`/`and_all` edge semantics
**What goes wrong:** `sql.where_all([])` → пустой Query (нет WHERE); `sql.and_all([a])` без скобок, 2+ — скобки; `not(empty)` возвращает empty; `opt(None, f)` не вызывает `f` (значения не биндятся); `in_list` с NULL-элементом — 3VL; `not_in_list([])` → `1 = 1` (истина для всех строк!). `between` с NULL отклонён.
**Why:** pkg/sql combinator semantics + наша Option-политика.
**How to avoid:** документировать и тестировать каждую границу; в тестах проверять, что `where_if(false, ...)` даёт 0 predicates без `WHERE`; `not_in_list` empty → `1 = 1` ожидаемо; `where` с errored predicate не теряет ошибку.
**Warning signs:** пустой `NOT IN` внезапно возвращает все строки (это SQL-семантика pkg/sql); пустой набор фильтров даёт full scan.
[VERIFIED: `$SQLSRC/clause.blood:140-202,277-298`; `$PROBE` logical/empty tests]

### Pitfall 11: `Option` typing строгое — nullable колонки требуют `Option`-операнда
**What goes wrong:** `@derive(sql.Table)` для `bio: Option<str>` даёт `Col<Option<str>>`; `linq.sql.eq(User.c().bio, "x")` **не компилируется** (нужно `Option<str>.Some("x")`); `in_list(col_nullable, ["a","b"])` тоже требует `[Option<str>]`. При этом `eq(User.c().bio, Option<str>.None)` → `IS NULL`.
**Why:** D-03 «тип операнда привязан к `T`»; `Operand<T>` impl для `Option<U>` только `Operand<Option<U>> for Option<U>`.
**How to avoid:** документировать; в примерах писать `Option<str>.Some("x")`; при желании — добавить concrete impls `Operand<Option<U>> for U` (15 штук) для UX или helper `some()`; см. Open Questions #6. Для join nullable↔non-nullable колонок (например `Option<i64>` FK к `i64` PK) strict same-`T` не даст сравнить — использовать raw `sql.Query` escape hatch или документировать.
**Warning signs:** `type_argument`/`trait_impl` на `eq(col_nullable, "x")`; попытка `eq(Col<Option<i64>>, Col<i64>)`.
[VERIFIED: `$NEG` diagnostics; `$PROBE` Option tests]

### Pitfall 12: LIKE — wildcard escaping и dialect case sensitivity
**What goes wrong:** `like(col, pat)` биндит паттерн как text, но не экранирует `%`/`_`; пользовательский ввод с `%` меняет семантику. SQLite `LIKE` case-insensitive для ASCII (проверено: `ALICE%` нашёл `alice@example.com`), PostgreSQL — case-sensitive; `ILIKE` только PG (SQLX-01). `not_like` строится нами (pkg/sql не имеет).
**Why:** SQL LIKE semantics dialect-dependent; pkg/sql документирует только parametrization.
**How to avoid:** документировать caveat в `docs/sql-builder.md`; примеры с явными паттернами; не обещать case-insensitive портируемость; при необходимости `lower(col)` vs `lower(?)` (индексы страдают) или `ESCAPE` в Phase 6/SQLX. Тесты: SQLite case-insensitive smoke + golden обоих диалектов.
**Warning signs:** паттерн строится конкатенацией пользовательского ввода без escaping; ожидание одинакового LIKE-поведения SQLite/PG.
[VERIFIED: `$PROBE/src/sql_sqlite_probe_tests.blood` (ALICE% matched); PITFALLS 8; `$SQLSRC/clause.blood:253-257` (like only; no not_like)]

### Pitfall 13: `sql.ident`/alias validation — только `^[A-Za-z_][A-Za-z0-9_]*$`, ≤128; quoting сохраняет регистр
**What goes wrong:** идентификаторы с точкой (`schema.table`), пробелами, кавычками, `;`, non-ASCII, длиной 129 отклоняются `Error.Usage` (deferred); alias с `"U"` валиден, но quote-ится как `"U"` (PG fold неприменим к quoted). `sql.ident` dynamic-shape; `Col.new(table,name)` валидирует оба, но `Col` рендерит только name.
**Why:** `validate_ident` строгая ASCII grammar; quoting deferred to build.
**How to avoid:** alias'ы — простые snake_case литералы; проверять deferred error в golden тестах (invalid → build Err); не использовать `sql.ident` для известных колонок (static `Col`/`Col.of`); документировать mixed-case caveat (PITFALLS 8).
**Warning signs:** golden с `"schema"."table"`; invalid alias проходит build; alias case mismatch на PG.
[VERIFIED: `$SQLSRC/lex.blood:5,77-84`; `$SQLSRC/table.blood:28-32,59-70`; `$PROBE` identifiers test]

### Pitfall 14: `select`/`group_by`/`count`/`where` цепочки — порядок и замены
**What goes wrong:** `select`/`select_as` **добавляют** проекции; первый explicit вызов заменяет default (`T.cols()`), но если после `from_as` вызвать `.select(User.c().id)` без `col_as`, получится bare `"id"`. `count()` заменяет проекции на `COUNT(*)` и очищает `distinct`/`order_by`/`limit`/`offset` (но не `group_by`/`having`/`where`/joins); `first()` перекрывает limit на 1; `group_by`/`having`/`where` добавляют по одному; `order_by` добавляет item. Compound: `.select`/`.where` после `union` в прототипе не заблокированы (меняют только single-поля, которые в compound не рендерятся) — планировщику запретить их `Usage` или задокументировать (Open Questions #2).
**Why:** move-chain builder с `Vec`-накопителями.
**How to avoid:** документировать порядок/замену; тесты на `count()` с `distinct/order/limit`, `first()` после `limit`, `from_as` default vs explicit; для compound — `Usage` на мутаторы.
**Warning signs:** golden с дублирующимися колонками после `from_as().select(...)`; `count()` теряет `group_by` (не должен); `.where` после `union` молча игнорируется.
[VERIFIED: `$PROBE` tests; `$PROBE/src/sql_select_probe.blood`]

### Pitfall 15: Build-time `u64`/`i64` и NULL-параметры
**What goes wrong:** `u64 > std.i64.MAX` в значении/limit/offset/in_list → `ToVal` deferred `Error.Usage` при build; `Val.Null` в LIMIT (bind) SQLite не принимает; `between(None)`/ordering `None` → deferred Usage; `f32` encode→f64 (precision); `Vec<u8>` в `eq` — единый BLOB-параметр, а `in_list` — `[T]` (не байты).
**Why:** pkg/sql `ToVal for u64` range check, `FromVal` range checks; SQL types.
**How to avoid:** реалистичные типы (`i64` для id/limit/offset; приведение/проверка `u64` до `i64` или ожидаемый deferred Usage); golden тест `limit(u64.MAX)`/`offset(u64.MAX)` → Err; документировать маппинг типов (PITFALLS 9).
**Warning signs:** `sql.int(-1)` в golden offset для PG; `u64.MAX` проходит build; bool f64 decode mismatch.
[VERIFIED: `$SQLSRC/value.blood`; `$PROBE` overflow tests; `$PROBE` limit forms]

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | `DialectCaps.max_bind_params` PG = 32,767 (D-08/PITFALLS говорят 65,535) | Verified API / Pitfalls 5 | Если planner возьмёт 65,535 из CONTEXT — тесты/gates будут неверны; уже исправлено по `$SQLSRC/error.blood:46` и `$PGSRC/convert.blood:4-6`. |
| A2 | Канонические имена join: `join` (INNER JOIN) + `left_join`; `inner_join` как отдельный alias не добавляем | Recommended API; D-05 | D-05 упоминает `join`/`inner_join` через слэш; если planner решит добавить `inner_join` как алиас — это нарушит «один канонический оператор» либо потребует явного решения; оба имени тривиально поддержать. |
| A3 | `SelectQ<T>` — единый тип для single и compound set-ops (не отдельный `CompoundQ<T>`) | Design Alternatives / Architecture | Если планировщик выберет отдельный тип, увеличатся surface/Phase 6 execution-дубли; прототип доказывает работоспособность единого. |
| A4 | `select`/`select_as`/`group_by` — chained single-column API (без erased `[Proj]`/`[Query]` slice) | Recommended API | D-06 пишет `group_by(cols)`; если нужен именно slice-параметр, потребуется публичный erased-тип (например `Proj`/`[sql.Query]`) с `.to_query()` у `Expr`; текущий API проверен компилятором. |
| A5 | `count()` helper: `COUNT(*)`, очищает `distinct/order/limit/offset`, сохраняет `group_by/having/where/joins`, возвращает `SelectQ<u64>`; без alias `"count"` | Recommended API / Open Q #3 | Если planner захочет сохранять limit/order или alias — golden SQL изменится; текущее поведение проверено SQLite/golden. |
| A6 | `to_query()` (dialect-neutral) для offset-only использует `LIMIT ? OFFSET ?` с bind `Val.Int(9223372036854775807)`; `build(.Sqlite)` — `LIMIT -1 OFFSET ?`; `build(.Postgres)` — `OFFSET $n` | Recommended API / Pitfall 4 | Если planner предпочтёт единую форму (везде sentinel или везде SQLite `-1`), тесты/доки/Phase 6 execution должны согласованно измениться; PG negative LIMIT runtime не проверен без сервера. |
| A7 | Set-op ALL gating: явный `match dialect { Sqlite => fail Usage }` для `INTERSECT ALL`/`EXCEPT ALL`, т.к. `DialectCaps` не имеет флага | Pitfall 6 / D-07 | Если planner сочтёт нарушением «only via caps», можно убрать `intersect_all`/`except_all` из v1 или добавить локальный helper; probe подтверждает ошибку SQLite. |
| A8 | `Operand<T>` trait с Option-impl: `eq/ne(None)` → IS [NOT] NULL; ordering/`between` None → deferred Usage; nullable колонка требует `Option`-операнда | Predicates / Pitfall 2, 11 | Если planner предпочтёт `eq_opt`-функции или автоматический `Some`-unwrap (`impl Operand<Option<U>> for U`), публичный API/тесты Option изменятся; строгая привязка соответствует D-03. |
| A9 | Агрегаты: `sum/min/max -> Expr<T>`, `avg -> Expr<f64>`, `count* -> Expr<u64>`; SQL NULL на пустом/все-NULL документируется, не кодируется в тип | Aggregates / D-06 | На PG `SUM(bigint)`/`AVG` → NUMERIC → `Val.Text` (Decode caveat Phase 6); если planner захочет `Expr<Option<T>>` — изменится типизация/HAVING-эргономика. |
| A10 | `between`/ordering с `Option.None` отклоняются deferred `Error.Usage` (а не биндят NULL 3VL) | Predicates / D-03 | Если planner захочет 3VL-bind NULL для `<`/`between`, поведение и тесты изменятся; D-03 разрешает «reject explicitly». |
| A11 | Invalid alias/CTE-name/ident → deferred `Error.Usage` на build, а не ошибка на методе | Pitfall 8 | Если planner захочет fallible builder-методы (`fails { sql.Error }`), изменится вся цепочка (как `sql.Update.set`); pkg/sql-стиль infallible выбран осознанно. |
| A12 | `where_if(cond, pred)` принимает bool + готовый pred (не closure), при false возвращает empty, но сохраняет errored pred; `opt` — closure `T -> Query` | Predicates | Если planner предпочтёт `where_if(cond, f)` с lazy closure, можно добавить второй helper; текущий вариант проверен. |
| A13 | `from_subquery`, `from_query`, `from_cte`, `with_prepare`, `to_query_for`, `Expr.to_query/build/to_sql` — дополнительные convenience-методы сверх D-01/D-02/D-04 | Recommended API | Если planner минимизирует surface, можно оставить только необходимые; без `to_query_for` Phase 6 execution lossy для offset-only/PrepareMode; без `from_*` нельзя строить CTE/subquery FROM (SQL-13 требует CTE). |
| A14 | `SelectQ` мутаторы после compound (`.where`/`.select` на уже `union`-нутом) не запрещены в прототипе (меняют только неиспользуемые single-поля) | Pitfall 14 / Open Q #2 | Риск silent no-op; рекомендуется planner-у добавить `Usage`-guard или задокументировать. |
| A15 | Имена `Cte`/`SetOp`/`SimpleCase`/`SimpleCaseR`/`SearchedCase`/`Operand`/`ColumnRef`/`TextKind` не зафиксированы CONTEXT | Recommended API | Lexicon lint прошёл (после переименования `SqlArg`→`Operand`, т.к. `SqlArg` дал `lex_stutter_type`); planner может переименовать при необходимости. |
| A16 | `sql.pg` test-only dep уже достаточен (caps ceiling/grants/lock), live PG server не требуется/отсутствует | Project constraints / Env | STATE blocker закрыт фактами; если planner захочет live PG тест — потребуется сервер/CI (в окружении `psql`/`postgres` отсутствуют). |
| A17 | SQLite `INTERSECT ALL`/`EXCEPT ALL` отвергаются на уровне парсера/API (`sql.sqlite.Memory` вернула ошибку) | Pitfall 6 | Если более новая SQLite/bsqlite поддержит — gate можно ослабить; на 0.0.23 факт подтверждён. |

## Open Questions

1. **`join` vs `inner_join` именование (D-05).** D-05 пишет «`join`/`inner_join`, `left_join`». В прототипе канонический `join` (рендерит `INNER JOIN`) + `left_join`; `inner_join` не добавлен, чтобы не дублировать оператор (PKG-03). *Recommendation:* зафиксировать `join` + `left_join`; в docs/C#-SQL mapping указать «`join` = SQL `INNER JOIN` (C# `Join` analogue)»; если пользователь/тесты ждут `inner_join`, добавить его как тонкий alias (2 строки) с явной пометкой в docs — решение планировщика.
2. **Clause-мутаторы на compound `SelectQ`.** В прототипе `q1.union(q2).where(...)`/`.select(...)` не падают, но меняют только single-поля, которые в compound не рендерятся (silent no-op). *Recommendation:* в `add_set_op`/мутаторах проверять `first_arm is Some` и записывать deferred `Error.Usage` («clauses after set operation must be applied before union, or wrap in subquery»), либо явно документировать; тест на misuse. Внешние `order_by`/`limit`/`offset`/`first` разрешены (outer tail), `count` уже Usage.
3. **`.count()` helper: alias `AS "count"` и/или сохранение `distinct`?** Сейчас `SELECT COUNT(*)` без alias: SQLite column name `COUNT(*)`, PG `count` (разные); `scalar<u64>` не зависит от имени, но `@derive(sql.Row) struct { count: i64 }` не портативен. Также `count()` очищает `distinct`. *Recommendation:* либо добавить alias `COUNT(*) AS "count"` (портативный Row-decode; golden `SELECT COUNT(*) AS "count" ...`), либо документировать «используйте `scalar`/`query_opt`»; `count()` сохраняет `group_by/having` (count per group) и очищает order/limit/offset/distinct (задокументировать). Решение — за планировщиком (golden-строки нужно зафиксировать один раз).
4. **Трактовка «IN-list bind-limit chunking» (SQL-10 / D-08).** Внутризапросное разбиение `IN` на OR-чанки не снижает общее число bind-параметров statement (SQLite 32,766 / PG 32,767), поэтому не делает запрос исполняемым. *Recommendation:* принять «explicit documented behavior» из D-08: `build(dialect)` валидирует `params.len() <= caps.max_bind_params` и падает `Error.Usage`; документировать, что для наборов больше лимита нужны несколько запросов/chunked execution (`sql.load_many_chunked`/`insert_many_chunked`, Phase 6), либо (если требуется буквальная «chunking-реализация») реализовать `in_list_chunked(col, xs) -> [sql.Query]`/OR-group helper с явным предупреждением, что это не уменьшает statement params — но это API-надстройка без практической пользы на SQLite/PG. Тест на границе 32,766/32,767 уже probe-verified.
5. **`to_query()` vs dialect-native форма (offset-only, set-op ALL).** D-02 требует `to_query() -> sql.Query` без диалекта; SQLite/PG расходятся в offset-only; `DialectCaps` не имеет флага set-op ALL. В прототипе: `to_query()` — neutral (portable sentinel `i64::MAX` для offset-only; без gate для set-op ALL), `build`/`to_sql` — dialect-native + gates; добавлен `to_query_for(dialect)`. *Recommendation:* оставить как есть и задокументировать; Phase 6 execution должна использовать `to_query_for(Db.dialect())` (или внутренний dialect-aware builder) и применять gates; альтернатива — сделать `to_query()` = `.Sqlite`-форме и не обещать нейтральность (проще, но подзапросы с offset-only сломаются на PG). Зафиксировать в контракте.
6. **Nullable-колонки с не-Option операндом / сравнение nullable↔non-nullable.** Строгая привязка T требует `eq(col_bio, Option<str>.Some("x"))` и не даёт `eq(Col<Option<i64>>, Col<i64>)` (например nullable FK ↔ PK). *Recommendation:* для v1 оставить strict + документировать; при желании улучшить эргономику — добавить concrete `Operand<Option<U>>` impls для `U` (15 impl, без blanket) и/или helper `eq_opt`/`some`, а для cross-nullability сравнений — `coalesce`/raw `sql.Query` escape hatch или отдельные `*_nullable` helpers (вне D-03). Не добавлять blanket impl (язык запрещает).
7. **Compound `count()` и subquery** — сейчас `.count()` на compound → deferred `Usage`. *Recommendation:* либо задокументировать «wrap compound in subquery / count before set op», либо реализовать `SELECT COUNT(*) FROM (<compound>) AS "linq_count"` (алиас через push_ident, dynamic-shape) — если нужны тесты `union().count()`. Не требуется D-04 явно; в MVP-плане можно Usage.
8. **`from_subquery`/derived tables, join on CTE/subquery, CTE column list, RECURSIVE.** D-07 требует CTE/subqueries (`EXISTS`, `IN (SELECT)`), но не derived-table JOIN/`WITH RECURSIVE`/column aliases. В прототипе есть `from_subquery<T,U>` и `join(sql.ident("cte"), "a", on)` (через публичный `sql.ident`), `WITH RECURSIVE` и `WITH name(cols)` не поддерживаются. *Recommendation:* v1 — без RECURSIVE/column-list; задокументировать; `from_subquery` оставить как convenience (проверен golden, но не исполнялся в SQLite) или убрать, если планировщик хочет строго D-07 surface; join CTE через `sql.ident` задокументировать.
9. **`like`/`between`/`opt`/`where_if` closure/escaping.** `like` не экранирует `%`/`_`; нет `contains/starts_with/ends_with` helpers (PITFALLS 7 предлагает; D-03 требует только документировать caveat). *Recommendation:* документировать caveat + SQLite/PG case разницу; helpers `contains/starts_with/ends_with` и `ESCAPE` — Phase 6/v1.x (SQLX) не добавлять в Phase 5; `where_if` — bool+pred (готовый) или добавить lazy-вариант с closure, если планировщик хочет избежать построения неиспользуемого pred. Зафиксировать в docs.
10. **MySQL/DuckDB рендер.** MySQL не поддерживает `NULLS FIRST/LAST` (`sql.order` doc) и не имеет адаптера; D-07/D-08 v1 — SQLite+Postgres. *Recommendation:* документировать, что `.Duckdb`/`.Mysql` — best-effort (DuckDB: offset-only bare OFFSET; MySQL: huge literal limit, explicit NULLS не поддержан), тесты только Sqlite/Postgres; `check_gates` не gating по MySQL.
11. **`sql.pg`/live PG.** В окружении нет `psql`/`postgres`; `sql.pg` test-only компилируется/проходит probe, но live-интеграция невозможна. *Recommendation:* Phase 5 — golden `.Postgres` + `sql.Recorder(.Postgres)` достаточно; Phase 6 — optional live PG в CI/при сервере (не блокирует); помнить про NUMERIC→Text для SUM/AVG и `MAX_PARAMS` 32,767.
12. **`count()`/aggregate column naming + `sql.Row` portability.** См. Open Q #3; также `AVG`/`SUM` типы на PG (numeric) — *Recommendation:* Phase 5 фиксирует имена/типы в docs; Phase 6 может добавить cast-выражения (`CAST(... AS DOUBLE PRECISION/BIGINT)`) или helper; для `count()` — alias `"count"` или scalar.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|---|---|---|---|---|
| Blood toolchain (`blood`) | Компиляция/тесты/lint/pkg | ✓ | `blood 0.0.23 (#304e45c1, store vintage #ce5d0f30)` | — (единственный toolchain; pin `toolchain: "0.0.23"` в package.blood:6) |
| Clang | Native codegen/tests | ✓ | `Ubuntu clang version 21.1.8 (6ubuntu1)` (`/home/dzmitry/.local/bin/clang`) | — (требуется ≥16; удовлетворено) |
| `pkg/sql` 0.1.0 (runtime dep) | `linq.sql` типы/рендер | ✓ | 0.1.0, lock hash `blake3:4629c754…`, `refs/tags/v0.0.23` | — (единственная runtime dep, `Dep { name: "sql", source: .Blood, caps: [.Clock] }`) |
| `pkg/verify` 0.1.0 (test dep) | optional property tests | ✓ | 0.1.0 (lock hash `7f1213f5…`) | не требуется для Phase 5; можно не использовать |
| `pkg/sql.sqlite` 0.1.0 (test dep, + `bsqlite`) | SQLite `Memory` smoke | ✓ | 0.1.0 (lock hash `d8475463…`; grant via `sql.sqlite`,`bsqlite`) | pure build/golden без Memory; `sql.sqlite` уже в test_deps |
| `pkg/sql.pg` 0.1.0 (test dep, + `pg`,`pool`,`tls`,`tls.io`) | test-only compile; Phase 6 golden/live | ✓ (compile/test) | 0.1.0 (lock hash `9c3396d6…`; grants в package.blood:18-20) | live PG не требуется; `build(.Postgres)`/`sql.Recorder(.Postgres)`; предупреждение unaudited crypto/TLS |
| PostgreSQL server (`psql`/`postgres`) | live PG tests (Phase 6 optional) | ✗ | — | pure-build golden + `sql.Recorder(.Postgres)`; live-тесты откладываются/CI |
| `sqlite3` CLI | ручная проверка | ✗ | — | `sql.sqlite.Memory` in-process (тесты) |
| Node/npm/pip/cargo/rustc | — | ✗/не нужны | — | не используются (Blood stack) |

**Missing dependencies with no fallback:** none (Blood/Clang/pkg deps доступны и проверены).
**Missing dependencies with fallback:** PostgreSQL server / sqlite3 CLI — заменяются pure build golden (`build(.Postgres)`/`build(.Sqlite)`) и `sql.sqlite.Memory`; live PG — Phase 6 optional.

## Validation Architecture

Nyquist validation включён: `.planning/config.json` содержит `"nyquist_validation": true` (и `"tdd_mode": true`, `"security_enforcement": true`, `"security_asvs_level": 1`). [VERIFIED: .planning/config.json]

### Test Framework
| Property | Value |
|---|---|
| Framework | Встроенный `blood test` (Blood 0.0.23, test-runner тулчейна; внешних test-фреймворков нет) |
| Config file | Нет отдельного конфига; discovery: sibling `src/*_tests.blood` (+ inline `test`); `blood-lint.json` для lint |
| Quick run command | `blood check && blood test -k "sql "` (фильтр по подстроке имени теста; SQL-тесты именовать с префиксом `sql ...`; exit 2 при zero matches — не использовать пустой фильтр в CI) |
| Full suite command | `blood test` (dev) и `blood test --release`; `blood lint`; `blood pkg lock --offline` |
| Baseline | 119 тестов в `src/*_tests.blood` (проверено `blood test --list` до изменений); в probe — 161/161 (119 + 42 новых) dev и release. [VERIFIED: `$PROBE`] |

### Phase Requirements → Test Map
Все новые тесты — sibling `src/sql*_tests.blood`; команды запускаются из repo root. `File Exists?` — ❌ Wave 0 (файлы ещё не созданы на момент research).

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|---|---|---|---|---|
| SQL-01 | `@derive(sql.Table)` fixture: `T.c()`, `T.pk()`, `T.table()`, `T.cols()`, `T.cols_as(alias)`, `T.table_name()/pk_column()`; `col`/`col_as` bare vs alias SQL; alias validation (valid `U_1`/128, invalid `""`/space/`;`/`.`/quote/leading digit/non-ASCII/129) deferred `Usage`; `from_as` default projections `cols_as`; `from_query`/`from_cte`/`from_subquery` sources → golden SQL | unit/golden + compile | `blood test -k "sql model"` | ❌ `src/sql_select_tests.blood`, `src/sql_expr_tests.blood`, fixtures |
| SQL-02 | `eq/ne/lt/le/gt/ge` (bound params, `Option.Some`, nullable `None` → IS NULL/IS NOT NULL, ordering None → Err), `like/not_like`, `is_null/is_not_null`, `in_list`/`not_in_list` (values, empty `1=0`/`1=1`, NULL 3VL), `between` (ok, None Err), `and/or/not`, column-to-column (`col_as` join pred), `opt(None/Some, capturing closure)`, `where_if(bool, pred)` + erg error; malicious value remains param (`se.contains("DROP")==false`); compile-fail cases documented (`$NEG`) | unit/golden + edge | `blood test -k "sql predicate"` | ❌ `src/sql_expr_tests.blood` |
| SQL-03 | `from<T>()` default `T.cols()`; `select`/`select_as` (replacement of default then append; aliases; invalid alias Err); `from_as`; `distinct`; `where` single/multi (`AND` parens); `order_by` `asc`/`desc` (NULLS LAST) + `order(col, dir, nulls)` explicit + multiple items; `limit`/`offset` (bound params), offset-only Sqlite `LIMIT -1 OFFSET ?` / PG `OFFSET $1` / neutral `to_query()` sentinel; `first()` (`LIMIT 1` override); `count()` (`SELECT COUNT(*)`, clears distinct/order/limit/offset, keeps where/group/having; compound Usage); `to_sql` == build str; same `q` builds both dialects | unit/golden | `blood test -k "sql select"` | ❌ `src/sql_select_tests.blood`, `src/sql_expr_tests.blood` |
| SQL-04 | `join(Other.table(), "o", on)` → `INNER JOIN ... AS "o" ON ...`; `left_join` → `LEFT JOIN`; typed on via `col_as`+`eq`; multiple joins order preserved; `and(...)` in ON; invalid alias → Err; join on CTE via `sql.ident`; SQLite Memory execution of join (3 rows); golden Sqlite+PG | unit/golden + integration (SQLite Memory) | `blood test -k "sql join"` | ❌ `src/sql_select_tests.blood`, `src/sql_sqlite_tests.blood` |
| SQL-05 | `group_by` chain multiple cols; `having` single/multi (`and_all` parens); aggregates `count_all`/`count`/`sum`/`avg`/`min`/`max` expressions (typed; over column and over expression), `select_as(agg, alias)`, `order_by(asc(agg))`, aggregate in HAVING; `count()` with group_by; SQLite execution `GROUP BY`/`HAVING COUNT(*) > ?`; golden both dialects; docs NULL/empty + grouped-column caveats | unit/golden + integration | `blood test -k "sql aggregate"` | ❌ `src/sql_expr_tests.blood`, `src/sql_select_tests.blood`, `src/sql_sqlite_tests.blood` |
| SQL-10 | `build(.Sqlite/.Postgres)` exact SQL+`Vec<Val>`; placeholder style `?`/`$n`; identifier double-quote quoting; deferred errors (`invalid ident/alias`, `u64.MAX` limit/offset, empty `from_query`, ordering None, between None); `to_query`/`to_query_for` and `with_prepare` (`prepare_mode`); bind-limit boundary 32,766 Ok Sqlite / 32,767 Err Sqlite & Ok PG; static-shape docs (alias dynamic vs `Col.of` static); `sql.Recorder(.Postgres)` asserts recorded SQL/params == `build(.Postgres)`; security malicious value/identifier tests | unit/golden + property-ish edge + integration (Recorder) | `blood test -k "sql render"` / `-k "sql golden"` | ❌ `src/sql_select_tests.blood`, `src/sql_expr_tests.blood`, `src/sql_sqlite_tests.blood` |
| SQL-13 | `exists`/`in_subquery` (golden both; correlated alias; compound subquery; SQLite execution); `cte` single + multiple ordered + `from_cte` + SQLite execution + `WITH ...` golden; set ops `union`/`union_all`/`intersect`/`except` golden both + SQLite execution + `intersect_all`/`except_all` PG golden & Sqlite Usage gate + operand restrictions + outer order/limit; scalar expr arithmetic nesting/parens, `lower`/`upper`/`coalesce`/simple+searched `CASE` (`.else_`/`.end()` nullable), params bound; SQLite execution for representative shapes | unit/golden + edge + integration | `blood test -k "sql extended"` / `-k "sql golden"` | ❌ `src/sql_expr_tests.blood`, `src/sql_select_tests.blood`, `src/sql_sqlite_tests.blood` |
| SQL-15 (interop prep) | Row naming/aliases docs & tests; `sql.Recorder` call shape; boundary docs `sql.migrate`/`@derive(sql.Table)`; `sql.pg` test-only compile check (`sql.pg.DEFAULT_MAX_SIZE`); consumer-namespace test `namespace consumer` uses `linq.sql.*` + `sql.*` types | docs + integration/compile | `blood test -k "sql consumer"` | ❌ `src/sql_consumer_tests.blood`, `docs/sql-builder.md` |
| Edge/regression | All existing 119 tests stay green; lint 0 findings; lock 9 deps; no `main`/dbg; no new deps | regression/gate | `blood check && blood test && blood test --release && blood lint && blood pkg lock --offline` | ✅ existing; ❌ new SQL tests |

### Sampling Rate
- **Per task commit:** `blood check` + targeted `blood test -k "sql <group>"` (имя каждого нового теста начинается с `sql `; группы `sql predicate`, `sql select`, `sql join`, `sql aggregate`, `sql extended`, `sql golden`, `sql render`, `sql consumer`, `sql sqlite`).
- **Per wave merge:** `blood test` (dev, весь 119+new набор) + `blood lint` (0 findings; `unmarked_copy` advice на copy-only row fixture лечится `@derive(Copy)`).
- **Phase gate:** `blood check && blood test && blood test --release && blood lint && blood pkg lock --offline` (как в Phase 1–4; в probe подтверждено 161/161 dev+release, 0 prod lint findings, 9 deps).
- **No DB required:** pure build golden — без `provide`; `sql.Recorder` — `provide { sql.Recorder(.Postgres) }`; SQLite smoke — `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }`; PostgreSQL server — не требуется (golden `.Postgres` + optional live Phase 6/CI).

### Wave 0 Gaps
- [ ] `src/sql_expr_tests.blood` — golden/edge для predicates, Option/3VL, `opt`/`where_if`, scalar/CASE/aggregates (SQL-01/02/05/10/13); fixtures (`@derive(sql.Table)` tables `PUser`/`POrder` + `@derive(Copy, sql.Row)` row structs).
- [ ] `src/sql_select_tests.blood` — golden/edge для `SelectQ` (projections, from_as, distinct, where, order, limit/offset, first/count, joins, group/having, CTE, set ops, subqueries) для `.Sqlite` и `.Postgres` (SQL-01/03/04/05/10/13).
- [ ] `src/sql_sqlite_tests.blood` — `sql.sqlite.Memory` smoke: insert seed rows, execute representative queries (`where NULL`, `in_list`, `between`, `order NULLS`, offset-only, join, group/having, CTE, in-subquery, correlated EXISTS, union/except/intersect, LIKE case) + `sql.Recorder(.Postgres)` assertion test (`calls == [Dialect, Query{sql,params}]`).
- [ ] `src/sql_consumer_tests.blood` — `namespace consumer`: qualified `linq.sql.from<CNote>()`, `linq.sql.Expr<...>`, `linq.sql.cte`/`with`, `linq.sql.with_prepare`, `sql.PrepareMode`/`sql.Dialect`, union (проверено в probe: 1 test).
- [ ] `src/sql_pg_tests.blood` (или в consumer) — compile/test `sql.pg.DEFAULT_MAX_SIZE` test-only dep check (1 test).
- [ ] Нет установки framework: `blood test` уже в тулчейне; новых зависимостей/конфигов не нужно; `package.blood`/`package.lock`/`blood-lint.json` не менять.
- [ ] Compile-fail negative cases (`eq(Col<i64>,"x")`, nullable mismatch, `TextKind`) — не автоматизируются `blood test`; зафиксировать в docs/probe-отчёте (`$NEG`).
- [ ] Manual-only: live PostgreSQL (Phase 6 optional; в env сервера нет), ручной аудит `sql.pg` TLS caveat — вне Phase 5.

## Security Domain

`security_enforcement: true`, `security_asvs_level: 1` (config). Phase 5 — pure SQL builder без I/O/сети/крипто; основная поверхность — input validation (SQL injection, identifier injection, bind limits, 3VL-корректность).

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---|---|---|
| V1 Architecture / Threat Modeling | yes (light) | Builder composition только через pkg/sql `Query`/`QueryBuilder`; никаких ручных SQL-строк; отдельный `Operand`/`ColumnRef` слой; deferred errors. |
| V2 Authentication | no | Библиотека не выполняет аутентификацию; `sql.pg` test-only. |
| V3 Session Management | no | Нет сессий; Phase 6 `sql.Tx`/`sql.Db` не входит. |
| V4 Access Control | no | Нет авторизации/ролей; доступ к `sql.Db` — ответственность потребителя (capability grants). |
| V5 Input Validation | **yes** | Все значения — bind `sql.Val` через `push_to_val`/`push_val`; идентификаторы — только `sql.Col`/`Col.of`/`push_ident`/`sql.ident` с `validate_ident` (`^[A-Za-z_][A-Za-z0-9_]*$`, ≤128, deferred `Error.Usage`); `sql.frag` только фиксированные токены (`"*"`, `"COUNT(*)"`, `""`); `unsafe_raw` не используется; deferred errors на build; bind-limit gate; Option/3VL mapping. |
| V6 Cryptography | no (запрещено hand-roll) | Phase 5 не использует crypto/TLS; `sql.pg`/`pg`/`tls` остаются test-only (unaudited, README caveat) и не импортируются в runtime `src/`; `caps` не расширяются. |
| V7 Error Handling | yes (light) | Только `sql.Error` enum (`Usage`/`Syntax { at }` и т.п.); никаких panic/trap на невалидном входе (deferred errors, `validate_ident`, range checks); `dbg` запрещён. |
| V8 Data Protection | no | Нет хранения/логирования данных; params не логируются. |
| V9 Communication | no | Нет сетевых вызовов (live PG — Phase 6/consumer, test-only TLS). |
| V10 Malicious Code | no | Нет загрузки кода; toolchain pinned. |
| V11 Business Logic | n/a | Библиотека чистых запросов. |
| V12 Files/Resources | yes (light) | Bind-limit resource guard (`max_bind_params`); нет file/FS/Net caps в runtime. |
| V13 API/Web Service | no | Не сервис. |
| V14 Configuration | yes (light) | `package.blood` manifest не меняется; caps ceiling минимально необходимый (уже включает Clock/Fs/Stdio/Net/Random для test grants); `toolchain` pinned. |

### Known Threat Patterns for `linq.sql` stack (pkg/sql 0.0.23 + Blood)
| Pattern | STRIDE | Standard Mitigation |
|---|---|---|
| SQL injection через значения (email/`str`, ids, LIKE pattern) | Tampering | Все значения — `sql.Val` holes (`push_to_val`/`push_val`); никогда не `.lit(value)`/конкатенация; probe: value `"x'); DROP TABLE \"users\"; --"` → SQL `... WHERE "email" = ?`, params `[Val.Text(evil)]`, `se.contains("DROP")==false`. [VERIFIED: `$PROBE/src/sql_more_probe_tests.blood`] |
| SQL injection через идентификаторы/alias/CTE-имя | Tampering | `validate_ident`/`push_ident`/`Col.of`/`T.cols_as` (`^[A-Za-z_][A-Za-z0-9_]*$`, ≤128); invalid → deferred `Error.Usage` на build; probe invalid aliases (space/`;`/`.`/quote/leading digit/non-ASCII/129) → build Err. [VERIFIED: `$SQLSRC/lex.blood:77-84`; `$PROBE` identifiers] |
| Raw-fragment/comment smuggling (`frag`/`unsafe_raw`/`select_query`/`join` raw Query) | Tampering | `sql.frag` только фиксированные литералы; `unsafe_raw` не используется; `select_query`/`from_query`/`join` принимают `sql.Query` (caller responsibility; документировать); pkg/sql guard markers в `and_all`/`or_all`/`where_all`/`order_by`/`join_queries` проверяют незакрытые литералы/комментарии на build → `Error.Syntax { at }`. [VERIFIED: `$SQLSRC/query.blood:562-622`; `$SQLSRC/clause.blood:140-168`] |
| 3VL/logic bug: `= NULL`, `NOT IN (NULL)`, пустой `IN`, `not_in_list([])` → all rows | Tampering / Information correctness | `Operand<T>` Option mapping (`IS NULL`/`IS NOT NULL`), reject NULL в ordering/`between`, делегировать `in_list`/`not_in_list` pkg/sql (`1=0`/`1=1`, 3VL), empty predicates explicit (`opt`/`where_if`), тесты на все edge. [VERIFIED: `$SQLSRC/clause.blood:277-298`; `$PROBE`] |
| Bind-limit / resource exhaustion (огромный IN list, huge limit/offset) | Denial of Service | `SelectQ.build` проверяет `params.len() > caps.max_bind_params` → `Error.Usage`; `u64 > i64::MAX` → deferred `Usage`; документировать chunked execution Phase 6; `to_query()` без gate — использовать build в execution. [VERIFIED: `$PROBE` bind-limit/overflow tests] |
| Prepared-statement cache poisoning / shape churn (runtime identifiers/IN lists) | Tampering / DoS | Static-shape typed handles (`Col`/`Col.of`/`Table`), dynamic-shape для рантайм идентификаторов/списков (auto-cache skip), `with_prepare(Always)` только осознанно; `PrepareMode.Never` доступен. [VERIFIED: `$SQLSRC/query.blood:200-211,429-438`; `$PROBE` prepare mode] |
| LIKE wildcard injection / semantic bypass (`%`,`_`) | Tampering | Pattern — bind param; не экранируется pkg/sql; документировать caveat; высокоуровневые `contains/starts_with/ends_with` с escaping — вне v1 (SQLX) или Phase 6; не строить паттерны конкатенацией без escaping. [VERIFIED: `$SQLSRC/clause.blood:253-257`; PITFALLS 7/8; `$PROBE` SQLite LIKE smoke] |
| `sql.pg`/TLS supply-chain (unaudited crypto) | Tampering / Info disclosure | `sql.pg` только test-dep (runtime deps = `sql`), не импортируется в non-test `src/`, README caveat; живые PG-соединения — вне Phase 5. [VERIFIED: package.blood:1-22; `$PGSRC/package.blood:1-3`; grep non-test src] |
| Error message leakage / debug output | Information Disclosure | Только `sql.Error` (Copy/Eq/Show) наружу; без `dbg`/сырых значений; `Syntax { at }` — byte offset, не SQL text; `Usage` для invalid usage. [VERIFIED: `$SQLSRC/error.blood:88-103`; `$PROBE`] |

## Sources

### Primary (HIGH confidence)
- Локальный Blood 0.0.23: `blood --version` (`0.0.23 (#304e45c1, store vintage #ce5d0f30)`), `~/.blood/toolchains/v0.0.23/share/skill/pkg.sig` (sql.* сигнатуры), `blood test`/`blood check`/`blood lint`/`blood pkg lock --offline`.
- `pkg/sql` 0.1.0 исходники ($SQLSRC): `error.blood` (Dialect/DialectCaps/Error/TxMode), `lex.blood` (validate_ident/MAX_IDENT_LEN), `query.blood` (Query/QueryBuilder/Param/Column/frag/ident/list/bind/with_prepare/is_ok/param_count/is_empty/build), `clause.blood` (helpers/order/in_list/opt), `table.blood` (Col/Table/Col.of/Cols_as/table_cols_as), `derive/table.blood` (emitted helpers), `value.blood` (Val/FromVal/Record/Rows), `recorder.blood` (Recorder/RecorderCtrl/RecordedCall), `row.blood` (Row), `db.blood` (PrepareMode), `README.md`/`AGENTS.md` (local v0.0.23 copy).
- `pkg/sql.pg` 0.1.0 ($PGSRC): `convert.blood` (MAX_PARAMS=32,767; NUMERIC→Text), `package.blood` (caps/grants/caveat); `pkg/sql.sqlite` 0.1.0 ($SQLITESRC/package.blood).
- Throwaway probes (executed on 0.0.23): `$PROBE` — `src/sql_core_probe.blood`, `src/sql_select_probe.blood`, `src/sql_probe_tests.blood`, `src/sql_expr_probe_tests.blood`, `src/sql_select_probe_tests.blood`, `src/sql_more_probe_tests.blood`, `src/sql_sqlite_probe_tests.blood`, `src/sql_consumer_probe_tests.blood`: `blood check` ok; **161/161** dev и **161/161** `--release`; production lint 0 findings; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; `$NEG` — compile-fail diagnostics.
- Репозиторий: `package.blood:1-22`, `package.lock:1-79`, `blood-lint.json:1-11`, `.planning/REQUIREMENTS.md`, `.planning/ROADMAP.md`, `.planning/STATE.md`, `.planning/config.json`, `.planning/phases/05-typed-sql-builder-core/05-CONTEXT.md`, `AGENTS.md`, `docs/contract.md`, `docs/operators.md`, `README.md`, `src/*` (baseline 119 tests).
- PostgreSQL 19 Documentation, 7.6 LIMIT and OFFSET (`LIMIT ALL`/`LIMIT NULL` = omit; `OFFSET` standalone) — CITED: https://www.postgresql.org/docs/current/queries-limit.html.

### Secondary (MEDIUM confidence)
- `.planning/research/{STACK,ARCHITECTURE,PITFALLS,FEATURES}.md` — SQL sections, Pattern 8, pitfalls 7–11; использованы как ориентир, но скорректированы локальными фактами (PG bind limit 32,767 vs 65,535; `sql.pg` test-only уже в manifest; `sql.pg` old claim).
- `$SQLSRC/README.md`, `$SQLSRC/AGENTS.md` — prose-документация из cache (тот же lock hash; согласована с исходниками, но истина — исходники/pkg.sig).

### Tertiary (LOW confidence)
- Training memory / prior ecosystem patterns (Spatter/Drizzle/Kysely) — только идеи API-эргономики; ни одно критичное утверждение на них не основано. Все критические факты перепроверены probe/локальными исходниками.

## Metadata

**Confidence breakdown:**
- Standard stack (Blood 0.0.23 / pkg/sql 0.1.0 / sql.sqlite/pg test-only / toolchain commands): **HIGH** — локальные исходники+pkg.sig+probe 161 тестов dev/release, lock 9 deps.
- Architecture & API surface (`Operand`/`ColumnRef`/`Expr<T>`/`SelectQ<T>`/CTE/set ops/subqueries/CASE/aggregates): **HIGH** для компиляции/рендера/behavior (probe-verified); **MEDIUM** для имён/форм, не зафиксированных CONTEXT (см. Assumptions A2–A6, A13–A15) — planner фиксирует в планах.
- Pitfalls & dialect behavior: **HIGH** для SQLite/PG local фактов (probe/golden/docs); **MEDIUM** для PG runtime-поведения, не проверяемого без сервера (negative LIMIT, NUMERIC decode live, actual `sql.pg` execution — Phase 6).

**Research date:** 2026-12-26
**Valid until:** ~7–30 дней (pre-alpha Blood/pkg/sql; перепроверять при каждом bump toolchain/`pkg/sql`; компилятор pinned `0.0.23`, `package.lock` pinned `v0.0.23`).

