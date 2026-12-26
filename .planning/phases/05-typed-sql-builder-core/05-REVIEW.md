---
phase: 05-typed-sql-builder-core
reviewed: 2026-12-26T22:37:27Z
depth: deep
files_reviewed: 11
files_reviewed_list:
  - src/sql_expr.blood
  - src/sql_select.blood
  - src/sql_expr_tests.blood
  - src/sql_select_tests.blood
  - src/sql_extended_tests.blood
  - src/sql_sqlite_tests.blood
  - src/sql_consumer_tests.blood
  - docs/sql-builder.md
  - docs/contract.md
  - docs/operators.md
  - README.md
findings:
  critical: 1
  warning: 2
  info: 2
  total: 5
  necessity: 0
status: issues_found
---

# Phase 05: Code Review Report

**Reviewed:** 2026-12-26T22:37:27Z
**Depth:** deep
**Files Reviewed:** 11
**Status:** issues_found

## Summary

Проверены решения D-01..D-10, обязательные требования SQL-01..SQL-05, SQL-10, SQL-13, безопасность параметров/идентификаторов, deferred-ошибки, диалектные gates, тесты, документация и ограничения проекта. Гейты репозитория перепроверены: `blood check` → `ok: check`; `blood test` и `blood test --release` → `159 passed, failed=0`; `blood lint` → `0 findings`; `blood pkg lock --offline` → `9 verified dependencies`. `package.blood`, `package.lock`, `blood-lint.json` не изменены относительно `80e33b7`; новых зависимостей/возможностей, `fn main`, `dbg`, `ffi`, `std.Unsafe`, `unsafe_raw` и динамических `sql.frag` в исходниках нет; `sql.pg` используется только в тестовом файле.

Сильные стороны: весь SQL собирается через публичный `pkg/sql` `QueryBuilder`/`Query.build`, значения становятся bind-параметрами, идентификаторы проходят `push_ident`/`Col.of`/`validate_ident`, Option/3VL и пустые `IN`/`NOT IN` обработаны корректно, deferred `sql.Error` в основном сохраняется, golden-тесты для обоих диалектов и SQLite Memory/Recorder-покрытие содержательны.

Тем не менее найдены один блокирующий дефект в диалектном gate для set operations и два warning-дефекта в обработке deferred-ошибок/пустых фрагментов. Все три воспроизведены во временном probe-пакете вне репозитория (без изменения исходников):

- `exists(sub)` / `in_subquery(col, sub)` / `from_subquery(sub, alias)` / `cte(name, sub)` с `sub`, содержащим `INTERSECT ALL`/`EXCEPT ALL`, успешно проходят `build(.Sqlite)` и возвращают SQLite-невалидный SQL вместо `sql.Error.Usage`.
- `select_as(col, "bad alias").count()` и `order_by(sql.ident("bad name")).count()` успешно собираются: `count()` выбрасывает фрагменты с deferred-ошибкой.
- `select_query(sql.frag(""))`, `join(sql.frag(""), ...)` и `case_when(sql.frag(""), ...)` успешно собираются в синтаксически битый SQL.

Тесты покрывают верхнеуровневые gates и golden-сценарии, но перечисленные комбинации не покрыты; для live PostgreSQL ожидаемо нет исполнения (golden + Recorder для обеих сторон, как зафиксировано).

## Critical Issues

### CR-01: SQLite gate для `INTERSECT ALL`/`EXCEPT ALL` обходится через вложенные подзапросы и CTE

**File:** `src/sql_select.blood:580` (также `src/sql_select.blood:135-151`, `:300-319`, `:665-671`, `:712-724`, `:741-753`)
**Issue:** `gate_error` проверяет только `q.rest` верхнеуровневого `SelectQ`. Функции `exists`/`in_subquery`/`from_subquery`/`cte` преобразуют вложенный `SelectQ<U>` через `sub.to_query()` в обычный `sql.Query`, теряя метаданные `rest` (и `cte` хранит только `body: sql.Query`). Поэтому `gate_error` не видит `IntersectAll`/`ExceptAll` внутри подзапроса или тела CTE, и `build(.Sqlite)`/`to_query_for(.Sqlite)` возвращают `Ok` с SQL, содержащим `INTERSECT ALL`/`EXCEPT ALL`, который SQLite отклоняет при исполнении. Нарушен контракт `build`/`to_query_for` и заявленный в `docs/sql-builder.md:282-285`, `docs/contract.md:869-871` dialect gate. Пример:

```blood
let other = linq.sql.from<ExtUser>().select(ExtUser.c().id)
let sub = linq.sql.from<ExtUser>().select(ExtUser.c().id).intersect_all(other)
let q = linq.sql.from<ExtUser>().where(linq.sql.exists(sub))
let (sql, _p) = q.build(.Sqlite)? // Ok: "... WHERE EXISTS (SELECT \"id\" FROM \"users\" INTERSECT ALL SELECT ...)"
// ожидается: Err(sql.Error.Usage)
```

То же воспроизводится для `in_subquery`, `from_subquery` и `cte`/`with`. `from_query`/`select_query`/join `table` — документированные trusted escape hatches, но перечисленные функции принимают типизированный `SelectQ` и обязаны применять диалектный gate.
**Fix:** Пробросить метаданные gate через вложенные типизированные конструкции. Например, добавить приватный флаг `sqlite_all_blocked` в `SelectQ`/`Cte` (выставлять при `intersect_all`/`except_all`, копировать в `Cte` и агрегировать при `exists`/`in_subquery`/`from_subquery`/`with`) и расширить `gate_error`, чтобы он проверял CTE-тела и вложенные флаги; для `exists`/`in_subquery`, возвращающих `sql.Query`, либо ввести обёртку/поле метаданных, либо (минимальный безопасный вариант) консервативно записывать deferred `sql.Error.Usage` при вложении compound с `.IntersectAll`/`.ExceptAll` и обновить документацию. Добавить регрессионные тесты `build(.Sqlite)` → `Usage` и `build(.Postgres)`/`to_query_for(.Postgres)` → рендер для всех четырёх путей вложения (`exists`, `in_subquery`, `from_subquery`, `cte`).

## Warnings

### WR-01: `SelectQ.count()` молча теряет deferred-ошибки из удаляемых проекций/сортировки

**File:** `src/sql_select.blood:385-433` (деструктуризация `projs: _` на `:388`, `orders: _` на `:395`)
**Issue:** `count()` заменяет `projs` на `COUNT(*) AS "count"` и очищает `orders`/`limit`/`offset`/`distinct`, но не проверяет `is_ok()` у выбрасываемых `projs`, `orders` и `default_projs`. Deferred `sql.Error` (например, `Usage` из невалидного alias/идентификатора) теряется, и битая до этого query внезапно успешно собирается. Это нарушает инвариант «first error wins / errored query never silently dropped» (`docs/contract.md:798-807`). Воспроизведено:

```blood
let q = linq.sql.from<SelUser>().select_as(SelUser.c().id, "bad alias")
let cq = q.count()
let r: Result<(str, Vec<sql.Val>), sql.Error> = try cq.build(.Sqlite)
// Ok("SELECT COUNT(*) AS \"count\" FROM \"users\""), хотя q.build(.Sqlite) → Err(Usage)

let q2 = linq.sql.from<SelUser>().order_by(sql.ident("bad name")).count()
// тоже Ok; исходная deferred-ошибка в orders потеряна
```

**Fix:** Перед заменой/очисткой проверить `default_projs`, все элементы `projs` и `orders` на `is_ok()`; при первом `!is_ok()` сохранить ошибку в `out_err` (если он ещё `None`), не перезаписывая существующую (`sql.Query.is_ok()` доступен; при необходимости извлечь исходный error через `Query.build`, иначе записать `sql.Error.Usage`). Добавить тесты `select_as(..., "bad alias").count()` и `order_by(sql.ident("bad name")).count()` → `build` возвращает ошибку.

### WR-02: Пустые `sql.Query`-фрагменты в `select_query`, `join`/`left_join` table и `case_when` cond дают битый SQL без ошибки

**File:** `src/sql_select.blood:185-192`, `:241-254`; `src/sql_expr.blood:549-561`, `:601-622`
**Issue:** В отличие от `from_query` (`src/sql_select.blood:112-119`, пустой источник → deferred `Usage`) и `join_query` (пустой `ON` → `Usage`), пустые ok-фрагменты в других raw-позициях не отклоняются:
- `select_query(sql.frag(""))` → `build(.Sqlite)` возвращает `Ok`, SQL `SELECT  FROM "users"` (первый explicit proj считается непустым списком и заменяет default);
- `from_as(...).join(sql.frag(""), "o", on)` → `Ok`, SQL `... INNER JOIN  AS "o" ON ...`;
- `case_when(sql.frag(""), "adult").else_("x")` (и `SearchedCase.when(..., sql.frag(""), ...)`) → `Ok`, SQL `CASE WHEN  THEN ? ELSE ? END`.
Отдельно `select_query` с несколькими проекциями даёт лишние запятые. Это публичный API, и `build` должен либо отклонять такие фрагменты, либо гарантировать валидный SQL.

**Fix:** В `SelectQ.select_query` при `proj.is_empty()` записывать deferred `sql.Error.Usage` (если `out.err` ещё `None`) и не добавлять пустую проекцию; в `join_query` проверять `table.is_empty()` до записи `AS`/`ON` и записывать `Usage` (сохраняя уже имеющуюся ошибку `table`/`on`); для `case_when`/`SearchedCase.when` добавить проверку `cond.is_empty()` (например, поле-флаг ошибки в `SearchedCase` или проверка в `render_searched_case`, где пустой `branches[i].0` пишет `record_error(sql.Error.Usage)`), сохраняя errored-условия через `push_query`. Добавить регрессионные тесты на все три пути.

## Info

### IN-01: Документация неполно перечисляет trust boundary для `sql.Query`-позиций

**File:** `docs/sql-builder.md:318-321` (также `docs/contract.md:887-888`)
**Issue:** Как trusted raw-Query escape hatches названы только `select_query`, `from_query`, `from_subquery` и join `table`. Однако произвольный `sql.Query` также принимают `where`, `where_if`, `having`, `join`/`left_join` `on`, `order_by`, `and`/`or`/`not`, результат closure в `opt`, условия `case_when`/`SearchedCase.when` и `table`/`source` других raw-путей. Вызов `sql.frag(userInput)` через любую из этих позиций внесёт сырой SQL; код библиотеки при этом не делает динамических `frag`/`unsafe_raw`. Это не дефект реализации, но неполное описание границы доверия может привести потребителей к ошибочному выводу, что «все значения всегда bind-параметры» распространяется и на произвольные `sql.Query`.
**Fix:** Расширить раздел safety/contract: явно перечислить, что все параметры типа `sql.Query` (предикаты, элементы `order_by`, `ON`, условия `case_when`, сырые проекции/источники/таблицы join) доверенные и должны собираться только builder-хелперами или фиксированными/валидированными фрагментами; никогда не передавать туда `sql.frag`/`sql.unsafe_raw` с пользовательским вводом.

### IN-02: Документация неточно обобщает PostgreSQL `SUM`/`AVG` как `NUMERIC` → `Val.Text`

**File:** `docs/sql-builder.md:236-238` (также `docs/operators.md:634`)
**Issue:** Утверждение «On PostgreSQL, `SUM` and `AVG` return `NUMERIC`, which `pkg/sql.pg` decodes as `Val.Text`» неверно для части типов, которые маппит `@derive(sql.Table)` (`i64`→`BIGINT`, `f64`→`DOUBLE PRECISION`): `SUM(double precision)`/`AVG(double precision)` возвращают `double precision` (декодируется как `Val.Real`), `SUM(integer/smallint)` — `bigint` (`Val.Int`); `NUMERIC` (→ `Val.Text` по правилам `pkg/sql.pg`) возвращают `SUM(bigint)`, `SUM(numeric)`, `AVG(integer/bigint/numeric)`. Например, `sum(Order.c().total)` для `total: f64` на PostgreSQL даст `double precision`, а не `NUMERIC`/`Text`. Из-за blanket-формулировки Phase 6 может получить неверное представление о декодировании.
**Fix:** Уточнить caveat по типам: перечислить, какие агрегаты возвращают `NUMERIC` (целочисленные `SUM(bigint)`/`AVG(integer)`, `numeric`) и какие — `double precision`/`bigint`; обновить `docs/operators.md` и `docs/sql-builder.md` одинаково (и при необходимости упомянуть в contract).

---

_Reviewed: 2026-12-26T22:37:27Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: deep_
