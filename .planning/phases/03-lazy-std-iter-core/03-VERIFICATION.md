---
phase: 03-lazy-std-iter-core
verified: 2026-12-27T03:36:53Z
status: passed
score: 31/31 must-haves verified
covered_files:
  - .planning/phases/03-lazy-std-iter-core/03-01-PLAN.md
  - .planning/phases/03-lazy-std-iter-core/03-01-SUMMARY.md
  - .planning/phases/03-lazy-std-iter-core/03-02-PLAN.md
  - .planning/phases/03-lazy-std-iter-core/03-02-SUMMARY.md
  - .planning/phases/03-lazy-std-iter-core/03-03-PLAN.md
  - .planning/phases/03-lazy-std-iter-core/03-03-SUMMARY.md
  - .planning/phases/03-lazy-std-iter-core/03-04-PLAN.md
  - .planning/phases/03-lazy-std-iter-core/03-04-SUMMARY.md
  - .planning/phases/03-lazy-std-iter-core/03-05-PLAN.md
  - .planning/phases/03-lazy-std-iter-core/03-05-SUMMARY.md
  - .planning/phases/03-lazy-std-iter-core/03-06-PLAN.md
  - .planning/phases/03-lazy-std-iter-core/03-06-SUMMARY.md
  - README.md
  - blood-lint.json
  - docs/contract.md
  - docs/operators.md
  - src/lazy_budget_tests.blood
  - src/lazy_buffer.blood
  - src/lazy_buffer_tests.blood
  - src/lazy_consumer_tests.blood
  - src/lazy_core.blood
  - src/lazy_policy.blood
  - src/lazy_policy_tests.blood
  - src/lazy_result.blood
  - src/lazy_result_tests.blood
  - src/lazy_sources.blood
  - src/lazy_sources_tests.blood
  - src/lazy_terminal_tests.blood
  - src/lazy_terms.blood
  - src/lazy_tests.blood
  - src/lazy_traits.blood
covered_digest: "v4:sha256:f73931843e68fe7d8084e40297a7cef66271f8313008e8cb4e99af00009e19a7"
behavior_unverified: 0
overrides_applied: 0
re_verification:
  previous_status: passed
  previous_score: 31/31 must-haves verified
  gaps_closed: []
  gaps_remaining: []
  regressions: []
---

# Phase 3: Lazy `std.Iter` Core — Verification Report

**Phase Goal:** Developers can build lazy, single-pass pipelines over any `I: std.Iter<T>` with `linq.iter.from(it)` — streaming adapters allocate nothing, buffering adapters are explicit, and terminals accept inline closures.
**Verified:** 2026-12-27T03:36:53Z (post-release refresh, HEAD `c260d49`, Blood 0.0.24)
**Status:** passed
**Re-verification:** Yes — post-release refresh on current HEAD; предыдущая проверка 2026-12-26T19:14:55Z была `status: passed` без `gaps:` (shared-файлы изменились в фазах 4–7)

> **Post-release refresh note.** После первичной верификации фазы 4–7 изменили общие файлы. Все такие изменения признаны намеренными и перекрывающими устаревшие буквальные детали Phase 3; исходная цель, критерии ROADMAP и `must_haves` перепроверены на текущем HEAD:
> - **Blood 0.0.24 migration:** `toolchain: "0.0.24"` закреплён в корневом `workspace.blood:3`; поле `toolchain` удалено из `package.blood` (фаза 5/6-миграция, не Phase 3).
> - **Caps ceiling removed:** в `package.blood` нет `caps:` ceiling; runtime-зависимость по-прежнему только `sql` (`package.blood:6-8`), test-only зависимости/grants расширены в фазе 6 (`sql.pg` и др., `package.blood:9-19`).
> - **Docs/README/`///` enriched:** `docs/contract.md`, `docs/operators.md`, `README.md` расширены фазами 4–7; ленивые (`lazy_*`) публичные элементы получили `///`-документацию с примерами (Phase 7). Содержание Form L-контракта/словаря/C# mapping/omissions сохранено и сверено с кодом.
> - **Examples workspace added / `src/bench` moved:** `workspace.blood` содержит `members: [".", "examples"]`; `examples/src/{eager,lazy,query,sql,bench}.blood` вынесены в отдельный member; `src/` не содержит `fn main`.
> - **Test count:** 102 на момент Phase 3 → 220 на текущем HEAD (добавлены тесты фаз 4–7); все 29 Phase-3 lazy-тестов активны и проходят в dev+release.
> - Устаревшие буквальные детали truths/prohibitions («`package.blood`/`package.lock` untouched», старая строка `Dep` без `.Git`-source) относились к моменту завершения Phase 3; последующие изменения пакет/воркспейс/README намеренны и не являются регрессией Phase 3. Текущие гейты перезапущены ниже.

> **MVP mode note.** `ROADMAP.md` помечает Phase 3 как `**Mode:** mvp`, но цель фазы не в формате User Story: `gsd_run query user-story.validate` на текущей цели вернул `valid: false` (3 ошибки формата: role/capability/outcome). Следуя прецеденту Phase 1/2, проверка выполнена goal-backward по ROADMAP Success Criteria и PLAN `must_haves` с выведенной ниже User Story. Для строгого MVP-формата можно запустить `/gsd-mvp-phase 03`.

## User Flow Coverage

User story (derived from the ROADMAP Phase 3 goal and PLAN objectives): «As a Blood 0.0.24 developer, I want to build lazy, single-pass pipelines over any `I: std.Iter<T>` with `linq.iter.from(it)` — streaming adapters allocate nothing, buffering adapters are explicit, and terminals accept inline closures — so that Form L of `linq` streams over native and custom Blood iterators without boxing or intermediate collections.»

| Step | Expected | Evidence | Status |
|---|---|---|---|
| Wrap any source | `linq.iter.from(it)` принимает std/custom `I: std.Iter<T>` и конвертеры `Vec`/`[T]`/`Map`/`Set`/`Option`/`str` (плюс `Chars`/`CharIndices`) и возвращает `Lazy<I,T>` с move-self методами | `src/lazy_core.blood:9-24` (`Lazy`, `std.Iter` impl, `from`), `src/lazy_sources.blood:23-131`; `src/lazy_sources_tests.blood:3-106`; `src/lazy_tests.blood:3-25,112-174`; ограничение `Chars`/`CharIndices` в 0.0.24 задокументировано `docs/contract.md:587-595` и покрыто owning-конвертерами `from_chars`/`from_char_indices` (D-06) | ✓ |
| Stream lazily | Streaming-адаптеры `where`, `select`, `filter_map`, `select_many`, `take`, `skip`, `take_while`, `skip_while`, `chain`, `zip`, `index`, `fuse` и `_with`-формы ленивы, сохраняют порядок и не аллоцируют | `src/lazy_core.blood:26-416`, `src/lazy_policy.blood:4-167`; 9 private `@budget(max_heap_allocs: 0)` обёрток в `src/lazy_budget_tests.blood:3-132`; текущий прогон `blood test` dev+release 220/220 passed failed=0 (29/29 Phase-3 lazy тестов) | ✓ |
| Stateful callbacks | Capture-free `fn`-указатели для stateless callback; policy-трейты `Pred`/`MapFn`/`FilterMapper` с `_with`-адаптерами и read-borrowed immutable state; non-Copy state работает | `src/lazy_traits.blood:4-42`, `src/lazy_policy.blood:4-167`; `src/lazy_policy_tests.blood:85-108`; `src/lazy_consumer_tests.blood:30-38`; `src/lazy_budget_tests.blood:74-100,145-147`; docs/operators.md:222-276 | ✓ |
| Buffer explicitly | `chunk`/`distinct`/`reverse` буферизуют на первом `next`; `order_by*`/`group_by*`/`distinct_by*` — eagerly at call; всё документировано и измерено | `src/lazy_buffer.blood:15-361`; `src/lazy_buffer_tests.blood:152-217` (`std.perf.heap_allocs()` timing и positive delta); `docs/contract.md:448-484` | ✓ |
| Consume with inline closures | Все D-05 терминалы принимают inline closures (включая захватывающие), fallible `aggregate`/`each` пробрасывают `?`, семантика empty/ties/NaN/overflow/error совпадает с Phase 1/2 | `src/lazy_terms.blood:4-461`; `src/lazy_terminal_tests.blood` (7 тестов: captures, pull guards, overflow, NotFound, ties/NaN, `element_at` MAX); `docs/contract.md:597-628` | ✓ |
| Result-item core | `collect_result` short-circuit на первом `.Err`; `ok_values`/`err_values` — streaming zero-alloc адаптеры; `filter_map({ move r => r.ok() })` работает | `src/lazy_result.blood:7-84`; `src/lazy_result_tests.blood:3-69` (pull guard + empty/all-dropped cases); `src/lazy_budget_tests.blood:102-132,149-153` | ✓ |
| Outcome | Form L пригоден для разработчика: README/contract/operators синхронизированы, README-пример компилируется и даёт ожидаемые результаты, gates зелёные | `docs/contract.md:389-655`, `docs/operators.md:120-296,648-688,769-800`, `README.md:8-15,41-100,134-191,449-452`; isolated README probe на копии текущего HEAD (`blood check` → `ok: check`; `blood test -k 'readme form l quickstart and policy'` → picked=1 executed=1 passed=1 failed=0); `blood check`/`test` dev+release/`lint`/`pkg lock --offline` green | ✓ |

## Goal Achievement

### Observable Truths

Строки 1–5 — ROADMAP Success Criteria (контракт), строки 6–31 — все 26 `must_haves.truths` из PLAN frontmatter 03-01..03-06. Там, где plan truth перефразирует SC, обе формулировки сохранены явно.

| # | Truth | Status | Evidence |
|---|---|---|---|
| 1 | SC1: `linq.iter.from(it)` accepts std iterators (`Range`, `InclusiveRange`, `Chars`, `CharIndices`), custom `I: std.Iter<T>`, and `Vec`/`[T]`/`Map`/`Set`/`Option`/`str` converters, returning `Lazy<I,T>` with `move`-receiver chain methods. | ✓ VERIFIED | `src/lazy_core.blood:9-24` (`Lazy<I,T>`, `impl std.Iter<T>` `:13-17`, `from<I: std.Iter<T>,T>` `:22-24`); 8 converters `src/lazy_sources.blood:23,34,49,60,85,95,107,124`; `src/lazy_tests.blood:3-25,112-174`; `src/lazy_sources_tests.blood:3-106`; direct `Chars` concrete `for` и owning `from_chars`/`from_char_indices` покрывают 0.0.24 view-holder limit (D-06, `docs/contract.md:587-595`) |
| 2 | SC2: Streaming adapters `where`, `select`, `filter_map`, `select_many`, `take`, `skip`, `take_while`, `skip_while`, `chain`/`concat`, `zip`, `index`, and `fuse` are lazy and proven zero-allocation by `@budget(max_heap_allocs: 0)` tests. | ✓ VERIFIED | D-03 фиксирует `chain` как каноническое имя (алиас `concat` запрещён); `src/lazy_core.blood:26-416`; `@budget(max_heap_allocs: 0)` private wrappers покрывают все streaming-адаптеры (включая policy `_with`, `ok_values`/`err_values`): `src/lazy_budget_tests.blood:3-132`; dev+release 220/220 passed failed=0; `grep` подтвердил отсутствие `pub fn Lazy.concat` |
| 3 | SC3: Buffering adapters `chunk`, `distinct`, `distinct_by`, `order_by`, `group_by`, and `reverse` are implemented and explicitly documented as buffering/allocating. | ✓ VERIFIED | `src/lazy_buffer.blood:15-361` (deferred `chunk`/`distinct`/`reverse`, eager-at-call `order_by*`/`group_by*`/`distinct_by*`); `src/lazy_buffer_tests.blood` (6 tests, incl. `lazy buffering allocates` with `std.perf.heap_allocs()` and chunk/distinct/reverse/order_by/group_by/distinct_by); `docs/contract.md:448-484`, `docs/operators.md:171-192` |
| 4 | SC4: Terminals (`fold`/`aggregate`, `count`, `each`, `to_vec`, `to_map`, `to_set`, `any`, `all`, `find`, `find_map`, `position`, `min`/`max`/`min_by`/`max_by`, `sum`, `average`, `first*`/`last*`, `element_at`) work with inline closures (including capturing) while stored callbacks use capture-free `fn` pointers or `Pred`/`MapFn`/`FilterMapper` policy structs documented with examples. | ✓ VERIFIED | D-05/D-16 фиксируют `aggregate` (no `fold`/`reduce`) и `all_where` (no predicate-less `all`); `src/lazy_terms.blood:4-461` содержит все D-05 терминалы, каждый с inline closures и `move s`; capturing closures проверены в `src/lazy_terminal_tests.blood:9-31,63-87`; `src/lazy_traits.blood:4-42`, `src/lazy_policy.blood:4-167`, `docs/operators.md:222-276`, `docs/contract.md:486-568`; policy/non-Copy tests `src/lazy_policy_tests.blood` + `src/lazy_consumer_tests.blood` |
| 5 | SC5: One-shot single-pass semantics are documented and tested, and `Result`-item core adapters/terminals including `collect_result` work. | ✓ VERIFIED | `docs/contract.md:396-423` (single-pass cursor, `use_after_move`, `fuse` sticky, `LazyRevive` example); `src/lazy_tests.blood:112-174` (`lazy chain zip index fuse`, `lazy one shot cursor`, `for` consumes); текущий compile-probe на 0.0.24 отклонил повторный `.to_vec()` с `use_after_move` (exit 2); `src/lazy_result.blood:7-84`; `src/lazy_result_tests.blood:3-69` (Ok/Err/first-Err/empty/ok_values/err_values/filter_map r.ok, pull guard) |
| 6 | 03-01-T1: `linq.iter.from<I: std.Iter<T>, T>(move it: I) -> Lazy<I, T>` wraps any std iterator, `Lazy<I,T>` is a concrete newtype implementing `std.Iter<T>` so `for x in lazy` and `Vec.extend(move lazy)` work, and every chain method consumes `move self` returning a new `Lazy`; no blanket impls or extension traits exist (LAZY-01, D-01, D-07). | ✓ VERIFIED | `src/lazy_core.blood:9-24,50-416`; `for`/`Vec.extend` tests `src/lazy_tests.blood:16-24`; все 55 `pub fn Lazy.*` принимают `move s: Lazy<...>` (grep: 52 `move s: Lazy<I, T>` + 3 result-адаптера `move s: Lazy<I, Result<T,E>>`); `impl std.Iter` только для локальных adapter-структур и `Lazy` (no blanket/extension trait) |
| 7 | 03-01-T2: Streaming adapters `where`, `select`, `filter_map`, `select_many`, `take`, `skip`, `take_while`, `skip_while` are deferred stack-only generic state machines with capture-free `fn` callbacks (`fn(T)->bool`, `fn(move T)->U`, `fn(move T)->Option<U>`, `fn(move T)->J`), preserve encounter order and allocate no heap memory (LAZY-02, D-02, D-03, D-08). | ✓ VERIFIED | `src/lazy_core.blood:26-289` (state-machine structs + `impl std.Iter` + constructors without source pulls); output/order tests `src/lazy_tests.blood:3-66,50-60` (skip transient-`.None` count preservation); `@budget(max_heap_allocs: 0)` wrappers `src/lazy_budget_tests.blood:3-44` cover these adapters; no `Vec`/heap fields in streaming adapters |
| 8 | 03-01-T3: Streaming adapters `chain`, `zip`, `index` and `fuse` are deferred and zero-allocation: `chain` is canonical (no `concat` alias), `zip` stops at shorter side, `index` yields `(u64,T)` from zero, `fuse` makes `.None` sticky for non-fused sources (LAZY-03, D-03, D-07). | ✓ VERIFIED | `src/lazy_core.blood:291-416`; tests `src/lazy_tests.blood:112-150` (chain incl. Lazy other, zip both shorter directions, index 0..2, raw LazyRevive vs fused); `@budget` wrappers `src/lazy_budget_tests.blood:46-72`; exact-name grep: no `pub fn Lazy.concat` |
| 9 | 03-01-T4: One-shot cursor semantics are tested: `for x in lazy` and every terminal move the pipeline, `std.Iter.next` advances to `.None` on standard sources, non-fused source can revive after `.None` unless `.fuse()` applied, and double consumption is a compile-time `use_after_move` (D-07). | ✓ VERIFIED | `src/lazy_tests.blood:132-174` (raw revive `.Some(0), .None, .Some(2)`; fused `.None` forever; cursor `.Some(0), .Some(1), .Some(2), .None, .None`; `for` consumes); все 55 `pub fn Lazy.*` принимают `move s`; isolated compile probe на текущем HEAD: `blood test -k 'negative double use probe'` exited `2` with `rejected use_after_move: use of moved value 'it'` at `src/neg_probe_tests.blood:6:13` |
| 10 | 03-01-T5: Zero-allocation proof: private `@budget(max_heap_allocs: 0)` wrappers cover streaming chains in dev and release, `blood-lint.json` lists every `linq.iter` struct in `affine` so `blood lint` stays `ok: 0`, and `package.blood`/`package.lock` untouched with no `main()` (LAZY-09, D-08, D-10). | ✓ VERIFIED | 9 `@budget` wrappers in `src/lazy_budget_tests.blood:3-132`, only on private fns; tests pass in dev+release (220/220); `blood-lint.json:1-11` contains exactly 25 non-test lazy structs (`Lazy` + 24 adapters/sources), no missing/extra; `blood lint` → `ok: 0 lint findings`; `rg 'fn main' src` none. **Superseded literal:** `package.blood`/`package.lock` были нетронуты в Phase 3, но изменены намеренно в фазах 5–7 (0.0.24 migration, caps ceiling removal, test deps/workspace); current `blood pkg lock --offline` → `pkg: 9 verified dependencies`, runtime dep остаётся только `sql` (`package.blood:6-8`) |
| 11 | 03-02-T1: Public policy traits `linq.Pred<T>` (`check`), `linq.MapFn<T, U>` (`apply`) and `linq.FilterMapper<T, U>` (`apply`) live in root namespace `linq`, each method read-borrows policy state (`p: Self`) and promises owned result via `from {}`; Copy and non-Copy `Vec` policies work without per-item cloning (LAZY-04, D-02). | ✓ VERIFIED | `src/lazy_traits.blood:11-42` exact signatures/`from {}`; `src/lazy_policy.blood` uses read-borrowed policy state and no `P: Copy`; `src/lazy_policy_tests.blood:3-109` (Copy fixtures and non-Copy `LazyKeepBelow`/`LazyAddAny` with `Vec` fields) pass; no `std.Clone` bound in policy adapters |
| 12 | 03-02-T2: Policy-form streaming adapters use `_with` suffix — `where_with`, `select_with`, `filter_map_with`, `take_while_with`, `skip_while_with`; base names stay `fn`-pointer forms, no alternate suffixes, policy structs documented with examples in `docs/operators.md` in Plan 03-06 (LAZY-04, D-02, D-03). | ✓ VERIFIED | `src/lazy_policy.blood:29,54,86,128,165` exact five; grep for `_(p|policy)` none; base forms in `src/lazy_core.blood` accept `fn` pointers; docs `docs/operators.md:222-276` + contract `docs/contract.md:486-568` include trait definitions and `Gt`/`AddN`/`HalfEven` examples |
| 13 | 03-02-T3: No policy adapter stores capturing/effectful closures: state `P` moved into adapter once and read-borrowed on each `next`; copy-policy wrapper passes `@budget(max_heap_allocs: 0)`; consumer-namespace code can `impl linq.Pred<u64> for CEven` and annotate `linq.iter.Lazy<std.Range, u64>` without imports (LAZY-04, D-02, D-08). | ✓ VERIFIED | `src/lazy_policy.blood` fields only `inner`/`p` (+ flags), no closures; `src/lazy_budget_tests.blood:74-100,145-147` `lazy_budget_policies` `@budget` and test; `src/lazy_consumer_tests.blood:1-38` `namespace consumer`, qualified `impl linq.Pred<u64> for CEven`, `impl linq.FilterMapper<u64, u64> for CAbsorb`, typed `linq.iter.Lazy<std.Range,u64>` test passes |
| 14 | 03-02-T4: `blood check` prints `ok: check`, `blood test` reports `failed=0`, `blood lint` prints `ok: 0 lint findings`, and no existing Phase 1/2 test regresses (D-10). | ✓ VERIFIED | At current HEAD: `blood check` → `ok: check`; `blood test` → `picked=220 passed=220 failed=0`; `blood test --release` → `executed=220 passed=220 failed=0`; `blood lint` → `ok: 0 lint findings`; Phase 3 lazy sources remain unchanged except `///` doc enrichment (commit `6b3b130`/`2e05852`/`1a4e0b2`), all 29 Phase-3 lazy tests active in 220/220 |
| 15 | 03-03-T1: `linq.iter.from` accepts `std.Range`, `std.InclusiveRange` and custom `I: std.Iter<T>`; concrete `for x in linq.iter.from("ab".chars())` works while generic terminals over Chars/CharIndices view-holder fail in 0.0.23, so owning converters `from_chars`/`from_char_indices` exist and limitation is tested and documented (LAZY-08, D-06). | ✓ VERIFIED | `src/lazy_core.blood:22-24`; `src/lazy_sources_tests.blood:58-95` (Range, InclusiveRange, `LazyCountdown`, concrete `for` Chars, `from_chars` values, `from_char_indices` byte offsets incl. multibyte `0,1,5`); doc comments `src/lazy_sources.blood:89-130` and `docs/contract.md:587-595` (current 0.0.24 wording); `from_str` round-trip `["a","😀","б"]` and `str` usable |
| 16 | 03-03-T2: Owning converters carry documented bounds/ownership: `from_vec<T: std.Storable>(move Vec)` moves/reverses without clone; `from_slice<T: std.Clone + std.Storable>(xs: [T])` clones and leaves slice readable; `from_map<K: std.Storable,V: std.Storable>(move Map)` uses `into_entries` insertion order; `from_set<T: std.Clone + std.Storable>(move Set)` clones via `Set.items()`; `from_option<T: std.Storable>(move Option)` yields 0/1; `from_str(s: str)` owns copied `Vec<std.text.Char>` (LAZY-08, D-06). | ✓ VERIFIED | Signatures `src/lazy_sources.blood:23,34,49,60,85,95,107,124`; doc comments and `docs/contract.md:572-582` match; tests `src/lazy_sources_tests.blood:3-39` assert values, empty, source-intact after slice, Map insertion order, Set order/dupes, Option Some/None swap + sticky `next` |
| 17 | 03-03-T3: `VecIter<T>` and `OptionIter<T>` implement `std.Iter` with `T: std.Storable` using reversed Vec + `try_pop` and `std.Option.take`; they are affine (no `@derive(Copy)`), allocate one owning buffer per input, and no borrowed-slice iterator exists (LAZY-08, D-06). | ✓ VERIFIED | `src/lazy_sources.blood:8-16,70-78`; no `@derive(Copy)` in lazy sources (grep none); no borrowed-slice struct in source; `OptionIter` no done flag and sticky exhaustion tested `src/lazy_sources_tests.blood:31-38`; affine list contains both `linq.iter.VecIter`/`linq.iter.OptionIter` |
| 18 | 03-03-T4: Tests cover every converter's order, ownership/clone behavior, `Option.None`, UTF-8 scalar decoding (`a😀б` -> 3 scalars), `char_indices` byte offsets, custom iterator `LazyCountdown`, concrete `for` over Chars, and `select_many` flattening `Vec<Vec<u64>>` via `linq.iter.from_vec`; check/test/lint green (LAZY-08, D-06, D-10). | ✓ VERIFIED | `src/lazy_sources_tests.blood:3-106` matches all bullets; current full suite 220/220 passed dev+release; gates green |
| 19 | 03-04-T1: `aggregate` (left fold, empty returns init), `count`/`count_where`, `each`, `to_vec`, `to_map`, `to_set`, `any`/`any_where`/`all_where` consume `Lazy` by move, accept inline closures (incl. capturing), keep `_where` naming, short-circuit (`any` at most one; predicates stop at deciding item), and preserve Phase 1/2 semantics (`to_map` key first + `DuplicateKey` before value; `to_set` `Eq + Hash`; empty rules) (LAZY-06, D-05). | ✓ VERIFIED | `src/lazy_terms.blood:7-153`; tests `src/lazy_terminal_tests.blood:9-87` assert aggregate/capture/empty, count/count_where capture, `each` capture/empty zero calls, `to_map` duplicate before value (`calls == 2`) + pull guard, `to_set` len/contains, `any` pull guard `allowed=1`, `any_where`/`all_where` short-circuit call count 3; `to_map`/`to_set` signatures have no `T: Clone` |
| 20 | 03-04-T2: `aggregate` and `each` accept fallible callbacks through the implicit `E` failure row and propagate first failure via `?` stopping traversal; infallible closures need no failure row; no try-suffixed aliases (LAZY-06, D-05, D-10). | ✓ VERIFIED | `src/lazy_terms.blood:21-28,68-73` have `fails E` with implicit `E` (not in `<...>`) and `?`; `src/lazy_terminal_tests.blood:89-113` asserts `LazyBang` errors for `each` and `aggregate` and `seen == [0,1]` (each stops); grep no `try_`/`_try` public names |
| 21 | 03-04-T3: `find`/`find_map`/`position` return `Option` (position 0-based `u64`); `min`/`max`/`min_by`/`max_by` return `Option<T>` on empty with `std.num.min`/`max`, first-wins ties, NaN-loses; `sum` uses `linq.Num.checked_add` and fails `std.Overflow`; `average` returns `f64` and fails `std.NotFound` on empty; `first`/`last`/`element_at` fail `std.NotFound` while `_opt` return `Option`; `first_or_default` requires explicit `T: std.Default`; `element_at*` scan with `u64` equality counter without Vec indexing or subtraction (LAZY-07, D-05). | ✓ VERIFIED | `src/lazy_terms.blood:162-461`; tests `src/lazy_terminal_tests.blood:115-280` cover find/find_map/position values, pull guards (`allowed=3`), min/max empty + NaN, ties `min_by` id 2 / `max_by` id 1, NaN min_by/max_by + all-NaN first-wins, sum empty/overflow + pull guard `allowed=2`, average empty `std.NotFound`, first/first_opt/first_or_default/last/last_opt, `element_at`/`_opt` out-of-range/empty/`std.u64.MAX`; code uses `at == index`/`at += 1` (no subtraction/indexing) |
| 22 | 03-04-T4: Result-item core: `collect_result` consumes `Lazy<Result<T, E>>` and returns `Result<Vec<T>, E>`, short-circuits at first `.Err` via `?`, returns `.Ok` of empty Vec on empty input, no `T: Clone`; `ok_values` and `err_values` are streaming adapters yielding only Ok payloads / Err values and dropping the other; `filter_map` with `r.ok()` works (LAZY-10, D-09). | ✓ VERIFIED | `src/lazy_result.blood:16-84`; tests `src/lazy_result_tests.blood:3-69` include Ok, Err, first-Err wins, empty `.Ok`, pull guard `allowed=3`, `ok_values`/`err_values`, empty/all-dropped, `filter_map({ move r => r.ok() })`; `rg 'T: std.Clone' src/lazy_result.blood` none; budget wrappers `src/lazy_budget_tests.blood:102-132` |
| 23 | 03-04-T5: Lazy terminal set stays exactly D-05: no `fold`/`reduce` aliases, no predicate-less `all()`, no `single`/`single_opt`, `contains`, `sequence_equal` or `to_lookup`; all public items carry `///` docs and check/test/lint green (D-05, D-10). | ✓ VERIFIED | `grep -hoE '^pub fn Lazy\.[a-z_]+' src/lazy_*.blood` yields exactly expected 55 methods and none of forbidden names; all 25 local adapter `impl std.Iter::next` bodies are the only undocumented `fn` lines (trait impl methods), every `pub struct`/`trait`/`pub fn` in lazy non-test sources has `///` docs (Phase 7 enrichment); `blood check`/`test` dev+release/`lint` green |
| 24 | 03-05-T1: Deferred buffering adapters `chunk(size)`, `distinct`, `reverse` drain source on first `next`: `chunk(0)` empty without pulling, `chunk(size)` trailing partial chunk, one chunk buffer; `distinct` first-occurrence order via zero-clone `Map<T,()>` requiring `T: Eq + Hash + Storable`; `reverse` drains then yields reversed order requiring `T: Storable` (LAZY-05, D-04). | ✓ VERIFIED | `src/lazy_buffer.blood:19-161`; tests `src/lazy_buffer_tests.blood:3-53,136-150` cover chunk 2/1/MAX/0/trailing/empty/single/unbounded `take(2)` with guard 4 pulls, distinct first occurrence + NaN length 3 + empty/single, reverse Range/non-Copy `str`/empty/single; no `@budget` on buffering |
| 25 | 03-05-T2: Keyed buffering adapters `order_by`/`order_by_with`, `group_by`/`group_by_with`, `distinct_by`/`distinct_by_with` eagerly drain and buffer at call time (documented timing), return `Lazy<VecIter<...>,...>` cursors, and preserve semantic rules: stable `order_by` by `K: std.Ord` (ties encounter order; NaN last ascending), `group_by` first-appearance key order with encounter buckets (`K: Eq + Hash + Storable`), `distinct_by` first occurrence per key (`K: Eq + Hash`); all `T: Storable`; tuple/struct key selectors support multi-key (LAZY-05, D-04, D-02). | ✓ VERIFIED | `src/lazy_buffer.blood:163-361`; tests `src/lazy_buffer_tests.blood:61-134` cover stable ties ids `[2,3,1]`, `order_by_with`, NaN last ascending, tuple key `(1,1),(1,2),(2,1)`, typed `Lazy<VecIter<u64>,u64>`, group first-appearance keys `[2,1]` + buckets encounter order, `group_by_with` keys `[1,0]`, `distinct_by`/`_with` `[1,2]`, empty/single edges; return type annotations exact `Lazy<VecIter<...>,...>` |
| 26 | 03-05-T3: Buffering is measured, not claimed zero-allocation: test using `std.perf.heap_allocs()` proves buffering adapter increases heap allocations relative to streaming baseline; no `@budget(max_heap_allocs: 0)` on buffering adapters or test file; `ChunkIt`/`DistinctIt`/`ReverseIt` already in 03-01 affine list (LAZY-05, D-04, D-08). | ✓ VERIFIED | `src/lazy_buffer_tests.blood:152-217`: deferred reverse/chunk/distinct assert `at_call == before`, `after > at_call`; eager order_by/group_by/distinct_by assert `after_call > before`; no `@budget` in lazy_buffer*.blood; streaming baseline `@budget` wrappers exist; affine list contains all three and `src/lazy_buffer.blood` has no `@derive(Copy)` |
| 27 | 03-05-T4: Buffering adapters documented as draining/buffering with explicit timing (call vs first next), allocation and Storable bounds in `docs/contract.md` Plan 03-06; `_with` policy forms use `linq.MapFn<T,K>`; tests cover chunk sizes/0/trailing, distinct order/NaN limitation, reverse, stable order_by/ties/NaN/tuple key, group_by ordering and distinct_by with policy forms (LAZY-05, D-04, D-10). | ✓ VERIFIED | `docs/contract.md:448-484`, `docs/operators.md:171-192,648-680`; `_with` signatures use `P: linq.MapFn<T,K>` `src/lazy_buffer.blood:217,278,340`; all cited tests in `src/lazy_buffer_tests.blood` pass; docs explicitly state finite-input responsibility narrowed to full-buffer adapters and `chunk(size>0)` streams incrementally |
| 28 | 03-06-T1: `docs/contract.md` contains Form L lazy section documenting one-shot cursor semantics, streaming vs buffering timing/allocation, callback rules/policy traits, source ownership/clone table incl. Chars limitation, terminal/empty/ties/NaN/overflow/error parity, Result-item core, inherited hash/NaN limitation (D-07, D-04, D-06, D-02, D-05, D-09, D-10). | ✓ VERIFIED | `docs/contract.md:389-655` read end-to-end: one-shot + fuse `:396-423`; streaming table + buffering timing `:425-484`; callback/policy example `:486-568`; source table `:570-595` (0.0.24 wording); terminal parity `:597-628`; Result core `:630-641`; hash/NaN + combining notes `:643-655`; all required anchors and D-references present |
| 29 | 03-06-T2: `docs/operators.md` contains Form L vocabulary section, naming rules (`_with`, `_where`, no `fold`/`reduce`/`map`/`filter`/`concat` aliases, lazy `single*`/`contains`/`sequence_equal`/`to_lookup`/`then_by`/`order_by_descending` omitted), C# System.Linq Form L mapping table, updated omissions (D-03, D-04, D-05, D-10). | ✓ VERIFIED | `docs/operators.md:120-296` (entry, sources, adapters, terminals, Result core, policies, naming rules) + `:648-688` (Form L mapping rows incl. `AsEnumerable`, `Concat`→`chain`, `Chunk`, distinct/order/group, terminals, Result addition) + `:769-800` omissions; all plan grep anchors and `linq.iter.from`/`where_with`/`ok_values`/`fuse` present |
| 30 | 03-06-T3: `README.md` reflects Phase 3 status and roadmap done, a verified quick-start example uses `linq.iter.from(...)`, policy `_with` example/mention appears, lazy sources/converters listed, exact `Dep { name: "linq", caps: [.Clock] }` line and `sql.pg`/pg/tls unaudited crypto/TLS caveat remain intact (D-10). | ✓ VERIFIED | `README.md:8-15` status; `:41-70` install (current `.Git` dependency line `:61` retains `caps: [.Clock]`, caps-ceiling note `:68-70`); `:97-100` test-only unaudited caveat intact; `:134-191` Form L quickstart + `Gt`/`AddN`/`HalfEven` `where_with`/`select_with`/`filter_map_with` example + converters/buffering listing; `:449-452` roadmap Phase 3 done; isolated probe on copy of current HEAD compiled README snippets and got `[0,20,40]` and `[54,55]` (`picked=1 passed=1 failed=0`). **Superseded literal:** exact Dep line now includes `.Git` source + tag per Phase 7 final README; `caps: [.Clock]` intact |
| 31 | 03-06-T4: Full phase gate green: `blood check` `ok: check`, `blood test` and `--release` `failed=0`, `blood lint` `ok: 0 lint findings`, `blood pkg lock --offline` `pkg: 9 verified dependencies`, no top-level `fn main` in `src/`, `package.blood`/`package.lock` unchanged, docs anchors pass (D-10). | ✓ VERIFIED | Actual current HEAD runs: `blood check` exit 0 `ok: check`; dev `picked=220 passed=220 failed=0`; release `executed=220 passed=220 failed=0`; `blood lint` exit 0 `ok: 0 lint findings`; `blood pkg lock --offline` exit 0 `pkg: 9 verified dependencies`; `test -f package.blood && test -d src && ! grep -q 'fn main' src` exit 0; docs/README anchors exit 0; `package.blood`/`package.lock` changes are later-phase intentional (`da4a5e0`, `a9ee4f8`, `596d61f`), Phase 3 did not touch them (`git log` shows Phase 1/3 scope) |

**Score:** 31/31 truths verified (0 present, behavior-unverified; 0 overrides)

Behavior-dependent truths подтверждены не только символами: short-circuit/no-pull (`LazyPullGuard`), fallible stop, `skip` across transient `.None` (`lazy_tests.blood:50-60`), `fuse`, cursor/one-shot, stable ties, group order, buffering timing/allocation, `collect_result` short-circuit — проходящими тестами на текущем 0.0.24; `use_after_move` — отдельным compile-пробником (ожидаемый exit 2).

### Required Artifacts

| Artifact | Expected | Status | Details |
|---|---|---|---|
| `src/lazy_core.blood` | `Lazy<I,T>`, `from`, streaming adapters `where`/`select`/`filter_map`/`select_many`/`take`/`skip`/`take_while`/`skip_while`/`chain`/`zip`/`index`/`fuse` | ✓ VERIFIED | 416 строк; 12 streaming + `Lazy`/`from`; все `pub` с `///`; wired через `lazy_tests.blood` и `lazy_budget_tests.blood`; `verify.artifacts` pass |
| `src/lazy_terms.blood` | D-05 terminals + `to_vec` | ✓ VERIFIED | 461 строка; 26 terminals; все `move s`; `///` docs; `verify.artifacts` pass |
| `src/lazy_traits.blood` | `linq.Pred<T>`, `linq.MapFn<T,U>`, `linq.FilterMapper<T,U>` | ✓ VERIFIED | 42 строки; traits + `from {}` + read-borrow state doc; used by `lazy_policy.blood`; `verify.artifacts` pass |
| `src/lazy_policy.blood` | `WhereP`/`MapP`/`FilterMapP`/`TakeWhileP`/`SkipWhileP` + five `_with` methods | ✓ VERIFIED | 167 строк; policy adapters incl. four `@budget`-covered; wired by policy/consumer/budget tests |
| `src/lazy_sources.blood` | `VecIter`, `OptionIter`, 8 converters | ✓ VERIFIED | 131 строка; all ownership/bounds documented; wired by `lazy_sources_tests.blood` and buffer/term tests |
| `src/lazy_result.blood` | `collect_result`, `OkValuesIt`/`ok_values`, `ErrValuesIt`/`err_values` | ✓ VERIFIED | 84 строки; no Clone bound; wired by `lazy_result_tests.blood`/budget tests |
| `src/lazy_buffer.blood` | deferred `ChunkIt`/`DistinctIt`/`ReverseIt` + eager key adapters and helpers | ✓ VERIFIED | 361 строка; 9 buffering methods; explicit timing/allocation docs; wired by `lazy_buffer_tests.blood`; affine list includes all structs |
| `src/lazy_tests.blood` | LAZY-01/02/03/07 streaming/one-shot tests + `LazyRevive`/`LazyPullGuard` | ✓ VERIFIED | 174 строки, 6 active tests; all pass |
| `src/lazy_budget_tests.blood` | private `@budget(max_heap_allocs: 0)` wrappers + 4 zero-alloc tests | ✓ VERIFIED | 153 строки, 9 private wrappers, 4 active tests; all pass dev+release |
| `src/lazy_policy_tests.blood` | copy/non-Copy policy fixtures + 2 tests | ✓ VERIFIED | 109 строк; `LazyGt`/`LazyAddN`/`LazyHalfEven`/`LazyModKey`/`LazyBelow`/`LazyKeepBelow`/`LazyAddAny`; pass |
| `src/lazy_consumer_tests.blood` | external `namespace consumer` qualified policy impls + typed `Lazy` test | ✓ VERIFIED | 38 строк; `CEven`, `CAbsorb`, test pass |
| `src/lazy_sources_tests.blood` | converter/source tests + `LazyCountdown` | ✓ VERIFIED | 106 строк, 2 active tests; text/ownership/order edges pass |
| `src/lazy_terminal_tests.blood` | LAZY-06/07 terminal tests + `LazyBang` | ✓ VERIFIED | 280 строк, 7 active tests; captures/errors/pull guards/edges pass |
| `src/lazy_result_tests.blood` | LAZY-10 Result-item tests | ✓ VERIFIED | 69 строк, 1 active test; Ok/Err/short-circuit/empty/projections pass |
| `src/lazy_buffer_tests.blood` | LAZY-05 buffering tests + `LazyScore` + heap measurement | ✓ VERIFIED | 217 строк, 6 active tests; timing/allocation/edges pass |
| `blood-lint.json` | `lexicon: true`, empty `allow`, 25 `affine` names | ✓ VERIFIED | 11 строк; exact 25 non-test lazy structs present, no missing/extra; lint 0 findings |
| `docs/contract.md` | Form L semantic contract | ✓ VERIFIED | 1258 строк; Form L section `:389-655` read end-to-end; accurate vs code (0.0.24 wording) |
| `docs/operators.md` | Form L vocabulary, naming, mapping, omissions | ✓ VERIFIED | 819 строк; Form L `:120-296`, mapping `:648-688`, omissions `:769-800`; one minor legacy header wording note in Anti-Patterns |
| `README.md` | Phase 3 status/quickstart/policy example/sources, Dep+caveat preserved | ✓ VERIFIED | 505 строк; README snippets compiled/passed in isolated probe on current HEAD; `.Git` Dep line + `caps: [.Clock]` + unaudited caveat present |

**Artifacts:** 19/19 unique artifacts verified (`verify.artifacts`: 21/21 plan-declared entries passed, exit 0 on all 6 plans; 2 entries are repeated shared files).

### Key Link Verification

| From | To | Via | Status | Details |
|---|---|---|---|---|
| `src/lazy_tests.blood` | `src/lazy_core.blood` | `linq.iter.from(...)` chains over streaming adapters | ✓ WIRED | `verify.key-links` verified (pattern found); tests pass |
| `src/lazy_core.blood` | `std.Iter` | `Lazy<I,T>` impl delegating to `std.Iter.next` | ✓ WIRED | `impl<I: std.Iter<T>, T> std.Iter<T> for Lazy<I,T>` (`:13-17`); `verify.key-links` verified |
| `src/lazy_budget_tests.blood` | `src/lazy_core.blood` | `@budget(max_heap_allocs: 0)` wrappers exercising streaming adapters | ✓ WIRED | `verify.key-links` verified; 9 wrappers + 4 tests pass dev/release |
| `src/lazy_policy.blood` | `src/lazy_traits.blood` | `linq.Pred`/`linq.MapFn`/`linq.FilterMapper` bounds in adapter impls/methods | ✓ WIRED | `verify.key-links` verified; policy tests pass |
| `src/lazy_policy_tests.blood` | `src/lazy_traits.blood` | `impl Pred`/`MapFn`/`FilterMapper` fixtures | ✓ WIRED | `verify.key-links` verified; copy/non-Copy tests pass |
| `src/lazy_consumer_tests.blood` | `src/lazy_policy.blood` | `where_with`/`filter_map_with` calls from `namespace consumer` | ✓ WIRED | `verify.key-links` verified; consumer test passes |
| `src/lazy_sources_tests.blood` | `src/lazy_sources.blood` | converter calls (`from_vec`…`from_char_indices`) | ✓ WIRED | `verify.key-links` verified; all converters tested |
| `src/lazy_sources.blood` | `src/lazy_core.blood` | `Lazy` construction over `VecIter`/`OptionIter` | ✓ WIRED | `verify.key-links` verified (pattern found); source/terminal tests pass |
| `src/lazy_terminal_tests.blood` | `src/lazy_terms.blood` | terminal calls on `linq.iter.from/from_vec` pipelines | ✓ WIRED | `verify.key-links` verified; 7 terminal tests pass |
| `src/lazy_terms.blood` | `src/num.blood` | `sum`/`average` call `linq.Num.checked_add`/`zero`/`to_f64` | ✓ WIRED | `verify.key-links` verified; num/overflow/average tests pass |
| `src/lazy_terms.blood` | `src/lib.blood` | `to_map` raises `linq.Error.DuplicateKey` | ✓ WIRED | `verify.key-links` verified; duplicate test asserts exact error before value |
| `src/lazy_result_tests.blood` | `src/lazy_result.blood` | `collect_result`, `ok_values`, `err_values` calls | ✓ WIRED | `verify.key-links` verified; result tests pass |
| `src/lazy_buffer.blood` | `src/lazy_sources.blood` | keyed adapters return `Lazy<VecIter<...>,...>` cursors | ✓ WIRED | `verify.key-links` verified; typed annotation test passes |
| `src/lazy_buffer.blood` | `src/lazy_traits.blood` | `_with` policy adapters use `linq.MapFn<T,K>` bounds | ✓ WIRED | `verify.key-links` verified; `_with` tests pass |
| `src/lazy_buffer_tests.blood` | `src/lazy_buffer.blood` | buffering chains over `linq.iter.from/from_vec` | ✓ WIRED | `verify.key-links` verified; buffering tests pass |
| `src/lazy_buffer_tests.blood` | `std.perf` | `heap_allocs` delta measurement for buffering | ✓ WIRED | `verify.key-links` verified; `lazy buffering allocates` passes |
| `README.md` | `docs/contract.md` | markdown link to semantic contract | ✓ WIRED | `verify.key-links` verified; target exists; docs read |
| `README.md` | `docs/operators.md` | markdown link to naming contract/C# mapping | ✓ WIRED | `verify.key-links` verified; target exists; docs read |
| `docs/operators.md` | `docs/contract.md` | mapping notes cite semantic contract rules | ✓ WIRED | `verify.key-links` verified; links present |

**Wiring:** 19/19 key links verified (`verify.key-links` exit 0 on all 6 plans).

### Data-Flow Trace (Level 4)

| Artifact | Data Variable | Source | Produces Real Data | Status |
|---|---|---|---|---|
| `src/lazy_core.blood` | adapter element stream | `std.Iter.next` from caller's `I: std.Iter<T>` (`Range`/custom/Lazy) | Yes — every adapter delegates to input `next`; no static fallback or mock | ✓ FLOWING |
| `src/lazy_sources.blood` | `VecIter.v` / `OptionIter.o` | caller's moved `Vec`/`Map`/`Set`/`Option` or concrete chars | Yes — owns caller data and yields it in documented order; `from_str` scans `str` via `chars()` | ✓ FLOWING |
| `src/lazy_terms.blood` | aggregated/materialized result | moved `Lazy` pipeline elements | Yes — loops pull input and compute/fail from actual elements; empty returns documented identity/error | ✓ FLOWING |
| `src/lazy_result.blood` | `Result<Vec<T>,E>` / Ok/Err streams | input `Result<T,E>` items | Yes — `?` extracts payloads/errors; empty yields empty Ok; Ok/Err adapters drop opposite variant | ✓ FLOWING |
| `src/lazy_buffer.blood` | buffered Vec/Map/chunk | moved `Lazy` input (drained at documented timing) | Yes — collecting/sorting/grouping real input; no hardcoded output | ✓ FLOWING |
| docs (`contract.md`/`operators.md`/`README.md`) | documented API/behavior | implementation + tests | Yes — names/signatures/bounds match code; no unimplemented API claimed as shipped | ✓ FLOWING |

No UI/DB/network in this pure in-memory library; caller input → adapters → terminal yields real computed data with no static fallback.

### Behavioral Spot-Checks

| Behavior | Command | Result | Status |
|---|---|---|---|
| Type/ownership/effect check | `blood check` | `ok: check`, exit 0 | ✓ PASS |
| Dev test suite | `blood test` | `ok listed=0 picked=220 executed=86 passed=220 failed=0 skipped=0 refused=0 cached=134`, exit 0 | ✓ PASS |
| Release test suite | `blood test --release` | `ok listed=0 picked=220 executed=220 passed=220 failed=0 skipped=0 refused=0`, exit 0 | ✓ PASS |
| Lint incl. `unmarked_copy` | `blood lint` | `ok: 0 lint findings`, exit 0 | ✓ PASS |
| Lock resolution | `blood pkg lock --offline` | `pkg: 9 verified dependencies`, exit 0 | ✓ PASS |
| Phase-3 lazy test presence | `blood test --list` | all 29 Phase-3 lazy tests present (`lazy.*`), plus later-phase parity/property/example tests (220 total) | ✓ PASS |
| Docs/README anchors | `grep` anchors (`Form L`, `one-shot`, `buffering`, `where_with`, `from_chars`, `ok_values`, `Storable`, `fuse`, `linq.iter.from`, `Dep { name: "linq"`, `unaudited`, `sql.pg`, `caps: [.Clock]`) | all found (`31/10/18/10/6/5/29/14/22/3/6/22/6` matches), exit 0 | ✓ PASS |
| No entry point | `test -f package.blood && test -d src && ! grep -q 'fn main' src` | exit 0 (`no_main_ok`) | ✓ PASS |
| Forbidden-name/alias/debt/skip scans | `grep` forbidden Lazy methods, `_(p|policy)`, `@derive`/`dyn`/`@budget` in non-test lazy, `TBD`/`FIXME`/`XXX`/`TODO`/`HACK`/`PLACEHOLDER`, `@skip`/skip markers, `@budget` in lazy_buffer* | 0 matches each; 55 Lazy methods exactly expected | ✓ PASS |
| README quickstart/policy compile+run | isolated copy `/tmp/opencode/phase3-probe` (current HEAD copy): `blood check`; `blood test -k 'readme form l quickstart and policy'` | `ok: check`; `picked=1 executed=1 passed=1 failed=0` | ✓ PASS |
| Double-consumption compile error | isolated copy: `blood test -k 'negative double use probe'` | exit 2; `refused ... rejected use_after_move: use of moved value 'it' ... src/neg_probe_tests.blood:6:13` | ✓ PASS (ожидаемое отклонение) |
| Artifact/key-link/decision gates | `gsd_run query verify.artifacts/key-links` ×6, `check.decision-coverage-verify` | artifacts 21/21 pass; key links 19/19; decisions 10/10 honored | ✓ PASS |

### Probe Execution

N/A — no phase-declared probe scripts and no `scripts/*/tests/probe-*.sh` files exist; PLAN verification blocks declare only command/grep checks. `scripts/` currently contains Phase-7 `doc_audit.py`/`test_doc_audit.py` (later phase, not a Phase 3 probe surface). Pure in-memory Blood library with no migration/tooling probe surface.

### Requirements Coverage

| Requirement | Source Plan(s) | Description | Status | Evidence |
|---|---|---|---|---|
| `LAZY-01` | 03-01, 03-06 | `linq.iter.from(it)` принимает любой `I: std.Iter<T>` и возвращает `Lazy<I,T>` с chain-методами на `move self` | ✓ SATISFIED | `src/lazy_core.blood:9-24,50-416`; `src/lazy_tests.blood`; consumer typed `Lazy` test; all 55 `Lazy.*` methods consume `move s` |
| `LAZY-02` | 03-01, 03-06 | Streaming-адаптеры `where`, `select`, `filter_map`, `select_many`, `take`, `skip`, `take_while`, `skip_while` — ленивые, без промежуточных аллокаций | ✓ SATISFIED | `src/lazy_core.blood:26-289`; `@budget` wrappers `src/lazy_budget_tests.blood:3-44`; order/edge tests `src/lazy_tests.blood:3-66` |
| `LAZY-03` | 03-01, 03-06 | Streaming-адаптеры `chain`/`concat`, `zip`, `index`, `fuse` | ✓ SATISFIED | Реализовано `chain`, `zip`, `index`, `fuse` (`src/lazy_core.blood:291-416`); по D-03 `chain` — единственное каноническое имя (алиас `concat` запрещён и отсутствует, задокументировано в `docs/operators.md:285-286,787`); tests `src/lazy_tests.blood:112-150`; `@budget` `:46-72` |
| `LAZY-04` | 03-02, 03-06 | Стратегия колбэков: capture-free `fn(T)->R` поля + policy-трейты/структуры `Pred<T>`, `MapFn<T,U>`, `FilterMapper<T,U>` с документацией и примерами | ✓ SATISFIED | `src/lazy_traits.blood:11-42`; `src/lazy_policy.blood:4-167`; `src/lazy_policy_tests.blood`, `src/lazy_consumer_tests.blood`; examples `docs/operators.md:236-276`, `docs/contract.md:526-568`, `README.md:144-184` |
| `LAZY-05` | 03-05, 03-06 | Буферизующие адаптеры `chunk`, `distinct`, `distinct_by`, `order_by`, `group_by`, `reverse` реализованы и явно документированы как буферизующие/аллоцирующие | ✓ SATISFIED | `src/lazy_buffer.blood:15-361`; `src/lazy_buffer_tests.blood` (6 tests incl. `heap_allocs` timing); `docs/contract.md:448-484`, `docs/operators.md:171-192` |
| `LAZY-06` | 03-04, 03-06 | Терминалы `fold`/`aggregate`, `count`, `each`, `to_vec`, `to_map`, `to_set`, `any`, `all` (inline closures, включая захватывающие) | ✓ SATISFIED | По D-05/D-16 канонические имена `aggregate` (no `fold`/`reduce`) и `all_where` (no predicate-less `all`); `src/lazy_terms.blood:7-153`; capturing/short-circuit/fallible tests `src/lazy_terminal_tests.blood:9-113` |
| `LAZY-07` | 03-04, 03-06 | Терминалы `find`, `find_map`, `position`, `min`, `max`, `min_by`, `max_by`, `sum`, `average`, `first`/`first_opt`, `last`/`last_opt`, `element_at` | ✓ SATISFIED | `src/lazy_terms.blood:162-461`; tests `src/lazy_terminal_tests.blood:115-280` (empty/ties/NaN/overflow/NotFound/MAX/pull guards) |
| `LAZY-08` | 03-03, 03-06 | Источники: std-итераторы (`Range`, `InclusiveRange`, `Chars`, `CharIndices`), кастомные `I`, конвертеры `Vec`/`[T]`/`Map`/`Set`/`Option`/`str` (owning staging; клоны/borrow документированы) | ✓ SATISFIED | `src/lazy_sources.blood:8-131`; converters `from_vec`/`from_slice`/`from_map`/`from_set`/`from_option`/`from_str`/`from_chars`/`from_char_indices`; ownership table `docs/contract.md:570-595`; tests `src/lazy_sources_tests.blood:3-106`; direct Chars/CharIndices ограничение 0.0.24 задокументировано и покрыто owning converters (D-06) |
| `LAZY-09` | 03-01, 03-06 | Zero-allocation доказательство: тесты с `@budget(max_heap_allocs: 0)` на streaming-цепочки; one-shot семантика документирована | ✓ SATISFIED | 9 `@budget` wrappers in `src/lazy_budget_tests.blood:3-132` (dev+release pass); one-shot docs `docs/contract.md:396-423`; cursor/revive/fuse tests; compile probe rejects double use |
| `LAZY-10` | 03-04, 03-06 | Базовый Result-item core: адаптеры/терминалы для `Result<T,E>` элементов, включая `collect_result` | ✓ SATISFIED | `src/lazy_result.blood:7-84`; tests `src/lazy_result_tests.blood:3-69`; zero-alloc wrappers `src/lazy_budget_tests.blood:102-132` |

**Coverage:** 10/10 Phase 3 requirements satisfied. Union ID из PLAN frontmatter (`03-01`: LAZY-01,02,03,09; `03-02`: LAZY-04; `03-03`: LAZY-08; `03-04`: LAZY-06,07,10; `03-05`: LAZY-05; `03-06`: LAZY-01..10) = все 10 ID из `.planning/REQUIREMENTS.md`; **orphaned requirements: 0**; все строки Traceability `LAZY-*` помечены `Complete`.

### Decision Coverage

`check.decision-coverage-verify` результат на текущем HEAD: `{"skipped": false, "blocking": false, "total": 10, "honored": 10, "not_honored": []}`, message: «All trackable CONTEXT.md decisions are honored by shipped artifacts.» (`workflow.context_coverage_gate` ключ отсутствует → гейт включён по умолчанию).

Locked decisions D-01..D-10 сверены с кодом/тестами/документами:

- **D-01** `linq.iter.from<I: std.Iter<T>, T>(move it: I) -> Lazy<I,T>` (`src/lazy_core.blood:22-24`), concrete newtype `Lazy<I,T>` с `impl std.Iter<T>` (`:9-17`), все chain methods `move self`, no blanket impls/extension traits (`impl std.Iter` только на локальных структурах) — соблюдено.
- **D-02** Capture-free `fn` указатели в полях адаптеров (`WhereIt`/`SelectIt`/...); policy traits `linq.Pred`/`MapFn`/`FilterMapper` (`src/lazy_traits.blood:11-42`) с read-borrowed `p: Self`/`m: Self`, `from {}`, `_with` адаптерами; no stored capturing/effectful closures; non-Copy state test; примеры в docs — соблюдено.
- **D-03** Канонические streaming-имена `where`/`select`/`filter_map`/`select_many`/`take`/`skip`/`take_while`/`skip_while`/`chain`/`zip`/`index`/`fuse`; `chain` без `concat` alias; политики `_with`; нет `map`/`filter` aliases — соблюдено.
- **D-04** Buffering adapters `chunk`/`distinct`/`distinct_by`/`order_by`/`group_by`/`reverse` реализованы и документированы как buffering/allocating (`src/lazy_buffer.blood`; docs `:448-484`); `order_by` стабилен; streaming adapters не имеют скрытых буферов; `order_by_with`/`group_by_with`/`distinct_by_with` добавлены как policy forms — соблюдено (D-04 допускает + then_by if provided; не добавлено и отмечено в docs как omission).
- **D-05** Все терминалы D-05 присутствуют в `src/lazy_terms.blood` (плюс `to_vec`), inline capturing closures покрыты тестами; семантика empty/ties/NaN/overflow/NotFound/DuplicateKey/short-circuit соответствует Phase 1/2; `_where` names (`any_where`/`all_where`/`count_where`); no forbidden aliases — соблюдено.
- **D-06** `from` принимает std/custom iterators; converter bounds/ownership совпадают с таблицей `docs/contract.md:570-595`; `VecIter` reversed+try_pop, `OptionIter` Option.take, `from_slice` clone, `from_set` Set.items, `from_map` into_entries, `from_str` owns chars; direct Chars/CharIndices приняты с документированной 0.0.24 `cannot_mutate_immutable_borrow` границей и owning `from_chars`/`from_char_indices` — соблюдено.
- **D-07** One-shot cursor документирован (`docs/contract.md:396-423`), `for`/terminal consume, `use_after_move` подтверждён compile-пробником на 0.0.24, `fuse` делает `.None` sticky, no caching/reset — соблюдено.
- **D-08** 9 private `@budget(max_heap_allocs: 0)` wrappers покрывают streaming chains/policies/Result adapters; buffering измеряется `std.perf.heap_allocs()` отдельно; no `dyn`/boxing; affine list — соблюдено.
- **D-09** `collect_result` short-circuit `.Err` → `Result<Vec<T>,E>`; `ok_values`/`err_values` streaming; `filter_map` `r.ok()` composition; lazy callbacks infallible — соблюдено.
- **D-10** `docs/contract.md`, `docs/operators.md`, `README.md` обновлены и расширены в Phase 4–7; tests cover adapters/terminals/sources/policies/one-shot/Result/zero-alloc/buffering/edges; check/test dev+release/lint/pkg lock green; no main, no new runtime deps beyond `sql` — соблюдено (изменения `package.blood`/`workspace.blood`/`package.lock` в фазах 5–7 намеренны и перекрывают устаревшую буквальную деталь).

Carried-forward Phase 1/2 locked decisions соблюдены: no `dyn`, no blanket impls/extension traits (policy traits — не extension на std), no stored capturing/effectful closures, no generators/macros/imports, no generic trait methods, wrapper types with inherent methods; consuming `move self`; one canonical snake_case name per op (canonical `aggregate`, `all_where`, `chain`); non-generic `linq.Error`; `std.NotFound`/`std.Overflow` reused; no `main()`; runtime dep remains only `pkg/sql`. Phase 1/2 `src/` файлы не изменялись в Phase 3; все прежние тесты остаются активными среди 220/220 проходящих.

### Prohibitions (Must-NOT)

PLAN frontmatter 03-01..03-06 содержит 21 prohibition-утверждение без явных полей `status`/`verification`. Все 21 проверены прямыми проверками кода/тестов/git на текущем HEAD; **21/21 COMPLIANT** (с оговоркой о намеренных изменениях общих файлов в фазах 5–7):

| # | Plan/Item | Prohibition (MUST NOT) | Проверка / Evidence |
|---|---|---|---|
| 1 | 03-01/P1 | хранить capturing/effectful closures, использовать `dyn`/boxing, `@derive(Copy)` на `Lazy`/адаптерах | `src/lazy_*.blood` (non-test): no `dyn`, no `@derive(Copy)`, no `@budget`; fields only `fn(...)` pointers or policy/state; affine list covers all 25 |
| 2 | 03-01/P2 | добавлять `concat`/`map`/`filter` aliases или `main()` | grep `pub fn Lazy.(concat\|map\|filter\|fold\|reduce\|all...)` → none; `grep 'fn main' src` → none; docs omit; `chain` canonical |
| 3 | 03-01/P3 | изменять `package.blood`/`package.lock` или добавлять зависимости | Phase 3 commits не трогали `package.blood`/`package.lock` (`git log`: только Phase 1 `c5e80ea`, затем намеренные изменения фаз 5–7 `da4a5e0`, `a9ee4f8`, `596d61f`); current `blood pkg lock --offline` → 9 verified dependencies; runtime dep still only `sql` |
| 4 | 03-02/P1 | policy forms under base name or alternate suffix `_p`/`_policy` | grep `pub fn Lazy.[a-z_]+_(p\|policy)` → none; five `_with` only; base methods take `fn` pointers |
| 5 | 03-02/P2 | drop `from {}` or change `p: Self` to mutable param | `src/lazy_traits.blood:15,28,41` exact `p: Self`/`m: Self` + `from {}`; no mutable state params |
| 6 | 03-02/P3 | store closures in policy adapters or require `P: Copy`; non-Copy Vec state must work | `src/lazy_policy.blood` fields only `inner`/`p` (+ flags), bound `P: linq.Pred` etc (no Copy); non-Copy `LazyKeepBelow`/`LazyAddAny` tests pass |
| 7 | 03-02/P4 | modify `blood-lint.json`/package/lock/docs/AGENTS in this plan | plan diff `18c4a7e..56450d5` only `src/lazy_budget_tests.blood`, `src/lazy_consumer_tests.blood`, `src/lazy_policy.blood`, `src/lazy_policy_tests.blood`, `src/lazy_traits.blood`; later doc edits are Phase 7 |
| 8 | 03-03/P1 | borrowed-slice iterator or promise zero-copy Chars through generic terminals; use owning staging with documented bounds | no borrowed-slice struct in `src/lazy_sources.blood`; only `VecIter`/`OptionIter`; docs `src/lazy_sources.blood:99-130` + contract `:587-595` document limitation (source doc comment still says 0.0.23 — info only) |
| 9 | 03-03/P2 | redeclare shared fixtures `Entry`/`FKey`/`sorted_u64`/`char_texts` or reuse titles | lazy tests reuse `sorted_u64`/`char_texts`/`Entry`/`FKey`; no redeclaration; all 29 lazy test titles unique (global test list 220 pass) |
| 10 | 03-03/P3 | `@derive(Copy)` on `VecIter`/`OptionIter`, `main()`, deps/manifest edits | `src/lazy_sources.blood` no derives; no main; Phase 3 did not edit manifest (later-phase changes intentional); affine includes both |
| 11 | 03-04/P1 | add `fold`/`reduce` aliases, predicate-less `all()`, `single*`, `contains`, `sequence_equal`, `to_lookup` | exact method-name scan → none of these; method list = 55 D-03/D-04/D-05/D-09 names |
| 12 | 03-04/P2 | add `T: std.Clone` to `collect_result`/`to_map`/`to_set` or index Vec in `element_at` | `src/lazy_result.blood:16` and `src/lazy_terms.blood:84,102` no `T: std.Clone`; `element_at*` (`:433-461`) uses `at == index`/`at += 1` only |
| 13 | 03-04/P3 | swallow failures or catch-all error arms; propagate failures via `?`, tests assert exact errors | `aggregate`/`each` use `?` (`:25,71`); `sum` `checked_add?`; `collect_result` `item?`; `to_map` `fail linq.Error.DuplicateKey`; tests exhaustive match exact `std.Overflow`/`std.NotFound`/`DuplicateKey`/`LazyBang` |
| 14 | 03-05/P1 | claim buffering zero-allocation or put `@budget(max_heap_allocs: 0)` on buffering adapters/test file; measure with `heap_allocs` | no `@budget` in `src/lazy_buffer.blood`/`lazy_buffer_tests.blood`; `lazy buffering allocates` uses `std.perf.heap_allocs()`; docs explicitly not zero-alloc (`docs/contract.md:448-456`) |
| 15 | 03-05/P2 | add lazy `then_by`/`order_by_descending` or `to_lookup`; multi-key via tuple/struct selectors | exact-name scan none; tuple key test `src/lazy_buffer_tests.blood:83-91`; docs omission `docs/operators.md:786` |
| 16 | 03-05/P3 | inline closures inside `impl std.Iter::next`; key adapters in free method bodies | `src/lazy_buffer.blood:168-170` closure only in private `sort_keyed_pairs`; all `impl std.Iter::next` bodies have no closures; key adapters in free `Lazy.*` methods (`:184-361`) |
| 17 | 03-05/P4 | `@derive(Copy)` on buffering adapters; modify `blood-lint.json`/package/lock | `src/lazy_buffer.blood` no derives; plan diff `f30fb0a..6d754b1` only `src/lazy_buffer.blood` + `src/lazy_buffer_tests.blood`; affine list already includes `ChunkIt`/`DistinctIt`/`ReverseIt` |
| 18 | 03-06/P1 | document pipelines as re-enumerable/cached; one-shot, `use_after_move`, `fuse` required | `docs/contract.md:406-423` explicitly one-shot/no caching/use_after_move/fuse; no contrary claim |
| 19 | 03-06/P2 | claim buffering zero-allocation or hide timing | `docs/contract.md:448-484`, `docs/operators.md:171-192` explicitly not zero-alloc; deferred vs eager timing documented; test measures both |
| 20 | 03-06/P3 | claim Chars/CharIndices generic pipelines work, or document lazy `single*`/`contains`/`sequence_equal`/`to_lookup`/`then_by`/`order_by_descending`/`fold`/`concat` aliases as existing | `docs/contract.md:587-595` limitation (0.0.24 wording); `docs/operators.md:278-296,769-800` omissions; no false existence claims |
| 21 | 03-06/P4 | change package/lock or add main; keep Dep line and sql.pg caveat in README | Phase 3 did not change package/lock (later phases did intentionally); `grep 'fn main' src` none; `README.md:61` `.Git` Dep line retains `caps: [.Clock]` (supersedes old exact-line literal), `:97-100` test-only unaudited crypto/TLS caveat intact |

### Test Quality Audit

| Test File | Linked Req | Active | Skipped | Circular | Assertion Level | Verdict |
|---|---|---|---|---|---|---|
| `src/lazy_tests.blood` | LAZY-01, LAZY-02, LAZY-03, LAZY-07 | 6 | 0 | none | Value + behavioral (order, cursor, revive/fuse, pull guards via `LazyPullGuard`) | PASS |
| `src/lazy_budget_tests.blood` | LAZY-02, LAZY-03, LAZY-04, LAZY-09, LAZY-10 | 4 | 0 | none | Behavioral (`@budget(max_heap_allocs: 0)` private wrappers) | PASS |
| `src/lazy_policy_tests.blood` | LAZY-04 | 2 | 0 | none | Value + behavioral (Copy/non-Copy policy state, Vec state, `_with`) | PASS |
| `src/lazy_consumer_tests.blood` | LAZY-04 | 1 | 0 | none | Value (qualified consumer namespace impls + typed Lazy) | PASS |
| `src/lazy_sources_tests.blood` | LAZY-08 | 2 | 0 | none | Value (order/ownership/UTF-8/offsets/Option sticky/`select_many` flatten) | PASS |
| `src/lazy_terminal_tests.blood` | LAZY-06, LAZY-07 | 7 | 0 | none | Value + error-path + behavioral (captures, pull guards, overflow, NotFound, ties/NaN, MAX) | PASS |
| `src/lazy_result_tests.blood` | LAZY-10 | 1 | 0 | none | Value + behavioral (Ok/Err/short-circuit/pull guard/empty/Ok-Err streams/`r.ok()`) | PASS |
| `src/lazy_buffer_tests.blood` | LAZY-05, LAZY-09 | 6 | 0 | none | Value + behavioral (chunk/reverse/distinct/order/group edges; heap timing measurement) | PASS |
| Phase 1/2 baseline + Phase 4–7 suites (`src/{skeleton,source,pipeline,terminal,edge,access,group_join,set_ops,num,generate,more_ops,fallible,slice,order,query,query_consumer,sql_*,parity,property,examples}_tests.blood`) | Phase 1–7 regression | 191 | 0 | none | Value + behavioral (all active in 220/220 passed) | PASS |

**Disabled tests on requirements:** 0 — no `@skip`/framework skip markers in lazy tests (grep matches only `.skip()` adapter calls).
**Circular patterns detected:** 0 — no file writes/generation in tests; expected values are literals/independent arrays.
**Insufficient assertions:** 0 — all requirement-linked tests use exact values, error variants, pull guards, or `@budget`; no existence/type-only checks.

### Anti-Patterns Found

| File | Line | Pattern | Severity | Impact |
|---|---|---|---|---|
| `docs/operators.md` | 137 | Заголовок таблицы источников: `Ownership / order (streaming, no intermediate buffer)` — «no intermediate buffer» неточно: owning converters (`from_slice`/`from_str`/`from_chars`/`from_char_indices` и др.) создают/владеют буфером; строки таблицы и `docs/contract.md:570-582` корректно описывают move/clone/owning | ℹ️ Info | Только формулировка заголовка; контракт и строки таблицы корректны; рекомендуется переименовать заголовок на `Ownership / order (owning staging)`. Не влияет на API/поведение/цель фазы |
| `src/lazy_sources.blood` | 31, 93, 102 | `///` docs ещё ссылаются на `0.0.23` (и `src/lazy_sources_tests.blood:64` — комментарий), тогда как актуальный контракт/README указывают 0.0.24; ограничение и конвертеры актуальны, поведение в 0.0.24 подтверждено тестами | ℹ️ Info | Устаревшая литеральная версия в комментариях (следствие миграции 0.0.24 фазы 5); на API/поведение/контракт не влияет; `docs/contract.md`/`docs/operators.md` уже используют 0.0.24 |

Прочие сканы: debt-маркеры `TBD`/`FIXME`/`XXX`/`TODO`/`HACK`/`PLACEHOLDER` — 0 в phase-touched файлах; стабы (`return null`/`return []`/`=> {}`/`console.log` только) — 0 (`.None => {}` — легитимные ветки state machine; `let out: Vec<T> = []` инициализируется и наполняется циклом); `dyn`/boxing/`main`/`@overflow(wrap)`/`Map.remove`/`dbg`/`ffi`/`Unsafe` — 0; запрещённые alias-имена — 0; `@derive(Copy)` на lazy-адаптерах — 0; `@budget` на буферизующих адаптерах — 0.

**Anti-patterns:** 0 blockers, 0 warnings, 2 info.

### Human Verification Required

N/A — infrastructure/foundation phase (pure in-memory library core): no UI, CLI output, external service or user-facing interaction; all acceptance criteria verified programmatically. No `behavior_unverified` truths, no `insufficient_spec` abstentions, no `<human-check>` blocks in plans (grep: none). Human UAT не требуется; для строгого MVP user-story формата см. MVP note выше (`/gsd-mvp-phase 03`).

### Gaps Summary

**No gaps found.** Phase goal achieved on current HEAD (Blood 0.0.24). Все 31/31 must-haves verified (5 ROADMAP SC + 26 plan truths), 19/19 уникальных артефактов существуют/substantive/wired (21/21 plan artifact entries pass `verify.artifacts`), 19/19 key links wired (`verify.key-links`), 10/10 requirements satisfied (0 orphaned), 10/10 CONTEXT decisions honored (`check.decision-coverage-verify`) + carried-forward Phase 1/2 decisions соблюдены, все 21 prohibition statements compliant, 29/29 Phase-3 lazy tests active; текущие гейты: `blood check` ok, `blood test` и `blood test --release` 220/220 passed failed=0, `blood lint` 0 findings, `blood pkg lock --offline` 9 verified dependencies, docs/README anchors pass, README Form L snippets compile/pass in isolated probe on current HEAD, double consumption rejected by compiler as documented (`use_after_move`, exit 2). Изменения общих файлов фазами 4–7 (0.0.24 migration/workspace/caps ceiling/docs/`///` enrichment/examples) намеренны и перекрывают устаревшие буквальные детали; регрессий Phase 3 нет. Два info-замечания (заголовок таблицы `docs/operators.md:137`, устаревшие `0.0.23`-комментарии в `src/lazy_sources.blood`) не блокируют. `status: passed`.

### Verification Metadata

**Verification approach:** Goal-backward (ROADMAP Phase 3 Success Criteria + `03-01..03-06-PLAN.md` `must_haves`) + derived MVP User Flow Coverage; post-release refresh on current HEAD
**Must-haves source:** `ROADMAP.md` Phase 3 Success Criteria (5) + PLAN frontmatter (26 truths, 21 artifact entries / 19 unique, 19 key links, 21 prohibitions)
**Automated checks:** `blood check` exit 0 `ok: check`; `blood test` `picked=220 passed=220 failed=0`; `blood test --release` `executed=220 passed=220 failed=0`; `blood lint` exit 0 `ok: 0 lint findings`; `blood pkg lock --offline` exit 0 `pkg: 9 verified dependencies`; `verify.artifacts` 21/21 (6/6 plans exit 0); `verify.key-links` 19/19 (6/6 exit 0); `check.decision-coverage-verify` 10/10 honored; docs/README anchors pass; no `fn main` in `src/`; isolated README probe passed (1/1), negative double-use probe rejected with `use_after_move` (exit 2); forbidden-name/debt/skip/derive/budget scans 0 matches
**Human checks required:** 0
**Fingerprint:** `v4:sha256:f73931843e68fe7d8084e40297a7cef66271f8313008e8cb4e99af00009e19a7` over 31 covered files (12 PLAN/SUMMARY + 19 repo implementation/docs), recomputed on current HEAD (`c260d49`)

---

_Verified: 2026-12-27T03:36:53Z_
_Verifier: the agent (gsd-verifier)_
