# linq

## What This Is

LINQ-style query library for the Blood programming language, packaged as `linq` (namespace `linq`, MIT) for the Blood community. It brings four API forms to Blood: an eager/fluent pipeline over in-memory collections, lazy adapters over `std.Iter`, a method-chain query DSL, and a typed SQL query builder over `pkg/sql` (`sqlite` + `pg`). The operator set ports System.Linq with idiomatic Blood `snake_case` names and documented C# mappings.

## Core Value

Give Blood developers one idiomatic, typed LINQ interface for data — from in-memory collections to SQL — so `linq` becomes the standard query library of the Blood ecosystem.

## Requirements

### Validated

- ✓ Тесты `blood test` (220, dev+release) и чистый `blood lint` (0 findings) — v0.1.0 (Phase 7)
- ✓ Документация (`///` на всех публичных элементах, doc-audit exit 0) и 4 исполняемых примера для каждой формы API — v0.1.0 (Phase 7)
- ✓ Бенчмарки (29) и замеры аллокаций для eager/lazy цепочек с baseline — v0.1.0 (Phase 7)
- ✓ Готовность к публикации в HOL / awesome-blood (README, `blood-resource.json`, MIT, tag `v0.1.0`, fresh-consumer smoke) — v0.1.0 (Phase 7)
- ✓ Типизированный SQL-builder над `pkg/sql` (`sql.sqlite`, `sql.pg`) — v0.1.0 (Phases 5–6: Form S build path + writes/execution/transactions, golden SQLite/PostgreSQL)
- ✓ Method-chain query DSL (`from(...).where(...).select(...)`) без изменения синтаксиса Blood — v0.1.0 (Phase 4: Form Q `Query`/`OrderedQuery`, полные clauses, parity с eager)
- ✓ Ленивые адаптеры поверх `std.Iter<T>` и собственных источников/адаптеров — v0.1.0 (Phase 3: Form L streaming/buffering, policy traits, converters, Result core, `@budget` zero-alloc)
- ✓ Eager/fluent-конвейер над `Vec<T>`, `[T]`, `Map<K,V>`, `Set<T>`, `Option<T>`, `str`, `Range` — v0.1.0 (Phase 2: полный Form E, ordering/grouping/joins/set ops/aggregates/Num/fallible callbacks/slice helpers)
- ✓ Публичный пакет `linq` (namespace `linq`, лицензия MIT) для Blood 0.0.24 — v0.1.0 (Phase 1 scaffold + Phases 2–6 full API)

### Active

- [x] v0.2.0 (Phase 8): верные `count`/`sum`/`avg` и сортировка по индексу на PostgreSQL; `UPDATE` с выражением, `excluded`, сравнение `Option<T>` с `T`, `for_update`; CI с живым PostgreSQL (SQL-16..23, QUAL-07) — released `v0.2.0`
- [ ] v0.2.0 (Phases 9–10): сайт и логотип утверждены владельцем (Phase 9 complete); статья/сравнение и релизы v0.2.0–v0.4.0 опубликованы, social preview загружен; заявки в списки, тексты HN/Habr, повтор теста звёздочки и 8-недельные метрики ждут владельца
- [x] v0.3.0 (Phases 11–12): структуры, связи без N+1, постраничный вывод, безопасная запись (ORM-01..09) — released `v0.3.0`
- [x] v0.4.0 (Phase 13): доказательства готовности и заморозка API для Kardio (PROD-01..03, REL-04) — released `v0.4.0`

### Out of Scope

- Изменение синтаксиса Blood, макросы, `from ... where ... select` на уровне языка — библиотека не может расширять синтаксис; query-форма реализуется method-chain DSL
- Трансляция произвольных лямбд в SQL (expression trees как в EF / System.Linq) — в Blood нет expression trees; SQL-слой строится как типизированный builder
- Trait objects (`dyn`) для абстракции источников — язык их не поддерживает; используются generics, enum и статическая диспетчеризация
- Хранение захватывающих замыканий в lazy-адаптерах — Blood разрешает хранить только `fn(..)` без захвата, `needs` и `fails`
- SQL-бэкенды вне `pkg/sql` (`sqlite` + `pg`) в v1

## Context

- **v0.1.0 (2026-12-27):** 7 фаз / 38 планов; 409 публичных `fn` в четырёх формах (`linq`, `linq.iter`, `linq.query`, `linq.sql`); 220 тестов (dev + release), `blood lint` 0, `blood check` ok, `blood pkg lock --offline` 9 verified deps (потребитель — 2: `linq` + `sql`); `scripts/doc_audit.py` exit 0 (492 item); 4 примера в workspace-member `examples`; 29 бенчмарков (`benchmarks/baseline.json`); аннотированный tag `v0.1.0`; fresh-consumer smoke из GitHub tag прошёл.
- **Известный tech debt (non-blocking):** `VALIDATION.md` отсутствует для фаз 02–07 (W009 — не фабрикуем); upstream fork/PR в awesome-blood — ручной шаг (read-only diff подготовлен и провалидирован); исторические комментарии `0.0.23` в `src/lazy_sources*.blood`; `package.lock` помечает `sql.sqlite`/`bsqlite` как не-test-only на уровне workspace из-за member `examples` (потребительская резолюция не затронута).
- Blood — ранний pre-alpha (установлен toolchain v0.0.24), обратной совместимости до 1.0 нет; API языка может меняться.
- Ограничения языка, влияющие на дизайн:
  - нет trait objects (`dyn`) — вместо них `enum`, `<T: Trait>` или `service`/`layer`;
  - замыкания нельзя хранить с захватом окружения — в поле допустим только `fn(..)` без захвата, `needs` и `fails`; захватывающее замыкание передаётся только inline в вызов;
  - нет генераторов/`yield` и макросов;
  - `trait std.Iter<T>` (`fn next(mut s: Self) -> Option<T>`) уже есть в std и реализован для `Range`, `InclusiveRange`, `Chars`, `CharIndices`; есть `std.iter.filter_map_fold`.
- Экосистема: проект уже упомянут в `awesome-blood` как WIP «LINQ-style query library for Blood»; в Blood есть `pkg/sql` (`sql.sqlite` на `bsqlite`, `sql.pg` на `pg`).
- Документация Blood доступна через `blood guide ...` и локальный skill `~/.blood/toolchains/v0.0.24/share/skill/`.
- Репозиторий пуст (только `.gitignore` с Blood-артефактами и `/.blood*`).

## Constraints

- **Tech stack**: Blood 0.0.24 (текущий установленный toolchain), без форка/патча компилятора и языка.
- **Package**: `package.blood` с именем `linq`, namespace `linq`; лицензия MIT.
- **Naming**: Blood `snake_case` для операций (`where`, `select`, `order_by`, `group_by`, `aggregate`, …); соответствие C# System.Linq именам — в документации.
- **SQL**: только `pkg/sql` (`sql.sqlite`, `sql.pg`); типизированный builder, без трансляции лямбд. `sql.pg` — поддерживаемый backend (исполнение через `sql.Db`) и test-only зависимость (golden SQL для PostgreSQL + live PG интеграция, когда сервер/CI доступен); runtime-зависимость пакета — только `pkg/sql`.
- **Audience**: публичный пакет для Blood-сообщества (HOL / awesome-blood); ориентир на текущую версию Blood с отслеживанием обновлений pre-alpha.
- **Quality**: `blood test` и `blood lint` без ошибок; для v1 обязательны документация, примеры и бенчмарки.

## Key Decisions

| Decision | Rationale | Outcome |
|----------|-----------|---------|
| Гибридная модель: eager-операторы над коллекциями + ленивое ядро на `std.Iter`; SQL отдельным слоем | Blood не поддерживает `dyn` и хранение захватывающих замыканий; гибрид даёт практичный API сейчас и ленивость там, где язык позволяет | — Implemented Phases 1–3 (Form E/L; SQL independently in Phases 5–6) |
| Query-выражения через method-chain DSL вместо нового синтаксиса | В Blood нет макросов/расширения синтаксиса; DSL остаётся чистой библиотекой | — Implemented Phase 4 (eager immediate Query/OrderedQuery) |
| SQL-слой — типизированный builder → SQL поверх `pkg/sql` (`sqlite` + `pg`) | Нет expression trees для трансляции лямбд; builder даёт типобезопасность и переносимость | — Implemented Phases 5–6 (SELECT/predicates/extended SQL + writes/exec/tx) |
| `sql.pg` — поддерживаемый backend + test-only зависимость (golden SQL + live PG при доступном сервере); runtime-dep остаётся `pkg/sql` | Пользователь требует использовать `sql.pg`; test-only добавление не тянет `.Net/.Fs/.Random` caps и TLS всем потребителям; live PG тесты — когда сервер/CI доступен | — Implemented Phases 5–6 (golden SQL .Postgres + Recorder + sql.pg compile smoke; live PG optional) |
| Имена операций в Blood `snake_case` + таблица соответствия C# System.Linq | Идиоматичность Blood и совместимость с naming-линтами; привычные C#-имена задокументированы | — Implemented Phase 1 (frozen vocabulary, `_where` predicate suffix, no `all()`, C# mapping frame) |
| Все четыре формы API входят в v1; пакет `linq`, лицензия MIT | Закрыть пробел экосистемы полноценной библиотекой и опубликовать в HOL / awesome-blood | — Implemented Phases 1–7; v0.1.0 released (tag v0.1.0) |
| Lazy-ядро — конкретные generic adapter-структуры с capture-free `fn`-указателями и policy-трейтами; buffering-адаптеры явные | Blood не хранит захватывающие замыкания и не имеет dyn; concrete adapters дают zero-alloc и статическую диспетчеризацию | — Implemented Phase 3 (D-01..D-10) |
| `Ordered<T>` — ordered-builder для многоуровневой стабильной сортировки; `linq.Num` с checked_add для sum; fallible-колбэки через неявный `fails E` | Blood не хранит замыкания и не имеет numeric traits; ordered-builder группирует равные ключи, Num даёт generic-арифметику, implicit `fails E` сохраняет infallible-вызовы | — Implemented Phase 2 (D-01..D-14) |
| Eager-ядро `Seq<T>` — потребляющая (move self) обёртка над owned `Vec<T>`; zero-clone, без `*_cloned`-вариантов | Blood ownership/move семантика и запрет захватывающих замыканий; consuming-конвейер даёт предсказуемые аллокации | — Implemented Phase 1 (D-06/D-07/D-08) |
| Доменные ошибки — негенеричный `linq.Error`; `std.NotFound`/`std.Overflow` переиспользуются | Типизированные `fails`-строки без trait objects и без payload-зависимости от generic-параметров | — Implemented Phases 1–2 (`Error.DuplicateKey`, `Error.MultipleMatches`) |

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
*Last updated: 2026-12-27 — v0.1.0 released after Phase 7*
