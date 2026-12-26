---
phase: 05-typed-sql-builder-core
plan: 05
subsystem: "linq typed SQL builder: CTEs, derived sources, subqueries, set operations, compound rendering and gates"
tags: [blood-0.0.24, linq, sql-builder, linq-sql, SelectQ, cte, from_query, from_subquery, exists, in_subquery, set-ops, union, intersect, except, compound, dialect-gate, to_query_for, tdd]

requires:
  - phase: 05-typed-sql-builder-core
    provides: "05-01/05-02/05-03/05-04: namespace linq.sql with @derive(sql.Table) fixtures, ColumnRef/Option predicates, SELECT core (aliases, projections, ordering, limit/offset/first, count, to_query_for, bind-limit), joins, group_by/having and selectable aggregate expressions"
provides:
  - "src/sql_select.blood (namespace linq.sql): from_query, from_cte, from_subquery, cte, SelectQ.with, exists and in_subquery with trusted builder-Query composition and deferred Usage for invalid names/aliases/empty source"
  - "src/sql_select.blood (namespace linq.sql): render_full CTE prefix (WITH <name> AS (<body>) in call order) via push_ident/push_query"
  - "src/sql_select.blood (namespace linq.sql): SetOp rendering and SelectQ.union/union_all/intersect/intersect_all/except/except_all with add_set_op restrictions, compound arms and outer ORDER BY/limit/offset"
  - "src/sql_select.blood (namespace linq.sql): gate_error SQLite INTERSECT ALL/EXCEPT ALL gate, error_query, gated build/to_query_for with max_bind_params enforcement and PrepareMode preservation, reject_if_compound body-mutator guards"
  - "src/sql_extended_tests.blood: ExtUser/ExtOrder fixtures and seven golden/edge tests (cte single and multiple, from query and subquery, subquery exists and in, set ops golden, set op all gate, compound restrictions, compound mutators reject)"
affects: [05-06, phase-5, phase-6]

actuals:
  tokens: 13190
  tasks: 2
  commits: 4
  plan_head_before: 004f46757bbd0b44c8174891862891333a8675b1
  plan_head_after: 6bcd87283516779e1d085564184a82af9e421778

tech-stack:
  added: []
  patterns:
    - "CTE prefix pipeline: cte stores owned name + dialect-neutral sub.to_query(); SelectQ.with appends definitions in call order; render_full emits WITH \"name\" AS (<body>) via push_ident/push_query before single or compound body, then outer ORDER BY/limit/offset + prepare mode"
    - "Derived source pattern: from_query/from_cte/from_subquery call base_select(source, sql.frag(\"*\")) with push_ident/push_query fragments; empty from_query records deferred sql.Error.Usage through note_err without overwriting an existing error"
    - "Subquery predicate pattern: exists/in_subquery splice sub.to_query() via push_query so holes rebase; correlated references use col_as(col, outer_alias); invalid identifiers/aliases fail at build with Usage"
    - "Compound rendering pattern: add_set_op renders arms via render_body into first_arm/rest, copies other.err or records deferred Usage for tails/CTEs/compounds, and render_full matches first_arm to emit set_op_sql literals + pushed arm queries with outer tail applied to the whole compound"
    - "Deferred error/model gate pattern: gate_error rejects SQLite INTERSECT ALL/EXCEPT ALL via explicit Dialect match (DialectCaps lacks set-op ALL flag); build fails Usage, to_query_for returns error_query preserving PrepareMode; param_count > max_bind_params yields Usage error Query"
    - "Compound mutator rejection: reject_if_compound records deferred Usage on body mutators (select/select_as/select_query/distinct/where/where_if/group_by/having/join/left_join) while outer tail, with and with_prepare remain allowed"
    - "TDD evidence pattern: failing tests committed first (test(05-05)), observed refusal recorded at .gsd/tdd-evidence/05-05/task{1,2}-red.json, then implementation committed (feat(05-05))"

key-files:
  created:
    - src/sql_extended_tests.blood
  modified:
    - src/sql_select.blood

key-decisions:
  - "cte(name, sub) stores an owned name copy plus the dialect-neutral sub.to_query() body; SelectQ.with appends definitions in call order and render_full emits WITH \"name\" AS (<body>) before the body via push_ident/push_query (invalid names deferred Usage; no recursive CTE or column-list) (D-07, SQL-13)"
  - "from_query, from_cte and from_subquery start with default `*` projection; from_query records deferred Usage on an empty source without overwriting existing errors (note_err); from_cte/from_subquery validate names/aliases through push_ident (D-07, SQL-13)"
  - "exists/in_subquery splice sub.to_query() through push_query (dialect-neutral form, holes rebase); correlated references use col_as outer aliases; from_query/from_subquery/exists/in_subquery document trusted builder output only (D-07, T-05-19, T-05-20)"
  - "All six set operations share add_set_op/set_op_sql with read-borrow other: prior error wins, errored second arm copies its error, first-arm/second-arm tails or CTE/compound second arms record deferred Usage; outer order_by/limit/offset/first/with/with_prepare apply to the whole compound and the CTE prefix precedes compound arms (D-07, D-08, SQL-13)"
  - "gate_error is the documented explicit Dialect.Sqlite match rejecting INTERSECT ALL/EXCEPT ALL because DialectCaps has no set-op ALL flag; build fails with Usage and to_query_for(.Sqlite) returns an errored Query preserving PrepareMode while to_query_for(.Postgres) renders and matches build(.Postgres) (D-07, D-08, SQL-10, T-05-21)"
  - "to_query() stays dialect-neutral without gates or bind-limit checks (documented preview/composition form); to_query_for(dialect) and build enforce gates and max_bind_params, and Phase 6 execution must use to_query_for(Db.dialect()) or build (D-02, D-08, SQL-10, T-05-23)"
  - "Compound body mutators (select, select_as, select_query, distinct, where, where_if, group_by, having, join, left_join) call reject_if_compound and record deferred Usage instead of mutating unused single-select fields; count() already records Usage on compound (05-03) (D-07, D-08, T-05-22)"
  - "TDD RED evidence recorded semantically for both tasks: Blood 0.0.24 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02/03/04 and 05-01..05-04 precedent"
  - "Shared requirement IDs SQL-10, SQL-13 remained blocked by the ready-ids gate because sibling Phase 5 plan 05-06 declares them without a SUMMARY yet; none marked complete here"

patterns-established:
  - "CTE prefix before body/compound in render_full: error check -> WITH list (push_ident + AS (+ body + )) -> compound arms or render_body -> outer ORDER BY -> limit/offset -> with_prepare"
  - "Set-op guard funnel: add_set_op centralizes error propagation and tail/CTE/compound restriction checks; body mutators funnel through reject_if_compound; outer mutators remain unrestricted"
  - "Deferred dialect-gate query handoff: gate_error + error_query preserve PrepareMode and surface as build failures or errored to_query_for Queries for Phase 6 execution"
  - "TDD evidence: failing test commit (test(05-05)), observed refusal recorded under .gsd/tdd-evidence/05-05/, then implementation commit (feat(05-05))"

requirements-completed: [SQL-10, SQL-13]

coverage:
  - id: D1
    description: "CTEs (cte/with/from_cte), derived sources (from_query/from_subquery) and EXISTS/IN (SELECT) subqueries render golden both-dialect SQL with default *, call-order WITH lists, trusted push_query composition and deferred Usage for invalid names/aliases/empty sources"
    requirement: "SQL-13"
    verification:
      - kind: unit
        ref: "src/sql_extended_tests.blood#sql extended cte single and multiple"
        status: pass
      - kind: unit
        ref: "src/sql_extended_tests.blood#sql extended from query and subquery"
        status: pass
      - kind: unit
        ref: "src/sql_extended_tests.blood#sql extended subquery exists and in"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 153 passed failed=0 both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "Six set operations render compound arms with call-order arms, ?/$n placeholder rebasing across arms, outer ORDER BY/limit/offset/first applied to the whole compound, and compound queries work inside in_subquery"
    requirement: "SQL-13"
    verification:
      - kind: unit
        ref: "src/sql_extended_tests.blood#sql extended set ops golden"
        status: pass
      - kind: unit
        ref: "src/sql_extended_tests.blood#sql extended compound mutators reject (allowed outer order_by/limit/offset/first/with/with_prepare)"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 153 passed failed=0 both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D3
    description: "Dialect gates and Phase 6-ready to_query_for: INTERSECT ALL/EXCEPT ALL rejected on SQLite via build Usage and errored to_query_for Query preserving PrepareMode while PostgreSQL renders; compound bind-limit 32,767 rejected on SQLite to_query_for/build and accepted on PostgreSQL with param_count checks; to_query() stays dialect-neutral"
    requirement: "SQL-10"
    verification:
      - kind: unit
        ref: "src/sql_extended_tests.blood#sql extended set op all gate"
        status: pass
      - kind: unit
        ref: "src/sql_extended_tests.blood#sql extended compound restrictions (compound bind limit and to_query_for/param_count checks)"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint && blood pkg lock --offline (ok: check; 153 passed failed=0 both modes; ok: 0 lint findings; pkg: 9 verified dependencies)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Compound restrictions and mutator guards record deferred sql.Error.Usage for first-arm/second-arm tails, CTE/compound/errored second arms and post-set-op body mutators; count() on compound fails Usage; outer tail/with/with_prepare stay allowed"
    requirement: "SQL-13"
    verification:
      - kind: unit
        ref: "src/sql_extended_tests.blood#sql extended compound restrictions"
        status: pass
      - kind: unit
        ref: "src/sql_extended_tests.blood#sql extended compound mutators reject"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 153 passed failed=0 both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false

duration: "7 min (469 s)"
completed: 2026-12-26
status: complete
---

# Phase 05 Plan 05: Extended SQL — CTEs, Derived Sources, Subqueries, Set Operations and Compound Gates Summary

**Расширенный SQL v1 на `SelectQ<T>`: CTE (`WITH`), derived sources (`from_query`/`from_subquery`), `EXISTS`/`IN (SELECT)`, шесть set-операций с compound-рендерингом, SQLite ALL gate и deferred-ошибки мутаторов/лимитов через `to_query_for(dialect)`**

## Performance

- **Duration:** 7 min (469 s)
- **Started:** 2026-12-26T22:01:38Z
- **Completed:** 2026-12-26T22:09:27Z
- **Tasks:** 2/2 completed
- **Files:** 2 touched (1 created, 1 modified)

## Accomplishments

- Task 1 (TDD RED→GREEN): расширен `src/sql_select.blood` (`namespace linq.sql`) — добавлены `pub fn from_query<T>(move source: sql.Query) -> SelectQ<T>` (default `*`, пустой source → deferred `Usage` через `priv fn note_err` без потери существующей ошибки), `pub fn from_cte<T>(name: str) -> SelectQ<T>` (имя через `push_ident`), `pub fn from_subquery<T, U>(sub: SelectQ<U>, alias: str) -> SelectQ<T>` (`FROM (<sub>) AS "alias"`, alias через `push_ident`), `pub fn cte<U>(name: str, sub: SelectQ<U>) -> Cte` (owned copy имени + `sub.to_query()`), `pub fn SelectQ.with<T>(move q: SelectQ<T>, move cte_def: Cte) -> SelectQ<T>` (порядок вызова = порядок `WITH`), `pub fn exists<U>(sub: SelectQ<U>) -> sql.Query` (`EXISTS (<sub>)`) и `pub fn in_subquery<T, C: ColumnRef<T>, U>(col: C, sub: SelectQ<U>) -> sql.Query` (`<col> IN (<sub>)`), а также CTE-префикс в `render_full`: `WITH "name" AS (<body>), ... ` через `push_ident`/`push_query` перед телом с сохранением `ORDER BY`/limit/offset/`prepare_mode`. Создан `src/sql_extended_tests.blood` с фикстурами `ExtUser`/`ExtOrder` и тремя golden/edge-тестами: `sql extended cte single and multiple`, `sql extended from query and subquery`, `sql extended subquery exists and in` — оба диалекта, порядок CTE, default `*`, независимая смена `$1`/`$2`, deferred `Usage` для невалидных имён/алиасов и пустого `from_query`, коррелированный `EXISTS` и `NOT (EXISTS)` (D-07, D-08, SQL-13).
- Task 2 (TDD RED→GREEN): расширен `src/sql_select.blood` — `priv fn set_op_sql`, `priv fn has_tail`, `priv fn add_set_op` (первая ошибка выигрывает; ошибка второго arm копируется; хвосты/CTE/compound второго arm и хвосты первого arm → deferred `Usage`), публичные read-borrow методы `SelectQ.union/union_all/intersect/intersect_all/except/except_all`, compound-ветка в `render_full` (match по `first_arm`: `push_query(arm)` + `lit(set_op_sql)` + `push_query(rest arm)`, внешние `ORDER BY`/`LIMIT`/`OFFSET` поверх compound, CTE-префикс перед arms), `priv fn gate_error` (явный `Dialect.Sqlite` gate для `INTERSECT ALL`/`EXCEPT ALL` как задокументированное исключение из-за отсутствия set-op ALL флага в `DialectCaps`), `priv fn error_query` (с `with_prepare`), обновлены `build` (gate + `max_bind_params` → `Usage`) и `to_query_for` (deferred gate/bind-limit → errored `sql.Query` с сохранением `PrepareMode`; `to_query()` остаётся dialect-neutral без gates), `priv fn reject_if_compound` и обновление десяти body-мутаторов (`select`, `select_as`, `select_query`, `distinct`, `where`, `where_if`, `group_by`, `having`, `join`, `left_join`), которые на compound пишут deferred `Usage` и не меняют single-select поля; внешние `order_by`/`limit`/`offset`/`first`/`with`/`with_prepare` разрешены. В `src/sql_extended_tests.blood` добавлены четыре теста: `sql extended set ops golden`, `sql extended set op all gate`, `sql extended compound restrictions`, `sql extended compound mutators reject` — golden SQL/params обоих диалектов, `$n` rebasing, внешние хвосты, compound в `IN (SELECT)`, SQLite ALL gate и `to_query_for` parity/prepare mode, все ограничения операндов/хвостов, `count()` на compound, отклонение всех десяти мутаторов и разрешённые внешние хвосты/`with`/`with_prepare`, bind-limit 32,767 параметров (SQLite fail / PostgreSQL ok, `param_count()` checks) (D-02, D-07, D-08, SQL-10, SQL-13).
- Полный gate плана зелёный: `blood check` → `ok: check`; `blood test` → `passed=153 failed=0`; `blood test --release` → `passed=153 failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; grep-анкеры задач 1/2 и плана exit 0; изменены только `src/sql_select.blood` и `src/sql_extended_tests.blood`; `src/sql_expr.blood`, `package.blood`, `package.lock`, `blood-lint.json`, `AGENTS.md`, `docs/` и прочие файлы не изменены; запрещённых `fn main`/`dbg`/`ffi`/`std.Unsafe` в изменённых файлах нет.

## Task Commits

Each task was committed atomically (TDD RED → GREEN):

1. **Task 1 RED: Add failing extended sql cte subquery tests** — `de5f1cc` (test)
2. **Task 1 GREEN: Implement extended sql ctes derived sources and subqueries** — `6d0f09e` (feat)
3. **Task 2 RED: Add failing extended sql set ops and compound tests** — `9c64604` (test)
4. **Task 2 GREEN: Implement extended sql set operations and compound gates** — `6bcd872` (feat)

**Plan metadata:** commit создаётся после этого файла (`docs(05-05): complete extended sql ctes subqueries set operations plan`)

_Note: обе задачи — TDD (`tdd="true"`); для каждой есть отдельные RED и GREEN коммиты, REFACTOR-коммит не требовался._

## TDD Gate Compliance

- Task 1 (`type="auto" tdd="true"`, behavior-adding): RED-коммит `de5f1cc` (`test(05-05): add failing extended sql cte subquery tests`) предшествует GREEN-коммиту `6d0f09e` (`feat(05-05): implement extended sql ctes derived sources and subqueries`).
  - **RED:** создан `src/sql_extended_tests.blood` (фикстуры `ExtUser`/`ExtOrder` + 3 теста); `blood test` завершился с кодом 2 и `refused=1` — `[load] rejected unbound_name: linq.sql.from_cte` в `src/sql_extended_tests.blood:42:13`, `linq.sql.from_query` в `:116:15`, `linq.sql.in_subquery` в `:194:47` (`listed=0 picked=0 executed=0 passed=0 failed=0 skipped=0 refused=1`). Semantic assessment: намеренный RED, новый тестовый файл отклонён на загрузке только потому, что Task 1 API ещё не реализованы в `src/sql_select.blood`; посторонних падений нет.
  - **GREEN:** добавлены `note_err`, `from_query`, `from_cte`, `from_subquery`, `cte`, `SelectQ.with`, `exists`, `in_subquery` и CTE-префикс в `render_full`; `blood check` → `ok: check`, `blood test` → `149 passed failed=0`, `blood test --release` → `149 passed failed=0`, `blood lint` → `ok: 0 lint findings`; grep-анкер Task 1 exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/05-05/task1-red.json` (`gsd_run check tdd-red-evidence` → `INVALID_RED (invalid_record)`, `format: unknown`, semanticAssessment записан — формат вывода Blood 0.0.24 не поддержан классификатором, как в предыдущих планах).
- Task 2 (`type="auto" tdd="true"`, behavior-adding): RED-коммит `9c64604` (`test(05-05): add failing extended sql set ops and compound tests`) предшествует GREEN-коммиту `6bcd872` (`feat(05-05): implement extended sql set operations and compound gates`).
  - **RED:** добавлены 4 теста; `blood test` завершился с кодом 2 и `refused=4` — `[check] rejected dot_call: no method .union` в `src/sql_extended_tests.blood:256:14` и `:575:19`, `.intersect_all` в `:404:15`, `.union` в `:480:23` (`listed=0 picked=153 executed=31 passed=149 failed=0 skipped=0 refused=4 cached=118`). Semantic assessment: намеренный RED, новые set-op тесты отклонены только из-за отсутствия `union`/`intersect_all` и compound-логики; остальные 149 тестов прошли, посторонних падений нет.
  - **GREEN:** добавлены `set_op_sql`, `has_tail`, `add_set_op`, шесть set-op методов, compound-ветка `render_full`, `gate_error`, `error_query`, обновления `build`/`to_query_for`, `reject_if_compound` и guard-ы в 10 body-мутаторах; `blood check` → `ok: check`, `blood test` → `153 passed failed=0`, `blood test --release` → `153 passed failed=0`, `blood lint` → `ok: 0 lint findings`; grep-анкер Task 2 exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/05-05/task2-red.json` (`INVALID_RED (invalid_record)`, semanticAssessment записан).
- REFACTOR-коммит не требовался. Проверка gate regex: `test(05-05)` коммиты `de5f1cc`, `9c64604` и `feat(05-05)` коммиты `6d0f09e`, `6bcd872` присутствуют; каждый GREEN следует за своим RED.

## Files Created/Modified

- `src/sql_select.blood` — расширен `namespace linq.sql`: `note_err`, `reject_if_compound`, `from_query`, `from_cte`, `from_subquery`, `cte`, `SelectQ.with`, `exists`, `in_subquery`, CTE-префикс и compound-ветка в `render_full`, `set_op_sql`, `has_tail`, `add_set_op`, `SelectQ.union/union_all/intersect/intersect_all/except/except_all`, `gate_error`, `error_query`, обновлённые `build`/`to_query_for` (deferred gates/bind-limit) и guard-ы body-мутаторов; у всех новых публичных методов `///`-документация с C#-аналогами, правилами безопасности и dialect-gate.
- `src/sql_extended_tests.blood` — создан: фикстуры `ExtUser`/`ExtOrder`, helper-функции `ext_usage_sqlite`/`ext_usage_postgres` и семь golden/edge-тестов (`sql extended cte single and multiple`, `sql extended from query and subquery`, `sql extended subquery exists and in`, `sql extended set ops golden`, `sql extended set op all gate`, `sql extended compound restrictions`, `sql extended compound mutators reject`).

## Decisions Made

- `cte(name, sub)` хранит owned копию имени и `sub.to_query()`; `SelectQ.with` добавляет определения в порядке вызова; `render_full` печатает `WITH "name" AS (<body>)` через `push_ident`/`push_query` перед телом (невалидные имена → deferred `Usage`; recursive CTE и column-list не добавлены) (D-07, SQL-13).
- `from_query`/`from_cte`/`from_subquery` стартуют с default-проекцией `*`; `from_query` на пустом источнике пишет deferred `Usage` через `note_err`, не затирая существующую ошибку; `from_cte`/`from_subquery` валидируют имена/алиасы через `push_ident` (D-07, SQL-13).
- `exists`/`in_subquery` вставляют `sub.to_query()` через `push_query` (dialect-neutral форма, rebasing holes); коррелированные ссылки — через `col_as` с outer-алиасом; `from_query`/`from_subquery`/`exists`/`in_subquery` документированы как принимающие только trusted builder output (D-07, T-05-19, T-05-20).
- Все шесть set-операций используют общий `add_set_op`/`set_op_sql` с read-borrow `other`: первая ошибка выигрывает, ошибка второго arm копируется, хвосты/CTE/compound второго arm и хвосты первого arm дают deferred `Usage`; внешние `order_by`/`limit`/`offset`/`first`/`with`/`with_prepare` применяются ко всему compound, а CTE-префикс precedes compound arms (D-07, D-08, SQL-13).
- `gate_error` — задокументированный явный `Dialect.Sqlite` match для `INTERSECT ALL`/`EXCEPT ALL` (в `DialectCaps` нет set-op ALL флага); `build` падает `Usage`, `to_query_for(.Sqlite)` возвращает errored `Query` с сохранением `PrepareMode`, а `to_query_for(.Postgres)` рендерит и совпадает с `build(.Postgres)` (D-07, D-08, SQL-10, T-05-21).
- `to_query()` остаётся dialect-neutral без gates и bind-limit (задокументированная preview/composition форма); `to_query_for(dialect)` и `build` применяют gates и `max_bind_params`; Phase 6 execution должна использовать `to_query_for(Db.dialect())` или `build` (D-02, D-08, SQL-10, T-05-23).
- Body-мутаторы (`select`, `select_as`, `select_query`, `distinct`, `where`, `where_if`, `group_by`, `having`, `join`, `left_join`) вызывают `reject_if_compound` и пишут deferred `Usage` вместо мутации неиспользуемых single-select полей; `count()` уже пишет `Usage` на compound (05-03) (D-07, D-08, T-05-22).
- TDD RED evidence записан семантически для обеих задач: формат вывода Blood 0.0.24 не поддержан `gsd_run check tdd-red-evidence` (`INVALID_RED invalid_record`), как в Phase 1/02/03/04 и 05-01..05-04.
- Общие requirement ID `SQL-10`, `SQL-13` остались заблокированы ready-ids gate, потому что sibling-план 05-06 объявляет их без SUMMARY; здесь они не отмечены выполненными.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- **TDD RED classifier format gap (как в Phase 1/02/03/04 и 05-01..05-04):** `gsd_run check tdd-red-evidence` поддерживает TAP/JUnit/swift-testing/unittest/go-test; вывод `blood test` определяется как `format: unknown` и даёт `INVALID_RED (invalid_record)`. RED провалидирован семантически для обеих задач: Task 1 — exit 2, `refused=1` с `unbound_name` для `from_cte`/`from_query`/`in_subquery`; Task 2 — exit 2, `refused=4` с `dot_call: no method .union/.intersect_all`. Записи с `semanticAssessment` находятся в `.gsd/tdd-evidence/05-05/task{1,2}-red.json` (игнорируемая директория evidence).
- **Shared requirements SQL-10, SQL-13 остались заблокированы ready-ids gate:** оба ID также объявляются sibling-планом `05-06` без SUMMARY, поэтому `requirements.ready-ids` вернул `ready: []` и `blocked: [SQL-10, SQL-13]`; `REQUIREMENTS.md` здесь не отмечался, как и в предыдущих фазах.
- **Sequential execution on main:** репозиторий использует `branching_strategy: none`; согласно sequential-mode dispatch оркестратора все четыре task-коммита сделаны прямо в `main` (как в 01-01..05-04).

## Threat Flags

None — новая security-relevant поверхность за пределами threat model плана отсутствует. Реализованы митигации: T-05-19 имена CTE и алиасы проходят через `push_ident` (валидация/quoting pkg/sql, deferred `Usage`), `from_query`/`from_subquery`/`exists`/`in_subquery` принимают только `sql.Query`; T-05-20 arms, CTE-тела и подзапросы вставляются через `push_query` (rebasing holes/`$n`, проброс ошибок), фиксированные разделители — через `lit`, golden-тесты проверяют `$1`/`$2` rebasing и точные `Vec<sql.Val>`; T-05-21 `gate_error` отклоняет `INTERSECT ALL`/`EXCEPT ALL` на `Dialect.Sqlite` в `build` и возвращает errored `Query` (с `PrepareMode`) из `to_query_for(.Sqlite)`, PostgreSQL рендерит оба; T-05-22 `add_set_op`/`reject_if_compound` пишут deferred `Usage` для невалидных операндов и мутаторов после set-op, разрешённые хвосты/`with`/`with_prepare` собираются успешно; T-05-23 `build` и `to_query_for` проверяют `max_bind_params` (32,767 params: SQLite fail, PostgreSQL ok); T-05-SC `package.blood`/`package.lock`/`blood-lint.json`/`AGENTS.md`/`docs/` не изменялись, `blood pkg lock --offline` → 9 verified dependencies, новых зависимостей/`ffi`/`std.Unsafe`/`fn main`/`dbg` нет.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Phase 5 plan 05-05 завершён на Blood 0.0.24: `linq.sql` теперь поддерживает CTE (`cte`/`with`/`from_cte`), derived sources (`from_query`/`from_subquery`), `EXISTS`/`IN (SELECT)`, шесть set-операций с compound-рендерингом и внешним хвостом, SQLite ALL gate, deferred-ограничения операндов/мутаторов и gate/bind-limit-aware `to_query_for(dialect)` для Phase 6 execution; 153 теста проходят в dev и release, 0 lint findings, 9 проверенных зависимостей, манифест/lock/lint-конфиг не изменены.
- Готово для `05-06` (SQLite Memory/Recorder/consumer интеграционные тесты, Form S docs `docs/sql-builder.md` + contract/operators, README и полный Phase 5 gate). Общие требования `SQL-10`, `SQL-13` остаются заблокированными до появления SUMMARY у `05-06`. Блокеров нет.

---

## Self-Check: PASSED

- Modified files exist: `src/sql_select.blood`, `src/sql_extended_tests.blood`.
- Commits exist and are ancestors of HEAD: `de5f1cc`, `6d0f09e`, `9c64604`, `6bcd872`.
- Frontmatter reconciliation: `plan_head_before` `004f46757bbd0b44c8174891862891333a8675b1` → `plan_head_after` `6bcd87283516779e1d085564184a82af9e421778` count 4 = `commits: 4` (`actuals.tasks: 2`, `actuals.tokens: 13190` = 52763 diff chars / 4).
- Plan verification commands pass: `blood check` → `ok: check`; `blood test` → `passed=153 failed=0`; `blood test --release` → `passed=153 failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; Task 1/Task 2/plan grep anchors exit 0; only `src/sql_select.blood` and `src/sql_extended_tests.blood` changed since plan head; `src/sql_expr.blood`, `package.blood`, `package.lock`, `blood-lint.json`, `AGENTS.md`, `docs/` and other src files unchanged; no `fn main`/`dbg`/`ffi`/`std.Unsafe` in modified sources.
- TDD gate: `test(05-05)` commits `de5f1cc`, `9c64604` precede `feat(05-05)` commits `6d0f09e`, `6bcd872`; each GREEN descends from its RED commit; no REFACTOR needed.
- Coverage block classification complete (D1–D4 all `human_judgment: false` with passing automated verification).

---
*Phase: 05-typed-sql-builder-core*
*Completed: 2026-12-26*
