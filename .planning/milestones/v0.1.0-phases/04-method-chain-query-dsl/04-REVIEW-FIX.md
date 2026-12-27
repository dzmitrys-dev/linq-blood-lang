---
phase: 04-method-chain-query-dsl
fixed_at: 2026-12-26T20:19:58Z
review_path: .planning/phases/04-method-chain-query-dsl/04-REVIEW.md
iteration: 1
findings_in_scope: 4
fixed: 4
skipped: 0
status: all_fixed
---

# Phase 04: Code Review Fix Report

**Fixed at:** 2026-12-26T20:19:58Z
**Source review:** .planning/phases/04-method-chain-query-dsl/04-REVIEW.md
**Iteration:** 1

**Summary:**
- Findings in scope: 4
- Fixed: 4
- Skipped: 0

## Fixed Issues

### WR-01: Metadata-drop инвариант `OrderedQuery` статически проверен тестом только для `where`

**Files modified:** `src/query_tests.blood`
**Commit:** `569e2f1`
**Status:** fixed
**Applied fix:** Добавлен тест `query ordered metadata drop types` с явными type-annotation bindings для каждого non-ordering clause на `OrderedQuery<QOrd>`: `where` → `Query<QOrd>`, `select` → `Query<u64>`, `select_many` → `Query<u64>`, `join` → `Query<(u64, u64)>`, `group_join` → `Query<(u64, u64)>`, `distinct` → `Query<QOrd>`, `distinct_by` → `Query<QOrd>`, `let_` → `Query<(QOrd, u64)>` и `group_by` → `Map<u64, Vec<QOrd>>`; каждая binding дополнительно проверена runtime-ассертом содержимого. Возможность negative compile-check подтверждена изолированным probe: `.order_by(...).select(...).then_by(...)` отвергается компилятором (`rejected dot_call: then_by`), то есть регрессия возврата `OrderedQuery` была бы compile error.

### IN-01: Edge/parity покрытие ordering и join неполное: `OrderedQuery.order_by` не вызывается, mixed-direction `then_by`, empty outer join и полные parity-сравнения отсутствуют

**Files modified:** `src/query_tests.blood`
**Commit:** `0c0f082`
**Status:** fixed
**Applied fix:** Выборочные index-parity ассерты заменены полными сравнениями (`Query.join`, `Query.group_join`, bucket-коды, `Query.group_by_into`, `OrderedQuery.let_`/`join`/`group_join`) с явными expected-векторами; добавлены ascending re-sort через `OrderedQuery.order_by` (и последующий `then_by` для проверки свежих tie-групп), mixed-direction `order_by().then_by_descending()` и `order_by_descending().then_by()`, empty outer для `Query.join`, empty inner/outer для `OrderedQuery.join`/`group_join`, а также проверка содержимого и порядка бакетов `OrderedQuery.group_join` через `q_bucket_code`.

### IN-02: Non-Copy fixtures отсутствуют для join/grouping/set/order/ordered clauses — ownership/Clone-пути не защищены committed-тестами

**Files modified:** `src/query_tests.blood`
**Commit:** `45f649a`
**Status:** fixed
**Applied fix:** Добавлены тесты `query non-copy str join and grouping` и `query non-copy str set order and ordered clauses` на `char_texts([...])` (`str`, non-Copy): `join`/`group_join` с ключом `s.len()`, `group_by` (ключи и содержимое `Vec<str>`-бакетов), `group_by_into`, `distinct`/`distinct_by`, `order_by`/`then_by` и `OrderedQuery.let_` — с eager parity и проверкой значений/порядка.

### IN-03: Доказательства immediate evaluation, short-circuit и остановки обхода на failure покрывают не все заявленные clauses/терминалы

**Files modified:** `src/query_tests.blood`
**Commit:** `f5d9d47`
**Status:** fixed
**Applied fix:** Добавлен тест `query immediate evaluation all clauses` с capturing-счётчиками до терминала для `select`, `select_many`, `join` (outer/inner), `group_join`, `distinct_by`, `let_`, `group_by`, `order_by`, `order_by_descending`; добавлены счётчики short-circuit для `OrderedQuery.any_where` (2 вызова) и `all_where` (3 вызова) с eager parity; добавлены счётчики остановки обхода на failure для `Query.where`/`aggregate` и `OrderedQuery.where`/`aggregate` (3 вызова при падающем элементе в середине входа — элементы после failure не посещаются).

## Verification

Verification performed in the isolated review-fix worktree before fast-forward, and re-run in the main checkout after fast-forward (`main` at `f5d9d47`):

- `blood check`: ok
- `blood test` (dev): 119 picked, 119 passed, 0 failed, 0 refused
- `blood test --release`: 119 picked, 119 passed, 0 failed, 0 refused
- `blood lint`: ok, 0 lint findings
- `blood pkg lock --offline`: 9 verified dependencies
- Negative compile probe (isolated copy `/tmp/opencode/p4fix-neg`): `.order_by(...).select(...).then_by(...)` refused with `rejected dot_call: then_by` at the `then_by` call site

Test-only fixes (4 new test blocks: 115 → 119 tests); `src/query.blood`, `package.blood`, `package.lock`, `blood-lint.json` and docs unchanged. `04-REVIEW-FIX.md` left untracked for the orchestrator.

---

_Fixed: 2026-12-26T20:19:58Z_
_Fixer: the agent (gsd-code-fixer)_
_Iteration: 1_
