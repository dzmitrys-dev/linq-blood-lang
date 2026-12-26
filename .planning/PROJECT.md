# linq

## What This Is

LINQ-style query library for the Blood programming language, packaged as `linq` (namespace `linq`, MIT) for the Blood community. It brings four API forms to Blood: an eager/fluent pipeline over in-memory collections, lazy adapters over `std.Iter`, a method-chain query DSL, and a typed SQL query builder over `pkg/sql` (`sqlite` + `pg`). The operator set ports System.Linq with idiomatic Blood `snake_case` names and documented C# mappings.

## Core Value

Give Blood developers one idiomatic, typed LINQ interface for data — from in-memory collections to SQL — so `linq` becomes the standard query library of the Blood ecosystem.

## Requirements

### Validated

(None yet — ship to validate)

### Active

- [ ] Публичный пакет `linq` (namespace `linq`, лицензия MIT) для Blood 0.0.23
- [ ] Eager/fluent-конвейер над `Vec<T>`, `[T]`, `Map<K,V>`, `Set<T>`, `Option<T>`, `str`, `Range`
- [ ] Ленивые адаптеры поверх `std.Iter<T>` и собственных источников/адаптеров
- [ ] Method-chain query DSL (`from(...).where(...).select(...)`) без изменения синтаксиса Blood
- [ ] Типизированный SQL-builder над `pkg/sql` (`sql.sqlite`, `sql.pg`) с генерацией и исполнением SQL
- [ ] Порт операторов System.Linq с именами в стиле Blood `snake_case` и таблицей соответствия C#-именам
- [ ] Тесты `blood test` и чистый `blood lint`
- [ ] Документация и примеры для каждой из четырёх форм API
- [ ] Бенчмарки и замеры аллокаций для eager/lazy цепочек
- [ ] Готовность к публикации в HOL / awesome-blood

### Out of Scope

- Изменение синтаксиса Blood, макросы, `from ... where ... select` на уровне языка — библиотека не может расширять синтаксис; query-форма реализуется method-chain DSL
- Трансляция произвольных лямбд в SQL (expression trees как в EF / System.Linq) — в Blood нет expression trees; SQL-слой строится как типизированный builder
- Trait objects (`dyn`) для абстракции источников — язык их не поддерживает; используются generics, enum и статическая диспетчеризация
- Хранение захватывающих замыканий в lazy-адаптерах — Blood разрешает хранить только `fn(..)` без захвата, `needs` и `fails`
- SQL-бэкенды вне `pkg/sql` (`sqlite` + `pg`) в v1

## Context

- Blood — ранний pre-alpha (установлен toolchain v0.0.23), обратной совместимости до 1.0 нет; API языка может меняться.
- Ограничения языка, влияющие на дизайн:
  - нет trait objects (`dyn`) — вместо них `enum`, `<T: Trait>` или `service`/`layer`;
  - замыкания нельзя хранить с захватом окружения — в поле допустим только `fn(..)` без захвата, `needs` и `fails`; захватывающее замыкание передаётся только inline в вызов;
  - нет генераторов/`yield` и макросов;
  - `trait std.Iter<T>` (`fn next(mut s: Self) -> Option<T>`) уже есть в std и реализован для `Range`, `InclusiveRange`, `Chars`, `CharIndices`; есть `std.iter.filter_map_fold`.
- Экосистема: проект уже упомянут в `awesome-blood` как WIP «LINQ-style query library for Blood»; в Blood есть `pkg/sql` (`sql.sqlite` на `bsqlite`, `sql.pg` на `pg`).
- Документация Blood доступна через `blood guide ...` и локальный skill `~/.blood/toolchains/v0.0.23/share/skill/`.
- Репозиторий пуст (только `.gitignore` с Blood-артефактами и `/.blood*`).

## Constraints

- **Tech stack**: Blood 0.0.23 (текущий установленный toolchain), без форка/патча компилятора и языка.
- **Package**: `package.blood` с именем `linq`, namespace `linq`; лицензия MIT.
- **Naming**: Blood `snake_case` для операций (`where`, `select`, `order_by`, `group_by`, `aggregate`, …); соответствие C# System.Linq именам — в документации.
- **SQL**: только `pkg/sql` (`sql.sqlite`, `sql.pg`); типизированный builder, без трансляции лямбд. `sql.pg` — поддерживаемый backend (исполнение через `sql.Db`) и test-only зависимость (golden SQL для PostgreSQL + live PG интеграция, когда сервер/CI доступен); runtime-зависимость пакета — только `pkg/sql`.
- **Audience**: публичный пакет для Blood-сообщества (HOL / awesome-blood); ориентир на текущую версию Blood с отслеживанием обновлений pre-alpha.
- **Quality**: `blood test` и `blood lint` без ошибок; для v1 обязательны документация, примеры и бенчмарки.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Гибридная модель: eager-операторы над коллекциями + ленивое ядро на `std.Iter`; SQL отдельным слоем | Blood не поддерживает `dyn` и хранение захватывающих замыканий; гибрид даёт практичный API сейчас и ленивость там, где язык позволяет | — Pending |
| Query-выражения через method-chain DSL вместо нового синтаксиса | В Blood нет макросов/расширения синтаксиса; DSL остаётся чистой библиотекой | — Pending |
| SQL-слой — типизированный builder → SQL поверх `pkg/sql` (`sqlite` + `pg`) | Нет expression trees для трансляции лямбд; builder даёт типобезопасность и переносимость | — Pending |
| `sql.pg` — поддерживаемый backend + test-only зависимость (golden SQL + live PG при доступном сервере); runtime-dep остаётся `pkg/sql` | Пользователь требует использовать `sql.pg`; test-only добавление не тянет `.Net/.Fs/.Random` caps и TLS всем потребителям; live PG тесты — когда сервер/CI доступен | — Pending |
| Имена операций в Blood `snake_case` + таблица соответствия C# System.Linq | Идиоматичность Blood и совместимость с naming-линтами; привычные C#-имена задокументированы | — Pending |
| Все четыре формы API входят в v1; пакет `linq`, лицензия MIT | Закрыть пробел экосистемы полноценной библиотекой и опубликовать в HOL / awesome-blood | — Pending |

## Evolution

This document evolves at phase transitions and milestone boundaries.

**After each phase transition** (via `/gsd-transition`):
1. Requirements invalidated? → Move to Out of Scope with reason
2. Requirements validated? → Move to Validated with phase reference
3. New requirements emerged? → Add to Active
4. Decisions to log? → Add to Key Decisions
5. "What This Is" still accurate? → Update if drifted

**After each milestone** (via `/gsd-complete-milestone`):
1. Full review of all sections
2. Core Value check — still the right priority?
3. Audit Out of Scope — reasons still valid?
4. Update Context with current state

---
*Last updated: 2026-12-26 after initialization*
