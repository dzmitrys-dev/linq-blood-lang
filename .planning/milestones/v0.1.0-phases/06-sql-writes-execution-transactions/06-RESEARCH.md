> **Toolchain note (2026-12-27):** Проект на **Blood 0.0.24** (`blood 0.0.24 (store vintage #e480e909)`), `package.lock` пиннит first-party пакеты на `refs/tags/v0.0.24` (`commit: 41b020de0f8213cccfbd1d538d937ca0eb4b9c1a`). Вся Phase 6 проверена на установленном 0.0.24 в throwaway-probe `/tmp/opencode/linq6probe` (копия repo + реализация `src/sql_write_probe.blood`, `src/sql_exec_probe.blood` + 7 test-файлов): `blood check` → `ok: check`; **195/195** тестов в dev (`blood test`) и **195/195** в `--release` (163 baseline + 32 новых); `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; полный baseline (163 теста) в `/tmp/opencode/linqgit` (с рекомендованным вариантом manifest без `caps`) — dev/release/lint/lock/check зелёные. Свежий Git-потребитель `/tmp/opencode/linq6consumer` с `Dep { name: "linq", caps: [.Clock] }` + `Grant { via: ["linq", "sql"], caps: [.Clock] }` проходит `blood check`/`pkg lock` (2 deps). Каждая сигнатура/поведение `pkg/sql` ниже сверены с локальным 0.0.24 `pkg.sig` и исходниками `pkg/sql` из `~/.cache/blood/v1/pkgs/66e201234911c1ae2f3455c628c02e4b4d70c86ef8803deec1b83829155a67a0` (lock hash `blake3:66e20123…`, `refs/tags/v0.0.24`), а не по устаревшим research-заметкам.

> Сокращения путей (используются в тегах провенанса):
> - `$SQLSRC` = `/home/dzmitry/.cache/blood/v1/pkgs/66e201234911c1ae2f3455c628c02e4b4d70c86ef8803deec1b83829155a67a0` (pkg/sql 0.1.0, v0.0.24)
> - `$SQLITESRC` = `/home/dzmitry/.cache/blood/v1/pkgs/423a3a53a4f46965be293229ffa91b42abfb549340293dc58504466d55676a69` (pkg/sql.sqlite 0.1.0, v0.0.24)
> - `$PGSRC` = `/home/dzmitry/.cache/blood/v1/pkgs/b7d3026a9959b427460c8ea9fa871c1d1e7f0d5493293994d50af3cfc0c00429` (pkg/sql.pg 0.1.0, v0.0.24)
> - `$PROBE` = `/tmp/opencode/linq6probe`, `$LINQGIT` = `/tmp/opencode/linqgit`, `$CONSUMER` = `/tmp/opencode/linq6consumer`, `$WS` = `/tmp/opencode/linq6ws`

<user_constraints>
## User Constraints (from CONTEXT.md)

### Locked Decisions
[VERIFIED: .planning/phases/06-sql-writes-execution-transactions/06-CONTEXT.md:16-27 — скопировано дословно]

- **D-01:** `InsertQ<T: sql.Table>`: typed row insert from `@derive(sql.Table)` metadata (single and multi-row), explicit column selection/default columns; values always bound as `sql.Val`; `to_query()/build(dialect)/to_sql(dialect)` and `exec`/`returning_one`/`returning_opt`/`returning_all`; `RETURNING*` gated by `DialectCaps.has_returning` (deferred `sql.Error` when unsupported); reuse pkg/sql insert helpers where applicable, never hand-build SQL strings. `— Reversibility: costly — public write API.`
- **D-02:** `UpdateQ<T>`: typed `set(col, val)`, `set_null(col)`, `set_default(col)` (capability-gated `has_set_default`), `set_if_some(col, Option)` (None drops assignment), patch support via `sql.Patch`/`sql.FieldPatch` (`sql.patch_one`/`sql.patch_opt` interop); WHERE support (`where_eq`/`where_query`/typed predicates) with **unbounded guard**: building/executing UPDATE with no WHERE fails unless explicit `allow_unbounded()` (mirror `sql.Update`); `returning*` gated; `to_query()/build/exec/returning_*`; may delegate to `sql.Update`. `— Reversibility: costly — write API/safety guard.`
- **D-03:** `DeleteQ<T>`: mandatory WHERE guard unless explicit `allow_unbounded()`; typed predicates (`where`/`where_eq`/`where_query`); `returning*` gated; `exec` returns affected rows; `to_query()/build`. `— Reversibility: costly — write API/safety guard.`
- **D-04:** Upsert `on_conflict`: typed conflict target columns + `do_nothing()` / `do_update(...)` (set assignments), gated by `DialectCaps.has_on_conflict`; required conflict target; `returning*`; unsupported dialect capability yields deferred `sql.Error` (no silent fallback). `— Reversibility: costly — upsert API.`

### Execution, transactions, dialects
- **D-05:** Execution helpers `exec`, `query_as<T: sql.Row>`, `query_one`, `query_opt`, `scalar<T: FromVal>`, `scalar_opt` declare `needs { sql.Db } fails { sql.Error }`, propagate `?`; work inside `sql.tx`/`sql.tx_write`/`sql.tx_with` (using pkg/sql Tx/InTx APIs verified by research); no implicit transaction magic; pure build paths remain DB-free; `sql.Row` decode behavior/limitations documented. `— Reversibility: costly — execution API/effects.`
- **D-06:** Both dialects at runtime: `sql.Dialect`/`sql.DialectCaps` handling for SQLite and PostgreSQL; SQLite roundtrip integration in `sql.sqlite.Memory` (insert→select→update→delete, returning, transactions); PostgreSQL supported backend with test-only `pkg/sql.pg` (already in test_deps/grants) + golden `.Postgres` SQL + `sql.Recorder(.Postgres)` assertions; live PostgreSQL integration only when server/CI available (no server in current env — document/skip gracefully); `sql.pg`/`pg`/`tls` never runtime deps; unaudited crypto/TLS caveat documented. `— Reversibility: costly — dialect support contract.`
- **D-07:** SQL tests: `sql.Recorder(dialect)` assertions for SQL text/bound params/placeholders/clauses/operation order; golden SQL `.Sqlite` and `.Postgres`; roundtrip integration in `sql.sqlite.Memory`; DialectCaps behavior tests (`RETURNING`, `ON CONFLICT`, `SET DEFAULT`, counts/limits); sql.Row decode, sql.Patch/FieldPatch, sql.Tx interop; boundaries with `sql.migrate`/`@derive(sql.Table)` documented. `— Reversibility: reversible — tests.`
- **D-08:** Interop & docs: document `sql.Row` decode, `sql.Patch`/`sql.FieldPatch`, `sql.Recorder`, `sql.Tx`/`InTx`, coexistence and boundaries with `sql.migrate`/`@derive(sql.Table)`; extend `docs/sql-builder.md`, `docs/contract.md`, `docs/operators.md`, README (install, manifest `Dep`/`Grant`, both dialects, limitations); update SQL builder guide with writes/execution/tx examples. `— Reversibility: reversible — docs.`
- **D-09:** PKG-05: all four API forms importable from one package in modules `linq`, `linq.iter`, `linq.query`, `linq.sql`; add a consumer test exercising all four forms from one package; README documents consumer `Dep { name: "linq", caps: [.Clock] }` manifest/grants and limitations. `— Reversibility: costly — public module contract.`
- **D-10:** Gates: keep all 163 existing tests green on Blood 0.0.24; add comprehensive Phase 6 tests; `blood check`, `blood test` dev/release, `blood lint` (0 findings incl. 0.0.24 rules), `blood pkg lock --offline` (9 verified deps) green; no new deps; no `main()`/`dbg`/`ffi`/`std.Unsafe`; no injection/raw dynamic SQL; `sql.pg` test-only. `— Reversibility: reversible — gates.`

### Carried-forward locked decisions
[VERIFIED: .planning/phases/06-sql-writes-execution-transactions/06-CONTEXT.md:29-30 — скопировано дословно]

- Phase 1–5 decisions remain: typed `SelectQ`/`Expr`/predicate/alias/identifier/injection-safety model; `sql.Error` deferred model; build via pkg/sql only; golden SQL both dialects; no new schema/migration world; one canonical snake_case naming; consuming move-self wrappers; no `dyn`/stored capturing closures/imports/overloads; project toolchain pinned `0.0.24`; `sql.pg` test-only with grants (caps ceiling valid).

### the agent's Discretion
[VERIFIED: .planning/phases/06-sql-writes-execution-transactions/06-DISCUSSION-LOG.md:12-13; 06-CONTEXT.md:54-58 — процитировано дословно]

- **Discussion log:** «Exact builder/wrapper names, helper signatures, delegated pkg/sql Update vs own builder, returning shapes, tx helper names, optional live PG skip: probe-verified in 06-RESEARCH / planner.»
- **Context specifics:** «Auto mode selected recommended defaults; exact pkg/sql 0.1.0 write/exec/tx signatures, guards, returning behavior, Recorder control, SQLite Memory behavior, sql.pg test-dep compile/smoke, and all-four-forms consumer shape probe-verified in `06-RESEARCH.md` and fixed by planner.»

### Deferred Ideas (OUT OF SCOPE)
[VERIFIED: .planning/phases/06-sql-writes-execution-transactions/06-CONTEXT.md:60-63 — скопировано дословно]

- SQLX-01/SQLX-02 (advanced SQL features, typed projection structs, compile-time dialect markers, Batch/Template integration), MySQL/DuckDB, ORM features — v2/out of scope. Phase 7 quality/docs/bench/examples/release. None added to Phase 6.
</user_constraints>

## Project Constraints (from AGENTS.md)

- **Toolchain:** Blood **0.0.24** (`blood 0.0.24 (store vintage #e480e909)`, verified `blood --version` в этой сессии); без форка/патча компилятора; Clang 16+ (в окружении `Ubuntu clang version 21.1.8`). [`AGENTS.md:13,28`; VERIFIED: `blood --version`, `clang --version`]
- **Package identity & manifest (current, untouched):** quote [`package.blood:1-22`]:
  ```blood
  /// Foundation package for linq.
  Package {
      name: "linq"
      version: "0.1.0"
      src: "src"
      toolchain: "0.0.24"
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
  [VERIFIED: package.blood:1-22]. **Критичная находка Phase 6:** строка `caps: [.Clock, .Fs, .Stdio, .Net, .Random]` (`package.blood:7`) заставляет **любого потребителя** (включая Git-потребителя) запрашивать все 5 capabilities в `Dep` — `Dep { name: "linq", caps: [.Clock] }` **падает** с `dependency 'linq' requires capabilities .Fs, .Net, .Random, .Stdio`. Это противоречит D-09 и README. `AGENTS.md:106` разрешает **omit `caps`** (default) или ceiling, покрывающий test-grant; `AGENTS.md:107` требует документировать grant line. Probe-verified решение: убрать `caps` из `package.blood` (оставив `deps`/`test_deps`/`grants`/`toolchain`) → standalone `blood check`/`test`/`lint`/`pkg lock --offline` зелёные (163/163), а свежий Git-потребитель с `Dep { name: "linq", caps: [.Clock] }` + `Grant { via: ["linq", "sql"], caps: [.Clock] }` проходит `blood check`/`pkg lock` (2 deps). См. Open Question #1 / Pitfall 1.
- **Dependencies / lock:** runtime dep только `pkg/sql` 0.1.0 (`caps: [.Clock]`); test deps `verify`, `sql.sqlite` (`caps [.Clock, .Fs, .Stdio]`, grant via `sql.sqlite`+`bsqlite`), `sql.pg` (`caps [.Clock, .Fs, .Net, .Random]`, grants `pg`/`tls`/`tls.io`, `test_only: true` в lock). Quote [`package.lock:33-66`]: `LockedDep` entries `sql` (`caps: [.Clock]`), `sql.pg` (`test_only: true`, `caps: [.Clock, .Fs, .Net, .Random]`, `deps: ["pg", "pool", "sql", "tls"]`), `sql.sqlite` (`test_only: true`, `caps: [.Clock, .Fs, .Stdio]`, `deps: ["bsqlite", "sql"]`). [VERIFIED: package.lock:33-66]. Phase 6 не добавляет новых зависимостей; `blood pkg lock --offline` должен остаться `pkg: 9 verified dependencies`.
- **Manifest stale-note:** `AGENTS.md:30,64,204,245` всё ещё говорят «`sql.pg` is never a dependency / consumer-supplied only», но текущий manifest уже содержит `sql.pg` в `test_deps` (`package.blood:14`) и grants (`package.blood:18-20`), а PROJECT constraint `AGENTS.md:16` и REQUIREMENTS PKG-01/SQL-12 фиксируют `sql.pg` как **test-only** зависимость. Актуальная формулировка для docs Phase 6: runtime dep только `sql`; `sql.pg` — test-only (golden SQL + optional live PG); crypto/TLS pre-alpha **unaudited**, never runtime.
- **Naming / surface:** Blood `snake_case`; один канонический оператор на операцию (PKG-03), без алиасов; C# System.Linq имена — только в docs mapping; `///` doc comment на каждом `pub` item. [`AGENTS.md:15,135,171`; `docs/operators.md:431-446`]
- **SQL safety & boundaries:** только `pkg/sql`; типизированный builder без трансляции лямбд; **never** hand-built SQL strings / `sql.frag`/`sql.unsafe_raw` с динамическим вводом; значения — только bind `sql.Val`; идентификаторы — `Col`/`T.table()`/`validate_ident`/`push_ident`; `sql.Query`/`sql.Update`/`sql.QueryBuilder` для рендера; никакой второй schema/migration системы (`sql.migrate` и `@derive(sql.Table)` остаются источником schema). [`AGENTS.md:16,33,141-144,202-203,232`; 06-CONTEXT.md:30]
- **Dialects / caps gating:** `DialectCaps` (`dollar_params`, `max_bind_params`, `has_returning`, `has_on_conflict`, `nulls_first_on_asc`, `has_set_default`, `has_any_array`, `quote_byte`); не хардкодить диалект вне documented explicit exception. [`AGENTS.md:143`; `$SQLSRC/error.blood:15-25`]
- **Gates / quality:** `blood check`, `blood test` (dev + `--release`), `blood lint` 0 findings (0.0.24 rules), `blood pkg lock --offline` 9 deps; baseline **163** теста зелёные; `blood test` exit 2 при zero matches; `blood lint` config [`blood-lint.json:1-11`]: `{"lexicon": true, "allow": [], "affine": [` … `"linq.iter.ErrValuesIt"` `]}` — менять не требуется (probe: новые типы не copy-only, 0 findings). [`AGENTS.md:18,75-76,147-155`; VERIFIED: repo gates + `$PROBE`]
- **Forbidden:** `main()`/`entry` в библиотеке; `dbg`; `ffi`/`std.Unsafe`/`@repr(C)`; `caps: []`; `npx`/npm/pip/cargo; legacy syntax (`let mut`, `as`, `;`, etc.); `sql.pg`/`pg`/`tls` в runtime `deps`; `std.crypto`/`std.hash` и недоаудированные crypto-пути. [`AGENTS.md:33,105-108,202-217`; 06-CONTEXT.md:27,30]
- **13. `sql.pg` TLS caveat (SECURITY):** «Blood's cryptography and TLS are early pre-alpha and unaudited. Do not use them in production.» [`$PGSRC/README.md:3-10`]. `sql.pg` остаётся test-only; Phase 6 не добавляет сетевых/крипто-путей в runtime `src/` (`grep` non-test `sql.pg`/`sql.sqlite` пуст; probe source files тоже без них).
- **Test conventions:** sibling `*_tests.blood`; test titles уникальны; `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }` для SQLite; `provide { sql.Recorder(.Postgres) }` для Recorder; copy-only row/table fixtures с `@derive(Copy)` (иначе `unmarked_copy`), структуры со `str` — без `Copy`; `std.test.assert_eq("label", got, want)`; `?` в test body допустим. [`AGENTS.md:147-155`; `$PROBE`]
- **Config flags:** `.planning/config.json:23-57` — `"research": true`, `"nyquist_validation": true`, `"tdd_mode": true`, `"security_enforcement": true`, `"security_asvs_level": 1`, `"code_review": true`, `"api_coverage_gate": true`, `"response_language": "Russian"`. [VERIFIED: .planning/config.json:23-57]
- **Consumer manifest finding (AGENTS + D-09):** `AGENTS.md:106-107` — «Omit `caps` (default), or set a ceiling … Consumers adding `linq` inherit a transitive `sql` request for `.Clock`; document the grant line in the README (`blood pkg add` prints it…)». Probe-verified consumer block (after omitting `caps` from `package.blood`):
  ```blood
  deps: [
      Dep { name: "linq", caps: [.Clock] }
  ]
  grants: [
      Grant { via: ["linq", "sql"], caps: [.Clock] }
  ]
  ```
  Текущий README (`README.md:37-39`) документирует только `Dep` без `Grant`; Phase 6 docs должны добавить grant line и (если manifest не меняется) явно перечислить 5 caps — но D-09 требует именно `Dep { name: "linq", caps: [.Clock] }`, поэтому рекомендуется manifest change. [VERIFIED: `$CONSUMER/package.blood`, `$LINQGIT/package.blood`; `README.md:32-48`]

<phase_requirements>
## Phase Requirements

Описания соответствуют REQUIREMENTS.md [VERIFIED: .planning/REQUIREMENTS.md:16,83-92]; колонка Research Support указывает probe-verified API/тесты/документ.

| ID | Description | Research Support |
|----|-------------|------------------|
| PKG-05 | Все четыре формы API доступны из одного пакета в модулях `linq`, `linq.iter`, `linq.query`, `linq.sql` | Probe consumer test в `namespace consumer_all` (`$PROBE/src/forms_consumer_probe_tests.blood`): eager/lazy/DSL/SQL + SQLite execution; fresh Git consumer `$CONSUMER` (`Dep linq caps Clock` + `Grant via linq,sql Clock`) `blood check` ok; `$WS` app все 4 формы check ok; manifest fix (omit `caps`) probe-verified. |
| SQL-06 | INSERT: typed row insert, multi-row insert, default-колонки, `returning*` (capability-gated) | `linq.sql.insert<T>()` → `InsertQ<T>`: `set<T,U: ToVal>(col: sql.Col<U>, value: U)`, `set_many(col, [U])`, `default_values()`, `returning_star()`, `exec()`, `returning_one/opt/all<R: Row>()`, `to_query/to_query_for/build/to_sql`, `with_prepare`; golden SQL both dialects + SQLite Memory roundtrip (single/multi/defaults/returning) probe-verified; `has_returning` gate (`Mysql` Usage); bind-limit gate. |
| SQL-07 | UPDATE: typed `set`, `set_null`/`set_default`, `set_if_some`, patch через `sql.Patch`/`sql.FieldPatch`, unbounded guard, `returning*` | `linq.sql.update<T>()` → `UpdateQ<T>` wraps `sql.Update`: `set`, `set_null`, `set_default` (SQLite gate), `set_if_some`, `set_patch` (`sql.PatchField`), `apply_patch<P: sql.Patch>`, `where`/`where_if`/`where_eq`, `allow_unbounded`, `returning_star`, `to_query/to_query_for/build/exec/returning_*`; `sql.patch_one` SQL parity probe-verified via Recorder; unbounded guard + gates delegate pkg/sql. |
| SQL-08 | DELETE с обязательным WHERE guard (если не разрешён явный unbounded) и `returning*` | `linq.sql.delete<T>()` → `DeleteQ<T>`: `where`/`where_if`/`where_eq`, `allow_unbounded`, `returning_star`, `to_query/to_query_for/build/to_sql/with_prepare`, `exec`, `returning_one/opt/all<R>`; unbounded/blank-where Usage; golden SQL both dialects + SQLite roundtrip delete-returning probe-verified. |
| SQL-09 | Upsert `on_conflict` (`do nothing` / `do update`) с проверкой `DialectCaps` | `InsertQ.on_conflict(col)` (chainable target cols), `do_nothing()`, `do_update(col, value)`; `ON CONFLICT ("email", …) DO NOTHING / DO UPDATE SET …`; required target; `has_on_conflict` gate (MySQL Usage); returning*; golden both + SQLite Memory upsert DO NOTHING/DO UPDATE RETURNING probe-verified. |
| SQL-11 | Execution: `exec`, `query_as<T: sql.Row>`, `query_one`, `query_opt`, `scalar`, `scalar_opt`; `needs { sql.Db } fails { sql.Error }`; работает внутри `sql.tx`/`sql.tx_write`/`sql.tx_with` | Builder methods: `InsertQ/UpdateQ/DeleteQ.exec/returning_*`; `SelectQ.query_as/query_one/query_opt/scalar/scalar_opt` (no free-function shadowing); all `needs { sql.Db } fails { sql.Error }`; tx probe: `sql.tx_write(|mut tx| -> i64 { provide { sql.InTx(tx.id()) } { … } })` commit/rollback; direct `tx.exec(q.to_query_for(Db.dialect()))`/`tx.query_opt` probe-verified on SQLite Memory; no implicit tx. |
| SQL-12 | Диалекты SQLite + PostgreSQL: runtime `sql.Dialect`/`DialectCaps` для обоих; `sql.sqlite` исполнение в `sql.sqlite.Memory`; `sql.pg` — поддерживаемый backend + test-зависимость с golden SQL для PostgreSQL и live-интеграцией, когда сервер/CI доступен | Golden `.Sqlite`/`.Postgres` для всех write-форм; SQLite Memory roundtrips; `sql.Recorder(.Postgres)` exact SQL/params assertions; `sql.pg` test-only compile smoke (`DEFAULT_MAX_SIZE`=10, `DEFAULT_STMT_CACHE_CAP`=64, `PoolConfig` type); `psql`/`postgres` отсутствуют — live PG documented skip; PG NUMERIC→Text caveat; `sql.pg` test_only в lock. |
| SQL-14 | SQL-тесты: `sql.Recorder(dialect)` для проверки SQL text/params, golden SQL для `.Sqlite` и `.Postgres`, roundtrip-интеграция в `sql.sqlite.Memory`, dialect capability-тесты | Probe: 32 новых теста (golden SQLite+PG, Recorder calls exact incl. Returning/Exec/TxExec/Begin/Commit + push_rows/push_exec/errors, SQLite Memory roundtrip insert→select→update/upsert→delete + returning + tx commit/rollback + patch_one + Row decode, capabilities `has_returning`/`has_set_default`/`has_on_conflict`/bind limits 32,766/32,767, prepare modes). |
| SQL-15 | Совместимость с `pkg/sql`: `sql.Row` decode, `sql.Patch`/`FieldPatch`, `sql.Recorder`, `sql.Tx`; coexistence и границы с `sql.migrate`/`@derive(sql.Table)` документированы | Probe: `@derive(sql.Patch)` apply + `sql.patch_one`/`Tx.patch_one` parity; `sql.FieldPatch`/`std.FieldPatch`; `sql.Row` missing/duplicate/extra/alias/Option/u64/f64 decode tests; `sql.Recorder`/`RecorderCtrl`; `sql.Tx`/`InTx`; `WUser.insert/find/delete` coexistence; `sql.migrate` + `MemoryWith(MemoryOptions { migrations })`; docs update list D-08. |
</phase_requirements>

## Summary

Phase 6 добавляет в `namespace linq.sql` write-билдеры (`InsertQ<T>`, `UpdateQ<T>`, `DeleteQ<T>`), upsert, execution-методы для builders и все четыре формы API в одном пакете — поверх `pkg/sql` 0.1.0 на Blood 0.0.24, без новых зависимостей. `pkg/sql` 0.1.0 уже предоставляет почти всю write/exec/tx-механику: `sql.Update` (set/null/default/set_if_some/set_patch/where_eq/where_query/allow_unbounded/returning*/build/exec/returning_* с guards и gates), `sql.FieldPatch`/`@derive(sql.Patch)`/`patch_one`/`patch_opt`/`Tx.patch_*`, `sql.insert_many`/`insert_many_chunked`, `sql.tx`/`tx_write`/`tx_with`/`savepoint`/`InTx`/retry, `sql.Db` + `sql.Query` exec/returning-методы, `sql.Recorder`/`RecorderCtrl` (включая tx-записи), `@derive(sql.Row)` decode, `sql.migrate`/`MemoryWith(migrations:)` и derived table CRUD. Чего в `pkg/sql` **нет**: single-row builder для `INSERT`, `INSERT … DEFAULT VALUES`, builder для `DELETE`, upsert `ON CONFLICT`, `to_query()` у `Update` (только dialect-specific `build`), chainable API у `Update` (`mut u` методы возвращают `()`), бесплатной bind-limit проверки в `Update.build`. Всё это добавляет `linq.sql`.

Полный прототип Phase 6 API собран и прогнан в `$PROBE`: `src/sql_write_probe.blood` (`InsertQ`, `UpdateQ`, `DeleteQ` + `ConflictMode`), `src/sql_exec_probe.blood` (`SelectQ.query_as/query_one/query_opt/scalar/scalar_opt`), 7 test-файлов (32 новых теста): **195/195** dev и **195/195** `--release`, `blood check` ok, `blood lint` 0 findings, `blood pkg lock --offline` 9 deps. Дополнительно: (a) свежий Git-потребитель `$CONSUMER` с `Dep { name: "linq", caps: [.Clock] }` + `Grant { via: ["linq", "sql"], caps: [.Clock] }` проходит `blood check`/`pkg lock` (2 deps), но **только** если в `package.blood` убрать `caps` ceiling; текущий `caps: [.Clock, .Fs, .Stdio, .Net, .Random]` (`package.blood:7`) заставляет потребителя запрашивать все 5 caps и ломает D-09; (b) `sql.sqlite.Memory` даёт реальные SQLite roundtrips (insert→select→upsert/update→delete, RETURNING, DEFAULT VALUES, patch, tx commit/rollback); (c) PostgreSQL без сервера покрыт golden `.Postgres` + `sql.Recorder(.Postgres)`; (d) `sql.pg` test-only compile smoke (`DEFAULT_MAX_SIZE=10u64`, `DEFAULT_STMT_CACHE_CAP=64u64`, `PoolConfig`); (e) Blood-специфичная проблема с generic-аргументами: методы с receiver-генериком и собственным type param нельзя вызывать с частичным списком (`q.query_as<WUser>()` → `takes 2 type arguments`), поэтому execution-методы вызываются через аннотацию binding (`let rows: Vec<WUser> = q.query_as()?`).

**Primary recommendation:** Реализовать `src/sql_write.blood` (`InsertQ<T>` и `DeleteQ<T>` — собственные `sql.Query`-билдеры по образцу `SelectQ<T>`; `UpdateQ<T>` — move-chain обёртка над `sql.Update` с `Option<sql.Update>` + deferred `err`, делегирующая guards/patch/exec/returning, с `to_query()` re-encoding и явно задокументированным ограничением), `src/sql_exec.blood` (`SelectQ` execution-методы через `to_query_for(Db.dialect())` + `sql.Query` раннеры), execution-методы на write-билдерах (`exec`, `returning_*<R: Row>` по умолчанию `RETURNING <R.columns()>`), без free-функций `exec/query_as/…` (чтобы не затенять `pkg/sql` в `namespace linq`); добавить потребительский тест всех четырёх форм; обновить `package.blood` (omit `caps`) и README (документировать `Dep { name: "linq", caps: [.Clock] }` **и** `Grant { via: ["linq", "sql"], caps: [.Clock] }`, плюс adapter-манифест для исполнения); зафиксировать naming-решение по `where` vs `where_query` (рекомендация: canonical `.where` + `.where_eq`, без дублирующего алиаса).

## Architectural Responsibility Map

| Capability | Primary Tier | Secondary Tier | Rationale |
|------------|--------------|----------------|-----------|
| Типизированные write-SQL builders (`InsertQ`, `UpdateQ`, `DeleteQ`, upsert) | `linq.sql` write layer (`src/sql_write.blood`) | `pkg/sql` `sql.Update` (UPDATE), `QueryBuilder` (`begin`/`lit`/`push_query`/`push_ident`/`push_val`/`push_to_val`/`record_error`/`finish`), `sql.Col<T>`/`T.table()`/`@derive(sql.Table)` | У `pkg/sql` нет INSERT/DELETE/upsert builders; `Update` покрывает UPDATE и даёт guards/patch; `linq` типизирует колонки через `sql.Col<U>`/`ToVal`/`Operand<U>`, остаётся только public API pkg/sql (без ручных SQL-строк). |
| UPDATE guards, patch semantics (`sql.Patch`/`FieldPatch`), unbounded guard | `pkg/sql` `sql.Update` + `sql.PatchField`/`sql.Patch` | `linq.sql.UpdateQ<T>` (move-chain обёртка, deferred error translation, type binding, bind-limit gate) | `sql.Patch.apply(patch, mut sql.Update)` жёстко завязан на `sql.Update`; делегирование сохраняет точные pkg/sql guards (`has_set_default`, `has_returning`, case-insensitive dup cols, `where_query` lexical guards) и `sql.patch_one`/`patch_opt` SQL parity. |
| INSERT / DELETE / upsert SQL rendering, defaults, returning clauses | `linq.sql` write layer (`InsertQ`/`DeleteQ`/upsert state) + `pkg/sql` `Query`/`QueryBuilder` | `pkg/sql` `Query.build(dialect)` (quoting, `?`/`$n`, guard scan, deferred errors) | pkg/sql не строит эти операторы; композиция `sql.Query` через public API даёт rebasing/pooling/caching/deferred errors; `DialectCaps` gates (`has_returning`, `has_on_conflict`, `has_set_default`) и bind-limit применяются на build/`to_query_for`. |
| Execution helpers (`exec`, `query_as`, `query_one`, `query_opt`, `scalar`, `scalar_opt`) | `pkg/sql` `sql.Query`/`sql.Tx` runners (`needs { sql.Db } fails { Error }`) | `linq.sql` builder-методы (`to_query_for(Db.dialect())` + pkg/sql runner) | pkg/sql уже имеет точные runners с auto-caching и decode; linq-методы добавляют typed builder entry, dialect-native rendering и делегируют; free-функции не вводятся из-за shadowing. |
| Transactions, savepoints, retries | `pkg/sql` `sql.tx`/`tx_write`/`tx_with`/`InTx`/`savepoint`/`tx_retry*` | `linq.sql` (никакой собственной tx-магии; docs/tests паттернов `InTx`/`tx.*`) | D-05: no implicit transaction magic; `InTx(tx.id())` перебиндит ambient `sql.Db` для `needs { sql.Db }` helpers; `Tx.*` методы принимают `sql.Query` из `to_query_for`. |
| Schema/DDL/migrations | `pkg/sql` `@derive(sql.Table)` (`T.create_table_sql`, derived CRUD), `sql.migrate`, `sql.sqlite.MemoryWith(MemoryOptions { migrations })` | `linq.sql` (только потребляет metadata; docs boundary) | D-01/D-08/SQL-15: никакой второй schema/migration системы; `WUser.insert/find/delete` coexist с linq builders. |
| Row decode и patch repr | `pkg/sql` `@derive(sql.Row)`, `sql.FromVal`, `sql.Patch`, `sql.FieldPatch`, `sql.patch_one`/`patch_opt`, `Tx.patch_*` | `linq.sql` `returning_*<R: Row>` (default `RETURNING <R.columns()>`) | Decode semantics (`Decode` on missing/duplicate, extra ignored, `Option` for NULL, type strictness) принадлежат pkg/sql; linq только формирует RETURNING columns и пробрасывает `sql.Error`. |
| Dialect rendering, quoting, placeholders, bind limits, capabilities | `pkg/sql` `Query.build(dialect)`, `DialectCaps` (`error.blood:29-76`), `validate_ident` | `linq.sql` gates (`has_returning`, `has_on_conflict`, `has_set_default` через Update), `max_bind_params` проверки, `to_query_for` | Phase 5 invariants сохранены: placeholders/quoting только pkg/sql; linq проверяет capability-флаги deferred `Error.Usage`, bind limit (`32,766` SQLite / `32,767` PostgreSQL) на build/to_query_for. |
| Test infrastructure (golden SQL, Recorder, SQLite Memory, PG test-dep) | `src/sql*_tests.blood` (`blood test`), `sql.Recorder(dialect)`/`RecorderCtrl`, `sql.sqlite.Memory`, `sql.pg` compile-only | `sql.Query.build(.Postgres)` golden (no DB) | D-07/SQL-14: Recorder проверяет recorded `Exec`/`Returning`/`TxExec` SQL+params против `build(dialect)`; Memory даёт execution semantics; live PG сервера нет — golden/Recorder + compile smoke, documented skip. |
| Consumer package manifest & all-four-forms exposure | `package.blood` (manifest caps) + `README.md` | Consumer test (`namespace consumer_all`) + fresh Git consumer | PKG-05/D-09: один пакет `linq` с `namespace linq`/`linq.iter`/`linq.query`/`linq.sql`; consumer `Dep`/`Grant` lines должны быть верны и проверены (probe выявил caps ceiling blocker). |

## Standard Stack

### Core
| Library / Type | Version | Purpose | Why Standard |
|---|---|---|---|
| Blood toolchain (`blood`) | 0.0.24 (`store vintage #e480e909`) | Компилятор, type/ownership/effect checker, test runner, lint, pkg manager | Единственный установленный toolchain; pinned `toolchain: "0.0.24"` в `package.blood:6`; probe-verified. [VERIFIED: `blood --version`; package.blood:1-22] |
| `pkg/sql` (`namespace sql`) | 0.1.0 (`source: .Blood`, lock hash `blake3:66e20123…`, `refs/tags/v0.0.24`) | `sql.Query`/`QueryBuilder`, `sql.Col<T>`, `@derive(sql.Table/Row/Patch)`, `sql.Update`, `sql.insert_many*`, `sql.patch_one/opt`, `sql.Db`, `sql.Tx`/`tx*`/`InTx`, `sql.Recorder`, `sql.DialectCaps`, `sql.Error`, `sql.Val`, `sql.migrate` | Единственная runtime-зависимость (`package.blood:8-10`); даёт rewrite/quotes/deferred errors/guards/tx/cache/test double. [VERIFIED: package.blood:8-10; package.lock:33-42; `$SQLSRC`; pkg.sig] |
| `linq.sql` Phase 6 API (probe) | `InsertQ<T>`, `UpdateQ<T>`, `DeleteQ<T>`, `ConflictMode`, `SelectQ` exec-методы | Typed INSERT/UPDATE/DELETE/upsert, returning, execution, tx interop | D-01..D-05; ноль новых зависимостей; всё строится через public `pkg/sql` API; 195/195 probe tests dev/release. [VERIFIED: `$PROBE/src/sql_write_probe.blood`, `$PROBE/src/sql_exec_probe.blood`] |
| `std` 0.0.24 (`Vec`, `Option`, `Result`, `str`, `std.slice`, `std.test`, `std.sys.Clock.Fixed`, `std.FieldPatch`) | 0.0.24 | Контейнеры, patch enum, тест-ассерты, deterministic clock | Без внешних зависимостей; `sql.sqlite.Memory` требует `std.sys.Clock`. [VERIFIED: `$PROBE` tests; `$SQLITESRC/README.md:8`] |

### Supporting
| Library | Version | Purpose | When to Use |
|---|---|---|---|
| `pkg/sql.sqlite` (`sql.sqlite.Memory`, `MemoryWith`) | 0.1.0 test-only (`caps: [.Clock, .Fs, .Stdio]`, grant via `sql.sqlite`+`bsqlite`) | In-process SQLite execution (`Db`, `Sqlite` peer, prepared stmt cache, WAL/fk), `MemoryWith(migrations:)` | Phase 6 SQLite roundtrip integration: `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }`; `Memory` требует только `std.sys.Clock`; `exec_script` DDL; `RETURNING`, upsert, DEFAULT VALUES, DELETE RETURNING, transactions. [VERIFIED: package.blood:13,17; `$SQLITESRC/README.md:7-9,52-56`; `$PROBE` SQLite tests] |
| `pkg/sql.pg` | 0.1.0 test-only (`caps: [.Clock, .Fs, .Net, .Random]`, grants `pg`/`tls`/`tls.io`, lock `test_only: true`) | Compile-time/smoke test-only dep; `DEFAULT_MAX_SIZE=10u64`, `DEFAULT_STMT_CACHE_CAP=64u64`, `PoolConfig` type; optional live PG only when server/CI available | Не импортировать в non-test `src/`; probe: compile smoke only; `psql`/`postgres` отсутствуют; crypto/TLS `unaudited`. [VERIFIED: package.blood:14,18-20; package.lock:43-54; `$PGSRC/README.md:3-10`; `$PROBE` tests] |
| `pkg/verify` | 0.1.0 test-only (`test_deps` line 12) | Property/differential tests | Optional Phase 6/7; не требуется для write/exec golden; можно использовать для differential builder↔raw SQL. [VERIFIED: package.blood:12; package.lock:88-97] |
| `sql.Recorder(dialect)` + `sql.RecorderCtrl` | in `pkg/sql` 0.1.0 | In-memory `Db` test double с записью `Dialect`/`Exec`/`Returning`/`TxExec`/`Begin`/`Commit`/`Rollback` и queued responses | D-07/SQL-14: проверять exact SQL/params/bound values/operation order без БД; `RecorderCtrl.push_rows/push_exec/push_*_err/push_begin/clear_calls/reset`. [VERIFIED: `$SQLSRC/recorder.blood:6-18,22-55,136-141`; `$PROBE` recorder tests] |
| `sql.migrate` / `sql.Migration` / `MemoryWith` | in `pkg/sql` 0.1.0 | Forward-only migrations с SHA-256 checksum | Boundary: linq не дублирует migrations; tests используют `T.create_table_sql(.Sqlite)` или `sql.migrate`/`MemoryWith(migrations:)`; probe: `MemoryWith(MemoryOptions { migrations })` применяет миграции до входа в scope. [VERIFIED: `$SQLSRC/migrate.blood:6-15,525`; pkg.sig `sql.sqlite` line 12132; `$PROBE` tests] |

### Alternatives Considered
| Instead of | Could Use | Tradeoff |
|---|---|---|
| `UpdateQ<T>` как move-chain обёртка над `sql.Update` | Собственный Query-билдер UPDATE (как `SelectQ`) | Отклонено для UPDATE: `@derive(sql.Patch)`/`sql.PatchField.apply_field` требуют реальный `sql.Update`; собственный билдер не умеет применять derived patch без доступа к private полям `Update` и должен дублировать guards (`where_query` lexical guard, case-insensitive dup cols, `has_set_default`/`has_returning`, unbounded). Делегирование даёт exact pkg/sql parity ценой `to_query()` re-encoding (см. Pitfall 4). |
| Собственные `InsertQ`/`DeleteQ` Query-билдеры | Делегировать `sql.insert_many` + `sql.Update`/derived CRUD | `sql.insert_many` — Db-coupled exec с implicit `TxMode.Immediate` для multi-chunk, без RETURNING/upsert/default_values/to_query; `T.insert` — single-row по полному struct без subset/default/returning; `T.delete` — PK-only. Собственные билдеры через `QueryBuilder` дают typed subset/multi-row/default/upsert/returning/guards и единый deferred-error/to_query контракт. |
| Колоночный `set`/`set_many` API для INSERT | Типизированные row-struct/tuple rows (`insert(row: T)` / `[T]`) | Blood не имеет рефлексии/overloads/вариадиков; linq не может вывести поля произвольного `T` без нового derive (запрещено) или макросов. `sql.Col<U>` + `U: ToVal` даёт compile-time привязку типа и multi-row через `[U]` по колонкам; `default_values()` покрывает all-default row. |
| `$.where(pred)` + `.where_eq(col, value)` | `.where_query` alias + `.where` | Дублирование одного оператора нарушает PKG-03; `.where` уже canonical в `SelectQ`; `where_query` в pkg/sql — это тот же `sql.Query` predicate. Рекомендуется `.where(pred)` (docs: pkg/sql `Update.where_query` analogue) + `.where_eq`; см. Open Question #2. |
| `sql.sqlite.Memory` + `sql.Recorder` | Только golden `build(dialect)` | Golden не проверяет SQLite execution semantics (`RETURNING`, `DEFAULT VALUES`, upsert, decode, tx rollback); Memory in-process без сервера и FFI. |
| `sql.pg` test-only + golden/Recorder | Live PostgreSQL в CI как обязательный | Сервера нет (`psql`/`postgres` отсутствуют); unaudited crypto/TLS; сетевые caps; live PG — optional/CI, golden + Recorder закрывают SQL/params/dialect gates. |

**Installation:** новых установок нет. Команды проверки (repo root / probe):
```bash
blood check
blood test              # repo baseline: 163; probe: 195/195
blood test --release    # probe: 195/195
blood lint              # probe: 0 lint findings
blood pkg lock --offline # pkg: 9 verified dependencies
```
**Version verification:** `blood --version` → `blood 0.0.24 (store vintage #e480e909)`; `clang --version` → `Ubuntu clang version 21.1.8`; `package.lock` pins `sql` 0.1.0 (`refs/tags/v0.0.24`, commit `41b020de0f8213cccfbd1d538d937ca0eb4b9c1a`, hash `blake3:66e20123…`), `sql.sqlite` 0.1.0, `sql.pg` 0.1.0, `verify` 0.1.0; `blood pkg lock --offline` → `pkg: 9 verified dependencies` в repo, `$PROBE` и `$LINQGIT`. [VERIFIED: package.lock:1-99; `blood --version`; `blood pkg lock --offline`]

## Package Legitimacy Audit

**Не применимо:** Phase 6 не устанавливает внешних пакетов и не меняет зависимости (`package.blood`/`package.lock` deps). Все используемые пакеты — уже зафиксированные first-party `pkg/*` из toolchain-репозитория Blood (`source: .Blood`, `refs/tags/v0.0.24`, lock hashes) и `verify`; `blood pkg lock --offline` подтверждает `pkg: 9 verified dependencies`. npm/pip/cargo установки отсутствуют (стек Blood). Новых пакетов с verdict `SLOP`/`SUS` нет. Изменение `package.blood` в рамках Phase 6 — только возможное удаление `caps` ceiling (рекомендация, см. Pitfall 1/Open Question #1), не добавление зависимостей.

## Verified `pkg/sql` 0.1.0 API (Blood 0.0.24, local authoritative)

Все сигнатуры/поведение ниже сверены с `$SQLSRC` (исходники pkg/sql 0.1.0, hash из `package.lock` = `66e20123…`) и `~/.blood/toolchains/v0.0.24/share/skill/pkg.sig` (строки 11824-12220); поведение — probe-verified в `$PROBE`.

### Core types & traits
| Symbol | Exact shape (verbatim excerpts) | Source |
|---|---|---|
| `sql.Query` | `pub struct Query { priv sql: str, priv holes: Vec<QueryHole>, priv param_count: u64, priv err: Option<Error>, priv prepare: PrepareMode = PrepareMode.Auto, priv static_shape: bool = true }` | [VERIFIED: `$SQLSRC/query.blood:53-60`] |
| `sql.Dialect` | `pub enum Dialect { Sqlite, Postgres, Mysql, Duckdb }` | [VERIFIED: `$SQLSRC/error.blood:6-11`] |
| `sql.TxMode` | `pub enum TxMode { Deferred, Immediate, Exclusive, ReadOnly }` | [VERIFIED: `$SQLSRC/error.blood:79-85`] |
| `sql.Error` | `pub enum Error { Connection, Busy, Timeout, UniqueViolation, ForeignKeyViolation, Constraint, Syntax { at: u64 }, NotFound, Decode, Transaction, MigrationMismatch { version: i64 }, Usage, Internal }` (`@derive(Copy, Eq, Show)`) | [VERIFIED: `$SQLSRC/error.blood:87-103`] |
| `sql.Val` | `pub enum Val { Null, Bool(bool), Int(i64), Real(f64), Text(str), Bytes(Vec<u8>), Ext { dialect: Dialect, tag: u32, binary: bool, bytes: Vec<u8> } }` | [VERIFIED: `$SQLSRC/value.blood:6-15`] |
| `sql.ToVal` / `FromVal` | `pub trait ToVal { fn to_val(v: Self) -> Val from {} fails { Error } }`; `pub trait FromVal { fn from_val(v: Val) -> Self from {} fails { Error } }`; impls для `bool,i8..i64,u8..u64,f32,f64,str,Vec<u8>` + `Option<T>`; `u64 > std.i64.MAX` → `Error.Usage`; `i64`/`u64` range checks на decode; `f64` только из `Val.Real` | [VERIFIED: `$SQLSRC/value.blood:9-10,45-50,117-119,121-228`] |
| `sql.Row` | `pub trait Row { fn columns() -> Vec<str>; fn from_indexed(r: Record, map: [u32]) -> Self from {} fails { Error } }`; `@derive(sql.Row)` (+ `@sql.Row(column: "...")`); `@derive(sql.Table)` также эмитит `impl sql.Row for T` | [VERIFIED: `$SQLSRC/row.blood:13-17`; `$SQLSRC/table.blood:394-438`] |
| `sql.Db` service | 6 required ops: `fn dialect() -> Dialect`, `fn run(tx: TxScope, kind: BatchKind, s: str, params: [Val], stmt_id: u64) -> BatchOut fails { Error }`, `fn exec_script(s: str) fails { Error }`, `fn begin(mode: TxMode) -> u64 fails { Error }`, `fn commit(tx_id: u64) fails { Error }`, `fn rollback(tx_id: u64) fails { Error }`; defaults `run_batch`, `run_savepoint`; `TxScope { Auto, In(u64) }`; `BatchKind { Exec, Query, Returning }` | [VERIFIED: `$SQLSRC/db.blood:44-60,119-172`] |
| `sql.PrepareMode` | `pub enum PrepareMode { Auto, Always, Never }` — `Auto` хеширует static-shape SQL в `stmt_id`, dynamic-shape (`ident`/`push_ident`/`list`/`in_list`/`not_in_list`/`unsafe_raw` или spliced) → `0`; `Always` хеширует всё; `Never` → `0` | [VERIFIED: `$SQLSRC/db.blood:26-42`; `$SQLSRC/query.blood:668-674`; `$SQLSRC/query.blood:205-211`] |

### `Dialect.caps()` exact values (verbatim)
```blood
// [VERIFIED: $SQLSRC/error.blood:29-76]
Dialect.Sqlite => DialectCaps {
    dialect: Dialect.Sqlite,
    dollar_params: false,
    quote_byte: 34u8,
    max_bind_params: 32_766u64,
    has_returning: true,
    has_any_array: false,
    has_on_conflict: true,
    nulls_first_on_asc: true,
    has_set_default: false,
},
Dialect.Postgres => DialectCaps {
    dialect: Dialect.Postgres,
    dollar_params: true,
    quote_byte: 34u8,
    max_bind_params: 32_767u64,
    has_returning: true,
    has_any_array: true,
    has_on_conflict: true,
    nulls_first_on_asc: false,
    has_set_default: true,
},
Dialect.Mysql => DialectCaps {
    dialect: Dialect.Mysql, dollar_params: false, quote_byte: 96u8,
    max_bind_params: 65_535u64, has_returning: false, has_any_array: false,
    has_on_conflict: false, nulls_first_on_asc: true, has_set_default: true,
},
Dialect.Duckdb => DialectCaps {
    dialect: Dialect.Duckdb, dollar_params: true, quote_byte: 34u8,
    max_bind_params: 65_535u64, has_returning: true, has_any_array: true,
    has_on_conflict: true, nulls_first_on_asc: false, has_set_default: true,
},
```
Probe asserts: SQLite `has_returning=true`, `has_on_conflict=true`, `has_set_default=false`, `max_bind_params=32_766`; PostgreSQL `has_returning=true`, `has_on_conflict=true`, `has_set_default=true`, `max_bind_params=32_767`. **Практические выводы Phase 6:** `set_default` на SQLite → deferred `sql.Error.Usage`; `RETURNING`/upsert допустимы на SQLite и PostgreSQL, запрещены на MySQL (`has_returning=false`, `has_on_conflict=false`); bind limit SQLite 32,766 / PostgreSQL 32,767. [VERIFIED: `$SQLSRC/error.blood:29-76`; `$PROBE`]

### `sql.Update` (единственный write-builder pkg/sql)
```blood
// [VERIFIED: $SQLSRC/update.blood:31-41,44,124,130,137,149-154,212-216,229,322,335,341,353,483,489,497,506,515; pkg.sig 12190-12208]
pub struct Update { /* priv table, sets, set_idx, wheres, unbounded, has_upper, has_default, static_shape, returning */ }
pub fn Update.new(table: str) -> Update fails { Error }
pub fn Update.set(mut u: Update, col: str, move val: Val) fails { Error }
pub fn Update.set_null(mut u: Update, col: str) fails { Error }
pub fn Update.set_default(mut u: Update, col: str) fails { Error }
pub fn Update.set_patch<F: PatchField>(mut u: Update, col: str, p: F, not_null: bool = false) fails { Error }
pub fn Update.set_if_some<T: ToVal>(mut u: Update, col: str, opt: Option<T>) fails { Error }
pub fn Update.where_eq(mut u: Update, col: str, move val: Val) fails { Error }
pub fn Update.where_query(mut u: Update, q: Query) fails { Error }
pub fn Update.allow_unbounded(mut u: Update)
pub fn Update.returning(mut u: Update, cols: [str]) fails { Error }
pub fn Update.returning_star(mut u: Update)
pub fn Update.build(u: Update, dialect: Dialect) -> (str, Vec<Val>) fails { Error }
pub fn Update.exec(u: Update) -> i64 needs { Db } fails { Error }
pub fn Update.returning_one<T: Row>(u: Update) -> T needs { Db } fails { Error }
pub fn Update.returning_opt<T: Row>(u: Update) -> Option<T> needs { Db } fails { Error }
pub fn Update.returning_all<T: Row>(u: Update) -> Vec<T> needs { Db } fails { Error }
```
**Guards и семантика (verbatim/сводка из `update.blood`):**
- `Update.new` валидирует `table` (`validate_ident`, иначе `Error.Usage`). [VERIFIED: `$SQLSRC/update.blood:43-45`]
- `set`/`set_null`/`set_default`/`set_patch`/`set_if_some`: валидируют `col`, отклоняют duplicate `SET` columns (`Error.Usage`); `set_if_some` `.None` валидирует col и пропускает assignment; `.Some(Val.Null)` → `set_null`; `Option<Option<U>>` нужен для nullable колонки. [VERIFIED: `$SQLSRC/update.blood:122-139,148-156,211-226`]
- `set_patch`: `.Unchanged` skip; `.Clear` и `.Set(Val.Null)` → `"col" = NULL` (без bind) или `Error.Constraint` при `not_null=true`; `.Default` (только `sql.FieldPatch`) → `"col" = DEFAULT` (отклоняется на build, если `!has_set_default`); `.Set(v)` → bind. [VERIFIED: `$SQLSRC/update.blood:133-156,158-209`; `$SQLSRC/patch.blood:81-166`]
- `where_eq`: append `"col" = ?` (значение — `Val`; передача `Val.Null` даст `= NULL`, 3VL trap — использовать типизированные predicates). `where_query`: принимает `Query`; fail с deferred error query, fail `Usage` при пустом `is_empty()` или ASCII-whitespace-only без params/ident; клонирует query; dynamic-shape пробрасывается; при `wn > 1` каждый query оборачивается в `(...)` с ` AND `. [VERIFIED: `$SQLSRC/update.blood:228-232,306-331`]
- `allow_unbounded`: единственный способ обойти no-WHERE guard. [VERIFIED: `$SQLSRC/update.blood:333-337`]
- `returning(cols)` валидирует непустой список и каждый ident; `returning_star()`. [VERIFIED: `$SQLSRC/update.blood:339-355`]
- `build(dialect)` fails `Usage`, если: 0 SET columns; 0 WHERE и не `unbounded`; `RETURNING` запрошен при `!caps.has_returning`; `has_default` при `!caps.has_set_default`; SQLite/MySQL/DuckDB и два SET столбца различаются только ASCII case; `Syntax { at }` на незакрытых литералах/комментариях в `where_query`; также `where_query` диалект-зависимый line-comment guard. [VERIFIED: `$SQLSRC/update.blood:374-468`]
- `Update.exec`/`returning_*`: `build(Db.dialect())`, auto-cache static-shape (кроме dynamic `where_query`; per-call `with_prepare` override отсутствует — README `$SQLSRC/README.md`/AGENTS); `returning_*<T>` по умолчанию добавляет `RETURNING <T.columns()>` если не задан `returning`/`returning_star`. [VERIFIED: `$SQLSRC/update.blood:470-519`; `$SQLSRC/README.md`]
- **Чего нет у `Update`:** `to_query()` (только `build(dialect)`), chainable/move methods (`mut u` возвращает `()`), bind-limit проверки `max_bind_params`, `with_prepare(mode)` override. [VERIFIED: `$SQLSRC/update.blood`; pkg.sig 12190-12208]

### Insert helpers в pkg/sql
- Единственные insert-хелперы — bulk: `pub fn insert_many<R>(table: str, cols: [str], rows: [R], encode: (R, mut Vec<Val>) -> () fails E) -> i64 needs { Db } fails { Error, E }` и `insert_many_chunked<R>(..., max_binds: u64, ...)`. Валидируют `table`/`cols` даже при пустых rows; возвращают 0 без `Db` calls; `rows.len() == 0` → 0; кодируют значения в `Vec<Val>` row-major; `cols.len() > limit` → `Usage`; один chunk → один `Db.run`; multi-chunk → один `TxMode.Immediate` transaction (или nested savepoint под `InTx`) с rollback на любой ошибке. Не поддерживают RETURNING/upsert/default_values/typed subset columns (cols — `[str]`). [VERIFIED: `$SQLSRC/bulk.blood:427-540`]
- Single-row insert в pkg/sql есть только через `@derive(sql.Table)` `T.insert(row: T) -> i64 needs { Db } fails { Error }` (строит SQL строкой internally, полные columns из struct, без returning/upsert/default columns; `T.update`/`T.delete` — PK-only). [VERIFIED: `$SQLSRC/table.blood:325-373,735-762`; `$PROBE` `sql write probe table crud interop`]
- **Нет** `sql.insert`, `sql.delete`, `sql.upsert`, `INSERT … DEFAULT VALUES` helper. [VERIFIED: grep pkg/sql non-test sources + pkg.sig]

### Patch API (`sql.FieldPatch`, `sql.PatchField`, `sql.Patch`, `patch_one`/`patch_opt`)
```blood
// [VERIFIED: $SQLSRC/patch.blood:85-91,143-179,193-289]
@derive(Copy, Eq, Show)
pub enum FieldPatch<T> { Unchanged, Clear, Default, Set { value: T } }
pub trait PatchField { fn apply_field(p: Self, mut up: Update, col: str, not_null: bool) fails { Error } }
impl<T: ToVal> PatchField for std.FieldPatch<T>
impl<T: ToVal> PatchField for sql.FieldPatch<T>
pub trait Patch { fn apply(patch: Self, mut up: Update) fails { Error } } // @derive(sql.Patch)
pub fn patch_one<T: Table + Row, P: Patch, I: ToVal>(id: I, patch: P) -> T needs { Db } fails { Error }
pub fn patch_opt<T: Table + Row, P: Patch, I: ToVal>(id: I, patch: P) -> Option<T> needs { Db } fails { Error }
pub fn Tx.patch_one<T: Table + Row, P: Patch, I: ToVal>(tx: Tx, id: I, patch: P) -> T needs { Db } fails { Error }
pub fn Tx.patch_opt<T: Table + Row, P: Patch, I: ToVal>(tx: Tx, id: I, patch: P) -> Option<T> needs { Db } fails { Error }
```
- `@derive(sql.Patch)` — non-linear named structs с `std.FieldPatch<T>`/`sql.FieldPatch<T>` полями; attrs `@sql.Patch(column: "...")`, `@sql.Patch(not_null: true|false)`; defaults: non-`Option<T>` → `not_null: true`, `Option<T>` → `not_null: false`; `.Default` разрешён даже при `not_null: true` (SQLite gate на build); `.Clear`/`.Set(Val.Null)` при `not_null` → `Error.Constraint`; `not_null: true` на `Option<T>` отвергается derive; duplicate resolved columns отвергаются. [VERIFIED: `$SQLSRC/patch.blood:133-142`; `$SQLSRC/derive/patch.blood:60-110`; `$SQLSRC/AGENTS.md:117-124`]
- `patch_one`/`patch_opt`: derive table/PK from `T: Table`, validate id/idents/`T.columns()` before `Db`; если все поля `.Unchanged` → `SELECT` (не `UPDATE`), иначе `UPDATE … WHERE pk = ? RETURNING <T.columns()>`; auto-cache static-shape. [VERIFIED: `$SQLSRC/patch.blood:193-289`; `$PROBE` `sql recorder probe update patch parity`]
- `FieldPatch<T>` nullary variants (`.Clear`, `.Default`, `.Unchanged`) при изолированном использовании требуют type annotation (`let p: sql.FieldPatch<Option<str>> = sql.FieldPatch.Clear`), иначе `type variable is still open` (probe compile diagnostic). [VERIFIED: `$PROBE` compile iteration]

### Transactions (`sql.tx*`, `sql.Tx`, `sql.InTx`, savepoints, retry)
```blood
// [VERIFIED: $SQLSRC/tx.blood:6-13,18-31,37-49,54-66,82-94,98-156,823; $SQLSRC/retry.blood:9-11,50-158]
pub linear struct Tx { priv id: u64, priv committed: bool }
pub fn Tx.id(tx: Tx) -> u64
pub fn tx_with<T>(mode: TxMode, body: |mut Tx| -> T from { body } fails E) -> T needs { Db } fails { Error, E }
pub fn tx<T>(body: |mut Tx| -> T from { body } fails E) -> T needs { Db } fails { Error, E }       // TxMode.Deferred
pub fn tx_write<T>(body: |mut Tx| -> T from { body } fails E) -> T needs { Db } fails { Error, E } // TxMode.Immediate
pub fn savepoint<T>(body: || -> T from { body } fails E) -> T needs { Db } fails { Error, E }
pub fn Tx.query_as<T: Row>(tx: Tx, q: Query) -> Vec<T> needs { Db } fails { Error }
pub fn Tx.query_one<T: Row>(tx: Tx, q: Query) -> T needs { Db } fails { Error }
pub fn Tx.query_opt<T: Row>(tx: Tx, q: Query) -> Option<T> needs { Db } fails { Error }
pub fn Tx.scalar<T: FromVal>(tx: Tx, q: Query) -> T needs { Db } fails { Error }
pub fn Tx.scalar_opt<T: FromVal>(tx: Tx, q: Query) -> Option<T> needs { Db } fails { Error }
pub fn Tx.exec(tx: Tx, q: Query) -> i64 needs { Db } fails { Error }
pub fn Tx.returning_one<T: Row>(tx: Tx, q: Query) -> T needs { Db } fails { Error }
pub fn Tx.returning_opt<T: Row>(tx: Tx, q: Query) -> Option<T> needs { Db } fails { Error }
pub fn Tx.returning_all<T: Row>(tx: Tx, q: Query) -> Vec<T> needs { Db } fails { Error }
pub layer InTx(tx_id: u64): Db needs { Db }
pub fn is_retryable(err: Error) -> bool                       // Busy | Timeout
pub fn tx_retry_with<T>(mode: TxMode, attempts: u64, body: |mut Tx| -> Result<T, Error> from { body } fails E) -> T needs { Db } fails { Error, E }
pub fn tx_retry<T>(attempts: u64, body: ...) -> T needs { Db } fails { Error, E }
pub fn tx_retry_write<T>(attempts: u64, body: ...) -> T needs { Db } fails { Error, E }
```
- `tx_with`/`tx`/`tx_write` коммитят при normal return, откатывают (`defer`) при ошибке body/commit, сохраняя primary error; `linear struct Tx` не даёт-drop (must consume). Modes: `Deferred`/`ReadOnly` → `BEGIN DEFERRED` (SQLite); `Immediate` → `BEGIN IMMEDIATE`; `Exclusive` → `BEGIN EXCLUSIVE`; PG: `Deferred` = `BEGIN`, `Immediate` = `READ COMMITTED`, `Exclusive` = `SERIALIZABLE`, `ReadOnly` = `READ COMMITTED READ ONLY`. [VERIFIED: `$SQLSRC/tx.blood:14-66`; `$SQLITESRC/README.md:43`; `$PGSRC/README.md:67`]
- `InTx(tx_id)` — слой `sql.Db`, перебиндит `TxScope.Auto`/`TxScope.In` в `TxScope.In(tx_id)`, savepoints `sp_N`, poison semantics; **правило:** вызывать `needs { sql.Db }` helpers (включая `sql.tx`/`tx_write`/`sql.savepoint`/`sql.each`/`load_many`) внутри `provide { sql.InTx(tx.id()) } { … }` из обычной helper-функции, а не прямо в stacked stateful `InTx`/`@inline` closure (иначе `@inline` block expansion rejects). `exec_script` под `InTx` fails `Usage`. [VERIFIED: `$SQLSRC/tx.blood:68-94,778-823`; `$SQLSRC/README.md:87-101`]
- `tx_retry*`: `attempts` — total attempts; `attempts == 0` → `Usage` без `Db`; retry only `Busy`/`Timeout`, immediate (no backoff); `body` возвращает `Result<T, Error>` (оборачивать тело в `try`), потому что Blood не может catch forwarded `fails E` внутри `try`; commit `Timeout` повторяет body → body должен быть идемпотентным. [VERIFIED: `$SQLSRC/retry.blood:1-158`]

### Execution runners (`sql.Query`, `sql.Stmt`, free helpers)
```blood
// [VERIFIED: $SQLSRC/query.blood:691-755,798-877; $SQLSRC/db.blood:188-250; pkg.sig]
pub fn Query.exec(q: Query) -> i64 needs { Db } fails { Error }
pub fn Query.query_as<T: Row>(q: Query) -> Vec<T> needs { Db } fails { Error }
pub fn Query.query_one<T: Row>(q: Query) -> T needs { Db } fails { Error }
pub fn Query.query_opt<T: Row>(q: Query) -> Option<T> needs { Db } fails { Error }
pub fn Query.scalar<T: FromVal>(q: Query) -> T needs { Db } fails { Error }
pub fn Query.scalar_opt<T: FromVal>(q: Query) -> Option<T> needs { Db } fails { Error }
pub fn Query.returning_one<T: Row>(q: Query) -> T needs { Db } fails { Error }
pub fn Query.returning_opt<T: Row>(q: Query) -> Option<T> needs { Db } fails { Error }
pub fn Query.returning_all<T: Row>(q: Query) -> Vec<T> needs { Db } fails { Error }
pub fn Query.prepare(q: Query) -> Stmt needs { Db } fails { Error }
pub fn Query.with_prepare(move q: Query, mode: PrepareMode) -> Query
pub fn Query.prepare_mode(q: Query) -> PrepareMode
pub fn Query.is_ok(q: Query) -> bool
pub fn Query.param_count(q: Query) -> u64
pub fn Query.is_empty(q: Query) -> bool
```
- `Query.exec` использует `BatchKind.Exec`, `query_*`/`scalar*` — `Query`, `returning_*` — `Returning`; все строят через `q.build(Db.dialect())`, deferred error → fail **до** `Db.dialect()` (`build_for_db` проверяет `q.err` первым); `query_effective_stmt_id` (Auto static / Always hash / Never 0). `query_one` → `NotFound` на 0 rows, `Decode` на >1; `query_opt` → `None` на 0, `Decode` на >1; `scalar` → `NotFound` на 0, `Decode` на >1 row / !=1 column; `scalar_opt` → `None` на 0 rows или `NULL` cell, `Decode` на >1 row / !=1 column / decode error. [VERIFIED: `$SQLSRC/query.blood:657-755`; `$SQLSRC/row.blood:151-171`; `$SQLSRC/README.md`]
- Free helpers `sql.query_as/query_one/query_opt/scalar/scalar_opt/exec/returning_*` принимают `(s: str, params: [Val])` (build вручную, `stmt_id=0`); `sql.exec_script(s: str)`; `Stmt.*(st, params)` — переиспользуемый prepared handle. [VERIFIED: `$SQLSRC/db.blood:188-250`; `$SQLSRC/query.blood:780-877`]

### `sql.Recorder` / `RecorderCtrl`
```blood
// [VERIFIED: $SQLSRC/recorder.blood:6-18,22-55,134-141]
@derive(Eq, Show)
pub enum RecordedCall {
    Dialect,
    Query { sql: str, params: Vec<Val> },
    Exec { sql: str, params: Vec<Val> },
    ExecScript { sql: str },
    Returning { sql: str, params: Vec<Val> },
    Begin { mode: TxMode },
    Commit { tx_id: u64 },
    Rollback { tx_id: u64 },
    TxQuery { tx_id: u64, sql: str, params: Vec<Val> },
    TxExec { tx_id: u64, sql: str, params: Vec<Val> },
    TxReturning { tx_id: u64, sql: str, params: Vec<Val> },
}
pub service RecorderCtrl {
    fn push_rows(rows: Rows); fn push_rows_err(err: Error)
    fn push_exec(affected: i64); fn push_exec_err(err: Error)
    fn push_script_ok(); fn push_script_err(err: Error)
    fn push_begin(tx_id: u64); fn push_begin_err(err: Error)
    fn push_commit_ok(); fn push_commit_err(err: Error)
    fn push_rollback_ok(); fn push_rollback_err(err: Error)
    fn calls() -> Vec<RecordedCall>; fn call_count() -> u64
    fn clear_calls(); fn reset()
}
pub layer Recorder(dialect: Dialect): Db, RecorderCtrl
```
- Defaults: `Query`/`Returning` с пустой очередью → `Rows { columns: [], items: [] }`; `Exec` → `0`; `exec_script`/`commit`/`rollback` succeed; `begin` → monotonic tx ids начиная с `1` (fails `Error.Transaction` при exhausted); `run_batch` записывается через default `run` delegation (stmt_id не записывается). `Dialect` записывается на каждый `Db.dialect()` call. [VERIFIED: `$SQLSRC/recorder.blood:102-182,251-280`; `$PROBE` recorder tests]

### Row decode semantics/limits (`$SQLSRC/row.blood`, `value.blood`, `derive/row.blood`)
- `@derive(sql.Row)` матчит поля по имени колонки; `@sql.Row(column: "...")` переименовывает; `columns()` возвращает requested names в порядке полей; `from_indexed(r, map)` декодирует через `decode_at`/`FromVal`. [VERIFIED: `$SQLSRC/row.blood:1-28`; `$SQLSRC/derive/row.blood:1-38`]
- `resolve_columns(requested, available)` fails `Error.Decode`: if requested contains duplicates; if requested column missing; if requested column appears more than once in available (duplicate **unrequested** columns ignored); если matched index > u32 range. [VERIFIED: `$SQLSRC/row.blood:81-118`]
- `decode_rows_all` → 0 rows → empty Vec без вызова `T.columns()`? (returns empty early line 123); `decode_rows_one` → 0 rows `Error.NotFound`, >1 `Error.Decode`; `decode_rows_opt` → 0 rows `None`, >1 `Decode`; `decode_scalar` → 0 rows `NotFound`, >1 `Decode`, !=1 cell/col `Decode`; `decode_scalar_opt` → 0 rows/`Val.Null` → `None`, >1/!=1 col/деcode err → `Decode`. [VERIFIED: `$SQLSRC/row.blood:120-171`]
- Probe-verified decode matrix (SQLite Memory): `SELECT 1` → `f64` Decode; `SELECT 1.5` → `i64` Decode; `SELECT -1` → `u64` Decode; `SELECT 1` → `bool` ok (Int 0/1); `SELECT 1` → `str` Decode; duplicate result columns (`SELECT 1 AS "id", 2 AS "id", …`) → `Decode`; extra column ignored; missing column → `Decode`; `Option<T>` decodes `NULL` (missing column still `Decode`). [VERIFIED: `$PROBE/src/sql_pkg_probe_tests.blood` `pkg probe row decode limits`]
- `COUNT(*)`/PG `SUM`/`AVG` caveats Phase 5 остаются: `count()` проектирует `COUNT(*) AS "count"` (portable column name); PG `NUMERIC` (`SUM(BIGINT)`, `AVG(INTEGER/BIGINT)`) декодируется `sql.pg` как `Val.Text`, не `Real`/`Int` (см. `$PGSRC/README.md:77`, `docs/sql-builder.md:236-250`). [VERIFIED: `$PGSRC/README.md:77`; `docs/sql-builder.md:236-250`]

### Derived `@derive(sql.Table)` metadata & DDL; migrations boundary
- `@derive(sql.Table)` требует header `@sql.Table(name: "...")` и PK (`id` или `@sql.Table(pk: true)`); optional field attrs `column`, `unique`, `sql_type`, `default_expr`, `pk`. Emits `{T}.Cols`, `T.c()`, `T.pk()`, `T.table()`, `T.cols()`, `T.cols_as(alias)`, `T.table_name()`, `T.pk_column()`, `T.column_defs()`, `T.create_table_sql(dialect)`, `T.find(id)`, `T.insert(row)`, `T.update(row)`, `T.delete(id)` (`needs { Db } fails { Error }`), `impl sql.Table`, `impl sql.Row`. [VERIFIED: `$SQLSRC/table.blood:374-447`; `$SQLSRC/derive/table.blood:688-782`]
- `create_table_sql(dialect)` emits `CREATE TABLE IF NOT EXISTS "name" ("col" TYPE [PRIMARY KEY] [NOT NULL] [UNIQUE] [DEFAULT expr], …)`; SQLite mapping: Int32/Int64/Bool `INTEGER`, Float `REAL`, Text/Custom `TEXT`, Blob `BLOB`; PG: `BIGINT`, `DOUBLE PRECISION`, `BOOLEAN`, `TEXT`, `BYTEA`; `default_expr` validated strict (≤256 bytes, printable ASCII, no `;`/`--`/`/*`/quotes/backslash, balanced quotes/parens). Probe: `WDefault` (`@sql.Table(default_expr: "1") id`, `@sql.Table(default_expr: "'d'") label`) → `INSERT … DEFAULT VALUES RETURNING` вернул `id=1, label="d"`. [VERIFIED: `$SQLSRC/derive/table.blood:63-215`; `$PROBE` `pkg probe default values delete returning`]
- `sql.migrate(migrations: [Migration]) -> u64 needs { Db } fails { Error }`: forward-only, SHA-256 checksums, runs each pending migration + version insert in `tx_write`; `MemoryWith(MemoryOptions { migrations: [...] })` применяет до scope; `sql.Tx.patch_one` etc. Probe: `MemoryWith` migration `WDefault.create_table_sql(.Sqlite)` + insert default values green; `sql.migrate` applied 2 green. [VERIFIED: `$SQLSRC/migrate.blood:1-15,525`; pkg.sig line 12132; `$PROBE` `pkg probe migrate memory`, `sql recorder probe migrate memorywith`]

## Verified Phase 6 API Design & Semantics (probe-verified on Blood 0.0.24)

Дизайн ниже реализован и прогнан в `$PROBE` (`src/sql_write_probe.blood`, `src/sql_exec_probe.blood`); все публичные сигнатуры — фактические из компилируемого кода, все поведения — из прошедших тестов (`$PROBE`: 195/195 dev+release).

### Публичная поверхность (probe-verified signatures)

```blood
// namespace linq.sql — src/sql_write_probe.blood
@derive(Copy, Eq, Show)
pub enum ConflictMode { None, DoNothing, DoUpdate }

pub struct InsertQ<T> { /* priv: table, cols (+names), row_count, default_values, conflict cols/mode/assigns, returning, prepare_mode, err */ }
pub struct UpdateQ<T> { /* priv: u: Option<sql.Update>, err: Option<sql.Error> */ }
pub struct DeleteQ<T> { /* priv: table, wheres, unbounded, returning, prepare_mode, err */ }

pub fn insert<T: sql.Table>() -> InsertQ<T>
pub fn InsertQ.set<T, U: sql.ToVal>(move q: InsertQ<T>, col: sql.Col<U>, value: U) -> InsertQ<T>
pub fn InsertQ.set_many<T, U: sql.ToVal>(move q: InsertQ<T>, col: sql.Col<U>, values: [U]) -> InsertQ<T>
pub fn InsertQ.default_values<T>(move q: InsertQ<T>) -> InsertQ<T>
pub fn InsertQ.on_conflict<T, U>(move q: InsertQ<T>, col: sql.Col<U>) -> InsertQ<T>
pub fn InsertQ.do_nothing<T>(move q: InsertQ<T>) -> InsertQ<T>
pub fn InsertQ.do_update<T, U: sql.ToVal>(move q: InsertQ<T>, col: sql.Col<U>, value: U) -> InsertQ<T>
pub fn InsertQ.returning_star<T>(move q: InsertQ<T>) -> InsertQ<T>
pub fn InsertQ.with_prepare<T>(move q: InsertQ<T>, mode: sql.PrepareMode) -> InsertQ<T>
pub fn InsertQ.to_query<T>(q: InsertQ<T>) -> sql.Query
pub fn InsertQ.to_query_for<T>(q: InsertQ<T>, dialect: sql.Dialect) -> sql.Query
pub fn InsertQ.build<T>(q: InsertQ<T>, dialect: sql.Dialect) -> (str, Vec<sql.Val>) fails { sql.Error }
pub fn InsertQ.to_sql<T>(q: InsertQ<T>, dialect: sql.Dialect) -> str fails { sql.Error }
pub fn InsertQ.exec<T>(q: InsertQ<T>) -> i64 needs { sql.Db } fails { sql.Error }
pub fn InsertQ.returning_one<T, R: sql.Row>(q: InsertQ<T>) -> R needs { sql.Db } fails { sql.Error }
pub fn InsertQ.returning_opt<T, R: sql.Row>(q: InsertQ<T>) -> Option<R> needs { sql.Db } fails { sql.Error }
pub fn InsertQ.returning_all<T, R: sql.Row>(q: InsertQ<T>) -> Vec<R> needs { sql.Db } fails { sql.Error }

pub fn update<T: sql.Table>() -> UpdateQ<T>
pub fn UpdateQ.set<T, U: sql.ToVal>(move q: UpdateQ<T>, col: sql.Col<U>, value: U) -> UpdateQ<T>
pub fn UpdateQ.set_null<T, U>(move q: UpdateQ<T>, col: sql.Col<U>) -> UpdateQ<T>
pub fn UpdateQ.set_default<T, U>(move q: UpdateQ<T>, col: sql.Col<U>) -> UpdateQ<T>
pub fn UpdateQ.set_if_some<T, U: sql.ToVal>(move q: UpdateQ<T>, col: sql.Col<U>, opt: Option<U>) -> UpdateQ<T>
pub fn UpdateQ.set_patch<T, U: sql.ToVal, F: sql.PatchField>(move q: UpdateQ<T>, col: sql.Col<U>, patch: F, not_null: bool = false) -> UpdateQ<T>
pub fn UpdateQ.apply_patch<T, P: sql.Patch>(move q: UpdateQ<T>, patch: P) -> UpdateQ<T>
pub fn UpdateQ.where<T>(move q: UpdateQ<T>, pred: sql.Query) -> UpdateQ<T>
pub fn UpdateQ.where_if<T>(move q: UpdateQ<T>, cond: bool, pred: sql.Query) -> UpdateQ<T>
pub fn UpdateQ.where_eq<T, U, C: ColumnRef<U>, X: Operand<U>>(move q: UpdateQ<T>, col: C, value: X) -> UpdateQ<T>
pub fn UpdateQ.allow_unbounded<T>(move q: UpdateQ<T>) -> UpdateQ<T>
pub fn UpdateQ.returning_star<T>(move q: UpdateQ<T>) -> UpdateQ<T>
pub fn UpdateQ.build<T>(q: UpdateQ<T>, dialect: sql.Dialect) -> (str, Vec<sql.Val>) fails { sql.Error }
pub fn UpdateQ.to_sql<T>(q: UpdateQ<T>, dialect: sql.Dialect) -> str fails { sql.Error }
pub fn UpdateQ.to_query<T>(q: UpdateQ<T>) -> sql.Query
pub fn UpdateQ.to_query_for<T>(q: UpdateQ<T>, dialect: sql.Dialect) -> sql.Query
pub fn UpdateQ.exec<T>(q: UpdateQ<T>) -> i64 needs { sql.Db } fails { sql.Error }
pub fn UpdateQ.returning_one<T, R: sql.Row>(q: UpdateQ<T>) -> R needs { sql.Db } fails { sql.Error }
pub fn UpdateQ.returning_opt<T, R: sql.Row>(q: UpdateQ<T>) -> Option<R> needs { sql.Db } fails { sql.Error }
pub fn UpdateQ.returning_all<T, R: sql.Row>(q: UpdateQ<T>) -> Vec<R> needs { sql.Db } fails { sql.Error }

pub fn delete<T: sql.Table>() -> DeleteQ<T>
pub fn DeleteQ.where<T>(move q: DeleteQ<T>, move pred: sql.Query) -> DeleteQ<T>
pub fn DeleteQ.where_if<T>(move q: DeleteQ<T>, cond: bool, move pred: sql.Query) -> DeleteQ<T>
pub fn DeleteQ.where_eq<T, U, C: ColumnRef<U>, X: Operand<U>>(move q: DeleteQ<T>, col: C, value: X) -> DeleteQ<T>
pub fn DeleteQ.allow_unbounded<T>(move q: DeleteQ<T>) -> DeleteQ<T>
pub fn DeleteQ.returning_star<T>(move q: DeleteQ<T>) -> DeleteQ<T>
pub fn DeleteQ.with_prepare<T>(move q: DeleteQ<T>, mode: sql.PrepareMode) -> DeleteQ<T>
pub fn DeleteQ.to_query<T>(q: DeleteQ<T>) -> sql.Query
pub fn DeleteQ.to_query_for<T>(q: DeleteQ<T>, dialect: sql.Dialect) -> sql.Query
pub fn DeleteQ.build<T>(q: DeleteQ<T>, dialect: sql.Dialect) -> (str, Vec<sql.Val>) fails { sql.Error }
pub fn DeleteQ.to_sql<T>(q: DeleteQ<T>, dialect: sql.Dialect) -> str fails { sql.Error }
pub fn DeleteQ.exec<T>(q: DeleteQ<T>) -> i64 needs { sql.Db } fails { sql.Error }
pub fn DeleteQ.returning_one<T, R: sql.Row>(q: DeleteQ<T>) -> R needs { sql.Db } fails { sql.Error }
pub fn DeleteQ.returning_opt<T, R: sql.Row>(q: DeleteQ<T>) -> Option<R> needs { sql.Db } fails { sql.Error }
pub fn DeleteQ.returning_all<T, R: sql.Row>(q: DeleteQ<T>) -> Vec<R> needs { sql.Db } fails { sql.Error }

// namespace linq.sql — src/sql_exec_probe.blood (extension methods on existing SelectQ<T>)
pub fn SelectQ.query_as<T, R: sql.Row>(q: SelectQ<T>) -> Vec<R> needs { sql.Db } fails { sql.Error }
pub fn SelectQ.query_one<T, R: sql.Row>(q: SelectQ<T>) -> R needs { sql.Db } fails { sql.Error }
pub fn SelectQ.query_opt<T, R: sql.Row>(q: SelectQ<T>) -> Option<R> needs { sql.Db } fails { sql.Error }
pub fn SelectQ.scalar<T, U: sql.FromVal>(q: SelectQ<T>) -> U needs { sql.Db } fails { sql.Error }
pub fn SelectQ.scalar_opt<T, U: sql.FromVal>(q: SelectQ<T>) -> Option<U> needs { sql.Db } fails { sql.Error }
```
[VERIFIED: `$PROBE/src/sql_write_probe.blood:1-1050`; `$PROBE/src/sql_exec_probe.blood:1-38`; `$PROBE` compile+tests]

### `InsertQ<T>` semantics
- **Модель:** собственный `sql.Query`-билдер (state = `Vec<(sql.Query, Vec<sql.Val>)>` column-major + names, `row_count: Option<u64>`, `default_values`, `conflict_cols/mode/assigns`, `returning: bool`, `prepare_mode`, `err`); таблица — `T.table()` (static-shape `sql.Query`), колонки — `b.col(col)` через `QueryBuilder` (static-shape); рендер только через `sql.begin`/`lit`/`push_query`/`push_ident`/`push_val`/`record_error`/`finish` + `Query.build(dialect)`. [VERIFIED: `$PROBE/src/sql_write_probe.blood:71-396`]
- **`set(col: sql.Col<U>, value: U)`:** тип значения строго привязан к типу колонки (`U: sql.ToVal`); значение конвертируется через `sql.ToVal.to_val(value)` (deferred error при `u64 > i64::MAX`); duplicate column (exact name) → deferred `Usage`; нельзя смешивать с `default_values`; row count фиксируется 1 (смешение `set` и `set_many` с N≠1 → deferred `Usage`). Nullable колонка принимает `Option<U>` (в т.ч. `.None` → `Val.Null`). [VERIFIED: `$PROBE` `sql write probe insert golden/errors`]
- **`set_many(col, values: [U])`:** одна колонка на N строк; все колонки должны иметь одинаковый N (mismatch → deferred `Usage`); пустой `[]` → deferred `Usage`; кодирует `ToVal` для каждого элемента. [VERIFIED: `$PROBE` `sql write probe insert golden/errors`]
- **`default_values()`:** `INSERT INTO "t" DEFAULT VALUES`; смешение с `set`/`set_many` → deferred `Usage`; повторный вызов ok. Probe: таблица с `default_expr` вставляет строку с дефолтами, `RETURNING` возвращает их. [VERIFIED: `$PROBE` `pkg probe default values delete returning`, `sql exec probe write roundtrip sqlite`]
- **Порядок колонок и bind params:** колонки в порядке вызовов `set`/`set_many`; значения в row-major порядке (row 0 col 0, col 1, …, row 1 …). Golden: `INSERT INTO "wusers" ("id", "email") VALUES (?, ?), (?, ?)` params `[Int(1), Text("a"), Int(2), Text("b")]`. [VERIFIED: `$PROBE` `sql write probe insert golden`]
- **`returning_star()` / `returning_*<R: sql.Row>`:** `returning_star()` добавляет `RETURNING *`; `returning_one/opt/all<R>` рендерят `RETURNING <R.columns()>` если `returning_star` не вызван (`returning_star` имеет приоритет; `Rows` decode игнорирует extra columns, поэтому subset-Row работает и с `RETURNING *` — probe `WIdRow`). Пустой `R.columns()` → deferred `Usage`. Колонки `R.columns()` валидируются/квотируются через `QueryBuilder.push_ident` (dynamic-shape). Gate: `has_returning` (probe: `.build(.Mysql)` → `sql.Error.Usage`; SQLite/PG ok). [VERIFIED: `$PROBE` `sql write probe insert golden`, `sql exec probe write roundtrip sqlite`, `sql misc probe returning star with exec and subset`]
- **Upsert (`on_conflict`/`do_nothing`/`do_update`):** `on_conflict(col)` аппендит typed conflict-target column (exact duplicate → deferred `Usage`); `do_nothing()` требует ≥1 conflict target, ставит mode `DoNothing`; `do_update(col, value)` требует target, запрещён после `do_nothing` (и наоборот), аппендит assignment (duplicate assign column → `Usage`, `ToVal` failure deferred); несколько `do_update` вызовов = несколько `SET` assignments; `do_update` без assignment/без target → deferred `Usage`; `do_nothing` без target → `Usage`. Render: `ON CONFLICT ("email", "id") DO NOTHING` / `DO UPDATE SET "age" = ?`. Gate: `has_on_conflict` (probe: `.build(.Mysql)` → `Usage`; `.Postgres`/`.Sqlite` ok). [VERIFIED: `$PROBE/src/sql_write_probe.blood:170-212,249-299`; `$PROBE` `sql write probe upsert golden`]
- **Ошибки/рендер:** `to_query()` возвращает neutral `sql.Query` (structural errors/deferred errors записаны в Query, dialect gates/bind-limit не применяются — preview); `to_query_for(dialect)` применяет `has_on_conflict`/`has_returning`/`max_bind_params` и возвращает errored Query (с сохранённым `PrepareMode`); `build(dialect)` = `to_query_for(dialect).build(dialect)?`; `to_sql` = build text; `exec` = `to_query_for(Db.dialect()).exec()?`; `returning_*` = `to_query_for` с default cols + `Query.returning_*`. `with_prepare(mode)` пробрасывается через render/Query. [VERIFIED: `$PROBE/src/sql_write_probe.blood:301-396`; `$PROBE` `sql write probe bind limit and prepare`]

### `UpdateQ<T>` semantics (делегирование `sql.Update`)
- **Модель:** `UpdateQ<T> { priv u: Option<sql.Update>, priv err: Option<sql.Error> }`; `update<T>()` вызывает `sql.Update.new(T.table_name())` и при Err кладёт `err` + `Option.None` (infallible builder, deferred error). Мутаторы — `move q`, destructure `UpdateQ { u, err }`, при `Some(value)` локально `let u: sql.Update = move value`, вызывают `sql.Update.*(mut u, …)` через `try`, результат `Ok`/`Err` заворачивают обратно в `UpdateQ { u: Some(nu), err }` (`err` first-wins; на Err состояние `u` до операции сохраняется). **Почему так:** Blood запрещает partial-move `out.u` (probe: `use_after_move`), а `let` уже mutable (`let mut` — old syntax); functional destructuring компилируется. [VERIFIED: `$PROBE/src/sql_write_probe.blood:398-832`; probe compile iteration]
- **`set<T,U: ToVal>`** → `ToVal.to_val` + `Update.set(name, move val)`; duplicate col → deferred `Usage`; `set_null` → `Update.set_null`; `set_default` → `Update.set_default` (build gate `has_set_default`: SQLite `Usage`, PostgreSQL `DEFAULT`); `set_if_some<T,U: ToVal>(col, opt: Option<U>)` → `Update.set_if_some` (`.None` drops assignment; если других SET нет → build `Usage`; для nullable `Col<Option<U>>` параметр `Option<Option<U>>` — probe compile error `expected std.Option<std.Option<str>>` при передаче `Option<str>.None`). [VERIFIED: `$PROBE` `sql write probe update golden`, compile diagnostics]
- **`set_patch<T, U: ToVal, F: sql.PatchField>(col, patch, not_null: bool = false)`:** принимает `sql.FieldPatch<U>` и `std.FieldPatch<U>`; делегирует `Update.set_patch`; `.Unchanged` skip, `.Clear`/`.Set(Val.Null)` → `col = NULL` или `Error.Constraint` при `not_null=true`, `.Default` → `DEFAULT` (SQLite build `Usage`, PG ok), `.Set(v)` → bind; nullary variants (`sql.FieldPatch.Clear`/`.Default`) требуют type annotation локально. [VERIFIED: `$PROBE` `sql write probe update patch`]
- **`apply_patch<P: sql.Patch>(patch)`:** вызывает `P.apply(patch, mut u)` — полная совместимость с `@derive(sql.Patch)` (поля/порядок/`not_null`/`.Default`/`.Clear`), SQL равен `sql.patch_one` для того же patch + `where pk` (probe Recorder parity: `UPDATE "wusers" SET "email" = $1, "bio" = NULL WHERE "id" = $2 RETURNING "id", "email", "bio", "age"` совпал с `patch_one`). [VERIFIED: `$PROBE` `sql recorder probe update patch parity`; `$PROBE` `sql exec probe write roundtrip sqlite` (`patch_one` + `apply_patch`)]
- **`where(move pred: sql.Query)`:** делегирует `sql.Update.where_query` (semantics pkg/sql: пустой/ASCII-whitespace-only pred → `Usage`; errored pred → его ошибка; `AND` + parens при >1); `where_if(cond, pred)`: true → `where`; false → ok pred drops, errored pred сохраняет ошибку (через `query_deferred_error`); `where_eq(col, value)` строит `linq.sql.eq(col, value)` (Option-aware: `Option.None` → `IS NULL`, не `= NULL`) и передаёт в `where`. [VERIFIED: `$PROBE/src/sql_write_probe.blood:532-585`; `$PROBE` `sql write probe update golden`, `sql misc probe to_query guards`]
- **`allow_unbounded()`** → `sql.Update.allow_unbounded`; **`returning_star()`** → `sql.Update.returning_star`; `exec`/`returning_*<R>` → `sql.Update.exec/returning_one/returning_opt/returning_all<R>` (делегирование auto-caching и default `RETURNING <R.columns()>`; `returning_star` приоритетен). `q.err` проверяется до `Db` (fail без вызова `Db`); `u is None` → `Usage`. [VERIFIED: `$PROBE/src/sql_write_probe.blood:587-832`]
- **`build(dialect)`/`to_sql(dialect)`:** `sql.Update.build(u, dialect)?` + дополнительный bind-limit gate `params.len() > dialect.caps().max_bind_params` → `Usage` (у pkg/sql `Update.build` такой проверки нет). Probe: UPDATE `1 SET + 32,766 IN` = 32,767 params → SQLite Err, PostgreSQL Ok. [VERIFIED: `$PROBE` `sql write probe bind limit and prepare`; `$SQLSRC/update.blood` (no max_bind_params)]
- **`to_query()`/`to_query_for(dialect)` (re-encoding bridge):** `sql.Update` не умеет отдавать `sql.Query`; probe-реализация рендерит `sql.Update.build` (для `to_query`: пробует `.Sqlite`, при ошибке — `.Postgres`; для `to_query_for`: целевой dialect), затем восстанавливает neutral `sql.Query` разбиением плейсхолдеров (`?` или `$1..$n`) на `lit` + `push_val` (`rehole_qmark`/`rehole_dollar`). `to_query()` structural guards применяет (no-WHERE/no-SET/пустой patch → errored Query), dialect gates/bind-limit — нет (preview, как `SelectQ.to_query()`); `to_query_for(d)` применяет `Update.build(d)` gates + bind-limit и возвращает errored Query при failure. **Ограничение (документировать):** re-encoding предполагает, что в отрендеренном SQL нет литеральных `?`/`$n` вне плейсхолдеров; typed predicates/`linq.sql.*` всегда bind-ят значения, но raw `sql.frag("... ? ...")` внутри `where` может быть распознан неверно — для `to_query()` такой редкий raw-fragment следует избегать, `build`/`exec`/`returning_*` делегируют `sql.Update` напрямую и не зависят от re-encoding. `to_query` после `set_default` использует PG fallback и является preview (не даёт SQLite gate; `UpdateQ.build(.Sqlite)`/`exec` корректно fail `Usage`). [VERIFIED: `$PROBE/src/sql_write_probe.blood:638-780`; `$PROBE` `sql write probe update golden`, `sql misc probe to_query guards`]
- **Проверенные golden/guards:** `UPDATE "wusers" SET "age" = ? WHERE "id" = ?`; `SET "bio" = NULL`; `SET "age" = DEFAULT` (PG), SQLite Err; unbounded guard Err / `allow_unbounded` → `UPDATE "wusers" SET "age" = ?`; `RETURNING *`; MySQL `has_returning=false` → Err; duplicate set col → Err; multi-predicate `WHERE ("id" = ?) AND ("age" > ?)`; `where_eq(bio, None)` → `"bio" IS NULL`. [VERIFIED: `$PROBE` `sql write probe update golden`]

### `DeleteQ<T>` semantics
- **Модель:** собственный `sql.Query`-билдер (`table: T.table()`, `wheres: Vec<sql.Query>`, `unbounded`, `returning`, `prepare_mode`, `err`); рендер `DELETE FROM <table> [WHERE …] [RETURNING *|<cols>]` через `QueryBuilder` (`sql.where_all` для WHERE). [VERIFIED: `$PROBE/src/sql_write_probe.blood:834-1050`]
- **`where`:** принимает `move pred: sql.Query`; ошибка pred (через `query_deferred_error`) → deferred error; `pred.is_empty()` или whitespace-only (`pred.build(.Sqlite)` → `s.trim().len()==0` + 0 params/0 param_count) → deferred `Usage` (в отличие от `SelectQ.where`, который игнорирует пустой ok-pred; безопаснее для DELETE); errored pred сохраняет оригинальную ошибку. `where_if(false, ok)` drops; `where_if(false, errored)` сохраняет ошибку; `where_if(true, pred)` → `where`. `where_eq` использует `linq.sql.eq` (Option-aware `IS NULL`). [VERIFIED: `$PROBE/src/sql_write_probe.blood:851-898`; `$PROBE` `sql write probe delete golden`]
- **Unbounded guard:** `render_delete`: если `wheres.len() == 0` и `!unbounded` → `Usage`; `allow_unbounded()` разрешает `DELETE FROM "wusers"`. Guard применяется и в `to_query()` (errored Query) — probe `!dq.is_ok()`. [VERIFIED: `$PROBE` `sql write probe delete golden`, `sql misc probe to_query guards`]
- **`returning_star`/`returning_*<R>`:** default `RETURNING <R.columns()>` (если star не вызван), `push_ident` валидация/квотирование; gate `has_returning` (Mysql Err); пустой `R.columns()` → `Usage`. [VERIFIED: `$PROBE` `sql write probe delete golden`; `sql recorder probe returning rows`]
- **`exec`:** `to_query_for(Db.dialect()).exec()?` → affected rows (int64); `returning_*` → `Query.returning_*<R>()`; `build`/`to_query_for` добавляют bind-limit gate (`32,766` SQLite / `32,767` PG; probe: 32,767 IN → SQLite Err, PG Ok; 32,766 → SQLite Ok). `with_prepare` сохраняется. [VERIFIED: `$PROBE` `sql write probe delete golden`, `sql write probe bind limit and prepare`]

### Execution helpers & Blood type-argument rule (critical)
- `SelectQ.query_as/query_one/query_opt/scalar/scalar_opt` реализованы как extension-методы в `namespace linq.sql` (`src/sql_exec_probe.blood`), каждый: `let query = q.to_query_for(sql.Db.dialect()); query.<runner>()?` — `needs { sql.Db } fails { sql.Error }`; `to_query_for` применяет dialect gates + bind-limit + offset-only dialect-native форму (`LIMIT -1 OFFSET ?`/`OFFSET $n`) и `PrepareMode`; `sql.Query` runner строит для `Db.dialect()` и исполняет через `Db.run(TxScope.Auto, …)` (auto-caching static-shape). [VERIFIED: `$PROBE/src/sql_exec_probe.blood`; `$PROBE` `sql exec probe select helpers sqlite`]
- **Blood generic-argument limitation (probe-verified):** методы с generic receiver (`SelectQ<T>`, `InsertQ<T>`, …) + собственным type param (`R: Row`/`U: FromVal`) **нельзя** вызывать с частичным списком type args: `q.query_as<WUser>()` / `.returning_all<WUser>()` / `.scalar<i64>()` → `type_argument: this target takes 2 type arguments, but 1 was written`. Работает вызов без type args с аннотацией binding/возврата:
  ```blood
  let rows: Vec<WUser> = q.query_as()?
  let one: WUser = q.query_one()?
  let opt: Option<WUser> = q.query_opt()?
  let cnt: i64 = linq.sql.from<WUser>().count().scalar()?
  let created: Vec<WUser> = linq.sql.insert<WUser>()...returning_all()?
  let none: Option<WIdRow> = linq.sql.delete<WUser>()...returning_opt()?
  ```
  Probe: все эти формы компилируются и проходят; `let r: Result<Vec<WUser>, sql.Error> = try q.query_as()` тоже выводит `R`. **Рекомендация:** зафиксировать в `///` docs и `docs/sql-builder.md` примеры с аннотацией; не пытаться обойти через trait-обёртки (нет imports, trait-методы не дают проще). [VERIFIED: `$PROBE` compile diagnostics + tests]
- **Почему execution helpers — методы, а не free functions:** внутри `namespace linq` (root, где живут существующие тесты) вызов `sql.query_as(...)`/`sql.scalar(...)`/`sql.exec(...)` разрешается в `linq.sql.*`, если там определено такое имя (namespace shadowing Phase 5). Существующие `src/sql_sqlite_tests.blood` вызывают `sql.query_as`/`sql.scalar` (pkg/sql free helpers) в `namespace linq` — добавление одноимённых free functions в `linq.sql` сломало бы их. Поэтому Phase 6 определяет только **методы на builder-типах** (`SelectQ.query_as`, `InsertQ.exec`, …); новые free функции `insert`/`update`/`delete` не конфликтуют с pkg/sql (таких имён там нет). В тестах/примерах рекомендуется явно писать `linq.sql.insert<…>()`/`linq.sql.from<…>()`. [VERIFIED: Phase 5 Pitfall 1; `$SQLSRC` grep; `$PROBE` tests in `namespace linq`]
- **Default column semantics / decode:** `returning_*` рендерит `RETURNING <R.columns()>`; `@derive(sql.Row)` match by name, missing/duplicate → `Decode`, extra ignored; `Option<T>` только для SQL NULL; `returning_star()` + subset `R` работает (probe `WIdRow`). [VERIFIED: `$PROBE` `sql exec probe select helpers sqlite`, `sql misc probe returning star with exec and subset`; `$SQLSRC/row.blood:39-118`]

### Transactions interop (probe-verified)
- Helpers остаются обычными `needs { sql.Db }` функциями; **никакой implicit transaction magic**: `exec`/`query_*`/`returning_*` идут через `Db.run(TxScope.Auto, …)`/`TxScope.Auto` внутри pkg/sql runners.
- **Паттерн A (рекомендуемый для builder helpers внутри tx):** `provide { sql.InTx(tx.id()) } { … }` внутри `sql.tx`/`sql.tx_write`/`sql.tx_with`; ambient `sql.Db` перебиндивается `InTx`, поэтому `InsertQ.exec()`, `SelectQ.query_as()`, `UpdateQ.exec()`, `DeleteQ.exec()` исполняются в транзакции без изменения сигнатур. Probe на SQLite Memory:
  ```blood
  let committed = sql.tx_write(|mut tx: sql.Tx| -> i64 {
      provide { sql.InTx(tx.id()) } {
          let _ = linq.sql.insert<WUser>().set(...).exec()?
          linq.sql.from<WUser>().count().scalar()?
      }
  })?
  ```
  commit сохраняет вставку; `fail sql.Error.Constraint` внутри body откатывает insert (`count` возвращается к 2). [VERIFIED: `$PROBE` `sql exec probe transactions sqlite`]
- **Паттерн B (прямые `sql.Tx` методы):** `let d = sql.Db.dialect(); tx.exec(insert_builder.to_query_for(d))?`, `tx.query_opt<WUser>(select_builder.to_query_for(d))?`; `sql.Tx.patch_one<T, P, I>(tx, id, patch)`; `tx.returning_*` — все работают; `sql.Tx.*` методы принимают `sql.Query` (builder → `to_query_for(d)`). Probe: `sql.tx` direct insert + `sql.tx_with(Deferred)` read-back green. [VERIFIED: `$PROBE` `sql exec probe transactions sqlite`; `$SQLSRC/tx.blood:96-156`]
- Без `InTx`/`Tx.*` вызов builder-helper внутри tx идёт в `TxScope.Auto` (отдельная autocommit-операция / SQLite Busy на writer) — документировать, не делать implicit tx. [VERIFIED: pkg/sql docs `$SQLSRC/README.md:87-101`, `$SQLITESRC/README.md:41`]
- `tx_retry*`, `savepoint`, `sql.Tx.patch_*`, `sql.migrate` остаются pkg/sql API (не оборачиваем); `sql.migrate`/`MemoryWith(migrations:)` — boundary docs/tests. [VERIFIED: `$SQLSRC/retry.blood`; `$PROBE` `sql recorder probe migrate memorywith`]

### Consumer / package manifest (ALL FOUR FORMS + caps finding)
- **Probe consumer test (in-package):** `$PROBE/src/forms_consumer_probe_tests.blood`, `namespace consumer_all`: один тест вызывает `linq.from_vec` (E), `linq.iter.from` (L), `linq.query.from_vec` (Q), `linq.sql.from/insert/update/delete` (S build) и второй тест исполняет S на `sql.sqlite.Memory` (insert/select/update/delete returning) — 2/2 passed. [VERIFIED: `$PROBE` `forms consumer probe all four forms`, `forms consumer probe execute sqlite`]
- **Workspace consumer:** `$WS` (`workspace.blood` + `linq` member с `caps: [.Clock]`/`test_caps` + `app` с `Dep { name: "linq", caps: [.Clock] }`): `blood check` ok; `blood test` — два probe-теста (`pkg probe patch and sqlite`, `sql recorder probe sqlpg`) green; `blood pkg lock --offline` 9 deps. [VERIFIED: `$WS`]
- **Fresh Git consumer / caps finding:** `$CONSUMER` зависит от локального git-репо `$LINQGIT` (тег `v0.1.0`) через `Dep { name: "linq", source: .Git { url: "file:///tmp/opencode/linqgit", tag: "v0.1.0" }, caps: [.Clock] }`.
  - С текущим `package.blood` (`caps: [.Clock, .Fs, .Stdio, .Net, .Random]`): `blood pkg lock` fail: `package.blood: cannot grant 'linq' capabilities .Fs, .Net, .Random, .Stdio: package 'consumer' own caps ceiling does not include .Fs, .Net, .Random, .Stdio` (или `dependency 'linq' requires capabilities … not granted`). **D-09/README claim `Dep { name: "linq", caps: [.Clock] }` неверен при текущем manifest.**
  - С `package.blood` **без `caps`** (остальные поля те же; `$LINQGIT` commit/тег `v0.1.0`): standalone `blood check`/`blood test` (163/163 dev+release)/`blood lint` 0 findings/`blood pkg lock --offline` 9 deps — зелёные; `$CONSUMER` с `Dep { name: "linq", caps: [.Clock] }` + `grants: [Grant { via: ["linq", "sql"], caps: [.Clock] }]` → `blood pkg lock` `pkg: 2 verified dependencies` (linq, sql), `blood check` ok. [VERIFIED: `$LINQGIT`, `$CONSUMER`, `$WS`; `AGENTS.md:106-107`]
  - **README consumer block (рекомендуется):** `Dep { name: "linq", caps: [.Clock] }` **+** `Grant { via: ["linq", "sql"], caps: [.Clock] }`; для SQLite/PostgreSQL **исполнения** потребитель добавляет adapter-dep (`sql.sqlite` runtime/test dep + его `Dep`/`Grant` lines, печатаемые `blood pkg add sql.sqlite`; `sql.pg` — consumer-provided test-only/runtime, unaudited TLS) и предоставляет `std.sys.Clock`/`sql.sqlite.Memory`/`sql.pg.*` layer. Build-path (без `sql.Db`) требует только linq Dep+Grant. [VERIFIED: `$CONSUMER`; `$SQLITESRC/package.blood`; `$SQLSRC/README.md`]
- **Manifest change decision** (D-09 vs PKG-01/AGENTS): удалить строку `caps: [.Clock, .Fs, .Stdio, .Net, .Random]` из `package.blood` (оставить `toolchain`, `deps`, `test_deps`, `grants`); `package.lock` не меняется (9 deps). Альтернатива — workspace split с member `caps: [.Clock]`, но ломает single-package install `blood pkg add github:…@v0.1.0 --name linq` без `--path` (STACK рекомендует single root package). См. Open Question #1. [VERIFIED: `$LINQGIT` vs repo `package.blood:7`]

## Golden SQL Probe Results (exact SQL + params; pure build)

Ниже — фактические результаты `build(dialect)`/`to_query_for` из `$PROBE` (params сокращены: `I(n)=Val.Int(n)`, `T(s)=Val.Text(s)`, `N=Val.Null`, `R(f)=Val.Real(f)`; `?`/`$n` — по диалекту; `wusers`/`wdefaults` — fixtures). Полные ожидания — в `$PROBE/src/sql_write_probe_tests.blood`, `sql_recorder_probe_tests.blood`, `sql_exec_probe_tests.blood`, `sql_misc_probe_tests.blood`. [VERIFIED: `$PROBE` — 195/195 dev+release]

| Shape | `.Sqlite` SQL | `.Sqlite` params | `.Postgres` SQL | `.Postgres` params |
|---|---|---|---|---|
| `insert<WUser>().set(id,1).set(email,"a")` | `INSERT INTO "wusers" ("id", "email") VALUES (?, ?)` | `[I(1), T("a")]` | `... VALUES ($1, $2)` | `[I(1), T("a")]` |
| multi-row `set_many(id,[1,2]).set_many(email,["a","b"])` | `INSERT INTO "wusers" ("id", "email") VALUES (?, ?), (?, ?)` | `[I(1), T("a"), I(2), T("b")]` | `... VALUES ($1, $2), ($3, $4)` | same |
| `insert<WDefault>().default_values()` | `INSERT INTO "wdefaults" DEFAULT VALUES` | `[]` | same | `[]` |
| `default_values().returning_star()` | `INSERT INTO "wdefaults" DEFAULT VALUES RETURNING *` | `[]` | same | `[]` |
| `set(bio, Option<str>.None)` | `INSERT INTO "wusers" ("id", "email", "bio", "age") VALUES (?, ?, ?, ?)` | `[I(9), T("n@example.com"), N, I(1)]` | `$1..$4` | same |
| `returning_one<WUser>()` (no star) | — | — | `INSERT INTO "wusers" ("id", "email", "bio", "age") VALUES ($1, $2, $3, $4) RETURNING "id", "email", "bio", "age"` | `[I(1),T("a"),N,I(7)]` |
| upsert `on_conflict(email).do_update(age,31)` (values id=1,email="a",age=30) | `INSERT INTO "wusers" ("id", "email", "age") VALUES (?, ?, ?) ON CONFLICT ("email") DO UPDATE SET "age" = ?` | `[I(1), T("a"), I(30), I(31)]` | `... VALUES ($1, $2, $3) ON CONFLICT ("email") DO UPDATE SET "age" = $4` | same |
| upsert `on_conflict(email).on_conflict(id).do_nothing().returning_star()` | `INSERT INTO "wusers" ("id", "email", "age") VALUES (?, ?, ?) ON CONFLICT ("email", "id") DO NOTHING RETURNING *` | `[I(1),T("a"),I(30)]` | `$1..$3` | same |
| `update<WUser>().set(age,31).where_eq(id,1)` | `UPDATE "wusers" SET "age" = ? WHERE "id" = ?` | `[I(31), I(1)]` | `UPDATE "wusers" SET "age" = $1 WHERE "id" = $2` | `[I(31), I(1)]` |
| `set_null(bio).where_eq(bio, None)` | `UPDATE "wusers" SET "bio" = NULL WHERE "bio" IS NULL` | `[]` | same | `[]` |
| multi-where `set(age,5).set_null(bio).where(eq(id,1)).where(gt(age,2))` | `UPDATE "wusers" SET "age" = ?, "bio" = NULL WHERE ("id" = ?) AND ("age" > ?)` | `[I(5), I(1), I(2)]` | `$1..$3` | same |
| `set_if_some` email Some("x@example.com"), bio None(Option<Option>) | `UPDATE "wusers" SET "age" = ?, "email" = ? WHERE "id" = ?` | `[I(10),T("x@example.com"),I(1)]` | `$1..$3` | same |
| `set_default(age).where_eq(id,1)` | build Err `sql.Error.Usage` | — | `UPDATE "wusers" SET "age" = DEFAULT WHERE "id" = $1` | `[I(1)]` |
| no WHERE (unbounded guard) | build Err `sql.Error.Usage` | — | Err | — |
| `allow_unbounded().set(age,2)` | `UPDATE "wusers" SET "age" = ?` | `[I(2)]` | `... $1` | `[I(2)]` |
| `returning_star()` | `UPDATE "wusers" SET "age" = ? WHERE "id" = ? RETURNING *` | `[I(2),I(1)]` | `$1,$2` | same |
| `set_patch` age Set(9), bio Clear, email std.Set("p@example.com", not_null=true), id=1 | `UPDATE "wusers" SET "age" = ?, "bio" = NULL, "email" = ? WHERE "id" = ?` | `[I(9),T("p@example.com"),I(1)]` | `$1..$3` | same |
| `set_patch(age, sql.FieldPatch.Default)` | build Err `Usage` | — | `UPDATE "wusers" SET "age" = DEFAULT WHERE "id" = $1` | `[I(1)]` |
| `apply_patch(WUserPatch{email:Set,bio:Clear,age:Unchanged}).where_eq(id,1)` | `UPDATE "wusers" SET "email" = ?, "bio" = NULL WHERE "id" = ?` | `[T("new@example.com"), I(1)]` | `$1,$2` | same |
| `update ... returning_one<WUser>()` (Recorder) | — | — | `UPDATE "wusers" SET "age" = $1 WHERE "id" = $2 RETURNING "id", "email", "bio", "age"` | `[I(8), I(1)]` |
| `patch_one<WUser, WUserPatch, i64>(1, patch{email:Set,bio:Clear})` | — | — | `UPDATE "wusers" SET "email" = $1, "bio" = NULL WHERE "id" = $2 RETURNING "id", "email", "bio", "age"` | — (same as UpdateQ patch SQL) |
| `delete<WUser>().where_eq(id,1)` | `DELETE FROM "wusers" WHERE "id" = ?` | `[I(1)]` | `DELETE FROM "wusers" WHERE "id" = $1` | `[I(1)]` |
| `delete.where_eq(bio,None).where(gt(age,10))` | `DELETE FROM "wusers" WHERE ("bio" IS NULL) AND ("age" > ?)` | `[I(10)]` | `$1` | same |
| `delete.allow_unbounded()` | `DELETE FROM "wusers"` | `[]` | same | `[]` |
| `delete.allow_unbounded().returning_star()` | `DELETE FROM "wusers" RETURNING *` | `[]` | same | `[]` |
| `delete ... returning_opt<WUser>()` (Recorder) | — | — | `DELETE FROM "wusers" WHERE "id" = $1 RETURNING "id", "email", "bio", "age"` | `[I(1)]` |
| capability gates | `insert/update/delete returning*` на `.Mysql` → `Usage`; upsert на `.Mysql` → `Usage`; `set_default` на `.Sqlite` → `Usage` | — | — | — |

## Probe-Verified Behavior & Test Evidence

### Test counts & gate results
- Repo baseline (unchanged): `blood check` ok; `blood test --list` 163; `blood test` / `--release` 163 passed, 0 failed; `blood lint` 0 findings; `blood pkg lock --offline` 9 deps. [VERIFIED: repo commands 2026-12-27]
- Probe `$PROBE` (repo copy + Phase 6 files): `blood check` ok; **195/195** dev; **195/195** `--release`; `blood lint` 0 findings; `blood pkg lock --offline` 9 deps. 32 новых теста: `sql_pkg_probe_tests` 9 (`pkg probe patch and sqlite`, `pkg probe update build and gates`, `pkg probe recorder update tx`, `pkg probe recorder returning`, `pkg probe tx recorder`, `pkg probe raw sqlite upsert returning`, `pkg probe default values delete returning`, `pkg probe row decode limits`, `pkg probe migrate memory`), `sql_opt_probe_tests` 1 (`opt probe update option`), `sql_write_probe_tests` 8 (`sql write probe insert golden`, `... insert errors`, `... upsert golden`, `... update golden`, `... update patch`, `... delete golden`, `... bind limit and prepare`, `... table crud interop`), `sql_exec_probe_tests` 3 (`sql exec probe select helpers sqlite`, `... write roundtrip sqlite`, `... transactions sqlite`), `sql_recorder_probe_tests` 7 (`sql recorder probe insert and delete`, `... returning rows`, `... update patch parity`, `... tx and errors`, `... sqlpg test dep`, `... injection safety`, `... migrate memorywith`), `sql_misc_probe_tests` 2 (`sql misc probe returning star with exec and subset`, `... to_query guards`), `forms_consumer_probe_tests` 2 (`forms consumer probe all four forms`, `... execute sqlite`). [VERIFIED: `$PROBE`]
- `$LINQGIT` (baseline 163 + recommended manifest без `caps`): `blood check` ok, `blood test` 163/163, `--release` 163/163, `blood lint` 0, `blood pkg lock --offline` 9 deps. [VERIFIED: `$LINQGIT`]
- `$CONSUMER` (fresh Git dep, linq caps omitted): `blood pkg lock` → `pkg: 2 verified dependencies`; `blood check` → `ok: check`. [VERIFIED: `$CONSUMER`]
- `$WS` (workspace app + linq): `blood check` ok; `blood pkg lock --offline` 9 deps; два probe-теста (SQLite Memory + `sql.pg`) green. [VERIFIED: `$WS`]

### Recorder call sequences (SQLite/PostgreSQL, exact)
| Operation | Recorded calls (in order) | Notes |
|---|---|---|
| `InsertQ.exec()` (Query-based) | `Dialect`, `Dialect`, `Exec { sql, params }` | 1st `Dialect` — `InsertQ.exec`'s `Db.dialect()` для `to_query_for`; 2nd — `sql.Query.exec` `build_for_db`; `Exec` SQL/params == `build(.Postgres)` (probe asserted). |
| `InsertQ.returning_one/opt/all()` | `Dialect`, `Dialect`, `Returning { sql, params }` | `Returning` SQL includes `RETURNING "id", "email", "bio", "age"` (default `R.columns()`), params len 4; `push_rows` fixture decode worked. |
| `UpdateQ.exec()` (делегирует `sql.Update.exec`) | `Dialect`, `Exec { sql, params }` | 1 `Dialect` из `Update.exec` (`build(Db.dialect())`); `Exec` SQL/params == `UpdateQ.build(.Postgres)`. |
| `UpdateQ.returning_one/opt/all()` | `Dialect`, `Returning { sql, params }` | Делегирует `sql.Update.returning_*`; SQL `UPDATE … RETURNING "id", "email", "bio", "age"` (probe exact). |
| `DeleteQ.exec()` / `returning_*()` | `Dialect`, `Dialect`, `Exec` / `Returning` | Query-based, как InsertQ; `DELETE … RETURNING "id", …` exact probe. |
| `sql.patch_one()` | `Dialect`, `Returning { sql, params }` | SQL совпал с `UpdateQ.apply_patch(...).where_eq(id).returning_one()` (probe parity). |
| `sql.tx_write` + `provide { sql.InTx(tx.id()) }` + `InsertQ.exec()` | `Begin { mode: Immediate }`, `Dialect`, `Dialect`, `TxExec { tx_id, sql, params }`, `Commit { tx_id }` | tx_id из `push_begin(5)` = 5; `TxExec` SQL `INSERT INTO "wusers" ("id", "email") VALUES ($1, $2)`; commit id 5. Update-вариант: `[Begin, Dialect, TxExec, Commit]` (probe `pkg probe tx recorder`). |
| `TxScope.In` direct `tx.exec(q)` | `Begin`, `TxExec { tx_id, sql, params }`, `Commit` | `sql.Tx.*` runners передают `TxScope.In(tx.id())`; `sql.InTx` rebind даёт `TxExec`/`TxReturning` вместо `Exec`/`Returning`. |
| `sql.RecorderCtrl.push_exec_err(UniqueViolation)` / `push_rows_err(Decode)` | ошибки пробрасываются как `Result.Err`/`?` | Probe: `InsertQ.exec()` error == `UniqueViolation`; `SelectQ.query_as()` error == `Decode`. Defaults: empty rows/0 changes. [VERIFIED: `$SQLSRC/recorder.blood:102-182`] |

### SQLite Memory integration (real execution, `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }`)
- **DDL:** `WUser.create_table_sql(.Sqlite)`, `WOrder…`, `WDefault…` через `sql.exec_script`; probe также `sql.migrate` (2 migrations) и `sql.sqlite.MemoryWith(sql.sqlite.MemoryOptions { migrations })`. [VERIFIED: `$PROBE` `pkg probe migrate memory`, `sql recorder probe migrate memorywith`]
- **Roundtrip (insert→select→update/upsert→delete):**
  - multi-row `InsertQ.returning_all<WUser>()` → 2 rows; single `exec` → 1 row changed; `default_values().returning_one<WDefault>()` → `id=1, label="d"`; `returning_one<WIdRow>()` (default `RETURNING "id"`) → id=5; `returning_star().returning_one<WIdRow>()` (subset decode из `RETURNING *`) → id=2. [VERIFIED: `$PROBE` `sql exec probe write roundtrip sqlite`, `sql misc probe returning star with exec and subset`]
  - upsert `on_conflict(email).do_nothing().returning_opt<WUser>()` on existing email → `None`, row count unchanged; `do_update(age,35).returning_one<WUser>()` → age 35, id kept 1. [VERIFIED: same]
  - update `set(age,41).set_null(bio).where_eq(id,1).returning_one<WUser>()` → age 41, bio None; `returning_opt` no match → None; `exec` → 1; `apply_patch` (email+age) → updated row; `sql.patch_one` (bio) interop → bio Some("bio2"); unbounded update/delete exec → Err; `set_default` exec → Err. [VERIFIED: same]
  - delete `where_eq(id,5).returning_all<WUser>()` → 1 row; `exec` → 1; `returning_opt<WIdRow>` no match → None; deleted row absent. [VERIFIED: same]
  - `sql.tx_write` + `InTx` commit persists insert; `fail sql.Error.Constraint` body rolls back insert; direct `sql.tx(|mut tx| tx.exec(insert.to_query_for(Db.dialect())))` works; `sql.tx_with(.Deferred)` read-back `tx.query_opt<WUser>` works; delete в `tx_write` виден внутри tx (count 2) и после commit (2). [VERIFIED: `$PROBE` `sql exec probe transactions sqlite`]
  - `WUser.insert/find/delete` derived CRUD coexist с `UpdateQ.exec` на той же таблице/БД. [VERIFIED: `$PROBE` `sql write probe table crud interop`]
- **SQLite feature подтверждения:** `INSERT … DEFAULT VALUES [RETURNING]`, `ON CONFLICT ("email") DO NOTHING/DO UPDATE SET … RETURNING`, `UPDATE … RETURNING`, `DELETE … RETURNING` работают в `sql.sqlite.Memory` (bsqlite modern SQLite); `set_default` SQLite gate срабатывает до `Db`; `Memory` требует `std.sys.Clock`, не требует Fs; `sql.exec_script` вне `InTx` ок, под `InTx` fail `Usage`. [VERIFIED: `$PROBE`; `$SQLITESRC/README.md:7-11,41,52-56`]
- **Row decode limits (probe):** duplicate result column → `Decode`; missing → `Decode`; extra ignored; alias `@sql.Row(column: "email_addr")` + `select_as(..., "email_addr")` → ok; duplicate projected builder columns → `Decode`; `Option` NULL/`scalar_opt` NULL → None; `SELECT 1`→f64 Decode, `SELECT 1.5`→i64 Decode, `SELECT -1`→u64 Decode, `SELECT 1`→bool ok, `SELECT 1`→str Decode; `u64 > i64::MAX` encode (`WCount.set(n, std.u64.MAX)`) → build Err. [VERIFIED: `$PROBE` `pkg probe row decode limits`, `sql exec probe select helpers sqlite`, `sql write probe insert errors`]
- **Injection safety (probe):** malicious `str` value `"x'); DROP TABLE \"wusers\"; --"` остаётся `Val.Text` param во всех `InsertQ`/`UpdateQ`/`DeleteQ` SQL; SQL text не содержит `DROP TABLE`; invalid `sql.Col.new` (`"x; DROP TABLE"`) → `Err`. [VERIFIED: `$PROBE` `sql recorder probe injection safety`]

### PostgreSQL без сервера (`sql.Recorder(.Postgres)` + golden + test-only `sql.pg`)
- Golden `.Postgres` SQL покрывает все write shapes (таблица выше); placeholders `$1..$n`; params совпадают с `.Sqlite` values. [VERIFIED: `$PROBE` write tests]
- `sql.Recorder(.Postgres)` exact SQL/params assertions для `InsertQ.exec`, `InsertQ.returning_*`, `DeleteQ.exec/returning_*`, `UpdateQ.exec/returning_*`, `patch_one` parity, tx `Begin/TxExec/Commit`, error proxying — все прошли. [VERIFIED: `$PROBE` recorder tests]
- `sql.pg` compile/test smoke: `sql.pg.DEFAULT_MAX_SIZE == 10u64`, `sql.pg.DEFAULT_STMT_CACHE_CAP == 64u64`, `Option<sql.pg.PoolConfig>` type compiles; `sql.pg` никогда не импортируется в non-test `src/` (`grep` пуст); lock: `test_only: true`, `caps: [.Clock,.Fs,.Net,.Random]`, `deps: ["pg","pool","sql","tls"]`. [VERIFIED: `$PROBE` `sql recorder probe sqlpg test dep`, `pkg probe...`; package.lock:43-54; `$PGSRC/package.blood`]
- **Live PG:** `command -v psql postgres pg_ctl` пуст — сервера нет; Phase 6 suite не требует live PG (D-06: «live PostgreSQL integration only when server/CI available — document/skip gracefully»). Документировать: golden + Recorder + `sql.pg` compile smoke; optional live procedure/CI (адаптер `sql.pg.Open`/`Pooled` + `Pg` сервис, `PoolConfig { stmt_cache: .Off }` для PgBouncer, `Pg.clear_stmt_caches()` после DDL, PG NUMERIC→`Val.Text` для `SUM/AVG`, `MAX_PARAMS=32_767`). [VERIFIED: `$PGSRC/README.md:58-77`; env check]
- **PG runtime nuances (docs + Phase 5):** `pg` maps `23505`→`UniqueViolation`, `23503`→`ForeignKeyViolation`, `23502/23514/23*`→`Constraint`, `40001/40P01/55P03/53300`→`Busy`, `57014`→`Timeout`, `42601`→`Syntax{at}`, `08*/28*`→`Connection`, `25*/40*`→`Transaction`, `22*`→`Decode`, `42*/0A*`→`Usage`; `Val.Text` binds `UNSPECIFIED` OID (PG infers `text`/`uuid`/`jsonb`/`numeric`/…); `Val.Bytes` → hex `bytea`; decode text `BOOL`→Bool, `INT2/4/8/OID`→Int, `FLOAT4/8`→Real, `BYTEA`→Bytes, other OIDs→`Text` (`NUMERIC`!). [VERIFIED: `$PGSRC/README.md:73-78`]

### Patch / FieldPatch interop probe summary
- `sql.patch_one<WUser, WUserPatch, i64>` с `@derive(sql.Patch)` (email `std.FieldPatch<str>`, bio `sql.FieldPatch<Option<str>>`, age `sql.FieldPatch<i64>`): `.Set/.Clear/.Unchanged/.Default` семантика pkg/sql; `apply_patch` на `UpdateQ` даёт идентичный SQL; `sql.Tx.patch_one(tx, id, patch)` работает внутри `sql.tx`; `FieldPatch` nullary variants требуют type annotation; `set_patch` `not_null=true` `.Clear` → deferred `Error.Constraint`; `.Default` SQLite `Usage`/PG `DEFAULT`. [VERIFIED: `$PROBE` `sql write probe update patch`, `sql recorder probe update patch parity`, `sql misc probe returning star with exec and subset`]

### Non-`pkg/sql` compiler/lint notes (0.0.24)
- **Type args:** `q.method<X>()` на методе с generic receiver требует **все** type args (иначе `type_argument: takes 2 type arguments, but 1 was written`); использовать вывод из аннотации (`let x: T = q.method()?`). [VERIFIED: `$PROBE` compile errors]
- **`let` mutable:** `let mut` — `old_syntax`; локальные переменные `let`; `mut` только на параметрах/полях/типах. [VERIFIED: `$PROBE` compile error]
- **Partial move запрещён:** `match move out.u` + `out` возврат → `use_after_move`; использовать destructuring `let Struct { u, err } = move q` и собрать новый struct (паттерн `UpdateQ`). [VERIFIED: `$PROBE` compile error]
- **`move` convention:** `sql.Update.set(..., move val)` требует `move` для `Val`; для `Option<Update>`/`FieldPatch` read-параметры ок; `sql.ToVal.to_val(value)` read. [VERIFIED: `$PROBE`]
- **Lint 0.0.24:** `shadowed_param` (match arm binding `value` совпадает с параметром `value` → переименовать в `ok_val`); `unmarked_copy` (copy-only structs → `@derive(Copy)` или affine; structs со `str` не могут `Copy` → `invalid_copy` компилятор); `unused_needs` (`std.test.Asserts` в helper без asserts → убрать); `needless_clone` не сработал на новых файлах; production и tests probe — `0 lint findings`. [VERIFIED: `$PROBE` lint output before fixes]
- **`sql.Error` multi-error:** `fails { sql.Error }` — single error; `sql.tx_write` closure с `?` даёт `fails { sql.Error, E }` с `E = sql.Error` (unify работает); при closure, кидающем domain error (`linq.Error`), функция получает `fails { sql.Error, linq.Error }`, и `try err_probe_tx_domain()` отвергается компилятором: `type_mismatch: try wraps exactly one failure into a Result<T, E> and this call names 2` — multi-error нельзя обернуть в `try` без явного catch; поэтому все Phase 6 helpers остаются `fails { sql.Error }` и не принимают fallible closures. [VERIFIED: `$PROBE` temporary compile probe; diagnostic quoted]
- **Namespace shadowing:** `sql.query_as`/`sql.scalar`/`sql.exec` в `namespace linq` резолвятся в `linq.sql.*`, если определены; Phase 6 не добавляет таких free functions — только методы builders; `sql.Update`/`sql.Tx`/`sql.Recorder`/`sql.patch_one` и др. в probe-тестах `namespace linq` резолвились в pkg/sql корректно. [VERIFIED: `$PROBE` tests; Phase 5 Pitfall 1]
- **No `main`/`dbg`/`ffi`/`Unsafe`:** grep производственных probe-файлов пуст; original baseline tests also clean. `sql.frag` в production probe не используется вовсе (только `QueryBuilder.lit` fixed tokens; `sql.where_all`/`Query` fragments); `unsafe_raw` не используется. [VERIFIED: grep `$PROBE/src/sql_write_probe.blood`, `sql_exec_probe.blood`]

## Architecture Patterns

### System Architecture Diagram
```
@derive(sql.Table) struct WUser / WOrder / WDefault   (pkg/sql: T.table(), T.c() -> {T}.Cols, T.create_table_sql, T.columns via @derive(sql.Row))
          │
          ▼
linq.sql write builders (namespace linq.sql, src/sql_write.blood)
  insert<T>()  ─▶ InsertQ<T>  [own sql.Query state: cols/rows, default_values, conflict target/mode/assigns, returning, prepare, err]
      set(col: Col<U>, U: ToVal) · set_many(col, [U]) · default_values()
      on_conflict(col)+ · do_nothing() · do_update(col, U) · returning_star() · with_prepare(mode)
      to_query() · to_query_for(dialect) · build(dialect) · to_sql(dialect) · exec() · returning_one/opt/all<R: Row>()
  update<T>()  ─▶ UpdateQ<T>  [priv u: Option<sql.Update>, err: Option<sql.Error>]  ──delegates──▶ pkg/sql sql.Update
      set · set_null · set_default · set_if_some · set_patch(PatchField) · apply_patch(P: sql.Patch)
      where(pred) · where_if(cond,pred) · where_eq(col,value) · allow_unbounded · returning_star
      to_query()/to_query_for(dialect) [re-encode pkg/sql render] · build/to_sql · exec/returning_*  (Update.exec/returning_*)
  delete<T>()  ─▶ DeleteQ<T>  [own sql.Query state: wheres, unbounded, returning, prepare, err]
      where · where_if · where_eq · allow_unbounded · returning_star · with_prepare
      to_query() · to_query_for · build · to_sql · exec() · returning_one/opt/all<R>()
          │
          ▼
render via public pkg/sql QueryBuilder / Query.build(dialect)  (no hand SQL strings)
  INSERT … VALUES (?, …), (?, …) [DEFAULT VALUES] [ON CONFLICT (…) DO NOTHING|DO UPDATE SET … = ?] [RETURNING *|<cols>]
  DELETE FROM … [WHERE (p1) AND (p2)] [RETURNING *|<cols>]
  UPDATE … SET "c" = ?/NULL/DEFAULT … [WHERE …] [RETURNING *|<cols>]   (pkg/sql sql.Update.build / re-encoded for to_query)
          │
          ├── pure path (no Db): to_query (neutral preview) · to_query_for(dialect) gates+limit · build(dialect) -> (str, Vec<Val>) · to_sql
          └── execution path (needs { sql.Db } fails { sql.Error }):
                Insert/Delete: to_query_for(Db.dialect()) ─▶ sql.Query.exec / returning_*<R> (BuildKind.Exec / Returning, auto-cache)
                Update: sql.Update.exec / returning_*<R> (auto-cache static-shape) · to_query_for interop for Tx.*
          ▼
linq.sql exec helpers (src/sql_exec.blood): SelectQ.query_as / query_one / query_opt / scalar / scalar_opt
    to_query_for(Db.dialect()) ─▶ sql.Query runners (decode @derive(sql.Row), NotFound/Decode semantics)
          │
          ├── sql.sqlite.Memory (provide { std.sys.Clock.Fixed, Memory } / MemoryWith(migrations:)) — real SQLite roundtrips
          ├── sql.Recorder(dialect) + RecorderCtrl — exact RecordedCall{Exec,Returning,TxExec,Begin,Commit,...}/params
          ├── sql.pg (test-only compile/smoke) + golden .Postgres + optional live PG (server/CI only)
          └── transactions: sql.tx / tx_write / tx_with; provide { sql.InTx(tx.id()) } for needs-Db helpers; or sql.Tx.*(to_query_for(d))
```

### Recommended Project Structure
```text
src/
├── sql_expr.blood            # Phase 5: Expr<T>, predicates, scalar/aggregate/CASE (unchanged)
├── sql_select.blood          # Phase 5: SelectQ<T>, join/group/CTE/set ops/subqueries (unchanged)
├── sql_write.blood           # NEW: ConflictMode, InsertQ<T>, UpdateQ<T>, DeleteQ<T>,
│                             #   insert/update/delete entries, render/gates/bind-limit, exec/returning_*
├── sql_exec.blood            # NEW: SelectQ.query_as/query_one/query_opt/scalar/scalar_opt (extension methods)
├── sql_write_tests.blood     # NEW: golden Sqlite/Postgres + errors/gates/upsert/patch/returning/bind-limit
├── sql_exec_tests.blood      # NEW: SelectQ execution helpers, decode errors, tx interop (SQLite Memory)
├── sql_sqlite_write_tests.blood # NEW (or extend sql_sqlite_tests.blood): roundtrips, returning, tx commit/rollback, patch_one, MemoryWith
├── sql_forms_consumer_tests.blood # NEW namespace consumer_all: all four forms in one package (+ execution)
docs/
├── sql-builder.md            # extend: writes, upsert, returning, execution helpers, tx, consumer manifest/limits, Row/Patch/Tx/migrate boundaries
├── contract.md               # Form S write/execution contract: deferred errors, guards, caps gates, tx/InTx, Row decode, backend notes
├── operators.md              # Form S vocabulary additions + C# mapping rows (insert/upsert/update/delete/exec) + omissions update
README.md                      # install: Dep { name: "linq", caps: [.Clock] } + Grant { via: ["linq", "sql"], caps: [.Clock] };
                               #   adapter manifest notes (sql.sqlite/sql.pg test-only/consumer), Phase 6 status, limitations
package.blood                  # recommended: remove caps ceiling (keep toolchain/deps/test_deps/grants); package.lock unchanged
```
**Facts about layout (probe-verified):** new files in `namespace linq.sql` share priv namespace access (`query_deferred_error` из `sql_select.blood` переиспользован в `sql_write_probe.blood`); extension-методы `SelectQ.*` компилируются в отдельном файле того же namespace; тесты — в `namespace linq` (видят `linq.sql.*` и `sql.*`; помнят shadowing caveat), consumer — `namespace consumer*` (видит `linq.*`, `linq.iter.*`, `linq.query.*`, `linq.sql.*`, `sql.*`). `blood-lint.json` менять не нужно; `src/` без `main`/`dbg`. [VERIFIED: `$PROBE`; probe lint 0]

### Pattern 1: Own `sql.Query`-based write builders (`InsertQ`, `DeleteQ`) по образцу `SelectQ`
**What:** move-chain структуры хранят типизированные fragments/values и `err: Option<sql.Error>`; render-функция собирает `sql.Query` через `sql.begin`/`lit`/`push_query`/`push_ident`/`push_val`/`record_error`/`finish`; `to_query()` (neutral preview), `to_query_for(dialect)` (gates + bind-limit, errored Query), `build(dialect)` = `to_query_for(dialect).build(dialect)?`, `to_sql`, `exec`, `returning_*<R>`.
**When to use:** любой оператор, которого нет в pkg/sql (INSERT/DELETE/upsert) или где нужен deferred-error/typed-col контракт Phase 5.
**Example:**
```blood
pub fn InsertQ.to_query_for<T>(q: InsertQ<T>, dialect: sql.Dialect) -> sql.Query {
    // render_insert(q, default_cols) -> sql.Query
    let rendered: sql.Query = render_insert(q, Option<Vec<str>>.None)
    if !rendered.is_ok() { return rendered }
    let caps: sql.DialectCaps = dialect.caps()
    if !(q.conflict_mode is ConflictMode.None) && !caps.has_on_conflict {
        return write_error_query(sql.Error.Usage, q.prepare_mode)
    }
    if (q.returning || default_cols is Option.Some { .. }) && !caps.has_returning {
        return write_error_query(sql.Error.Usage, q.prepare_mode)
    }
    if rendered.param_count() > caps.max_bind_params {
        return write_error_query(sql.Error.Usage, q.prepare_mode)
    }
    rendered
}
```
[VERIFIED: `$PROBE/src/sql_write_probe.blood:301-396,926-1050`; `$PROBE` tests]

### Pattern 2: `UpdateQ<T>` — move-chain обёртка над `sql.Update` (functional destructuring)
**What:** `sql.Update` imperative (`mut u`, методы возвращают `()`/fail); `UpdateQ<T>` хранит `Option<sql.Update> + err`, мутаторы принимают `move q`, destructure-ят, вызывают `sql.Update.*(mut uu, …)` через `try` и заворачивают обратно; `err` first-wins; `update<T>()` не падает (deferred `Update.new` failure). `apply_patch` вызывает `P.apply(patch, mut uu)` напрямую — единственный способ поддержать `@derive(sql.Patch)`.
**When to use:** UPDATE, поскольку `sql.Patch`/`PatchField`/`Update.build` guards/patch_one SQL parity принадлежат pkg/sql; own Query-билдер не сможет применить derived patch.
**Example:**
```blood
priv fn update_set_val<T>(move q: UpdateQ<T>, name: str, move val: sql.Val) -> UpdateQ<T> {
    let UpdateQ { u, err } = move q
    if err is Option.Some { .. } { return UpdateQ { u: u, err: err } }
    match move u {
        Option.Some { value } => {
            let uu: sql.Update = move value
            match (try sql.Update.set(mut uu, name, move val)) {
                Result.Ok { value: _ } => UpdateQ { u: Option.Some { value: uu }, err: err },
                Result.Err { error } => UpdateQ { u: Option.Some { value: uu }, err: Option.Some { value: error } }
            }
        },
        Option.None => UpdateQ { u: Option.None, err: err }
    }
}
```
[VERIFIED: `$PROBE/src/sql_write_probe.blood:412-434`]

### Pattern 3: `UpdateQ.to_query()` re-encoding bridge (pkg/sql render → neutral `sql.Query`)
**What:** `sql.Update` не имеет `to_query`; чтобы сохранить D-02 `to_query()` при делегировании, `UpdateQ.to_query()` рендерит `Update.build(.Sqlite)` (fallback `.Postgres`), сканирует rendered SQL (`?` или `$1..$n`) и пересобирает neutral `sql.Query` через `lit` + `push_val`; `to_query_for(dialect)` рендерит целевой dialect + gates/bind-limit. `build`/`exec`/`returning_*` **не** используют re-encoding (делегируют `sql.Update.build/exec/returning_*`, сохраняя exact gates/lexical guards/auto-cache). **Ограничение:** raw `sql.frag` с литеральным `?`/`$n` внутри `where_query` может быть неверно распознан; typed predicates/`linq.sql.*` всегда bind-ят значения; документировать, что `to_query()` — preview/interop, а для raw fragments использовать `build`/`exec`.
**Example:**
```blood
priv fn rehole_qmark(rendered: str, params: Vec<sql.Val>) -> sql.Query {
    let b = sql.begin(params.len(), rendered.len())
    let bs: [u8] = rendered
    // split on '?' -> lit(chunk) + push_val(param) ...
    b.finish()
}
```
[VERIFIED: `$PROBE/src/sql_write_probe.blood:638-780`; `$PROBE` `sql write probe update golden`, `sql misc probe to_query guards`]

### Pattern 4: Execution methods через `to_query_for(Db.dialect())` + pkg/sql runners; typed inference
**What:** `needs { sql.Db } fails { sql.Error }` методы вызывают `sql.Db.dialect()` (forwarded под `InTx`), `q.to_query_for(dialect)` (gates/bind-limit/dialect-native offsets/PrepareMode), затем `sql.Query`/`sql.Tx` runner; deferred error fail-ит до `Db`; ошибки propagate через `?`.
**Example:**
```blood
pub fn SelectQ.query_as<T, R: sql.Row>(q: SelectQ<T>) -> Vec<R> needs { sql.Db } fails { sql.Error } {
    let query: sql.Query = q.to_query_for(sql.Db.dialect())
    query.query_as<R>()?
}
```
**Вызов:** `let rows: Vec<WUser> = q.query_as()?` (без `<WUser>`; см. Pitfall 2). [VERIFIED: `$PROBE/src/sql_exec_probe.blood`; `$PROBE` `sql exec probe select helpers sqlite`]

### Pattern 5: Transactions through `sql.InTx`/`sql.Tx` (no implicit tx)
**What:** builder helpers — обычные `needs { sql.Db }`; внутри `sql.tx`/`tx_write`/`tx_with` их вызывают под `provide { sql.InTx(tx.id()) } { … }`, либо передают `to_query_for(sql.Db.dialect())` в `sql.Tx.*(tx, q)`. `sql.tx_write` = `TxMode.Immediate` (SQLite write lock upfront); rollback on error/commit failure.
**Example:** см. Code Examples (tx). [VERIFIED: `$PROBE` `sql exec probe transactions sqlite`; `$SQLSRC/tx.blood`]

### Pattern 6: Test pyramid — golden build (no DB) + Recorder (SQL/params/calls) + SQLite Memory (semantics)
**What:** для каждой формы — golden exact SQL+params `.Sqlite`/`.Postgres`; Recorder assertions для записи `Exec`/`Returning`/`TxExec` и call order; SQLite Memory roundtrip для execution semantics (returning, defaults, upsert, patch, decode, tx); capability/bind-limit edge tests; consumer namespace test; `sql.pg` compile smoke. [VERIFIED: `$PROBE` 32 new tests; SPEC D-07/SQL-14]

### Anti-Patterns to Avoid
- **Строить SQL строками / вручную нумеровать placeholders / парсить SQL для бизнес-логики:** всегда `sql.Query`/`QueryBuilder`/`sql.Update.build`; `to_query()` re-encoding — только preview bridge (не использовать для исполнения). [VERIFIED: AGENTS.md:202-203; `$SQLSRC`]
- **Делать `UpdateQ` собственным Query-билдером без `sql.Update`:** `@derive(sql.Patch)`/`PatchField.apply_field` не смогут примениться; guards `where_query`/case-insens dup/`has_set_default` придётся дублировать. [VERIFIED: `$PROBE` design; `$SQLSRC/patch.blood`]
- **Определять free functions `exec`/`query_as`/`query_one`/`query_opt`/`scalar`/`scalar_opt` в `linq.sql`:** затенят pkg/sql в `namespace linq` и сломают существующие тесты/код; только методы builders. [VERIFIED: Phase 5 Pitfall 1; `src/sql_sqlite_tests.blood:81,142`]
- **`where_eq(col, None)` через `sql.Update.where_eq`:** даст `col = ?` с `Val.Null` (3VL trap); использовать `linq.sql.eq`-семантику (`where_eq` делегирует `linq.sql.eq`). [VERIFIED: `$SQLSRC/clause.blood:215-220`; `$PROBE` update golden]
- **Полагаться на `Update.build` bind-limit / `to_query()` gates:** `Update.build` не проверяет `max_bind_params`; `to_query()` — preview без gates; исполнять/валидировать через `UpdateQ.build`/`to_query_for`/делегированные `Update.exec/returning_*` (адаптеры сами reject > limit). [VERIFIED: `$PROBE` bind-limit test; `$SQLSRC/update.blood`]
- **Использовать `sql.frag`/`unsafe_raw` с вводом:** `frag` только fixed tokens (`"*"`, `""`); `unsafe_raw` не используется; значения — `push_to_val`/`push_val`. [VERIFIED: `$PROBE` injection test; AGENTS.md:33]
- **Игнорировать `sql.Update.where_query` пустой/blank pred:** `UpdateQ.where` delegate fail `Usage`; `where_if(false, ok)` drops, errored preserved. [VERIFIED: `$PROBE` `sql misc probe to_query guards`, `sql write probe update golden`]
- **Считать `set_if_some(col, Option<U>)` для nullable `Col<Option<U>>` формой `Option<U>`:** нужен `Option<Option<U>>`; для очистки nullable — `set_null`/`set(col, Option.None)`. [VERIFIED: `$PROBE` compile diagnostic]
- **Оставлять `caps` ceiling с test capabilities:** ломает consumer `Dep { name: "linq", caps: [.Clock] }` (D-09); omit `caps` или workspace split. [VERIFIED: `$CONSUMER` failure/success; package.blood:7]
- **Импортировать `sql.pg`/`sql.sqlite` в non-test `src/`:** runtime dep только `sql`; `sql.pg` test-only + unaudited TLS caveat. [VERIFIED: package.blood; package.lock; grep]
- **Называть возвращающие методы с partial type args (`q.returning_one<User>()`):** Blood требует все type args; использовать аннотацию binding. [VERIFIED: `$PROBE` compile error]
- **Оставлять `std.test.Asserts` в helper без asserts / `shadowed_param` / copy-only fixtures без Copy:** lint advice/findings; probe fixes. [VERIFIED: `$PROBE` lint]

## Don't Hand-Roll

| Problem | Don't Build | Use Instead | Why |
|---|---|---|---|
| UPDATE guards/patch/where_query lexical guard/returning | Свой UPDATE-билдер/парсер | `sql.Update` (через `UpdateQ` wrapper) | pkg/sql уже проверяет duplicate/case-insens cols, no-WHERE, `has_set_default`, `has_returning`, `Syntax{at}` в where fragments, `PatchField`/`Patch` semantics; `patch_one` parity. [VERIFIED: `$SQLSRC/update.blood`, `patch.blood`] |
| SQL text/quoting/placeholder rebasing/dialect rendering | Своя сборка строк/quote/`?`→`$1` | `sql.QueryBuilder` (`begin`/`lit`/`push_query`/`push_ident`/`push_val`/`push_to_val`/`record_error`/`finish`) + `Query.build(dialect)` | pkg/sql даёт quoting/rebasing/guards/deferred errors; probe golden SQL exact. [VERIFIED: `$SQLSRC/query.blood`; `$PROBE`] |
| Identifier validation/quoting | Своя regex/quote | `sql.Col<T>`, `T.table()`/`T.columns()`, `QueryBuilder.push_ident`/`sql.ident`/`validate_ident` | единая грамматика `^[A-Za-z_][A-Za-z0-9_]*$` ≤128; deferred `Usage`; dialect quotes. [VERIFIED: `$SQLSRC/lex.blood:5,77-84`; `$PROBE` injection] |
| Parameter encoding/value conversion | Свой `Val`/конвертеры | `sql.ToVal`/`FromVal`, `push_to_val`/`push_val` | `u64 > i64::MAX` → Usage; Option → Val.Null; range checks decode; `Val` единый для golden/Recorder. [VERIFIED: `$SQLSRC/value.blood`; `$PROBE`] |
| Transactions/savepoints/retries/InTx | Свой tx manager / auto-tx wrappers | `sql.tx`/`tx_write`/`tx_with`/`savepoint`/`InTx`/`tx_retry*` | `linear Tx` + defer rollback + InTx savepoints/poison/serialization; no implicit tx. [VERIFIED: `$SQLSRC/tx.blood`, `retry.blood`; `$PROBE` tx tests] |
| Row decode | Свой row mapper | `@derive(sql.Row)`/`@derive(sql.Table)` + `sql.Query.query_as/query_one/...`/`sql.Tx.*` | name matching/aliases/duplicate/missing/extra/Option/type range checks; `NotFound`/`Decode` semantics. [VERIFIED: `$SQLSRC/row.blood`, `value.blood`; `$PROBE` row tests] |
| Patch structs | Своя patch-система/derive | `sql.FieldPatch`/`std.FieldPatch`, `@derive(sql.Patch)`, `sql.Update.set_patch`, `sql.patch_one/opt`, `Tx.patch_*` | `PatchField`/not_null/Default/Clear/Set semantics + patch_one SQL parity. [VERIFIED: `$SQLSRC/patch.blood`; `$PROBE`] |
| Test double for SQL execution | Мок `sql.Db`/свой recorder | `sql.Recorder(dialect)` + `sql.RecorderCtrl` | записывает Dialect/Query/Exec/Returning/Begin/Commit/Rollback/Tx* + params; queued rows/exec/errors. [VERIFIED: `$SQLSRC/recorder.blood`; `$PROBE`] |
| Migrations/schema | Второй migration механизм | `@derive(sql.Table)` (`create_table_sql`), `sql.migrate`, `sql.sqlite.MemoryWith(MemoryOptions { migrations })` | D-01/D-08: no second schema/migration world. [VERIFIED: `$SQLSRC/migrate.blood`, `table.blood`; `$PROBE`] |
| Bind-limit chunking для INSERT/DELETE/UPDATE | Fake in-query chunking / свой counter | `InsertQ/DeleteQ/UpdateQ.build`/`to_query_for` явно fail `Usage` > `max_bind_params`; для больших batch — несколько statements/`sql.insert_many_chunked` (pkg/sql, Db-coupled) | Внутризапросное разбиение не снижает общее число bind-параметров statement; лимиты 32,766 SQLite / 32,767 PG. [VERIFIED: Phase 5 Pitfall 5; `$PROBE` bind limit] |

## Code Examples (compiled and tested on Blood 0.0.24)

### 1) Typed INSERT, multi-row, defaults, returning (probe-verified)
```blood
@derive(sql.Table, Eq, Show)
@sql.Table(name: "wusers")
pub struct WUser {
    pub id: i64,
    @sql.Table(unique: true) pub email: str,
    pub bio: Option<str>,
    pub age: i64
}

// single-row insert with RETURNING all columns (default R.columns())
let created: WUser = linq.sql.insert<WUser>()
    .set(WUser.c().id, 2i64)
    .set(WUser.c().email, "eve@example.com")
    .set(WUser.c().bio, Option<str>.None)
    .set(WUser.c().age, 50i64)
    .returning_one()?

// multi-row insert (column-major set_many, row-major params)
let rows: Vec<WUser> = linq.sql.insert<WUser>()
    .set_many(WUser.c().id, [2i64, 3i64])
    .set_many(WUser.c().email, ["bob@example.com", "carol@example.com"])
    .set_many(WUser.c().bio, [Option<str>.None, Option<str>.Some("c")])
    .set_many(WUser.c().age, [17i64, 25i64])
    .returning_all()?

// all-defaults row + returning
@derive(sql.Table, Eq, Show)
@sql.Table(name: "wdefaults")
pub struct WDefault {
    @sql.Table(default_expr: "1") pub id: i64,
    @sql.Table(default_expr: "'d'") pub label: str
}
let def: WDefault = linq.sql.insert<WDefault>().default_values().returning_one()?

// golden build (no DB)
let (sql_text, params) = linq.sql.insert<WUser>()
    .set(WUser.c().id, 1i64)
    .set(WUser.c().email, "a")
    .build(.Sqlite)?
// sql_text == INSERT INTO "wusers" ("id", "email") VALUES (?, ?); params == [Int(1), Text("a")]
```
[VERIFIED: `$PROBE/src/sql_write_probe_tests.blood`, `sql_exec_probe_tests.blood`]

### 2) Upsert (`on_conflict`: do nothing / do update) + returning
```blood
let noop: Option<WUser> = linq.sql.insert<WUser>()
    .set(WUser.c().id, 99i64)
    .set(WUser.c().email, "alice@example.com")
    .set(WUser.c().bio, Option<str>.Some("x"))
    .set(WUser.c().age, 99i64)
    .on_conflict(WUser.c().email)
    .do_nothing()
    .returning_opt()?

let up: WUser = linq.sql.insert<WUser>()
    .set(WUser.c().id, 99i64)
    .set(WUser.c().email, "alice@example.com")
    .set(WUser.c().bio, Option<str>.Some("x"))
    .set(WUser.c().age, 99i64)
    .on_conflict(WUser.c().email)
    .do_update(WUser.c().age, 35i64)
    .returning_one()?
// SQLite: INSERT ... ON CONFLICT ("email") DO UPDATE SET "age" = ? RETURNING "id", "email", "bio", "age"
```
[VERIFIED: `$PROBE` `sql exec probe write roundtrip sqlite`, `sql write probe upsert golden`]

### 3) Typed UPDATE, unbounded guard, patch (`sql.FieldPatch`/`@derive(sql.Patch)`)
```blood
let updated: WUser = linq.sql.update<WUser>()
    .set(WUser.c().age, 41i64)
    .set_null(WUser.c().bio)
    .where_eq(WUser.c().id, 1i64)
    .returning_one()?

let (us, up) = linq.sql.update<WUser>()
    .set(WUser.c().age, 31i64)
    .where_eq(WUser.c().id, 1i64)
    .build(.Sqlite)?
// "UPDATE \"wusers\" SET \"age\" = ? WHERE \"id\" = ?", [Int(31), Int(1)]

let patch = WUserPatch {
    email: std.FieldPatch.Set { value: "new@example.com" },
    bio: sql.FieldPatch.Clear,
    age: sql.FieldPatch.Unchanged
}
let patched: WUser = linq.sql.update<WUser>()
    .apply_patch(patch)
    .where_eq(WUser.c().id, 1i64)
    .returning_one()?

// set_patch single field (nullary variants need a typed local)
let p_default: sql.FieldPatch<i64> = sql.FieldPatch.Default
let (pg_sql, _p) = linq.sql.update<WUser>()
    .set_patch(WUser.c().age, p_default)
    .where_eq(WUser.c().id, 1i64)
    .build(.Postgres)?   // UPDATE "wusers" SET "age" = DEFAULT WHERE "id" = $1
// .build(.Sqlite) on the same builder fails sql.Error.Usage (has_set_default=false)
// UPDATE with zero WHERE fails Usage unless .allow_unbounded(); where_if(false, ok) drops, errored pred preserved
```
[VERIFIED: `$PROBE` `sql write probe update golden`, `... update patch`, `sql exec probe write roundtrip sqlite`]

### 4) Typed DELETE + returning / unbounded
```blood
let deleted: Vec<WUser> = linq.sql.delete<WUser>()
    .where_eq(WUser.c().id, 5i64)
    .returning_all()?
let n: i64 = linq.sql.delete<WUser>().where_eq(WUser.c().id, 4i64).exec()?
let (sq, p) = linq.sql.delete<WUser>()
    .where_eq(WUser.c().bio, Option<str>.None)
    .where(linq.sql.gt(WUser.c().age, 10i64))
    .build(.Sqlite)?
// DELETE FROM "wusers" WHERE ("bio" IS NULL) AND ("age" > ?), [Int(10)]
// no WHERE without allow_unbounded() -> Usage; .allow_unbounded() renders DELETE FROM "wusers"
```
[VERIFIED: `$PROBE` `sql write probe delete golden`, `sql exec probe write roundtrip sqlite`]

### 5) SELECT execution helpers (annotated inference) + Row decode
```blood
let q = linq.sql.from<WUser>()
    .where(linq.sql.ge(WUser.c().age, 18i64))
    .order_by(linq.sql.asc(WUser.c().id))
let rows: Vec<WUser> = q.query_as()?
let one: WUser = q.query_one()?
let opt: Option<WUser> = q.query_opt()?
let cnt: i64 = linq.sql.from<WUser>().count().scalar()?
let bio_null: Option<str> = linq.sql.from<WUser>()
    .select(WUser.c().bio)
    .scalar_opt()?

@derive(sql.Row, Eq, Show)
pub struct WEmailRow {
    @sql.Row(column: "email_addr") pub email: str
}
let by_alias: Vec<WEmailRow> = linq.sql.from<WUser>()
    .select_as(WUser.c().email, "email_addr")
    .query_as()?
```
[VERIFIED: `$PROBE` `sql exec probe select helpers sqlite`]

### 6) Transactions: `sql.tx_write` + `InTx` provide, rollback, direct `Tx.*`
```blood
let committed = sql.tx_write(|mut tx: sql.Tx| -> i64 {
    provide { sql.InTx(tx.id()) } {
        let _ = linq.sql.insert<WUser>()
            .set(WUser.c().id, 2i64)
            .set(WUser.c().email, "bob@example.com")
            .set(WUser.c().bio, Option<str>.None)
            .set(WUser.c().age, 20i64)
            .exec()?
        linq.sql.from<WUser>().where(linq.sql.gt(WUser.c().age, 0i64)).count().scalar()?
    }
})?

let failed: Result<i64, sql.Error> = try sql.tx_write(|mut tx: sql.Tx| -> i64 {
    provide { sql.InTx(tx.id()) } {
        let _ = linq.sql.insert<WUser>() /* ... */.exec()?
        fail sql.Error.Constraint
    }
})   // rollback; inserted row is gone

// direct Tx methods with builder to_query_for(dialect)
let inserted = sql.tx(|mut tx: sql.Tx| -> i64 {
    let d: sql.Dialect = sql.Db.dialect()
    let q = linq.sql.insert<WUser>() /* ... */.to_query_for(d)
    tx.exec(q)?
})?
let read_back = sql.tx_with(sql.TxMode.Deferred, |mut tx: sql.Tx| -> Option<WUser> {
    let d: sql.Dialect = sql.Db.dialect()
    tx.query_opt<WUser>(linq.sql.from<WUser>().where(linq.sql.eq(WUser.c().id, 4i64)).to_query_for(d))?
})?
```
[VERIFIED: `$PROBE` `sql exec probe transactions sqlite`]

### 7) `sql.Recorder(.Postgres)` + `RecorderCtrl` (golden params/calls without a server)
```blood
provide { sql.Recorder(.Postgres) } {
    sql.RecorderCtrl.push_rows(sql.Rows {
        columns: ["id", "email", "bio", "age"],
        items: [sql.Record { vals: [sql.int(1), sql.text("a"), sql.Val.Null, sql.int(7)] }]
    })
    let got: WUser = linq.sql.insert<WUser>()
        .set(WUser.c().id, 1i64)
        .set(WUser.c().email, "a")
        .set(WUser.c().bio, Option<str>.None)
        .set(WUser.c().age, 7i64)
        .returning_one()?
    std.test.assert_eq("returning age", got.age, 7i64)
    let calls: Vec<sql.RecordedCall> = sql.RecorderCtrl.calls()
    // calls.len() == 3: Dialect, Dialect, Returning { sql, params }
    match calls[2] {
        sql.RecordedCall.Returning { sql: s, params: p } => {
            let (want_s, want_p) = linq.sql.insert<WUser>() /* same sets */ .build(.Postgres)?
            std.test.assert_eq("rec sql", s, want_s)
            std.test.assert_eq("rec params", p, want_p)
        },
        _ => assert false
    }
}
```
[VERIFIED: `$PROBE` `sql recorder probe returning rows`]

### 8) All four forms from one package + consumer manifest (verified)
```blood
// namespace consumer_all (test in the linq package) — Form E / L / Q / S together
let evens: Vec<u64> = linq.from_vec(std.slice.to_vec([1u64, 2u64, 3u64, 4u64]))
    .where({ x => x % 2u64 == 0u64 })
    .select({ move x => x * 10u64 })
    .to_vec()
let lazy_out: Vec<u64> = linq.iter.from(0u64..10u64).where({ x => x % 2u64 == 0u64 }).take(3u64).to_vec()
let qout: Vec<u64> = linq.query.from_vec(std.slice.to_vec([1u64, 2u64, 3u64]))
    .where({ x => x > 1u64 })
    .select({ move x => x * 2u64 })
    .to_vec()
let (ins_sql, ins_params) = linq.sql.insert<CFUser>()
    .set(CFUser.c().id, 1i64)
    .set(CFUser.c().email, "cf@example.com")
    .set(CFUser.c().bio, Option<str>.None)
    .on_conflict(CFUser.c().email)
    .do_nothing()
    .returning_star()
    .build(.Sqlite)?

// Fresh consumer manifest (Git-tagged linq with caps omitted; verified check/lock)
Package {
    name: "consumer"
    version: "0.1.0"
    src: "src"
    toolchain: "0.0.24"
    caps: [.Clock]
    deps: [
        Dep { name: "linq", source: .Git { url: "…@v0.1.0" }, caps: [.Clock] }
    ]
    grants: [
        Grant { via: ["linq", "sql"], caps: [.Clock] }
    ]
}
```
[VERIFIED: `$PROBE/src/forms_consumer_probe_tests.blood`; `$CONSUMER/package.blood`; `$CONSUMER` `blood check` ok]

## Common Pitfalls

### Pitfall 1: Consumer `Dep { name: "linq", caps: [.Clock] }` ломается из-за caps ceiling в `package.blood`
**What goes wrong:** Текущий `package.blood:7` содержит `caps: [.Clock, .Fs, .Stdio, .Net, .Random]` (ради test deps/grants). Blood требует, чтобы `Dep.caps` потребителя покрывал declared `caps` зависимости; свежий Git-потребитель с `Dep { name: "linq", caps: [.Clock] }` падает: `cannot grant 'linq' capabilities .Fs, .Net, .Random, .Stdio: package 'consumer' own caps ceiling does not include …` / `dependency 'linq' requires capabilities … not granted`. Это прямо противоречит D-09 и README.
**Why:** `caps` — ceiling пакета и одновременно объём capabilities, который потребитель должен одобрить в `Dep`; test_deps/grants вынуждают ceiling включать Fs/Stdio/Net/Random. `AGENTS.md:106-107` разрешает omit `caps` (default) и требует документировать grant line; `test_caps` не спасает standalone package с суженным `caps` (grants на bsqlite Fs превышают own caps ceiling: probe error `bsqlite exceeds its package.blood edge: capability Fs exceeds package 'linq' own caps ceiling`).
**How to avoid:** Убрать `caps:` из `package.blood` (оставить `toolchain`, `deps`, `test_deps`, `grants`) — probe-verified: standalone 163/163 dev/release, lint 0, lock 9 deps; Git-потребитель с `Dep { name: "linq", caps: [.Clock] }` + `Grant { via: ["linq", "sql"], caps: [.Clock] }` проходит check/lock (2 deps). Альтернатива — workspace split (member `caps: [.Clock]` + root workspace grants), но ломает простой consumer install без `--path`. README: показывать **Dep + Grant** и adapter-манифест для исполнения. Workspace-member потребитель (dev) всё равно обязан покрыть `test_caps`/test deps linq (either grants root), не путать с published Git consumer (fetched test_deps/grants ignored). [VERIFIED: `$LINQGIT`, `$CONSUMER`, `$WS`; `AGENTS.md:106-107`]

### Pitfall 2: Blood не поддерживает partial type args у методов с generic receiver
**What goes wrong:** `q.query_as<WUser>()`, `.returning_all<WUser>()`, `.scalar<i64>()` дают `type_argument: this target takes 2 type arguments, but 1 was written` — receiver `T` уже занимает один type param.
**Why:** Blood требует либо все type args, либо вывод.
**How to avoid:** Вызывать без `<…>` с аннотацией binding/возврата (`let rows: Vec<WUser> = q.query_as()?`, `let r: Result<Vec<WUser>, sql.Error> = try q.query_as()`); документировать в `///`/docs. Не пытаться «исправить» сигнатурой с R первым — Blood всё равно считает receiver-параметр. [VERIFIED: `$PROBE` compile diagnostics + tests]

### Pitfall 3: `sql.*` shadowing в `namespace linq` — не добавлять free functions `exec/query_*`
**What goes wrong:** Если определить `linq.sql.query_as/query_one/query_opt/scalar/scalar_opt/exec/returning_*` как free functions, существующие тесты/код в `namespace linq` (`src/sql_sqlite_tests.blood` вызывает `sql.query_as`, `sql.scalar`) начнут резолвить их в `linq.sql.*` и сломаются (сигнатуры другие; Phase 5 Pitfall 1).
**How to avoid:** Только builder-методы (`SelectQ.query_as`, `InsertQ.exec`, …); новые free entries `insert`/`update`/`delete` безопасны (в pkg/sql таких имён нет). В тестах `namespace linq` для ясности писать `linq.sql.from<…>()`/`linq.sql.insert<…>()`; pkg/sql типы/функции (`sql.Update`, `sql.patch_one`, `sql.query_as`, `sql.scalar`, `sql.Recorder`, `sql.Tx`) продолжают резолвиться в pkg/sql. [VERIFIED: `$PROBE`; Phase 5 Pitfall 1; `src/sql_sqlite_tests.blood:81,142`]

### Pitfall 4: `UpdateQ.to_query()` re-encoding — ограничение raw fragments и preview-семантика
**What goes wrong:** `to_query()`/`to_query_for()` восстанавливают `sql.Query` из отрендеренного `sql.Update.build` разбиением `?`/`$n`; literal `?`/`$n` внутри `where(sql.frag("..."))` может быть принят за placeholder → params сдвинутся/errored Query; `to_query()` не применяет dialect gates (`set_default` на SQLite, `has_returning` на MySQL) — это preview, не исполнять `to_query().exec()` для UPDATE с gates.
**Why:** `sql.Update` не отдаёт `sql.Query` и не имеет accessors для private state; `@derive(sql.Patch)` требует реальный `sql.Update`.
**How to avoid:** Документировать: `to_query()` — preview/composition; для исполнения использовать `UpdateQ.build/exec/returning_*` (делегируют `sql.Update`, exact gates/cache) или `to_query_for` + `build`; raw fragments only fixed tokens (typed predicates bind-ят значения). Если planner/ревью сочтёт re-encoding неприемлемым — альтернатива: ограничить UPDATE `build(dialect)`/`exec`/`returning_*` без `to_query()` либо гибридный own-state builder (см. Open Question #3). [VERIFIED: `$PROBE`; `$SQLSRC/update.blood`]

### Pitfall 5: `sql.Update` — imperative `mut` API, partial move и `move Val`
**What goes wrong:** `sql.Update.set(mut u, …)` не chainable (возвращает `()`/fail); `Val` параметр move; `let mut` — old syntax; `match move out.u` с последующим `out` → `use_after_move`; `Update.new` fail-ит eagerly (нужен `Option<Update>` для deferred модели).
**How to avoid:** `UpdateQ` destructure-ит `let UpdateQ { u, err } = move q`, мутирует локальный `let u: sql.Update = move value`, заворачивает обратно; `to_val` read; `sql.Update.set(..., move val)`; `Option<sql.Update>.None` + `err` для ошибки конструктора. [VERIFIED: `$PROBE` compile iterations; `$SQLSRC/update.blood`]

### Pitfall 6: `set_if_some` для nullable колонок требует `Option<Option<U>>`
**What goes wrong:** `UpdateQ.set_if_some(WUser.c().bio, Option<str>.None)` не компилируется (`expected std.Option<std.Option<str>>, found std.Option<str>`) — `U = Option<str>`, аргумент `Option<U>`.
**How to avoid:** Для nullable: `.set_null(col)` или `.set(col, Option<str>.None)` для явного NULL; `.set_if_some(col, Option<Option<str>>.None/Some(Option.Some(v)))` для условного обновления; документировать (совпадает с `sql.Update.set_if_some<T: ToVal>` pkg/sql). [VERIFIED: `$PROBE` compile diagnostic + `sql write probe update golden`]

### Pitfall 7: `where`/`where_query` naming и пустые predicates
**What goes wrong:** В `pkg/sql` `Update.where_query` отвергает пустой/ASCII-whitespace-only predicate (`Usage`), а `SelectQ.where` игнорирует пустой ok-pred — смешение семантик опасно для write (потеря фильтра → full-table update/delete). В D-02/D-03 упомянут `where_query`, в D-03 — `where`; дублировать имена нельзя (PKG-03).
**How to avoid:** В probe: canonical `.where(pred: sql.Query)` (typed predicates; docs mapping `Update.where_query`), `.where_eq(col, value)` (через `linq.sql.eq`, Option None → IS NULL), `.where_if(cond, pred)` (false drops ok / preserves errored); `UpdateQ.where` делегирует `Update.where_query` (empty/blank → deferred Usage), `DeleteQ.where` явно отвергает empty/blank (`Usage`); никаких `where_query` aliases. Если planner решит сохранить имя `where_query` — выбрать одно каноническое имя (см. Open Question #2). [VERIFIED: `$PROBE/src/sql_write_probe.blood`; `$PROBE` tests; `$SQLSRC/update.blood:306-331`]

### Pitfall 8: Unbounded guard легко обойти/потерять
**What goes wrong:** UPDATE/DELETE без WHERE по умолчанию должен fail; `allow_unbounded()` — единственный explicit opt-in; `DeleteQ.to_query()` тоже должен нести errored Query; `where_if(false, ok)`/пустые predicates не должны silently делать unbounded без opt-in.
**How to avoid:** `UpdateQ` делегирует `sql.Update` (guard в `Update.build`, включая `exec/returning_*`); `DeleteQ.render_delete` записывает `Usage`, если `wheres` пуст и `!unbounded`; тесты: no-WHERE `build`/`exec`/`to_query` Err, `allow_unbounded` ok, `where_if(false)` no other where Err, `where(frag(""))`/blank Err. [VERIFIED: `$PROBE` update/delete golden, `sql misc probe to_query guards`]

### Pitfall 9: Capability gates — SQLite `has_set_default=false`, MySQL `has_returning=false`/`has_on_conflict=false`
**What goes wrong:** Ожидание `SET "col" = DEFAULT` на SQLite или `RETURNING`/upsert на MySQL рендерится/падает неожиданно; silent fallback недопустим.
**How to avoid:** `UpdateQ` делегирует `Update.build` gate `has_set_default` (SQLite `Usage`, PG `DEFAULT`); `InsertQ.to_query_for`/`insert_query_for` и `DeleteQ.to_query_for` проверяют `has_on_conflict`/`has_returning`; `build/to_sql` fail `Usage`; `to_query()` — preview без gates; documented explicit SQLite dialect check только для set-op ALL Phase 5 (не расширять). [VERIFIED: `$SQLSRC/update.blood:381-387`; `$PROBE` tests]

### Pitfall 10: Bind-limit: SQLite 32,766 / PostgreSQL 32,767; у `sql.Update.build` проверки нет
**What goes wrong:** Опора на `sql.Update.build` пропустит > limit (адаптеры потом reject на exec); `InsertQ` multi-row легко превышает лимит (rows × cols); fake chunking не уменьшает statement params; PG 65,535 — неверно.
**How to avoid:** `InsertQ`/`DeleteQ`/`UpdateQ.build` + `to_query_for` проверяют `params.len() > dialect.caps().max_bind_params` → `Usage` (probe: SQLite 32,766 ok / 32,767 fail; PG 32,767 ok); `UpdateQ.exec/returning_*` делегируют `Update.*` (адаптеры reject > limit; `UpdateQ.build` даёт ранний отказ); документировать большие batch как несколько statements/`sql.insert_many_chunked` (pkg/sql Db-coupled, implicit Immediate tx для multi-chunk — не наша implicit tx). [VERIFIED: `$PROBE` `sql write probe bind limit and prepare`; `$SQLSRC/error.blood:29-76`; `$SQLSRC/bulk.blood:442-540`]

### Pitfall 11: Transactions — без `InTx`/`Tx.*` helper идёт мимо транзакции; вложенный tx на SQLite = Busy
**What goes wrong:** Вызов `InsertQ.exec()`/`SelectQ.query_as()` внутри `sql.tx_write(|mut tx| …)` без `provide { sql.InTx(tx.id()) }` использует `TxScope.Auto` (вне tx; SQLite writer held → Busy); `sql.exec_script` под `InTx` → `Usage`; `sql.tx`/`tx_write`/`savepoint`/`sql.each`/`load_many` внутри stacked stateful `InTx` напрямую (не из `needs { sql.Db }` helper) → `@inline` block expansion reject; `tx_retry*` требует body → `Result<T, Error>` (оборачивать `try`), retry commit `Timeout` повторяет body (идемпотентность); `linear Tx` нельзя drop.
**How to avoid:** Паттерн A: `provide { sql.InTx(tx.id()) } { helper()? }`; Паттерн B: `tx.exec(q.to_query_for(Db.dialect()))`, `tx.query_opt<…>(q.to_query_for(d))`; никакой implicit tx в linq; `sql.savepoint`/`tx_retry*`/`sql.Tx.patch_*` — pkg/sql API; тесты commit + rollback + `InTx` + direct `Tx`. [VERIFIED: `$PROBE` tx tests; `$SQLSRC/tx.blood:68-94,778-823`; `$SQLSRC/retry.blood:18-158`]

### Pitfall 12: Recorder call sequences / defaults / `RecorderCtrl` очереди
**What goes wrong:** Ожидание `[Exec]` вместо `[Dialect, Dialect, Exec]` у Query-based builders или `[Dialect, Returning]` у Update/patch_one; забытый `push_rows`/`push_exec` даёт пустые `Rows`/`0`; `Recorder` не записывает `stmt_id`/`run_batch` grouping; `RecorderCtrl` state сбрасывается между `provide` scopes.
**How to avoid:** Использовать таблицу call sequences выше; `RecorderCtrl.push_rows(Rows { columns, items: [sql.Record { vals }] })`/`push_exec(n)`/`push_*_err`; `reset()` между сценариями; `sql.Recorder(.Postgres)`/`.Sqlite` — dialect задаётся при создании layer. [VERIFIED: `$SQLSRC/recorder.blood:102-182`; `$PROBE` recorder tests]

### Pitfall 13: Row decode — duplicate/missing columns, PG `NUMERIC`, returning default cols
**What goes wrong:** `SELECT *` join/duplicate projections → `Decode` (duplicate column name); missing column → `Decode`; extra columns ignored; `Option<T>` = SQL NULL, not missing column; `f64` только Real; negative→u64 Decode; `u64 > i64::MAX` encode Usage; PG `SUM/AVG` over integer → `NUMERIC` → `Val.Text` → `Decode` в `i64`/`f64`; `RETURNING *` + subset `Row` ok, но `returning_<R>` без star возвращает **только** `R.columns()`, а не все колонки.
**How to avoid:** явные projections/aliases (`select_as`, `@sql.Row(column: "...")`); use `scalar`/`Option`/cast helpers для aggregates; `@derive(sql.Row)` fixtures без `Copy` если есть `str`; тесты decode-матрицы (probe); документировать. [VERIFIED: `$PROBE` row/decode tests; `$SQLSRC/row.blood:39-171`; `$PGSRC/README.md:77`]

### Pitfall 14: Patch/FieldPatch — nullary variants, not_null defaults, `@derive(sql.Patch)` vs `patch_one`
**What goes wrong:** `sql.FieldPatch.Clear`/`Default`/`Unchanged` в изоляции без type annotation → open type variable; `.Clear` на non-`Option` поле `@derive(sql.Patch)` дефолтно `not_null: true` → `Error.Constraint` (не `SET NULL`); `.Default` на SQLite → build `Usage`; `sql.patch_one` работает только по PK (single-row) и делает `SELECT` при all-Unchanged; `T.patch_one` НЕ эмитится derive (использовать `sql.patch_one`/`Tx.patch_one`); `sql.FieldPatch` нельзя вкладывать в `@derive(sql.Patch)`.
**How to avoid:** typed locals для nullary variants; `@sql.Patch(not_null: false)` для nullable updates; помнить порядок полей=порядок SET; для multi-row/custom WHERE — `UpdateQ.apply_patch`/`set_patch`; тесты parity с `patch_one` (probe). [VERIFIED: `$PROBE`; `$SQLSRC/patch.blood`; `$SQLSRC/derive/patch.blood`]

### Pitfall 15: `sql.sqlite.Memory` — provide Clock, DDL, DEFAULT VALUES constraints, feature support
**What goes wrong:** Забыт `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }`; `DEFAULT VALUES` на таблице с NOT NULL колонкой без default падает constraint (probe `PItem` case); `MemoryWith` options/migrations; `exec_script` вне tx; `Memory` не требует Fs, `Open` требует Fs+Clock.
**How to avoid:** Всегда `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }`; DDL через `T.create_table_sql(.Sqlite)`/`sql.migrate`/`MemoryWith(migrations:)`; для DEFAULT VALUES тестировать таблицу с `default_expr`/nullable колонками; `sql.sqlite.Memory` не шарит writer с `TxScope.Auto` внутри tx — использовать `InTx`/`Tx.*`. [VERIFIED: `$PROBE`; `$SQLITESRC/README.md:7-11,38-56`]

### Pitfall 16: `sql.pg` — test-only, unaudited TLS, NUMERIC, PgBouncer, live server отсутствует
**What goes wrong:** Попытка импортировать `sql.pg` в runtime `src/` или сделать live PG обязательным; ожидание `f64`/`i64` decode для PG `SUM/AVG`; PgBouncer + named statements; `sql.pg` caps/grants; `$PGSRC` README warning.
**How to avoid:** `sql.pg` только test-dep (compile smoke + golden/Recorder); runtime `sql` only; PG NUMERIC→Text caveat docs/cast; PgBouncer `stmt_cache: sql.StmtCache.Off`; live PG optional/CI, `psql`/`postgres` в env отсутствуют; TLS warning в README/docs. [VERIFIED: package.lock:43-54; `$PGSRC/README.md:3-10,58-77`; env check]

### Pitfall 17: Multi-error rows: `try` wraps ровно одно failure
**What goes wrong:** Closure в `sql.tx_write` с domain error (`linq.Error`) даёт `fails { sql.Error, linq.Error }`; `try func()` → `type_mismatch: try wraps exactly one failure into a Result<T, E> and this call names 2`. Helpers с `fails { sql.Error }` не должны вводить дополнительные error-типы.
**How to avoid:** Держать все Phase 6 helpers `fails { sql.Error }`; в tx closures использовать только `sql.Error` (unify с E); domain errors обрабатывать внутри/catch; документировать. [VERIFIED: `$PROBE` temporary compile probe diagnostic]

### Pitfall 18: 0.0.24 lint/compiler traps
**What goes wrong:** `shadowed_param` (binding `value` в match arm), `unmarked_copy` на copy-only fixtures, `invalid_copy` при `@derive(Copy)` на struct со `str`, `unused_needs` (`std.test.Asserts` в helper без asserts), `needless_clone` (watch), `let mut` (old_syntax), `move` convention (`sql.Update.set(..., move val)`), `pub` items без `///`.
**How to avoid:** Probe-verified fixes: `value: ok_val` bindings; copy-only structs `@derive(Copy)`; str-structs без Copy; убрать unused needs; `let`; `move` там где callee keeps; doc comments на каждый pub; запускать `blood lint` в loop. Probe: 0 lint findings. [VERIFIED: `$PROBE` lint output]

### Pitfall 19: INSERT/DELETE/upsert edge semantics (probe decisions)
**What goes wrong:** duplicate column в `set`/`set_many`/`on_conflict`/`do_update` → SQL invalid; смешение `set` (1 row) и `set_many` (N≠1) → mismatch; пустой `set_many([])` → `Usage`; `default_values()` + columns → `Usage`; `on_conflict` без target + `do_nothing/do_update` → `Usage`; `do_nothing` + `do_update` mix → `Usage`; `do_update` без assignment → `Usage`; `INSERT` без columns/default_values → `Usage`; exact duplicate check case-sensitive для insert (pkg/sql Update — ASCII-case-insens на SQLite/MySQL/DuckDB, унаследовано).
**How to avoid:** Валидировать/тестировать все перечисленные кейсы (probe `sql write probe insert errors`, `upsert golden`); документировать multi-row column-major API и upsert target syntax (`ON CONFLICT ("col", …)`; partial index/filter/`excluded` refs не поддержаны — deferred). [VERIFIED: `$PROBE`]

### Pitfall 20: `with_prepare`/static-shape различия Insert/Delete vs Update
**What goes wrong:** Ожидание `with_prepare` на `UpdateQ` (его нет — pkg/sql `Update` не имеет override) или auto-cache для `returning_*` на Insert/Delete (колонки через `push_ident` → dynamic-shape → `stmt_id=0` под `Auto`; `with_prepare(Always)` включает кэш); `to_query()` не несёт `PrepareMode` для UpdateQ.
**How to avoid:** `InsertQ`/`DeleteQ` имеют `with_prepare(mode)` и пробрасывают его через render/Query (probe prepare mode tests); `UpdateQ` наследует auto-cache `sql.Update` (static-shape; dynamic where_query → uncached) и не имеет `with_prepare` (документировать); `returning_*` Insert/Delete default cols dynamic-shape — документировать; `PrepareMode.Never/Always` доступен на `SelectQ`/`InsertQ`/`DeleteQ`. [VERIFIED: `$PROBE`; `$SQLSRC/update.blood`, `$SQLSRC/query.blood:668-674`]

## State of the Art

| Old / stale statement | Current 0.0.24 truth | Impact |
|---|---|---|
| `AGENTS.md:30,64,204,245`: `sql.pg` «never a dependency / test dependency; consumer-supplied only» | `package.blood:14,18-20` has `sql.pg` in `test_deps` with caps `[.Clock,.Fs,.Net,.Random]` + grants; lock `sql.pg` `test_only: true` (package.lock:43-54); runtime dep remains `sql` only | Docs Phase 6 must say **test-only** (golden + optional live PG), not consumer-only; probe proves compile smoke + golden/Recorder; `sql.pg`/`pg`/`tls` never runtime. [VERIFIED: package.blood:1-22; package.lock:33-66] |
| `README.md:37-39`, D-09 claim consumer only `Dep { name: "linq", caps: [.Clock] }` | With current `caps: [.Clock,.Fs,.Stdio,.Net,.Random]` (`package.blood:7`) consumer needs all 5 caps; with `caps` omitted, consumer needs `Dep { name: "linq", caps: [.Clock] }` **and** `Grant { via: ["linq", "sql"], caps: [.Clock] }` (probe-verified Git consumer) | Manifest change + README grant/adapter lines; otherwise PKG-05 consumer test in fresh project fails. [VERIFIED: `$CONSUMER`, `$LINQGIT`] |
| `AGENTS.md:44`: `test_caps: [.Clock, .Fs, .Stdio]` optional tighter test ceiling | Workspace member with `caps: [.Clock]` + `test_caps: [...]` + root grants passes; standalone package with `caps: [.Clock]` + grants fails own caps ceiling (`bsqlite` Fs) — для standalone нужно omit `caps` (или workspace split) | Clarify manifest guidance in docs; don't assume test_caps fixes standalone grants. [VERIFIED: `$WS`, `$LINQGIT` failure/success] |
| `docs/sql-builder.md:25-27,403-408,556-571`; `docs/contract.md:937-944`; `docs/operators.md:678`: «writes/execution/transactions belong to Phase 6», «no execution helpers», «bind chunking Phase 6» | Phase 6 adds `InsertQ/UpdateQ/DeleteQ`, upsert, `SelectQ.query_as/…`, write `exec/returning_*`, `sql.InTx`/`sql.Tx` interop; bind-limit remains build-time Usage, large batches need multiple statements/`insert_many_chunked` (no fake chunking) | Update docs: remove Phase-6 placeholders, add write/execution/tx sections, consumer Dep+Grant, Row/Patch/Tx/migrate boundaries, limitations. [VERIFIED: `docs/sql-builder.md:25-27,403-408,556-571`; `docs/contract.md:937-944`; `docs/operators.md:678`] |
| `PITFALLS`/old notes: PG `max_bind_params` 65,535 (corrected in 05-RESEARCH to 32,767) | Confirmed 0.0.24 `Dialect.Postgres.caps().max_bind_params = 32_767`; SQLite 32,766; MySQL/DuckDB 65,535 | All write gates/tests use 32,766/32,767; probe `sql write probe bind limit and prepare`. [VERIFIED: `$SQLSRC/error.blood:29-76`] |
| `AGENTS.md:141` lists `sql.Update` among available APIs; old bug reports call it chainable? PITFALLS 87 notes `mut u` non-chainable | `sql.Update` действительно imperative (`mut u` → `()`/fail); private fields, no `to_query`, no bind-limit gate, no `with_prepare`; `UpdateQ` wrapper provides move-chain/deferred/to_query/bind-limit | Planner must not call `Update.set` in an expression chain; wrapper pattern probe-verified. [VERIFIED: `$SQLSRC/update.blood:31-41,44-156`] |
| `sql.Query.exec` на `UPDATE ... RETURNING *` — ожидание ошибки или неопределённости | Probe SQLite Memory: `Update.exec()` с `.returning_star()` вернул `Ok(1)` (changes), строки не декодируются; для строк использовать `returning_*<R>` | Document: `exec` executes statement (BatchKind.Exec) and returns count; `returning_*` use BatchKind.Returning and decode; prefer matching API. [VERIFIED: `$PROBE` `sql misc probe returning star with exec and subset`] |
| `sql.insert_many`/`insert_many_chunked` как замена INSERT builder | Они Db-coupled (`needs Db`), `[str]` cols + encode closure, без RETURNING/upsert/default_values; multi-chunk открывает implicit `TxMode.Immediate` | LINQ `InsertQ` строит SQL через QueryBuilder и даёт returning/upsert/defaults; `sql.insert_many*` остаётся pkg/sql interop для больших batch (документировать implicit tx). [VERIFIED: `$SQLSRC/bulk.blood:427-540`] |
| `sql.pg` NUMERIC decode as Real/Int | pkg/sql.pg maps numeric → `Val.Text`; PG `SUM(BIGINT)`/`AVG(INTEGER)` → `NUMERIC` → decode caveat | Document/avoid decode into f64/i64 for PG aggregates; casts/`Option`/scalar caveat. [VERIFIED: `$PGSRC/README.md:77`; `docs/sql-builder.md:236-250`] |

## Assumptions Log

| # | Claim | Section | Risk if Wrong |
|---|-------|---------|---------------|
| A1 | Canonical WHERE method — `.where(pred)` (+ `.where_eq`/`.where_if`), без `where_query` alias; docs map `sql.Update.where_query` → `.where` | API Design / Pitfall 7 | D-02/D-03 упоминают `where_query`; если planner/тесты ждут literal `.where_query`, нужно переименовать canonical или (вопреки PKG-03) добавить alias; изменится публичный API и docs. |
| A2 | `UpdateQ<T>` оборачивает `sql.Update`; `to_query()`/`to_query_for()` используют re-encoding rendered SQL with documented raw-`?`/`$n` limitation; `build/exec/returning_*` делегируют `sql.Update` | API Design / Pitfall 4 | Если ревью отвергнет re-encoding, придётся либо убрать `to_query()` у UpdateQ (отклонение от D-02), либо строить гибридный own-state builder (сложнее, дублирует guards). |
| A3 | INSERT API — колоночный `set`/`set_many` + `default_values()`; multi-row column-major; duplicate columns exact name; пустой `set_many`/`default_values` mix → deferred Usage; upsert `on_conflict(col)` chain + `do_nothing()`/`do_update(col,value)` repeated (no `excluded`, no conflict filter/partial index) | API Design / Pitfall 19 | Blood не даёт row-reflection/overloads; если planner хочет `insert(row: T)`/tuples или `do_update` другим именем/сигнатурой — изменится API/golden; probe-вариант компилируется и покрыт тестами. |
| A4 | `returning_*<R: sql.Row>` default `RETURNING <R.columns()>` (как `sql.Update.returning_*`), `returning_star()` имеет приоритет; `with_prepare` есть у InsertQ/DeleteQ, у UpdateQ отсутствует (pkg/sql) | API Design / Pitfall 20 | Если planner требует explicit `returning_star()` до `returning_*` или `with_prepare` на UpdateQ (обходной путь через Query rehole/override), изменятся сигнатуры/поведение/golden. |
| A5 | SELECT execution helpers — extension-методы `SelectQ.query_as/query_one/query_opt/scalar/scalar_opt`; write builders имеют `exec`/`returning_*`; free functions не добавляются (shadowing); вызовы через аннотацию binding | API Design / Pitfall 2,3 | Если planner сделает free functions с другими именами или обернёт trait-ами, изменится API и, возможно, сломаются существующие тесты `namespace linq`; если потребует `SelectQ.exec`, нужно добавить (тривиально). |
| A6 | Tx interop: helpers — обычные `needs { sql.Db }`; внутри tx — `provide { sql.InTx(tx.id()) } { … }` или `sql.Tx.*(tx, to_query_for(d))`; отдельные `_in` методы не добавляются; retry/savepoint/patch-PK остаются pkg/sql | API Design / Pitfall 11 | Если planner хочет `InsertQ.exec_in(tx)`/`SelectQ.query_as_in(tx)`, это дополнительный surface; текущий паттерн probe-verified и соответствует pkg/sql docs. |
| A7 | `package.blood`: удалить `caps` ceiling (оставить deps/test_deps/grants/toolchain), чтобы consumer `Dep { name: "linq", caps: [.Clock] }` + `Grant { via: ["linq", "sql"], caps: [.Clock] }` работал; `package.lock` не меняется | Project Constraints / Pitfall 1 | Если planner/пользователь откажется менять `package.blood`, README должен перечислить все 5 caps и D-09 literal `Dep caps Clock` не выполнится; альтернатива — workspace split (меняет install `--path`). Требует решения пользователя/планировщика. |
| A8 | `sql.Error` — единственный failure row у всех Phase 6 helpers; `sql.tx_write` closures с `?` дают E=sql.Error; domain errors в tx body создают multi-error row и не оборачиваются `try` | Pitfall 17 | Если planner захочет helper'ы с generic `fails E` или domain errors, `try`-вызовы усложнятся; текущее ограничение compiler-verified. |
| A9 | `UpdateQ.set_if_some` сохраняет pkg/sql форму `Option<U>` (nullable → `Option<Option<U>>`); нет отдельного `set_if_some_null` helper | API Design / Pitfall 6 | UX для nullable колонок менее удобен; planner может добавить convenience (напр. `set_if_some` для `Col<Option<U>>` через concrete impl — но без overloads нужен другое имя/форма); probe фиксирует поведение. |
| A10 | `UpdateQ.to_query()` structural guards применяет, dialect gates/bind-limit — нет (preview); `UpdateQ.build` добавляет bind-limit gate; `UpdateQ.exec/returning_*` полагаются на adapters reject > limit | API Design / Pitfall 4,10 | Если planner хочет bind-limit и в `exec/returning_*` до `Db` (через pre-build), появятся дополнительные `Dialect` recorded calls/двойной build; probe не проверял >limit exec; документировать или добавить pre-check. |
| A11 | `InsertQ`/`DeleteQ` `returning_*` default cols используют `QueryBuilder.push_ident` → dynamic-shape (auto-cache skip); `with_prepare(Always)` включает кэш; `InsertQ`/`DeleteQ` static-shape без returning cols | Pitfall 20 | Performance/caching поведение: если planner хочет static-shape returning cols, нужен public static-ident API (его нет; `sql.internal.table_cols` — internal, избегать) или принять dynamic; документировать. |
| A12 | `DeleteQ.where` отвергает empty/blank pred (`Usage`), а `UpdateQ.where` делегирует `sql.Update.where_query` (пустой/ASCII-whitespace → `Usage`); `where_if(false, ok)` drops, errored preserved; `SelectQ.where` остаётся ignore-empty | Pitfall 7 | Небольшое расхождение с `SelectQ.where` (Phase 5) — сознательно безопаснее для write; planner может привести к единой семантике/документации. |
| A13 | `sql.pg` live-тесты не добавляются в suite (сервера нет); только compile smoke + golden + Recorder; optional live procedure/CI документируется | D-06 / SQL-12 | Если CI позже получит PG-сервер, нужен отдельный live test file с `sql.pg.Open`/grants/env gating (вне текущего suite). |
| A14 | `InsertQ` multi-row не делает chunking/implicit tx: один statement, > bind limit → `Usage`; большие batch — несколько вызовов/`sql.insert_many_chunked` (pkg/sql, implicit tx) | D-01 / Pitfall 10 | Если planner хочет automatic chunked `InsertQ.exec` (как `sql.insert_many`), нужно решить implicit-tx vs D-05 «no implicit transaction magic» и добавить API/тесты; probe не реализовывал chunking. |
| A15 | Manifest `caps` omission — предпочтительный single-package fix; `test_caps` в `package.blood` в probe не использовался (omit caps делает всё доступным тестам); `blood-lint.json` не меняется | Pitfall 1 / Project Constraints | Если compiler требует явный caps ceiling в будущем/ревью, придётся перейти на workspace split или full caps; probe-verified оба варианта (omit caps / workspace caps Clock). |
| A16 | `UpdateQ` не поддерживает `returning(cols: [str])` (только `returning_star` + `returning_*<R>` auto cols); `InsertQ`/`DeleteQ` аналогично | API Design | Если planner хочет explicit returning column list (typed/str), нужно добавить (Update.returning существует; Insert/Delete — push_ident cols с validate) и golden/tests. |

## Open Questions

1. **Manifest `caps` vs D-09 consumer `Dep { name: "linq", caps: [.Clock] }`.** Что знаем: текущий `package.blood:7` с 5 caps ломает consumer Dep Clock (probe error); omit `caps` + `Dep Clock` + `Grant via linq,sql Clock` проходит Git-consumer check/lock (2 deps) и baseline 163/163/lint/lock зелёные; workspace split тоже работает, но усложняет install (`--path`). Что неясно: допустимо ли planner/пользователю убрать `caps` из `package.blood` (AGENTS.md:106 разрешает omit; но исходный STACK/Phase 1 решение фиксировало ceiling). *Recommendation:* убрать `caps` (оставить `test_caps` не обязательно), обновить README: `Dep { name: "linq", caps: [.Clock] }` + `Grant { via: ["linq", "sql"], caps: [.Clock] }` + adapter manifest lines для исполнения; если изменение manifest запрещено — README обязан перечислить 5 caps и D-09 literal не выполняется. Требует решения до плана.
2. **`where` vs `where_query` naming (D-02/D-03).** Что знаем: `linq.sql` typed predicates возвращают `sql.Query`; `UpdateQ.where` делегирует `Update.where_query`; `DeleteQ.where` own; `SelectQ.where` уже canonical; `.where_eq` отдельный convenience; PKG-03 запрещает дубли. Что неясно: ждёт ли planner literal method `where_query` (из формулировки D-02/D-03) или примет `.where` как canonical с docs mapping. *Recommendation:* canonical `.where(pred)` + `.where_eq(col, value)` + `.where_if`; в docs: «`where` — typed predicate/`sql.Query` (`pkg/sql` `Update.where_query` analogue)»; не добавлять alias; если reviewer требует literal `where_query`, переименовать canonical в `where_query` (и обновить `SelectQ`? нет — оставить `SelectQ.where` или обсудить).
3. **`UpdateQ.to_query()` re-encoding acceptance.** Что знаем: re-encoding probe-verified для всех golden/Recorder/patch/set_default кейсов; ограничение — literal `?`/`$n` в raw `sql.frag` внутри `where_query`; `to_query` preview bypasses gates. Что неясно: примет ли code review этот bridge или предпочтёт ограничить UpdateQ `build(dialect)`/`exec`/`returning_*` (отклонив `to_query()` часть D-02) / гибридный own-state builder. *Recommendation:* оставить делегирование + re-encoding с явным docs caveat (raw fragments only fixed tokens); альтернатива — гибрид: own Query state для обычных операций + `sql.Update` только при `apply_patch` (дороже, две SSOT).
4. **`where_eq`/`where_if` поверх `Operand<T>` vs `sql.Update.where_eq`.** Что знаем: `linq.sql.eq(col, value)` даёт Option-aware `IS NULL` и strict typing; `sql.Update.where_eq(col, [Val])` даёт `= NULL` trap; probe `where_eq` делегирует `linq.sql.eq`. *Recommendation:* оставить `where_eq<T,U,C: ColumnRef<U>, X: Operand<U>>` (typed, Option-safe); `where` принимает любой `sql.Query` (включая `sql.Update.where_query`-совместимый); документировать, что raw `sql.Update.where_eq` с `Val.Null` не используется.
5. **Upsert API форма (`on_conflict` chain / `do_update` repeated / `excluded`).** Что знаем: probe-форма компилируется и покрывает D-04 (typed target cols, do_nothing/do_update assignments, required target, has_on_conflict, returning); `excluded.col`/partial index/filter/`DO UPDATE … WHERE` не реализованы. Что неясно: нужен ли `do_update_excluded(col)` или `on_conflict` с `[Col]` списком (невозможно heterogeneous без trait). *Recommendation:* принять probe-форму; задокументировать отсутствие `excluded`/`WHERE`/target filter как limitation v1 (SQLX-01).
6. **Multi-row INSERT chunking / executor.** Что знаем: InsertQ.exec — один statement; build fail > max_bind_params; `sql.insert_many`/`insert_many_chunked` имеют chunking, но Db-coupled/без returning/upsert и открывают implicit Immediate tx на multi-chunk. Что неясно: требуется ли Phase 6 automatic chunked `InsertQ.exec` (D-01 «reuse pkg/sql insert helpers where applicable», D-05 «no implicit transaction magic»). *Recommendation:* v1 — один statement + явный build gate; большие batch — несколько вызовов/`sql.insert_many_chunked`; документировать; при желании добавить `InsertQ.exec_chunked(max_binds)` ( explicit tx/returning не поддержан) — вне D-01.
7. **`returning(cols)` explicit column list / `returning_star` semantics.** Что знаем: probe `returning_star` + `returning_*<R>` auto cols покрывает D-01..D-03; `sql.Update.returning(cols)` существует. Что неясно: нужен ли `returning_cols([str])`/`returning(cols)` на linq builders для explicit non-Row column list. *Recommendation:* v1 — `returning_star()` + generic `returning_*<R: Row>`; при необходимости добавить `returning_cols(cols: [str])` (validate via `push_ident`/`Update.returning`) — небольшой surface; спросить planner.
8. **`sql.migrate` и `MemoryWith` boundary docs.** Что знаем: probe `sql.migrate` + `MemoryWith(MemoryOptions { migrations })` работает; `WDefault.create_table_sql` DDL; linq не оборачивает migrations. *Recommendation:* только docs/tests boundary; не добавлять `linq.sql.migrate` (D-01 no second migration world); пример в docs/sql-builder.md (DDL via `T.create_table_sql(.Sqlite)` в тестах, production — `sql.migrate`).
9. **Live PostgreSQL optional test strategy.** Что знаем: сервера нет; `sql.pg` test-only компилируется; golden/Recorder полные; PG NUMERIC/PgBouncer caveats. *Recommendation:* Phase 6 suite — golden + Recorder + compile smoke; live PG — manual/CI job документированный (не в `blood test` по умолчанию), не добавлять `.Env` cap в test_caps ради skip; CI workflow Phase 7 может добавить PG service с отдельным `live` tag (вне текущих gates).
10. **SelectQ.exec?** D-05 перечисляет `exec` среди execution helpers; probe реализует `exec` на write builders (`InsertQ`/`UpdateQ`/`DeleteQ`), а на `SelectQ` — только `query_as/query_one/query_opt/scalar/scalar_opt` (SELECT через `exec` вернул бы affected rows 0; сомнительная ценность). *Recommendation:* не добавлять `SelectQ.exec`; если planner хочет полноту D-05 — добавить тривиальный `pub fn SelectQ.exec<T>(q: SelectQ<T>) -> i64 needs { sql.Db } fails { sql.Error }` (`to_query_for(...).exec()`), но документировать, что для SELECT это бессмысленный счётчик; либо трактовать `exec` как write-terminal.
11. **`UpdateQ.exec/returning_*` bind-limit pre-check.** Что знаем: `UpdateQ.build/to_query_for` проверяют `max_bind_params`; `exec/returning_*` делегируют `sql.Update.*`, которые не проверяют, но SQLite/PG адаптеры reject > лимита `Usage`; pre-check потребовал бы `Db.dialect()` + `Update.build` + повторный `Dialect` в Recorder. *Recommendation:* оставить делегирование (адаптеры enforce); документировать; при строгом требовании «fail before Db» — pre-build в `UpdateQ.exec/returning_*` (изменит Recorder sequences).
12. **`set_default` preview/gates and MySQL/DuckDB.** D-06/D-08 v1 runtime только SQLite+PG; MySQL/DuckDB gates всё равно проверяются (`has_returning`/`has_on_conflict`/`has_set_default`), но runtime не тестируется. *Recommendation:* оставить caps-driven gates; docs: MySQL/DuckDB best-effort rendering only, untested (Phase 5); не расширять `to_query` на dialect-specific offset в write path.

## Environment Availability

| Dependency | Required By | Available | Version | Fallback |
|---|---|---|---|---|
| Blood toolchain (`blood`) | Компиляция/тесты/lint/pkg | ✓ | `blood 0.0.24 (store vintage #e480e909)` | — (pinned `toolchain: "0.0.24"`; package.blood:6) |
| Clang | Native codegen/tests | ✓ | `Ubuntu clang version 21.1.8 (6ubuntu1)` | — (≥16 требование удовлетворено) |
| `pkg/sql` 0.1.0 (runtime dep) | Write/exec/tx API | ✓ | 0.1.0, lock hash `blake3:66e20123…`, `refs/tags/v0.0.24` | — (единственная runtime dep) |
| `pkg/sql.sqlite` 0.1.0 (test dep, + `bsqlite`) | SQLite `Memory`/`MemoryWith` roundtrips | ✓ | 0.1.0 (test_only, grant via `sql.sqlite`+`bsqlite`) | — (уже в `test_deps`/grants) |
| `pkg/sql.pg` 0.1.0 (test dep, + `pg`,`pool`,`tls`,`tls.io`) | Test-only compile smoke / golden/Recorder | ✓ (compile) | 0.1.0 (lock `test_only: true`, grants `pg`/`tls`/`tls.io`) | live PG не нужен; golden + Recorder + compile smoke; crypto/TLS unaudited |
| `pkg/verify` 0.1.0 (test dep) | Optional property/differential tests | ✓ | 0.1.0 | не обязателен в Phase 6 |
| PostgreSQL server (`psql`/`postgres`/`pg_ctl`) | Live PG tests (optional D-06) | ✗ | — | golden `.Postgres` + `sql.Recorder(.Postgres)` + `sql.pg` compile smoke; live PG документируется как optional/CI |
| `sqlite3` CLI | Ручная проверка | ✗ | — | `sql.sqlite.Memory` in-process (tests) |
| Node/npm/pip/cargo/rustc | — | ✗/не нужны | — | не используются (Blood stack) |

**Missing dependencies with no fallback:** none (Blood/Clang/pkg deps доступны и проверены).
**Missing dependencies with fallback:** PostgreSQL server / `sqlite3` CLI — заменяются golden/Recorder + `sql.sqlite.Memory`; live PG — optional/CI, документированный skip.

## Validation Architecture

Nyquist validation включён: `.planning/config.json:23-57` содержит `"nyquist_validation": true`, `"tdd_mode": true`, `"security_enforcement": true`, `"security_asvs_level": 1`. [VERIFIED: .planning/config.json:23-57]

### Test Framework
| Property | Value |
|---|---|
| Framework | Встроенный `blood test` (Blood 0.0.24, test-runner тулчейна; внешних test-фреймворков нет) |
| Config file | Нет отдельного test-конфига; discovery: sibling `src/*_tests.blood` (+ inline `test`); `blood-lint.json` для lint; `package.blood` `test_deps`/grants |
| Quick run command | `blood check && blood test -k "sql write"` (или `-k "sql exec"` / `-k "sql recorder"`; exit 2 при zero matches — не использовать пустой фильтр в CI) |
| Full suite command | `blood test` (dev) и `blood test --release`; `blood lint`; `blood pkg lock --offline` |
| Baseline | 163 теста в repo (`blood test --list`); probe `$PROBE` — 195/195 dev+release (163 + 32 новых); `$LINQGIT` baseline — 163/163 dev+release. [VERIFIED: repo + `$PROBE` + `$LINQGIT`] |

### Phase Requirements → Test Map
Все новые тесты — sibling `src/sql*_tests.blood`; команды из repo root. `File Exists?` — ❌ Wave 0 (файлы ещё не созданы в repo на момент research; probe-версии существуют в `$PROBE`).

| Req ID | Behavior | Test Type | Automated Command | File Exists? |
|---|---|---|---|---|
| PKG-05 | Все 4 формы (`linq`, `linq.iter`, `linq.query`, `linq.sql`) из одного пакета; consumer namespace; fresh consumer manifest `Dep { name: "linq", caps: [.Clock] }` + `Grant { via: ["linq", "sql"], caps: [.Clock] }` | unit/consumer + package smoke | `blood test -k "sql forms consumer"`; `blood check` fresh consumer | ❌ `src/sql_forms_consumer_tests.blood` (или расширить `src/sql_consumer_tests.blood`); ❌ manifest fix/README |
| SQL-06 | INSERT single/multi-row/default columns/`default_values`, `returning*` gated, values bound, duplicate/mismatch/empty errors, golden both dialects, SQLite execution | unit/golden + integration (Memory) | `blood test -k "sql write insert"` / `-k "sql sqlite write"` | ❌ `src/sql_write_tests.blood`, `src/sql_sqlite_write_tests.blood` |
| SQL-07 | UPDATE set/null/default/if_some/patch (`FieldPatch`/`@derive(sql.Patch)`), unbounded guard, `returning*`, SQLite gate set_default, patch_one parity, golden both | unit/golden + Recorder + integration | `blood test -k "sql write update"` / `-k "sql write patch"` | ❌ `src/sql_write_tests.blood`, `src/sql_sqlite_write_tests.blood` |
| SQL-08 | DELETE WHERE guard/unbounded, typed predicates incl Option None, returning*, exec count, blank/empty predicate errors, golden both + SQLite roundtrip | unit/golden + integration | `blood test -k "sql write delete"` / `-k "sql sqlite write"` | ❌ `src/sql_write_tests.blood`, `src/sql_sqlite_write_tests.blood` |
| SQL-09 | Upsert `on_conflict` targets, `do_nothing`/`do_update` assignments, required target, `has_on_conflict` gate (MySQL Err), returning*, SQLite Memory DO NOTHING/DO UPDATE RETURNING | unit/golden + integration | `blood test -k "sql write upsert"` | ❌ `src/sql_write_tests.blood`, `src/sql_sqlite_write_tests.blood` |
| SQL-11 | `exec`, `query_as/query_one/query_opt/scalar/scalar_opt`, `needs Db fails Error`, propagation, tx (`tx`, `tx_write`, `tx_with`, `InTx`, direct `Tx.*`), no implicit tx | unit/integration (Memory) + Recorder | `blood test -k "sql exec"` / `-k "sql write tx"` | ❌ `src/sql_exec_tests.blood`, `src/sql_sqlite_write_tests.blood` |
| SQL-12 | Both dialects runtime: golden `.Sqlite`/`.Postgres`, SQLite Memory execution, `sql.pg` test-only compile smoke, Recorder `.Postgres`, live PG documented skip, PG NUMERIC/PgBouncer caveats | golden + integration + compile smoke | `blood test -k "sql write"`; `-k "sql sqlpg"` | ❌ `src/sql_write_tests.blood`, `src/sql_exec_tests.blood`, `src/sql_recorder_tests.blood` (or within write/exec files) |
| SQL-14 | `sql.Recorder(dialect)` exact SQL/params/call sequences, golden both, SQLite Memory roundtrip, capability tests (`has_returning`, `has_set_default`, `has_on_conflict`, bind limits 32,766/32,767, prepare modes) | unit/golden + Recorder + integration | `blood test -k "sql recorder"` / `-k "sql write"` | ❌ `src/sql_recorder_tests.blood` (or write/exec tests) |
| SQL-15 | Interop `sql.Row` decode (missing/duplicate/extra/alias/Option/types), `sql.Patch`/`FieldPatch` (`patch_one`/`Tx.patch_one`), `Recorder`, `Tx`, `sql.migrate`/`MemoryWith`, derived table CRUD coexistence | unit/integration + docs | `blood test -k "sql row"` / `-k "sql write patch"` / `-k "sql sqlite"` | ❌ `src/sql_exec_tests.blood`, `src/sql_write_tests.blood`, docs |
| Edge/regression | 163 baseline tests stay green; lint 0; lock 9 deps; no `main`/dbg; no new deps; no `sql.pg` in non-test src | regression/gate | `blood check && blood test && blood test --release && blood lint && blood pkg lock --offline` | ✅ baseline; ❌ new tests |

### Sampling Rate
- **Per task commit:** `blood check` + targeted `blood test -k "sql write <group>"`/`-k "sql exec"`/`-k "sql recorder"` (test titles начинать с `sql write …`, `sql exec …`, `sql recorder …`, `sql forms consumer …`; `-k` — substring; exit 2 при zero matches — не использовать пустой фильтр).
- **Per wave merge:** `blood test` (dev, весь baseline + new) + `blood lint` (0 findings) + `blood pkg lock --offline` (9 deps).
- **Phase gate:** `blood check && blood test && blood test --release && blood lint && blood pkg lock --offline` (как Phase 1–5; probe: 195/195 dev+release, 0 lint, 9 deps).
- **DB availability:** pure build golden — без `provide`; Recorder — `provide { sql.Recorder(.Postgres) }` (+ `RecorderCtrl.push_*`); SQLite Memory — `provide { std.sys.Clock.Fixed, sql.sqlite.Memory }`; PG server — не требуется; `sql.pg` — test-only compile smoke.

### Wave 0 Gaps
- [ ] `src/sql_write_tests.blood` — golden `.Sqlite`/`.Postgres` для `InsertQ`/`UpdateQ`/`DeleteQ`/upsert, patch/`FieldPatch`/`@derive(sql.Patch)`, returning*, guards/gates/bind-limits/prepare, error edges, injection (SQL-06..09, SQL-14, SQL-15).
- [ ] `src/sql_exec_tests.blood` — `SelectQ.query_as/query_one/query_opt/scalar/scalar_opt`, Row decode matrix (missing/duplicate/extra/alias/Option/f64/u64/str/bool), tx interop (`InTx`, direct `Tx.*`) (SQL-11, SQL-15).
- [ ] `src/sql_sqlite_write_tests.blood` (или расширение `src/sql_sqlite_tests.blood`) — SQLite Memory roundtrips: insert single/multi/defaults/returning, upsert DO NOTHING/DO UPDATE RETURNING, update/patch/returning, delete/returning, tx commit/rollback, `MemoryWith(migrations)`/`sql.migrate`, table CRUD coexistence (SQL-06..09, SQL-11, SQL-12, SQL-15).
- [ ] `src/sql_recorder_tests.blood` (или секции в write/exec tests) — Recorder `.Postgres`/`.Sqlite` exact SQL/params/call sequences (`Dialect`, `Exec`, `Returning`, `TxExec`, `Begin`, `Commit`), `RecorderCtrl` push rows/exec/errors/reset, `sql.pg.DEFAULT_MAX_SIZE`/`DEFAULT_STMT_CACHE_CAP`/`PoolConfig` smoke (SQL-12, SQL-14).
- [ ] `src/sql_forms_consumer_tests.blood` (новый namespace `consumer_all`) — все четыре формы в одном тесте + SQLite execution; при желании расширить `src/sql_consumer_tests.blood` (PKG-05).
- [ ] Docs: `docs/sql-builder.md` (writes/upsert/exec/tx/consumer manifest/limits/boundaries), `docs/contract.md` (Form S write/execution contract), `docs/operators.md` (Form S vocabulary additions + mapping rows + omissions update), `README.md` (Dep+Grant+adapter manifest, Phase 6 status, limitations) (D-08, D-09, SQL-15).
- [ ] Manifest: удалить `caps` ceiling из `package.blood` (или принять workspace split) + проверить fresh Git consumer (PKG-05/D-09; см. Open Question #1).
- [ ] Нет установки framework: `blood test` уже в тулчейне; новых зависимостей/конфигов нет; `blood-lint.json` не меняется.
- [ ] Manual-only: live PostgreSQL (нет `psql`/`postgres`; optional/CI; документировать skip), ручной аудит `sql.pg` TLS caveat — вне Phase 6 suite.

## Security Domain

`security_enforcement: true`, `security_asvs_level: 1` (config 2026-12-27). Phase 6 добавляет write/execution/tx слой; основная поверхность — SQL injection/identifier injection/unbounded DML/bind limits/tx scoping/row decode/capability manifest; runtime не добавляет сеть/крипто (только `pkg/sql` interface; `sql.pg` test-only, crypto/TLS unaudited).

### Applicable ASVS Categories
| ASVS Category | Applies | Standard Control |
|---|---|---|
| V1 Architecture / Threat Modeling | yes (light) | Write/execution только через `pkg/sql` `QueryBuilder`/`Query`/`sql.Update`; отдельные `InsertQ`/`UpdateQ`/`DeleteQ`; deferred `sql.Error`; explicit guards/gates; no raw dynamic SQL. |
| V2 Authentication | no | Библиотека не аутентифицирует; `sql.pg` test-only. |
| V3 Session Management | yes (light) | `sql.Tx`/`InTx`/`sql.tx*` pkg/sql: linear `Tx`, defer rollback, transaction ids, savepoint scoping/poison; `linq` не добавляет implicit tx; `InTx` только через `provide`/helpers. |
| V4 Access Control | no (capability boundary) | Нет ролей/авторизации; доступ к `sql.Db` ограничен capability grants потребителя (`Dep`/`Grant`); README документирует минимальные линии. |
| V5 Input Validation | **yes** | Значения — только bind `sql.Val` (`ToVal`/`push_to_val`/`push_val`); идентификаторы — `sql.Col<T>`/`T.table()`/`validate_ident`/`push_ident`; conflict target/returning cols — validated/quoted; Option/3VL (`eq` None → `IS NULL`, never `= NULL`); empty predicates → `Usage`; injection probes. |
| V6 Cryptography | no (forbidden hand-roll) | Phase 6 не использует crypto/TLS; `sql.pg`/`pg`/`tls` только test-only, `unaudited`; runtime `src/` не импортирует `sql.pg`; README/docs caveat. |
| V7 Error Handling | yes (light) | Только `sql.Error` (`Copy, Eq, Show`, 13 вариантов); no panic/trap на невалидном входе (deferred errors/guards); no `dbg`; errors propagate `?` without swallowing; `try` single-error caveat documented. |
| V8 Data Protection | yes (light) | Данные не логируются; params не попадают в SQL text; ошибки только enum/offset (`Syntax{at}`), без значений; docs предупреждает про `SlowLog`/param logging вне linq. |
| V9 Communication | no (runtime) | Runtime сетевых вызовов нет; `sql.pg` test-only/optional live с unaudited TLS; `sql.sqlite.Memory` in-process. |
| V10 Malicious Code | no | Нет загрузки кода; toolchain pinned; deps locked (9 verified). |
| V11 Business Logic | n/a (light) | Write guards (unbounded), upsert target required, patch `not_null` (`Error.Constraint`), returning columns; semantics документированы. |
| V12 Files/Resources | yes (light) | Bind-limit gate (`32,766`/`32,767`) в build/to_query_for; postponed/явный отказ вместо fake chunking; tx rollback; no FS/Net/Async caps в runtime. |
| V13 API/Web Service | no | Не сервис. |
| V14 Configuration | **yes** | `package.blood` manifest/caps: recommend omit `caps` для consumer `Dep Clock` + `Grant via linq,sql Clock`; adapter deps документированы; test deps/grants (`sql.sqlite`, `sql.pg`) test-only; `package.lock` pins v0.0.24; `toolchain` pinned. |

### Known Threat Patterns for `linq.sql` write/exec stack
| Pattern | STRIDE | Standard Mitigation |
|---|---|---|
| SQL injection через значения (id/email/str/LIKE pattern/upsert values/patch values) | Tampering | Все значения — `sql.Val` holes (`ToVal`/`push_to_val`/`push_val`/`QueryBuilder`); probe: `evil = "x'); DROP TABLE \"wusers\"; --"` в insert/update/delete остаётся `Val.Text` param, SQL не содержит `DROP TABLE`. [VERIFIED: `$PROBE` `sql recorder probe injection safety`] |
| SQL injection через идентификаторы/alias/conflict target/returning cols/table | Tampering | `sql.Col<U>`/`T.table()`/`T.columns()` + `push_ident`/`validate_ident` (`^[A-Za-z_][A-Za-z0-9_]*$`, ≤128); invalid `Col.new("x; DROP TABLE","id")` → Err; `Update.returning(cols)` validate; invalid alias/CTE deferred Usage Phase 5. [VERIFIED: `$SQLSRC/lex.blood:5,77-84`; `$PROBE` injection test] |
| Raw-fragment/comment smuggling (`sql.frag`/`unsafe_raw`/where_query) | Tampering | Production Phase 6 не использует `sql.frag`/`unsafe_raw`; `Update.where_query` lexical/Syntax guard; typed predicates bind-ят значения; trusted `sql.Query` boundary документируется (как Phase 5); `to_query()` re-encoding caveat — не feed raw untrusted fragments. [VERIFIED: `$SQLSRC/update.blood:306-331`; `$PROBE` grep] |
| 3VL bug `= NULL` в UPDATE/DELETE WHERE (`where_eq(bio, None)`) | Tampering / logic | `UpdateQ.where_eq`/`DeleteQ.where_eq` используют `linq.sql.eq` → `IS NULL`/`IS NOT NULL`, никогда `= NULL`; `set_null`/`set(col, None)` для SET NULL; probe golden. [VERIFIED: `$PROBE` update/delete golden] |
| Unbounded DML (полный UPDATE/DELETE) | Tampering / data loss | `sql.Update` guard (no WHERE → Usage unless `allow_unbounded`); `DeleteQ.render_delete` guard; `where_if(false)` не делает unbounded без opt-in; blank/empty predicates → Usage; probe. [VERIFIED: `$PROBE`; `$SQLSRC/update.blood:379-380`] |
| Bind-limit / resource exhaustion (огромный IN/multi-row INSERT/UPDATE) | Denial of Service | `InsertQ`/`DeleteQ`/`UpdateQ.build`/`to_query_for` gate `params.len() > caps.max_bind_params` (SQLite 32,766 / PG 32,767) → Usage; probe exact boundary; `u64 > i64::MAX` → Usage; no fake chunking; docs большие batch. [VERIFIED: `$PROBE` `sql write probe bind limit and prepare`] |
| Capability over-grant / dependency confusion | Elevation of Privilege | Consumer `Dep`/`Grant` минимальный (`.Clock`); manifest `caps` omit; test deps/grants (`sql.sqlite`, `sql.pg`) test-only; `sql.pg`/TLS unaudited warning; lock pins hashes/v0.0.24. [VERIFIED: `$CONSUMER`, package.blood, package.lock] |
| Transaction misuse (autocommit вне tx, nested tx Busy, poisoned InTx, savepoint injection) | Tampering / integrity | `InTx`/`Tx` linear handle; `tx_with` defer rollback; no implicit tx; `InTx` poisoned/savepoint guard; docs/test commit/rollback; `exec_script` под InTx → Usage; nested tx в `needs Db` helper. [VERIFIED: `$SQLSRC/tx.blood`; `$PROBE` tx tests] |
| Patch constraint bypass (`Clear`/NULL on non-null, invalid not_null) | Tampering | `PatchField` defaults (`non-Option` → `not_null: true`), `.Clear`/`Set(Val.Null)` → `Error.Constraint`; `@sql.Patch(not_null: true)` on `Option` refused; probe `not_null=true` Err. [VERIFIED: `$SQLSRC/patch.blood`, `derive/patch.blood`; `$PROBE`] |
| Row decode type/shape confusion (duplicate/missing, int→f64, negative→u64, PG NUMERIC) | Information Disclosure / integrity | `resolve_columns`/`FromVal` strict (`Decode`); probe matrix; docs PG NUMERIC→`Val.Text`/cast caveat; explicit projections/aliases. [VERIFIED: `$SQLSRC/row.blood`, `value.blood`; `$PROBE`] |
| Prepared-cache shape churn / cache poisoning | Tampering / DoS | Static-shape typed cols/table; `with_prepare` для dynamic (Insert/Delete); Update delegated auto-cache; `PrepareMode.Never`; PgBouncer `StmtCache.Off`; `to_query` preview. [VERIFIED: `$SQLSRC/query.blood`; `$PROBE` prepare tests] |
| Error leakage / debug output | Information Disclosure | Только `sql.Error` enum (Copy/Eq/Show), `Syntax{at}` byte offset; no `dbg`; values не в сообщениях; `dbg` запрещён (grep). [VERIFIED: `$SQLSRC/error.blood:87-103`; grep] |
| `sql.pg` TLS/crypto supply-chain (unaudited) | Tampering / Info disclosure | `sql.pg` test-only (`package.lock:43-54`), never runtime dep; non-test `src/` grep пуст; README/docs warning «early pre-alpha and unaudited»; live PG optional/CI only. [VERIFIED: `$PGSRC/README.md:3-10`; package.lock; grep] |

## Sources

### Primary (HIGH confidence)
- Локальный Blood 0.0.24: `blood --version` (`blood 0.0.24 (store vintage #e480e909)`), `clang --version` (`Ubuntu clang version 21.1.8`), `~/.blood/toolchains/v0.0.24/share/skill/pkg.sig` (sql.* lines 11824-12220, sql.sqlite lines 12131-12235, sql.pg lines 12006-12035), команды gate в repo/probe.
- `pkg/sql` 0.1.0 исходники v0.0.24 (`$SQLSRC`): `error.blood` (Dialect/DialectCaps/TxMode/Error), `value.blood` (Val/ToVal/FromVal/Record/Rows), `row.blood` (Row/resolve_columns/decode semantics), `query.blood` (Query/QueryBuilder/Param/Column/frag/ident/list/bind/with_prepare/is_ok/param_count/is_empty/build/exec/query_as/query_one/query_opt/scalar/scalar_opt/returning_*/prepare/Stmt), `db.blood` (PrepareMode/TxScope/BatchKind/BatchOp/BatchOut/Db service/free helpers), `clause.blood` (clause helpers/order/in_list), `update.blood` (sql.Update + guards/build/exec/returning), `bulk.blood` (insert_many/insert_many_chunked), `patch.blood` (FieldPatch/PatchField/Patch/patch_one/patch_opt/Tx.patch_*), `derive/patch.blood`, `derive/row.blood`, `derive/table.blood`, `table.blood` (Col/ColumnDef/create_table_sql/table CRUD/Table trait), `tx.blood` (Tx/tx/tx_write/tx_with/savepoint/Tx.* /InTx), `retry.blood` (is_retryable/tx_retry*), `recorder.blood` (RecordedCall/RecorderCtrl/Recorder), `migrate.blood` (Migration/migrate/checksum), `row.blood`, `patch.blood`, `README.md`, `AGENTS.md`.
- `pkg/sql.sqlite` 0.1.0 (`$SQLITESRC`): `README.md` (Memory/Open/MemoryWith layers, transactions, conversions, Clock), `sqlite.blood` (Sqlite peer service), `package.blood` (caps/deps).
- `pkg/sql.pg` 0.1.0 (`$PGSRC`): `README.md` (unaudited TLS warning, layers, pooling, prepared statements, placeholders, MAX_PARAMS 32_767, values/errors/tx modes), `package.blood` (caps/test_caps/deps).
- Throwaway probes (executed on 0.0.24):
  - `$PROBE` = `/tmp/opencode/linq6probe`: `src/sql_write_probe.blood` (InsertQ/UpdateQ/DeleteQ/ConflictMode), `src/sql_exec_probe.blood` (SelectQ execution methods), tests `sql_pkg_probe_tests.blood` (9), `sql_opt_probe_tests.blood` (1), `sql_write_probe_tests.blood` (8), `sql_exec_probe_tests.blood` (3), `sql_recorder_probe_tests.blood` (7), `sql_misc_probe_tests.blood` (2), `forms_consumer_probe_tests.blood` (2): `blood check` ok; **195/195** dev+release; `blood lint` 0; `blood pkg lock --offline` 9 deps.
  - `$LINQGIT` = `/tmp/opencode/linqgit`: baseline 163 + `package.blood` caps omitted; `blood check` ok; 163/163 dev+release; lint 0; lock 9 deps; git tag v0.1.0 для consumer.
  - `$CONSUMER` = `/tmp/opencode/linq6consumer`: `Dep { name: "linq", caps: [.Clock] }` + `Grant { via: ["linq", "sql"], caps: [.Clock] }`; `blood pkg lock` 2 deps; `blood check` ok (с linq caps omitted); failure записан с текущим caps full.
  - `$WS` = `/tmp/opencode/linq6ws`: workspace (`linq` member `caps: [.Clock]`/`test_caps`, `app` Dep Clock) `blood check` ok; два probe-теста (SQLite Memory + `sql.pg`) green; lock 9 deps.
- Репозиторий: `package.blood:1-22`, `package.lock:1-99`, `blood-lint.json:1-11`, `.planning/config.json:23-57`, `AGENTS.md:1-40,84-118,126-249`, `.planning/REQUIREMENTS.md:16,83-92`, `.planning/ROADMAP.md:141-152`, `06-CONTEXT.md:1-64`, `06-DISCUSSION-LOG.md:1-16`, `src/sql_expr.blood:1-628`, `src/sql_select.blood:1-872`, `src/sql_sqlite_tests.blood:1-285`, `src/sql_consumer_tests.blood:1-61`, `docs/sql-builder.md:1-571`, `docs/contract.md:784-944`, `docs/operators.md:375-494,605-687`, `README.md:1-270`.

### Secondary (MEDIUM confidence)
- `.planning/phases/05-typed-sql-builder-core/05-RESEARCH.md` (Phase 5 baseline, pkg/sql 0.1.0 API, offset/bind-limit/dialect caveats, golden SQL) — использован как отправная точка, перепроверен на 0.0.24.
- `.planning/research/{STACK,PITFALLS,FEATURES,ARCHITECTURE,SUMMARY}.md` — SQL pitfalls 7–11, stack patterns; скорректированы локальными фактами (PG bind limit 32,767; `sql.pg` test-only; consumer caps finding; Update/Patch/Tx APIs).
- `$SQLSRC/README.md`, `$SQLSRC/AGENTS.md`, `$SQLITESRC/README.md`, `$PGSRC/README.md` — локальная документация пакетов 0.0.24 (согласована с исходниками/pkg.sig; истина — исходники/pkg.sig/probe).

### Tertiary (LOW confidence)
- Training memory / prior ecosystem patterns (Drizzle/Kysely/EF update builders) — только идеи эргономики; ни одно критичное утверждение не основано на них. Все критические факты перепроверены probe/локальными исходниками.
- Live PostgreSQL runtime behavior (реальные ошибки/типы/транзакции на сервере) — не исполнялось (сервера нет); только golden/Recorder/документация pkg/sql.pg; пометить MEDIUM до live CI.

## Metadata

**Confidence breakdown:**
- Standard stack (Blood 0.0.24 / pkg/sql 0.1.0 / sql.sqlite / sql.pg test-only / verify / commands): **HIGH** — локальные исходники + pkg.sig + probe 195/195 dev+release, lint 0, lock 9 deps, baseline 163.
- Architecture & API surface (InsertQ/UpdateQ/DeleteQ/upsert/SelectQ exec + tx/InTx + patch/patch_one parity): **HIGH** для компиляции/поведения/golden/Recorder/SQLite (probe-verified); **MEDIUM** для имён/форм, не зафиксированных CONTEXT дословно (A1 `where` naming, A2 re-encoding to_query, A3 column-major insert/upsert form, A4 returning defaults, A5 method-only exec, A7 manifest caps decision, A16 returning cols) — planner/user фиксирует.
- Pitfalls & dialect behavior: **HIGH** для локально проверенных SQLite/PG golden/Recorder/пакетных фактов; **MEDIUM** для live PG runtime (NUMERIC/ошибки/PgBouncer/транзакции) — сервера нет; **HIGH** для compiler/lint traps 0.0.24 (probe).
- Consumer/manifest: **HIGH** для наблюдаемого поведения Blood 0.0.24 (caps ceiling блокирует Dep Clock; omit `caps` + Grant works); **MEDIUM** для выбора финального manifest layout (omit caps vs workspace split) — требует подтверждения (Open Q #1).

**Research date:** 2026-12-27
**Valid until:** ~7–30 дней (pre-alpha Blood/pkg/sql; перепроверять `pkg.sig`/локальные исходники и probe при каждом bump toolchain/`pkg/sql`; компилятор pinned `0.0.24`, `package.lock` pinned `refs/tags/v0.0.24`).






