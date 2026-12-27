---
phase: 05-typed-sql-builder-core
plan: 04
subsystem: "linq typed SQL builder: typed joins and grouping/aggregates over SelectQ"
tags: [blood-0.0.24, linq, sql-builder, linq-sql, SelectQ, join, left-join, group-by, having, aggregates, bind-params, tdd]

requires:
  - phase: 05-typed-sql-builder-core
    provides: "05-01/05-02/05-03: namespace linq.sql ColumnRef<T>/Operand<T>/col_as predicates, aggregate Expr<T> (count_all/sum/avg/add) and SelectQ<T> projections/order_by/limit/count with read-borrow build"
provides:
  - "src/sql_select.blood (namespace linq.sql): priv join_query, SelectQ.join (canonical INNER JOIN) and SelectQ.left_join (LEFT JOIN) with push_ident aliases, Query table handles, ON predicates and deferred Usage guards"
  - "src/sql_select.blood (namespace linq.sql): SelectQ.group_by, SelectQ.having and render_body GROUP BY via sql.join_queries / HAVING via sql.and_all"
  - "src/sql_select_tests.blood: four golden/edge tests `sql join inner and left`, `sql join alias validation and empty on`, `sql aggregate group by and having`, `sql aggregate count helper keeps groups`"
affects: [05-05, 05-06, phase-5, phase-6]

actuals:
  tokens: 5290
  tasks: 2
  commits: 4
  plan_head_before: f7cc2543e215ed33fe05c38856786272cf531548
  plan_head_after: 9f498505fb70681bdde2339a06b486fb0863f17c

tech-stack:
  added: []
  patterns:
    - "Join composition: join_query renders fixed `<keyword><table> AS <alias> ON <on>` via lit/push_query/push_ident; SelectQ stores join clauses in joins and render_body emits one space before each stored clause in call order"
    - "Grouping render pipeline: group_by appends column_query(col) to groups and render_body joins groups with sql.join_queries(\", \") after WHERE; having ignores only empty ok predicates and preserves errored ones, rendered by sql.and_all(havings)"
    - "Typed aggregate expressions from 05-02 flow into select_as projections, HAVING predicates, ORDER BY asc/desc and expressions over columns (SUM((\"total\" + ?))) with bound parameters for both dialects"
    - "TDD evidence pattern: failing tests committed first (test(05-04)), observed check refusal recorded at .gsd/tdd-evidence/05-04/task{1,2}-red.json, then implementation committed (feat(05-04))"

key-files:
  created: []
  modified:
    - src/sql_select.blood
    - src/sql_select_tests.blood

key-decisions:
  - "`join` is the single canonical inner-join method rendering `INNER JOIN <table> AS <alias> ON <on>`; `left_join` renders `LEFT JOIN`; no `inner_join` alias exists (D-05, PKG-03)"
  - "Join aliases pass through push_ident and table/ON fragments are pushed Queries; empty or errored ON records/propagates deferred sql.Error.Usage, and multiple joins preserve call order and parameter order with PostgreSQL $n rebasing (D-05, D-08, SQL-04, SQL-10)"
  - "group_by(col) appends column_query(col) to groups in call order; having(pred) drops only empty ok predicates and preserves errored ones; render_body emits GROUP BY via sql.join_queries(groups, \", \") and HAVING via sql.and_all(havings) after WHERE (D-06, SQL-05)"
  - "Typed aggregate expressions work in projections, HAVING, ORDER BY and over scalar expressions (sum(add(total, 0.0f64))); count() keeps groups/HAVING/WHERE while clearing distinct/order/limit/offset (D-04, D-06, SQL-03, SQL-05, SQL-13)"
  - "TDD RED evidence recorded semantically for both tasks: Blood 0.0.24 test output format is unsupported by gsd_run check tdd-red-evidence (INVALID_RED invalid_record), matching Phase 1/02/03/04 and 05-01..05-03 precedent"
  - "Shared requirement IDs SQL-04, SQL-05, SQL-10 remained blocked by the ready-ids gate because sibling Phase 5 plans declare them without summaries yet; none marked complete here"

patterns-established:
  - "Join builder pattern: literal keyword + push_query(table) + literal AS + push_ident(alias) + literal ON + pushed ON predicate; ON emptiness checked before push, otherwise record_error(Usage)"
  - "Grouping/having rendering order: SELECT -> FROM -> joins -> WHERE -> GROUP BY -> HAVING -> ORDER BY -> LIMIT/OFFSET, with sql.join_queries and sql.and_all owning separators/parenthesization"
  - "TDD evidence: failing test commit (test(05-04)), observed refusal recorded under .gsd/tdd-evidence/05-04/, then implementation commit (feat(05-04))"

requirements-completed: [SQL-04, SQL-05, SQL-10]

coverage:
  - id: D1
    description: "Typed inner/left joins render golden dialect-aware SQL with alias-qualified ON predicates and bound params, ordered multiple joins with $n rebasing, sql.ident named handles, and deferred Usage for invalid alias/empty/errored ON"
    requirement: "SQL-04"
    verification:
      - kind: unit
        ref: "src/sql_select_tests.blood#sql join inner and left"
        status: pass
      - kind: unit
        ref: "src/sql_select_tests.blood#sql join alias validation and empty on"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 146 passed failed=0 both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D2
    description: "group_by/having render GROUP BY and HAVING golden SQL for both dialects with chained group columns, single unwrapped/multiple parenthesized HAVING predicates, aggregate projections/ordering/expressions, and empty/errored HAVING handling"
    requirement: "SQL-05"
    verification:
      - kind: unit
        ref: "src/sql_select_tests.blood#sql aggregate group by and having"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (ok: check; 146 passed failed=0 both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D3
    description: "count() composes with grouping and HAVING: preserves groups/HAVING and WHERE while clearing distinct/order/limit/offset, rendering COUNT(*) AS \"count\" for both dialects"
    requirement: "SQL-05"
    verification:
      - kind: unit
        ref: "src/sql_select_tests.blood#sql aggregate count helper keeps groups"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint (146 passed failed=0 both modes; ok: 0 lint findings)"
        status: pass
    human_judgment: false
  - id: D4
    description: "Dialect-aware rendering and bind parameterization for joins, grouping, aggregates and HAVING: ? placeholders for SQLite, $n for PostgreSQL, exact Vec<sql.Val> order, and max-bind-params gate intact"
    requirement: "SQL-10"
    verification:
      - kind: unit
        ref: "src/sql_select_tests.blood#sql join inner and left (both dialects)"
        status: pass
      - kind: unit
        ref: "src/sql_select_tests.blood#sql aggregate group by and having (both dialects)"
        status: pass
      - kind: other
        ref: "blood check && blood test && blood test --release && blood lint && blood pkg lock --offline (ok: check; 146 passed failed=0 both modes; ok: 0 lint findings; pkg: 9 verified dependencies)"
        status: pass
    human_judgment: false

duration: "3 min (185 s)"
completed: 2026-12-26
status: complete
---

# Phase 05 Plan 04: Typed Joins, Grouping and Aggregates Summary

**Типизированные `join`/`left_join` и `group_by`/`having` с агрегатными проекциями, параметризованным SQL и golden-проверкой для SQLite и PostgreSQL**

## Performance

- **Duration:** 3 min (185 s)
- **Started:** 2026-12-26T21:55:55Z
- **Completed:** 2026-12-26T21:59:00Z
- **Tasks:** 2/2 completed
- **Files modified:** 2 (0 created, 2 modified)

## Accomplishments

- Task 1 (TDD RED→GREEN): расширен `src/sql_select.blood` (`namespace linq.sql`) — добавлены `priv fn join_query`, `SelectQ.join<T>` (единственный канонический inner join → `INNER JOIN`), `SelectQ.left_join<T>` (`LEFT JOIN`), алиасы через `push_ident`, таблицы/`ON` через `push_query`, отложенный `sql.Error.Usage` для пустого/ошибочного `ON` и невалидного алиаса; расширен `src/sql_select_tests.blood` тестами `sql join inner and left` и `sql join alias validation and empty on`, покрывающими golden SQL/`Vec<sql.Val>` обоих диалектов, left join с `and(...)` и параметром, множественные join в порядке вызова с `$n` rebasing, CTE-хэндл `sql.ident("active")`, невалидные алиасы в `join`/`left_join`, пустой и ошибочный `ON` (D-05, D-08, SQL-04, SQL-10).
- Task 2 (TDD RED→GREEN): расширен `src/sql_select.blood` методами `SelectQ.group_by<T, U, C: ColumnRef<U>>`, `SelectQ.having<T>` и рендерингом ` GROUP BY ` (через `sql.join_queries(groups, ", ")`) и ` HAVING ` (через `sql.and_all(havings)`) в `render_body` после `WHERE`; расширен `src/sql_select_tests.blood` тестами `sql aggregate group by and having` и `sql aggregate count helper keeps groups`, покрывающими golden SQL/params обоих диалектов, `AVG(...) AS "a"`, цепочку `group_by`, одиночный/множественный `HAVING`, агрегатный `ORDER BY ... DESC NULLS LAST`, `SUM(("total" + ?))`, пустой/ошибочный `HAVING` и композицию `count()` с группами/`HAVING`/`WHERE` (D-04, D-06, D-08, SQL-03, SQL-05, SQL-10, SQL-13).
- Полный gate плана зелёный: `blood check` → `ok: check`; `blood test` → `passed=146 failed=0`; `blood test --release` → `passed=146 failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; grep-анкеры задач и плана exit 0; `! rg 'pub fn SelectQ.inner_join'` выполняется; изменены только `src/sql_select.blood` и `src/sql_select_tests.blood`; `src/sql_expr.blood`, `package.blood`, `package.lock`, `blood-lint.json`, `AGENTS.md`, `docs/` и прочие файлы не изменены; запрещённых `fn main`/`dbg`/`ffi`/`std.Unsafe` в изменённых файлах нет.

## Task Commits

Each task was committed atomically (TDD RED → GREEN):

1. **Task 1 RED: Add failing sql join tests** — `11f92bb` (test)
2. **Task 1 GREEN: Implement typed sql joins with alias validation** — `18dab5b` (feat)
3. **Task 2 RED: Add failing sql grouping and aggregate tests** — `48f3d6c` (test)
4. **Task 2 GREEN: Implement sql grouping aggregates and having** — `9f49850` (feat)

**Plan metadata:** commit создаётся после этого файла (`docs(05-04): complete typed joins grouping and aggregates plan`)

_Note: обе задачи — TDD (`tdd="true"`); для каждой есть отдельные RED и GREEN коммиты, REFACTOR-коммит не требовался._

## TDD Gate Compliance

- Task 1 (`type="auto" tdd="true"`, behavior-adding): RED-коммит `11f92bb` (`test(05-04): add failing sql join tests`) предшествует GREEN-коммиту `18dab5b` (`feat(05-04): implement typed sql joins with alias validation`).
  - **RED:** добавлены `sql join inner and left` и `sql join alias validation and empty on` в `src/sql_select_tests.blood`; `blood test` завершился с кодом 2 и `refused=2` — `[check] rejected dot_call: join` в `src/sql_select_tests.blood:434:13` и `src/sql_select_tests.blood:544:22` (`listed=0 picked=144 executed=24 passed=142 failed=0 skipped=0 refused=2 cached=118`). Semantic assessment: намеренный RED, новые join-тесты отклонены только потому, что `SelectQ.join`/`SelectQ.left_join` и `join_query` ещё не реализованы; остальные 142 теста прошли, посторонних падений нет.
  - **GREEN:** добавлены `join_query`, `SelectQ.join`, `SelectQ.left_join`; после исправления вызова `bad_on` без лишнего `move` (read-borrow ON) `blood check` → `ok: check`, `blood test` → `144 passed failed=0`, `blood test --release` → `144 passed failed=0`, `blood lint` → `ok: 0 lint findings`; grep-анкер Task 1 exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/05-04/task1-red.json` (`gsd_run check tdd-red-evidence` → `INVALID_RED (invalid_record)`, `format: unknown`, semanticAssessment записан — формат вывода Blood 0.0.24 не поддержан классификатором, как в предыдущих планах).
- Task 2 (`type="auto" tdd="true"`, behavior-adding): RED-коммит `48f3d6c` (`test(05-04): add failing sql grouping and aggregate tests`) предшествует GREEN-коммиту `9f49850` (`feat(05-04): implement sql grouping aggregates and having`).
  - **RED:** добавлены `sql aggregate group by and having` и `sql aggregate count helper keeps groups`; `blood test` завершился с кодом 2 и `refused=2` — `[check] rejected dot_call: group_by` в `src/sql_select_tests.blood:599:13` и `[check] rejected dot_call: having` в `src/sql_select_tests.blood:737:14` (`listed=0 picked=146 executed=26 passed=144 failed=0 skipped=0 refused=2 cached=118`). Semantic assessment: намеренный RED, тесты отклонены только из-за отсутствия `SelectQ.group_by`/`SelectQ.having` и рендеринга `GROUP BY`/`HAVING`; остальные 144 теста прошли.
  - **GREEN:** добавлены `SelectQ.group_by`, `SelectQ.having` и рендеринг `GROUP BY`/`HAVING` в `render_body`; `blood check` → `ok: check`, `blood test` → `146 passed failed=0`, `blood test --release` → `146 passed failed=0`, `blood lint` → `ok: 0 lint findings`; grep-анкер Task 2 exit 0.
  - **RED evidence:** `.gsd/tdd-evidence/05-04/task2-red.json` (`INVALID_RED (invalid_record)`, semanticAssessment записан).
- REFACTOR-коммит не требовался. Проверка gate regex: `test(05-04)` коммиты `11f92bb`, `48f3d6c` и `feat(05-04)` коммиты `18dab5b`, `9f49850` присутствуют; каждый GREEN следует за своим RED.

## Files Created/Modified

- `src/sql_select.blood` — расширен `namespace linq.sql`: `priv fn join_query`, `SelectQ.join<T>` (канонический `INNER JOIN`), `SelectQ.left_join<T>` (`LEFT JOIN`), `SelectQ.group_by<T, U, C: ColumnRef<U>>`, `SelectQ.having<T>`, рендеринг ` GROUP BY ` через `sql.join_queries` и ` HAVING ` через `sql.and_all` в `render_body` после `WHERE`; у всех публичных методов `///`-документация с C#-аналогами и правилами безопасности.
- `src/sql_select_tests.blood` — добавлены четыре golden/edge-теста: `sql join inner and left`, `sql join alias validation and empty on`, `sql aggregate group by and having`, `sql aggregate count helper keeps groups`.

## Decisions Made

- `join` — единственный канонический метод inner join (`INNER JOIN <table> AS <alias> ON <on>`), `left_join` рендерит `LEFT JOIN`; второго алиаса `inner_join` нет (D-05, PKG-03).
- Алиасы join проходят через `push_ident`; таблицы и `ON`-предикаты добавляются как `sql.Query`; пустой/ошибочный `ON` даёт отложенный `sql.Error.Usage`, а несколько join сохраняют порядок вызова и параметров с PostgreSQL `$n` rebasing (D-05, D-08, SQL-04, SQL-10).
- `group_by(col)` добавляет `column_query(col)` в `groups` в порядке вызова; `having(pred)` игнорирует только пустой ok-предикат и сохраняет ошибочный; `render_body` выводит ` GROUP BY ` через `sql.join_queries(groups, ", ")` и ` HAVING ` через `sql.and_all(havings)` после `WHERE` (D-06, SQL-05).
- Типизированные агрегатные выражения из 05-02 работают в проекциях, `HAVING`, `ORDER BY` и поверх скалярных выражений; `count()` сохраняет группы/`HAVING`/`WHERE`, очищая distinct/order/limit/offset (D-04, D-06, SQL-03, SQL-05, SQL-13).
- TDD RED evidence записан семантически для обеих задач: формат вывода Blood 0.0.24 не поддержан `gsd_run check tdd-red-evidence` (`INVALID_RED invalid_record`), как в планах Phase 1/02/03/04 и 05-01..05-03.
- Общие requirement ID `SQL-04`, `SQL-05`, `SQL-10` остались заблокированы ready-ids gate (их также объявляют sibling-планы Phase 5 без SUMMARY); здесь они не отмечены выполненными.

## Deviations from Plan

None - plan executed exactly as written.

## Issues Encountered

- **TDD RED classifier format gap (как в Phase 1/02/03/04 и 05-01..05-03):** `gsd_run check tdd-red-evidence` поддерживает TAP/JUnit/swift-testing/unittest/go-test; вывод `blood test` определяется как `format: unknown` и даёт `INVALID_RED (invalid_record)`. RED провалидирован семантически для обеих задач: Task 1 — exit 2, `refused=2` с `dot_call: join`; Task 2 — exit 2, `refused=2` с `dot_call: group_by`/`having`. Записи с `semanticAssessment` находятся в `.gsd/tdd-evidence/05-04/task{1,2}-red.json` (игнорируемая директория evidence).
- **Итерация GREEN Task 1:** первый прогон `blood check` отклонил `move bad_on` при передаче ON-предиката в `join` (`convention_mismatch`: параметр читается по `view`, а не `move`). `move` убран из вызова в том же GREEN-коммите; повторный gate зелёный. Это внутренняя итерация реализации, не отклонение от плана.
- **Shared requirements SQL-04, SQL-05, SQL-10 остались заблокированы ready-ids gate:** все три также объявляются sibling-планами (`05-05`/`05-06` без SUMMARY), поэтому `requirements.ready-ids` вернул `ready: []` и `blocked: [SQL-04, SQL-05, SQL-10]`; `REQUIREMENTS.md` здесь не отмечался, как и в предыдущих фазах.
- **Sequential execution on main:** репозиторий использует `branching_strategy: none`; согласно sequential-mode dispatch оркестратора все четыре task-коммита сделаны прямо в `main` (как в 01-01..05-03).

## Threat Flags

None — новая security-relevant поверхность за пределами threat model плана отсутствует. Реализованы митигации: T-05-15 алиасы join проходят через `push_ident` (валидация/quoting pkg/sql), таблицы/`ON` — через `push_query`, невалидные алиасы и пустой/ошибочный `ON` дают `sql.Error.Usage`; T-05-16 `ON`/`HAVING` операнды связываются через типизированные предикаты/`Expr<T>` (`push_to_val`/`push_val`), golden-тесты проверяют точные `Vec<sql.Val>` и `$n` rebasing; T-05-17 пустой/ошибочный `ON` и `HAVING` обрабатываются явно (пустой игнорируется только для ok-запросов, ошибочный сохраняется), порядок колонок group сохраняется; T-05-18 `join` — единственное каноническое имя inner join (проверено негативным grep), golden join SQL использует `col_as`-квалификацию; T-05-SC `package.blood`/`package.lock`/`blood-lint.json`/`AGENTS.md`/`docs/` не изменялись, `blood pkg lock --offline` → 9 verified dependencies, новых зависимостей/`ffi`/`std.Unsafe`/`fn main`/`dbg` нет.

## User Setup Required

None - no external service configuration required.

## Next Phase Readiness

- Phase 5 plan 05-04 завершён на Blood 0.0.24: `linq.sql` теперь поддерживает типизированные `join`/`left_join` с валидацией алиасов и отложенными `Usage`-ошибками, а также `group_by`/`having`, агрегатные проекции/сортировку/`HAVING` и композицию `count()` с группами; 146 тестов проходят в dev и release, 0 lint findings, 9 проверенных зависимостей, манифест/lock/lint-конфиг не изменены.
- Готово для `05-05` (extended SQL: CTE, derived sources, `EXISTS`/`IN (SELECT)`, set operations и dialect-gates) и `05-06` (SQLite Memory/Recorder интеграция, Form S docs и полный Phase 5 gate). Общие требования `SQL-04`, `SQL-05`, `SQL-10` остаются заблокированными до появления SUMMARY у всех declaring siblings. Блокеров нет.

---

## Self-Check: PASSED

- Modified files exist: `src/sql_select.blood`, `src/sql_select_tests.blood`.
- Commits exist and are ancestors of HEAD: `11f92bb`, `18dab5b`, `48f3d6c`, `9f49850`.
- Frontmatter reconciliation: `plan_head_before` `f7cc2543e215ed33fe05c38856786272cf531548` → `plan_head_after` `9f498505fb70681bdde2339a06b486fb0863f17c` count 4 = `commits: 4` (`actuals.tasks: 2`, `actuals.tokens: 5290` = 21162 diff chars / 4).
- Plan verification commands pass: `blood check` → `ok: check`; `blood test` → `passed=146 failed=0`; `blood test --release` → `passed=146 failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; Task 1/Task 2/plan grep anchors exit 0; `! rg 'pub fn SelectQ\.inner_join'` holds; only `src/sql_select.blood` and `src/sql_select_tests.blood` changed since plan head; `src/sql_expr.blood`, `package.blood`, `package.lock`, `blood-lint.json`, `AGENTS.md`, `docs/` and other src files unchanged; no `fn main`/`dbg`/`ffi`/`std.Unsafe` in modified sources.
- TDD gate: `test(05-04)` commits `11f92bb`, `48f3d6c` precede `feat(05-04)` commits `18dab5b`, `9f49850`; each GREEN descends from its RED commit; no REFACTOR needed.
- Coverage block classification complete (D1–D4 all `human_judgment: false` with passing automated verification).

---
*Phase: 05-typed-sql-builder-core*
*Completed: 2026-12-26*
