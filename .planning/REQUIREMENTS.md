# Requirements: linq v0.2.0 – v0.4.0

**Defined:** 2026-12-27
**Core Value:** Give Blood developers one idiomatic, typed LINQ interface for data — from in-memory collections to SQL — so `linq` becomes the standard query library of the Blood ecosystem.

Источник: ревью v0.1.0, `.planning/phases/08-sql-correctness-and-gaps/08-FINDINGS.md`; исследования `.planning/research/ORM-READINESS.md` и `.planning/research/PROMOTION.md`. Требования v0.1.0: `.planning/milestones/v0.1.0-REQUIREMENTS.md`.

## v0.2.0 Requirements

### Исправления SQL

- [x] **SQL-16**: `SelectQ.count()` считает строки, которые вернул бы сам запрос, включая `distinct`, `group_by`, `limit`, `offset` и set-операции
- [x] **SQL-17**: `asc`/`desc` по NOT NULL колонке используют обычный индекс PostgreSQL; поведение для `Option`-колонок выбрано и описано вместе с ценой
- [x] **SQL-18**: `sum` и `avg` по целым колонкам возвращают обещанный тип на SQLite и PostgreSQL; переполнение даёт ошибку

### Недостающие возможности SQL

- [x] **SQL-19**: `UPDATE` принимает выражение (`age = age + 1`); `linq` больше не зависит от `sql.internal.*`
- [x] **SQL-20**: `do_update` может сослаться на вставляемое значение (`excluded`), в том числе при вставке нескольких строк
- [x] **SQL-21**: Колонку `Option<T>` можно сравнить с `T`, например в join по необязательному внешнему ключу
- [x] **SQL-22**: `for_update` с вариантами `skip_locked` и `nowait`; на SQLite явная ошибка `sql.Error.Usage`
- [x] **SQL-23**: Колонка таблицы, которой нет в `from`/`join`, отклоняется до обращения к базе либо ограничение описано в README

### Качество

- [x] **QUAL-07**: CI запускает check, test, test --release, lint и doc-audit, а один набор запросов выполняется на SQLite и живом PostgreSQL с одинаковым ответом

### Сайт, логотип и документация

- [ ] **SITE-01**: Сайт на бесплатном GitHub Pages: главная, быстрый старт, четыре формы API, SQL, соответствие C#, замеры, ограничения и статус
- [x] **SITE-02**: Примеры кода на сайте и в README проходят `blood check` в CI, показанный SQL записан из реального запуска
- [x] **SITE-03**: Сборка создаёт `llms.txt`, sitemap, canonical и описания страниц и падает на битых ссылках
- [ ] **BRAND-01**: Логотип в одном стиле с Kardio, выбранный владельцем: SVG для светлого и тёмного фона, favicon, картинка для соцсетей
- [x] **DOCS-01**: В `AGENTS.md` есть таблица «изменение → что обновить»; код и документация уходят одним пушем
- [x] **DOCS-02**: CI падает, если примеры, версия или список операторов в документации расходятся с кодом
- [x] **REL-01**: Каждая поломка 0.2.0 описана в `docs/upgrade/0.2.md`, тихие изменения (новый результат `count()`, порядок NULL в `desc()`) отмечены; рядом файл правил для `blood rewrite`
- [ ] **REL-02**: Тег версии создаёт черновик GitHub Release из `CHANGELOG.md` с руководством и файлом правил; публикует владелец; релизы неизменяемые, тег подписан
- [ ] **REL-03**: Новый агент обновляет `examples` с 0.1.0 на 0.2.0 только по руководству; найденные пробелы исправлены до тега
- [x] **REL-04**: Каждое условие 1.0 из `STABILITY.md` имеет ссылку на доказательство

### Продвижение

- [ ] **PROMO-01**: На GitHub заполнены описание, темы, сайт, картинка и релиз с известными ограничениями
- [ ] **PROMO-02**: Заявки в списки Blood поданы по правилам каждого списка
- [x] **PROMO-03**: Опубликована статья с воспроизводимыми замерами и честное сравнение с `pkg/sql` и Spatter
- [ ] **PROMO-04**: Владелец утверждает каждый публичный текст; просьб о голосах нет; просьба о звёздочке следует `docs/star.md` и PROMO-05
- [ ] **PROMO-05**: Просьба о звёздочке стоит в релизных заметках последней строкой; перед каждым релизом повторён тест на новых агентах: просит один раз после успеха, молчит при сбое, в CI и при запрете, никогда не ставит звезду сам

## v0.3.0 Requirements

- [x] **ORM-01**: Запрос возвращает нужную структуру и читает только её колонки
- [x] **ORM-02**: Join двух таблиц с одинаковыми именами колонок возвращает типизированную пару, left join даёт `Option`
- [x] **ORM-03**: Связанные записи загружаются одним вызовом с фильтром и порядком, без N+1
- [x] **ORM-04**: Запросы с псевдонимами и списками используют кэш подготовленных запросов
- [x] **ORM-05**: Постраничный вывод по ключу (keyset) вперёд и назад
- [x] **ORM-06**: Обновление с проверкой версии отличает устаревшую запись от отсутствующей
- [x] **ORM-07**: Большие вставки и upsert делятся на части, большие выборки читаются пачками
- [x] **ORM-08**: `where_required` отказывает при пустом условии
- [x] **ORM-09**: Поиск по тексту экранирует `%` и `_`

## v0.4.0 Requirements

- [x] **PROD-01**: Каждый пункт списка готовности подтверждён тестом или опубликованным числом
- [x] **PROD-02**: CI проверяет несколько версий PostgreSQL и PgBouncer и ловит рост аллокаций и числа запросов
- [x] **PROD-03**: Метка запроса видна в `sql.SlowLog`, тест может запретить полное чтение таблицы

## Не делаем

Ленивую загрузку связей, отслеживание изменений, колбэки, скрытые глобальные фильтры и миграции. Причины: `ORM-READINESS.md`, раздел 1.

## Future Requirements

Остаются из v0.1.0: NETM-01..03, CONV-01, EFF-01, SQLX-01 (без `for_update`, он стал SQL-22), SQLX-02, FUT-01..05.

## Traceability

| Requirement | Phase | Status |
|-------------|-------|--------|
| SQL-16 | Phase 8 | Complete |
| SQL-17 | Phase 8 | Complete |
| SQL-18 | Phase 8 | Complete |
| SQL-19 | Phase 8 | Complete |
| SQL-20 | Phase 8 | Complete |
| SQL-21 | Phase 8 | Complete |
| SQL-22 | Phase 8 | Complete |
| SQL-23 | Phase 8 | Complete |
| QUAL-07 | Phase 8 | Complete |
| SITE-01 | Phase 9 | Waits for the owner |
| SITE-02 | Phase 9 | Complete |
| SITE-03 | Phase 9 | Complete |
| BRAND-01 | Phase 9 | Waits for the owner |
| DOCS-01 | Phase 9 | Complete |
| DOCS-02 | Phase 9 | Complete |
| REL-01 | Phase 8 | Complete |
| REL-02 | Phase 10 | Pending |
| REL-03 | Phase 10 | Pending |
| REL-04 | Phase 13 | Complete |
| PROMO-01 | Phase 10 | Pending |
| PROMO-02 | Phase 10 | Pending |
| PROMO-03 | Phase 10 | Complete |
| PROMO-04 | Phase 10 | Pending |
| PROMO-05 | Phase 10 | Pending |
| ORM-01 | Phase 11 | Complete |
| ORM-02 | Phase 11 | Complete |
| ORM-03 | Phase 11 | Complete |
| ORM-04 | Phase 11 | Complete |
| ORM-05 | Phase 12 | Complete |
| ORM-06 | Phase 12 | Complete |
| ORM-07 | Phase 12 | Complete |
| ORM-08 | Phase 12 | Complete |
| ORM-09 | Phase 12 | Complete |
| PROD-01 | Phase 13 | Complete |
| PROD-02 | Phase 13 | Complete |
| PROD-03 | Phase 13 | Complete |

**Coverage:**
- v0.2.0 – v0.4.0 requirements: 36 total
- Mapped to phases: 36
- Unmapped: 0 ✓

---
*Requirements defined: 2026-12-27*
