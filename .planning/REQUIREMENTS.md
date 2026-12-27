# Requirements: linq v0.2.0

**Defined:** 2026-12-27
**Core Value:** Give Blood developers one idiomatic, typed LINQ interface for data — from in-memory collections to SQL — so `linq` becomes the standard query library of the Blood ecosystem.

Источник: ревью v0.1.0, `.planning/phases/08-sql-correctness-and-gaps/08-FINDINGS.md`. Требования v0.1.0: `.planning/milestones/v0.1.0-REQUIREMENTS.md`.

## v0.2.0 Requirements

### Исправления SQL

- [ ] **SQL-16**: `SelectQ.count()` считает строки, которые вернул бы сам запрос, включая `distinct`, `group_by`, `limit`, `offset` и set-операции
- [ ] **SQL-17**: `asc`/`desc` по NOT NULL колонке используют обычный индекс PostgreSQL; поведение для `Option`-колонок выбрано и описано вместе с ценой
- [ ] **SQL-18**: `sum` и `avg` по целым колонкам возвращают обещанный тип на SQLite и PostgreSQL; переполнение даёт ошибку

### Недостающие возможности SQL

- [ ] **SQL-19**: `UPDATE` принимает выражение (`age = age + 1`); `linq` больше не зависит от `sql.internal.*`
- [ ] **SQL-20**: `do_update` может сослаться на вставляемое значение (`excluded`), в том числе при вставке нескольких строк
- [ ] **SQL-21**: Колонку `Option<T>` можно сравнить с `T`, например в join по необязательному внешнему ключу
- [ ] **SQL-22**: `for_update` с вариантами `skip_locked` и `nowait`; на SQLite явная ошибка `sql.Error.Usage`
- [ ] **SQL-23**: Колонка таблицы, которой нет в `from`/`join`, отклоняется до обращения к базе либо ограничение описано в README

### Качество

- [ ] **QUAL-07**: CI запускает check, test, test --release, lint и doc-audit, а один набор запросов выполняется на SQLite и живом PostgreSQL с одинаковым ответом

## Future Requirements

Остаются из v0.1.0: NETM-01..03, CONV-01, EFF-01, SQLX-01 (без `for_update`, он стал SQL-22), SQLX-02, FUT-01..05.

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| SQL-16 | Phase 8 | Pending |
| SQL-17 | Phase 8 | Pending |
| SQL-18 | Phase 8 | Pending |
| SQL-19 | Phase 8 | Pending |
| SQL-20 | Phase 8 | Pending |
| SQL-21 | Phase 8 | Pending |
| SQL-22 | Phase 8 | Pending |
| SQL-23 | Phase 8 | Pending |
| QUAL-07 | Phase 8 | Pending |

**Coverage:**
- v0.2.0 requirements: 9 total
- Mapped to phases: 9
- Unmapped: 0 ✓

---
*Requirements defined: 2026-12-27*
