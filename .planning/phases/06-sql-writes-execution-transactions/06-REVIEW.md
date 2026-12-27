---
phase: 06-sql-writes-execution-transactions
reviewed: 2026-12-27T00:49:27Z
depth: deep
files_reviewed: 16
files_reviewed_list:
  - src/sql_insert.blood
  - src/sql_delete.blood
  - src/sql_update.blood
  - src/sql_exec.blood
  - src/sql_insert_tests.blood
  - src/sql_delete_tests.blood
  - src/sql_update_tests.blood
  - src/sql_exec_tests.blood
  - src/sql_recorder_tests.blood
  - src/sql_sqlite_write_tests.blood
  - src/sql_forms_consumer_tests.blood
  - package.blood
  - docs/sql-builder.md
  - docs/contract.md
  - docs/operators.md
  - README.md
findings:
  critical: 2
  warning: 6
  info: 2
  total: 10
  necessity: 1
status: issues_found
---

# Phase 06: Code Review Report

**Reviewed:** 2026-12-27T00:49:27Z
**Depth:** deep
**Files Reviewed:** 16
**Status:** issues_found

## Summary

Проверены все новые write/execution-модули (`InsertQ`, `DeleteQ`, `UpdateQ`, `SelectQ` runners), новые SQL-тесты, `package.blood` (отсутствие `caps`-потолка), обновлённые `docs/sql-builder.md`, `docs/contract.md`, `docs/operators.md` и `README.md`. Гейты на 0.0.24 воспроизведены: `blood check` -> `ok: check`; `blood test` -> 196 passed, failed=0; `blood test --release` -> 196 passed; `blood lint` -> 0 findings; `blood pkg lock --offline` -> 9 verified dependencies; отдельный свежий Git-consumer с `Dep { name: "linq", caps: [.Clock] }` + `Grant { via: ["linq", "sql"], caps: [.Clock] }` (в том числе без собственного `caps`-поля) даёт `pkg: 2 verified dependencies` и `ok: check`. `package.blood` не содержит `caps`, `sql.pg`/`sql.sqlite` используются только в тестах, `main`/`ffi`/`Unsafe`/`dbg` в `src/` отсутствуют, `package.lock`/`blood-lint.json` не изменены.

Основная логика D-01..D-10, deferred-error модель, привязка значений через `sql.Val`, identifier validation, dialect gates, Row decode, транзакционный interop, `sql.Recorder` call-sequence и SQLite Memory roundtrip реализованы и покрыты тестами. Однако найдены два существенных дефекта поведения: (1) `rehole_dollar` в `UpdateQ.to_query`/`to_query_for` переполняет `u64` и роняет процесс trap-ом `integer_overflow` на `raw`-фрагменте с длинной последовательностью цифр после `$` (и вообще трактует любой `$` как placeholder, ломая валидные PostgreSQL-фрагменты); (2) `DeleteQ` с единственным WHERE-предикатом, оканчивающимся строчным комментарием `--`, поглощает `RETURNING`: удаление выполняется, а `returning_all()` молча возвращает пустой `Vec` (потеря возвращаемых данных). Также выявлены: диалект-зависимое отклонение PostgreSQL-предикатов в `DeleteQ.where`, невалидный на SQLite `DEFAULT VALUES` + upsert, неработающие примеры в README/docs и ряд неточностей документации.

Проверки выполнялись также на временной копии пакета в `/tmp/opencode/linq06-review-probe` (исходники репозитория не изменялись): trap `integer_overflow` в `src/sql_update.blood:361`, `DELETE ... -- note RETURNING *` и пустой `returning_all()`, `sql.Error.Syntax` для `default_values() + upsert` на SQLite Memory, Refusal `unhandled_failure` для README tx-сниппета.

## Critical Issues

### CR-01: `rehole_dollar` integer overflow trap и переширокий разбор `$` в `UpdateQ.to_query`/`to_query_for`

**Severity:** BLOCKER
**File:** `src/sql_update.blood:348-387` (trap на строке 361)
**Issue:** `rehole_dollar` разбирает цифры после `$` без проверки переполнения: `acc = acc * 10u64 + (bs[j] - 48u8).to_u64()`. При `raw`-фрагменте с `$` и более чем 20 цифрами (например, `linq.sql.update<PUser>().set(..., 1i64).where(sql.frag("x = $99999999999999999999999999")).to_query_for(.Postgres)`) публичный API падает trap-ом `integer_overflow` в `src/sql_update.blood:361` вместо возврата deferred `sql.Error.Usage` (воспроизведено). Кроме того, сканер считает любой байт `$` началом placeholder-а, не учитывая SQL-контекст: `where(sql.frag("bio::text <> $$abc$$"))` и `where(sql.frag("email <> '$1'"))` дают errored `Query` (`sql.Error.Usage`) при `to_query_for(.Postgres)`, хотя это валидные PostgreSQL dollar-quote/строковые литералы; при совпадении литерального `$n` с ожидаемым `next_idx` параметр будет молча подменён. Документированный caveat говорит только о литеральных `?`/`$n` в `sql.frag`, но не о trap-е и не о любом `$`. `build`/`exec`/`returning_*` не затронуты (делегируют `sql.Update`), но `to_query_for` прямо рекомендуется в Pattern B для `tx.exec(...)`.
**Fix:** Ограничить разбор цифр проверяемым накоплением (переполнение -> `record_error(sql.Error.Usage)` и errored `Query`), а лучше распознавать placeholder-ы только в валидных позициях, пропуская строковые литералы/комментарии/dollar-quote (переиспользовать лексические проверки `pkg/sql`/`sql.internal.can_start_dollar_token`), либо не перекодировать SQL вручную. Добавить регрессионные тесты на длинную последовательность цифр, литерал `'$1'` и dollar-quote в `where`.

```blood
// минимум — безопасный разбор номера placeholder-а
let mut bad: bool = false
while j < n && bs[j] >= 48u8 && bs[j] <= 57u8 {
    let d: u64 = (bs[j] - 48u8).to_u64()
    if acc > (std.u64.MAX - d) / 10u64 {
        bad = true
        break
    }
    acc = acc * 10u64 + d
    j += 1u64
}
if bad || j == j0 || acc != next_idx || acc > params.len() {
    b.record_error(sql.Error.Usage)
    return b.finish()
}
```

### CR-02: `DeleteQ` с единственным WHERE-предикатом, оканчивающимся `--`-комментарием, теряет `RETURNING`

**Severity:** BLOCKER
**File:** `src/sql_delete.blood:131-163`
**Issue:** `render_delete` делает `let w = sql.where_all(q.wheres)` и затем приклеивает `" RETURNING *"` / `" RETURNING <cols>"`. Для единственного предиката `pkg/sql` `where_all` (`clause.blood` `join_parts_prefixed`, ветка `count == 1`) не добавляет `GuardStart`/`GuardEnd` и не переносит строку после незакрытого строчного комментария. Запрос `linq.sql.delete<PUser>().where(sql.frag("age > 10 -- note")).returning_star().build(.Sqlite)` рендерит `DELETE FROM "p_users" WHERE age > 10 -- note RETURNING *` (проверено); на SQLite Memory строка удаляется, а `returning_all()` возвращает `Ok([])` (0 строк), `returning_one/opt` падают `NotFound`. С несколькими предикатами guard-маркеры `where_all` добавляют `\n` перед `)` и проблема не проявляется; `UpdateQ` защищён `pkg/sql` `qb_push_wheres`/`where_ends_in_line_comment`. Это молчаливая потеря возвращаемых строк при уже совершённом удалении (data-loss/reporting risk).
**Fix:** Гарантировать завершение строчного комментария перед `RETURNING` для единственного предиката: добавлять `\n` после WHERE-фрагмента (безусловно или при обнаружении незакрытого комментария через лексический сканер), либо оборачивать WHERE в guarded-форму, аналогичную `qb_push_wheres`; обновить golden-строки при необходимости. Добавить тесты `Sqlite` и `.Postgres` (`Recorder` + `sqlite.Memory`) на `--` в single/multi WHERE с `returning_star` и `returning_*`.

## Warnings

### WR-01: README multi-row INSERT пример нарушает правило `set`/`set_many` и не собирается

**Severity:** WARNING
**File:** `README.md:252-257`
**Issue:** После двухстрочных `set_many(id, [1,2])` и `set_many(email, [...])` вызывается `.set(User.c().bio, Option<str>.None)`. `InsertQ.set` при `row_count == 2` возвращает deferred `sql.Error.Usage` (`if rc != 1u64`), поэтому пример не проходит `build`/`returning_all()` (воспроизведено на пробе). Это противоречит и `docs/sql-builder.md:435-439`.
**Fix:** Заменить на `set_many(User.c().bio, [Option<str>.None, Option<str>.None])` (или задать `bio` до/вместе с другими `set_many` одинаковым числом строк) и добавить/проверить исполняемый пример.

### WR-02: Транзакционный пример в README и `docs/sql-builder.md` не компилируется (нет `?` у `exec()`)

**Severity:** WARNING
**File:** `README.md:284-291`, `docs/sql-builder.md:659-668`
**Issue:** Внутри `sql.tx_write(|mut tx: sql.Tx| -> i64 { provide { sql.InTx(tx.id()) } { ... .exec() } })` вызов `.exec()` возвращает `fails { sql.Error }`, но не обработан: компилятор отказывает `unhandled_failure: linq.sql.InsertQ.exec raises sql.Error, which is not handled here` (воспроизведено на копии сниппета). В тестах (`sql_recorder_tests.blood:226-233`, `sql_exec_tests.blood:163-176`) используется `.exec()?`.
**Fix:** Использовать `.exec()?` (как в тестах) либо `try { ... }`; для транзакционного сниппета — `.exec()?` и, при необходимости, уточнить, что ошибка прокидывается через `?` в `fails E` замыкания `tx_write`.

### WR-03: `DeleteQ.where` валидирует предикат рендером под `.Sqlite` и отклоняет валидные PostgreSQL-предикаты

**Severity:** WARNING
**File:** `src/sql_delete.blood:48-67` (строка 56)
**Issue:** Для проверки «не пустой/не blank» `DeleteQ.where` вызывает `pred.build(.Sqlite)` и при `Result.Err` сохраняет ошибку как deferred. Предикат с guard-маркерами (например, `sql.and_all([sql.frag("age > 10"), sql.frag("bio::text <> $$it's$$")])`) валиден и собирается для `.Postgres`, но SQLite-сканер guard видит незакрытую кавычку в dollar-quote и возвращает `sql.Error.Syntax`; в результате `linq.sql.delete<PUser>().where(pred).build(.Postgres)` возвращает `Err(Syntax)` (проверено пробой), тогда как тот же предикат в `UpdateQ.where` собирается для `.Postgres` успешно (`UpdateQ` проверяет только `err`/empty/whitespace без рендера под чужим диалектом). Это ломает D-06 (поддержка PostgreSQL) для законных PostgreSQL-фрагментов.
**Fix:** Проверять пустоту/blank без рендера под чужим диалектом: опираться на `pred.is_empty()`, наличие `sql`-текста/параметров и `query_deferred_error` (только исходная deferred-ошибка должна сохраняться), а синтаксические guard-проверки отложить до `build(dialect)` для целевого диалекта. Например, игнорировать `Result.Err` от `.Sqlite`-проверки blank (кроме уже извлечённой deferred-ошибки), либо добавить публичный pkg/sql helper проверки whitespace-only. Добавить тест с PostgreSQL-dollar-quote в `DeleteQ.where` на `.build(.Postgres)`.

### WR-04: `InsertQ` допускает `default_values()` + upsert на SQLite, генерируя невалидный SQL

**Severity:** WARNING
**File:** `src/sql_insert.blood:225-281`, `src/sql_insert.blood:303-316`
**Issue:** Комбинация `.default_values().on_conflict(col).do_nothing()/do_update(...)` разрешена; `insert_query_for` проверяет только `has_on_conflict` (у SQLite `true`), поэтому `build(.Sqlite)` успешен, но SQLite не принимает `INSERT INTO t DEFAULT VALUES ON CONFLICT ...` (`near "ON": syntax error`; на `sql.sqlite.Memory` возвращается `sql.Error.Syntax`, проверено пробой). PostgreSQL такой синтаксис принимает (`INSERT INTO "p_defaults" DEFAULT VALUES ON CONFLICT ("id") DO NOTHING` собирается). Документированных ограничений на комбинацию нет, хотя SQLite — заявленный поддерживаемый backend.
**Fix:** В `insert_query_for` отклонять `q.default_values && !(q.conflict_mode is ConflictMode.None) && dialect is .Sqlite` с `error_query(sql.Error.Usage, q.prepare_mode)` (или задокументировать ограничение v1 и покрыть тестами оба диалекта); добавить тест на `default_values()` + upsert.

### WR-05: Дрейф документации: обещанные инварианты исполнения/рендера не совпадают с реализацией

**Severity:** WARNING
**File:** `docs/sql-builder.md:575-578`, `docs/contract.md:882-883,1088-1091`, `docs/operators.md:460-462` (также `docs/sql-builder.md:495`, `docs/contract.md:1034`, `docs/sql-builder.md:630-632`)
**Issue:**
- Утверждение «Every helper renders the builder through `q.to_query_for(sql.Db.dialect())`» неверно: `InsertQ.exec/returning_*` используют `insert_query_for`, `DeleteQ.exec/returning_*` — `delete_query_for`, `UpdateQ.exec/returning_*` делегируют `sql.Update.*` напрямую. Для `UpdateQ.exec/returning_*` linq-слой не проверяет `max_bind_params` до `Db.run`: на built-in адаптерах `sql.sqlite`/`sql.pg` предел проверяется внутри адаптера, но `sql.Recorder`/кастомный `Db` не отвергает превышение. Формулировка «bind-limit check apply before execution» для всех helper-ов неточна.
- Инвариант `docs/contract.md:882-883` «there is no hand-built SQL string or manual placeholder rewriting» прямо противоречит `UpdateQ.to_query`/`to_query_for` (`rehole_qmark`/`rehole_dollar` вручную перекодируют `?`/`$n`), хотя в новом разделе Form S это описано как bridge.
- «duplicate resolved columns are rejected by the derive» (`docs/sql-builder.md:495`, `docs/contract.md:1034`) неверно: в `derive/patch.blood` проверки дублей нет; дубликат отвергается во время `P.apply` через `sql.Update` (`push_new_col_cls` -> `Error.Usage`).
- Тезис «Invoke `needs { sql.Db }` helpers ... from a regular helper function ..., not directly in a stacked stateful closure» (`docs/sql-builder.md:630-632`, `docs/contract.md:1119-1120`, `docs/operators.md:476-477`) противоречит работающим README-сниппету и тестам (`sql_recorder_tests.blood:226-233`), где `linq.sql.insert(...).exec()?` вызывается прямо внутри `provide { sql.InTx(...) }` в теле `tx_write`; ограничение относится к inline block-taking helpers (`sql.savepoint`/`sql.tx*`), а не ко всем `needs { sql.Db }` helpers.
**Fix:** Привести документацию в соответствие с реализацией: перечислить реальные пути рендера каждого helper-а и уточнить, что `UpdateQ.exec` полагается на bind-limit адаптера (или добавить явную проверку в linq); вынести re-encoding bridge из-под инварианта «no manual placeholder rewriting» отдельной оговоркой; исправить формулировку про дубликаты patch-колонок; сузить предупреждение о `InTx` до inline `savepoint`/`tx*` helpers.

### WR-06: Impossible-state guards — защиты от недостижимых состояний в рендере write-билдеров

**Severity:** WARNING
**Category:** necessity
**File:** `src/sql_delete.blood:133-137`, `src/sql_insert.blood:228,255-258,268-271`
**Issue:** `render_delete` проверяет `if w.is_empty()` внутри ветки `q.wheres.len() > 0u64`; это состояние невозможно через публичный API: `DeleteQ.where` не пускает пустые/blank/errored предикаты в `q.wheres` (`src/sql_delete.blood:51-64`), а `pkg/sql` `join_parts_prefixed` (`clause.blood:43-63`) возвращает непустой `Query` для `count >= 1` непустых частей. Аналогично в `render_insert`: `q.row_count is Option.None` при `q.cols.len() > 0` (строка 228) невозможно — `row_count` выставляется до `cols.push` в `set`/`set_many`, а при ошибке `ToVal`/счётчика `err` уже `Some` и рендер выходит раньше (`src/sql_insert.blood:78-92,110-125`); проверки `q.conflict_cols.len() == 0` и `q.upsert_assigns.len() == 0` в ветках `ConflictMode.DoNothing`/`DoUpdate` (255-270) недостижимы, так как `conflict_mode` присваивается только в `do_nothing`/`do_update` после проверки непустого `conflict_cols` и (для `DoUpdate`) одновременного `upsert_assigns.push` без падающих операций между ними (`src/sql_insert.blood:163-196`). Эти ветки выполняют вычисления при каждом рендере, но не защищают ни от какого достижимого состояния.
**Fix:** Удалить недостижимые ветки или заменить их инвариантными комментариями/assert-тестами (оставив проверку `q.cols.len() == 0` как реальную защиту от пустого INSERT); если ветки оставлены намеренно как defense-in-depth для будущих изменений, зафиксировать инвариант в тестах, а не в рантайм-ветках.

## Info

### IN-01: `UpdateQ.to_query`/`to_query_for` сбрасывает `static_shape` в `true` для dynamic-shape предикатов

**Severity:** INFO
**File:** `src/sql_update.blood:314-342,411-468`
**Issue:** `sql.Update.where_query` распространяет `q.static_shape = false` на `sql.Update` (например, для предиката с `sql.ident`/`sql.unsafe_raw`), поэтому `sql.Update.exec` передаёт `stmt_id = 0` и не кэширует dynamic-shape SQL. Пере-кодирование `rehole_qmark`/`rehole_dollar` строит новый `sql.Query` через `sql.begin`/`lit`/`push_val`, у которого `static_shape = true`; при Pattern B (`q.to_query_for(Db.dialect()).exec()`/`tx.exec(...)`) `Query` runner под `PrepareMode.Auto` начнёт кэшировать каждый вариант dynamic SQL (рост/churn prepared-statement cache), в отличие от `q.exec()`. Исправление: помечать реконструированный `Query` как dynamic-shape при dynamic исходного `sql.Update` (or avoid re-encoding for execution path) и покрыть тестом со `sql.ident`/`sql.unsafe_raw` в `where`.

### IN-02: Write-билдеры игнорируют `sql.Col.table` и принимают колонки чужих таблиц

**Severity:** INFO
**File:** `src/sql_insert.blood:70-125,147-195`, `src/sql_delete.blood:87-93`, `src/sql_update.blood:64-168,242-248`
**Issue:** `sql.Col<T>` хранит имя таблицы (`sql.Col.table`), но новые билдеры читают только `sql.Col.name(col)` и не сверяют его с `T.table_name()`. Пример компилируется и рендерится по имени: `linq.sql.update<User>().set(Order.c().age, 1i64).where_eq(Order.c().id, 2i64)` -> `UPDATE "users" SET "age" = ? WHERE "id" = ?`; если имена/типы колонок пересекаются, это молча меняет колонку/строки целевой таблицы, хотя передан handle другой таблицы (иначе ошибка БД на этапе выполнения). Аналогично `InsertQ.set/set_many/on_conflict/do_update` и `DeleteQ.where_eq`. Исправление: в этих методах проверять `sql.Col.table(col) == T.table_name()` и записывать deferred `sql.Error.Usage` при несовпадении (или явно документировать, что metadata таблицы в `Col` не проверяется).

---

_Reviewed: 2026-12-27T00:49:27Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: deep_
