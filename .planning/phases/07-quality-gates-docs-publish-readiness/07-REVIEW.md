---
phase: 07-quality-gates-docs-publish-readiness
reviewed: 2026-12-27T03:15:44Z
depth: deep
files_reviewed: 42
files_reviewed_list:
  - README.md
  - benchmarks/baseline.json
  - blood-resource.json
  - docs/benchmarks.md
  - docs/operators.md
  - examples/package.blood
  - examples/src/bench.blood
  - examples/src/eager.blood
  - examples/src/example_tests.blood
  - examples/src/lazy.blood
  - examples/src/query.blood
  - examples/src/sql.blood
  - package.blood
  - package.lock
  - scripts/doc_audit.py
  - src/access.blood
  - src/fallible.blood
  - src/generate.blood
  - src/group.blood
  - src/lazy_buffer.blood
  - src/lazy_core.blood
  - src/lazy_policy.blood
  - src/lazy_result.blood
  - src/lazy_sources.blood
  - src/lazy_terms.blood
  - src/lazy_traits.blood
  - src/lib.blood
  - src/num.blood
  - src/ops_more.blood
  - src/order.blood
  - src/parity_tests.blood
  - src/property_tests.blood
  - src/query.blood
  - src/set_ops.blood
  - src/slice.blood
  - src/sql_delete.blood
  - src/sql_exec.blood
  - src/sql_expr.blood
  - src/sql_insert.blood
  - src/sql_select.blood
  - src/sql_update.blood
  - workspace.blood
findings:
  critical: 0
  warning: 5
  info: 3
  total: 8
  necessity: 0
status: issues_found
---

# Phase 07: Code Review Report

**Reviewed:** 2026-12-27T03:15:44Z
**Depth:** deep
**Files Reviewed:** 42
**Status:** issues_found

## Summary

Проверены все 42 non-planning файла Phase 07: `scripts/doc_audit.py`, workspace/examples (`workspace.blood`, `examples/package.blood`, `examples/src/*.blood`), манифесты и lock (`package.blood`, `package.lock`), все doc-only изменения `src/*.blood`, новые `src/parity_tests.blood`/`src/property_tests.blood`, `README.md`, `docs/benchmarks.md`, `docs/operators.md`, `benchmarks/baseline.json`, `blood-resource.json` и release evidence.

Подтверждено на Blood 0.0.24:
- `blood check` → `ok: check`; `blood test` → 220 passed `failed=0`; `blood test --release` → 220 passed `failed=0`; `blood lint` → `ok: 0 lint findings`; `blood pkg lock --offline` → `pkg: 9 verified dependencies`; `python3 scripts/doc_audit.py` → все гейты 0, `mapping=ok`, exit 0.
- Четыре примера (`examples.eager/lazy/query/sql.main`) компилируются и печатают точные выходы (`eager sum: 6`, `lazy total: 60`, `query evens: 2`, `sql rows: 1`); `example_tests.blood` — 3/3 passed; `examples/` отдельный member вне библиотечного пакета; в `src/` нет `main`/`entry`; `blood check` проходит из `examples/`.
- Изменения `///` в 25 существующих `src/*.blood` — строго comment-only (0 non-`///` `+`/`-` строк в diff), runtime/сигнатуры/тесты/манифесты не затронуты.
- `src/parity_tests.blood` (5 тестов, 515 assertion-строк, фиксированные входы + concrete expected/error variants) и `src/property_tests.blood` (6 seeded `verify.property(seed: 7, trials: 32)` законов) осмысленны, не тавтологичны, проходят в dev+release; `verify` остаётся только в `test_deps`.
- Бенчмарки: 29 private `bench_*` живут в `examples/src/bench.blood` (в `src/` больше `bench.blood` нет), `blood bench -k bench_ --samples 1 --json` находит 29, `--compare benchmarks/baseline.json` exit 0; allocation-таблицы `docs/benchmarks.md` совпадают с baseline JSON; consumer smoke из Git-тега `v0.1.0` (собран локально через `blood pkg add ... --caps Clock`) даёт `pkg: 2 verified dependencies`, `ok: check`, `picked=1 passed=1 failed=0` — `std.sys.Host`/`Bencher` consumer check больше не ломают.
- Release identity: локальный annotated tag `v0.1.0` и `origin` (main + peeled tag) указывают на `dda946d`; после тега менялись только `.planning/` файлы; `07-RELEASE-EVIDENCE.md` согласуется с проверенными командами; локальный `/home/dzmitry/Coding/awesome-blood` чистый (подготовленный diff только в scratch copy `/tmp/opencode/linq07-awesome-check`, файл diff существует).
- Секретов, `ffi`/`std.Unsafe`/`dbg`/новых runtime-зависимостей в библиотечном `package.blood` нет; `README` установка `--caps Clock` + Grant + `.Git` Dep работает в чистом consumer-пакете; `blood-resource.json` валидный JSON; `LICENSE` MIT, версия `0.1.0` согласована.

Критических дефектов безопасности/data-loss/crash не выявлено. Найдены 5 warning (2 неверных doc-примера с ожидаемым результатом, gate F пропускает trait methods и не проверяет их в `docs/operators.md`, команда установки в `blood-resource.json` без `--caps Clock`, fail-open/игнорируемые фильтры в `doc_audit.py`) и 3 info (хрупкость regex/парсера, planning-state drift).

## Warnings

### WR-01: Gate F `doc_audit.py` не включает trait methods — 4 публичных метода отсутствуют в `docs/operators.md`

**File:** `scripts/doc_audit.py:309`
**Issue:** `check_mapping` строит `fn_names` только из `item["kind"] == "fn"`, хотя парсер собирает `trait_method` items, а спецификация plan/07-01 и docstring скрипта требуют проверять «all public function/method names» (`часть после последней точки в Type.name`). В результате 4 публичных trait-метода (`ColumnRef.write_column`, `ColumnRef.column_table`, `Operand.write_expr`, `Operand.write_cmp`) отсутствуют во всех трёх docs (`docs/operators.md`, `docs/contract.md`, `docs/sql-builder.md`), но `python3 scripts/doc_audit.py --mapping-only` всё равно печатает `mapping=ok` и выходит 0. Проверено в копии `/tmp`: после исправления фильтра на `kind in ("fn", "trait_method")` скрипт выдаёт 4 строки `docs/operators.md:580: ...: mapping` и exit 1.

**Fix:** Включить trait methods в проверку имён и задокументировать их в vocabulary/typed-model разделе `docs/operators.md`:
```python
fn_names = sorted({
    item["name"].split(".")[-1]
    for item in items
    if item["kind"] in ("fn", "trait_method")
})
```
и добавить `write_column`/`column_table`/`write_expr`/`write_cmp` в `docs/operators.md` (`### Typed model handles` / `### Predicates`); после этого `--mapping-only` должен снова выходить 0 уже с реальной проверкой.

### WR-02: Неверный ожидаемый результат в doc-примере `Lazy.min_by`

**File:** `src/lazy_terms.blood:281`
**Issue:** Пример утверждает `linq.iter.from(0u64..4u64).min_by({ x => x % 3 })` → `.Some(3)`. На входе `0,1,2,3` ключи `0,1,2,0`; минимальный ключ `0` впервые встречается у `0`, а `Lazy.min_by` документированно и реализованно сохраняет первый элемент при равных ключах (`lazy_key_better_min`: `std.Ord.cmp(candidate, incumbent) == .Less`), поэтому фактический результат — `.Some(0)`, не `.Some(3)`. Пользователь, копируя пример, получает расхождение с documented semantics.

**Fix:** Заменить ожидание в doc-строке на `.Some(0)`:
```blood
/// Example: `linq.iter.from(0u64..4u64).min_by({ x => x % 3 })` -> `.Some(0)`.
```

### WR-03: Неверный ожидаемый порядок ключей в doc-примере `Lazy.group_by`

**File:** `src/lazy_buffer.blood:248`
**Issue:** Пример утверждает `linq.iter.from_vec(std.slice.to_vec([1u64, 2, 3, 4])).group_by({ x => x % 2 }).to_vec()` → `[(0, [2, 4]), (1, [1, 3])]`. `Lazy.group_by` документированно и реализованно использует first-appearance key order (`Map.push_entry` + `into_entries()` с reverse для `VecIter`), поэтому для входа `1,2,3,4` первым появляется ключ `1`, затем `0`: фактический результат — `[(1, [1, 3]), (0, [2, 4])]`. Это противоречит и doc-комментарию функции, и `docs/operators.md` Form L mapping (`first-appearance keys, encounter-order buckets`), и parity-тестам (`group_by` order).

**Fix:** Исправить ожидание в примере на фактический first-appearance порядок:
```blood
/// Example: `linq.iter.from_vec(std.slice.to_vec([1u64, 2, 3, 4])).group_by({ x => x % 2 }).to_vec()` -> `[(1, [1, 3]), (0, [2, 4])]`.
```

### WR-04: `blood-resource.json` публикует команду установки без обязательного `--caps Clock`

**File:** `blood-resource.json:33`
**Issue:** Каноническая HOL-команда указана как `blood pkg add github:dzmitrys-dev/linq-blood-lang@v0.1.0 --name linq`, без `--caps Clock`. `README.md:45,56-58` явно требует «Always pass `--caps Clock`; without it the generated dependency entry omits the capability». Проверено на чистом временном consumer-пакете: команда из `blood-resource.json` после выдачи required Grant и добавления `grants:` создаёт `Dep { name: "linq", source: .Git { ... } }` без `caps: [.Clock]`, тогда как README-команда создаёт `Dep { ..., caps: [.Clock] }`; манифест-ресурс, таким образом, даёт противоречащую README инструкцию для внешних пользователей HOL/awesome-blood.

**Fix:** Синхронизировать `usage.commands[0].command` с README:
```json
"command": "blood pkg add github:dzmitrys-dev/linq-blood-lang@v0.1.0 --name linq --caps Clock"
```

### WR-05: CLI `doc_audit.py` fail-open для неизвестного `--namespace`, игнорирует `--files` в `--mapping-only` и печатает `mapping=ok`, когда gate F не запускался

**File:** `scripts/doc_audit.py:366-409`
**Issue:** Есть три связанные false-green проблемы:
1. `python3 scripts/doc_audit.py --namespace linq.typo` (опечатка в namespace) отбирает 0 items и выходит 0 со всеми нулями — опечатка выглядит как успешный аудит.
2. `--mapping-only --files nope.blood` игнорирует и `--files`, и валидацию неизвестного пути: `resolve_files` не вызывается, exit 0 (хотя для `--files` без `--mapping-only` неизвестный файл корректно даёт exit 2).
3. При `--structure-only`, `--namespace` или `--files` gate F отключён, но summary всегда печатает `mapping=ok` (строки 397-409/415), хотя mapping-проверка не выполнялась; это вводит в заблуждение потребителей summary-строки.

**Fix:** Валидировать `--namespace` против множества namespace из `parse_sources()` (или требовать ≥1 отфильтрованного item, иначе exit 2); применять/валидировать `--files` и в `--mapping-only` либо явно запретить комбинацию через argparse `error`; для отключённого gate F печатать `mapping=skipped` (или `mapping=n/a`), а не `ok`. Например:
```python
if args.namespace is not None:
    namespaces = {item["namespace"] for item in items}
    if args.namespace not in namespaces:
        print("doc-audit: unknown namespace: " + args.namespace, file=sys.stderr)
        return 2
```
и в `--mapping-only` вызывать `resolve_files` при `args.files is not None`.

## Info

### IN-01: Keyword/regex-гейты A–F дают ложные пропуски и ложные срабатывания

**File:** `scripts/doc_audit.py:39-47,309-331`
**Issue:** Гейты B–F — эвристики по ключевым словам:
- Gate F ищет имена через `name not in text` (подстрока), а не по границе слова; при этом сам скрипт проверяет только текст всего `docs/operators.md`, а не mapping-таблицу. Сейчас все 409 fn-имён присутствуют как отдельные слова, но удаление, например, строки `eq` или `lt` из mapping-таблицы не будет замечено, пока буквы `eq`/`lt` встречаются в других словах.
- Gate E regex `\bexample\b` принимает `for example` как наличие примера (сейчас все `pub fn` имеют literal `Example:`, но защита слабая).
- Gate C regex `\b(...|error|errors)\b` принимает упоминание типа `sql.Error.Usage` за failure-заметку без описания поведения: так проходят `SelectQ.build` и `UpdateQ.build`, у которых нет явной формулировки `fails sql.Error`.
- Gate D `LAZY_RE` проходит по отрицанию/общему слову (`not lazy`, `buffer` и т.п.) без проверки смысла.

**Fix:** Для gate F использовать word-boundary поиск и проверять имена в пределах mapping-секций (`mapping`/`Form L/Q/S mapping`) или отдельные таблицы, а не весь файл; для gate C/E/D искать канонические маркеры (`fails`, `Example:`) с fallback-исключениями, чтобы `for example` и одно лишь имя типа `sql.Error.Usage` не засчитывались как полноценная заметка.

### IN-02: Парсер `doc_audit.py` хрупок к multi-line/inline-атрибутам и top-level отступам

**File:** `scripts/doc_audit.py:86-99,191,211`
**Issue:** `doc_above` пропускает только однострочные `@...`-атрибуты непосредственно над объявлением: multi-line атрибут (`@derive(\n  ...\n)`) оставляет строку `)` над объявлением, и `doc_above` вернёт пустой блок (ложное `undocumented`). `parse_sources` ищет `pub`-поля через `r"^pub\s+([A-Za-z_]...)\s*:"` без учёта inline-атрибута `@sql.Table(unique: true) pub email: str` (такая форма уже используется в `src/sql_*_tests.blood`) и требует колонку 0 для top-level `pub`. В текущих non-test `src/*.blood` таких случаев нет (0 pub-полей), поэтому сейчас гейт зелёный, но при добавлении поля/атрибута аудит даст ложные срабатывания или пропуски.

**Fix:** Расширить пропуск атрибутов до сбалансированных `@...(...)` блоков и терпимо относиться к inline-префиксу атрибута до `pub`; для полей искать `pub` в остатке строки после снятия атрибутов/ведущих пробелов, а top-level `pub` — с `^\s*pub` на `depth == 0` (с учётом, что `depth == 0` действительно означает top-level).

### IN-03: Planning-state текст не синхронизирован с фактическим статусом Phase 7

**File:** `.planning/STATE.md:30` (также `.planning/ROADMAP.md:21,204`)
**Issue:** `STATE.md` всё ещё содержит заголовок `Phase: 07 (...) — READY TO EXECUTE`, хотя frontmatter `status: verifying`, `stopped_at: Completed 07-06-PLAN.md`, а строка 32 говорит `Phase complete — ready for verification`. `ROADMAP.md` показывает `- [ ] **Phase 7...**` и `6/6 | In Progress`, тогда как в `REQUIREMENTS.md` QUAL-01..06 отмечены Complete, а `07-RELEASE-EVIDENCE.md` сознательно оставляет milestone closure до появления `07-VERIFICATION.md`. Это не ломает код/сборку, но текущий state-артефакт читается противоречиво.

**Fix:** Либо обновить текст `STATE.md`/`ROADMAP.md` под `verifying / Phase 7 plans complete — awaiting verification`, либо явно пометить, что closure и финальная отметка Phase 7 выполняются только после `07-VERIFICATION.md`/`audit-milestone` (как это уже описано в `07-RELEASE-EVIDENCE.md`).

---

_Reviewed: 2026-12-27T03:15:44Z_
_Reviewer: the agent (gsd-code-reviewer)_
_Depth: deep_
