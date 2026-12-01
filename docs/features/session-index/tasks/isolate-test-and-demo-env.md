---
id: T2
title: "Ізолювати AGENT_OPS_HOME і поточний час у тестах та demo, додати будівник тимчасової домашньої теки"
layer: "tests"
deps: []
blocks: ["T3","T4","T6"]
acs: ["AC-23"]
files_hint: ["test/helpers.js","test/temp-home.js","scripts/demo.mjs","test/env.test.js"]
owner: "maintainer"
estimate: "S"
context_budget: "S"
status: "done"
step: "COMMIT"
---

# T2 — Ізолювати AGENT_OPS_HOME і поточний час у тестах та demo, додати будівник тимчасової домашньої теки

## Place in the sequence

- **Blocked by:** — · **Blocks:** T3 — Сканувати проєкти й сесії лише з метаданих із межею посилань; T4 — Звести один журнал до дозволених полів у lib/claude/journal.js; T6 — Додати атомарне сховище власних назв lib/store.js · **Wave:** 1, залежностей немає.
- **Lane:** власна смуга.

## Why (user story)

> **As a** розробник
> **I want** щоб дашборд не показував тексту розмов, не читав нічого поза домашньою текою агента і нічого в неї не писав
> **So that** спокійно відкривати його на справжніх даних зі своїм кодом і ключами
>
> — `spec.md §4, US-08, verbatim` · full text: [spec.md](../spec.md)

Задача гарантує, що тести й demo не торкаються особистих тек, і дає наступним задачам синтетичні дані.

## Inlined context

> **Тести й demo:** `test/helpers.js` дає тимчасову `AGENT_OPS_HOME` кожному тестовому процесу, `scripts/demo.mjs` окрему тимчасову теку, яка переживає перезапуск demo
>
> — `sad.md §8, «Тести й demo», abridged` · full text: [sad.md](../sad.md)

> **Час:** дні за місцевим часом машини, перебір календарними датами, а не кроком у 24 години. `lib/dashboard.js` отримує поточний час аргументом, сервер бере його з `app.locals.now`. Тести фіксують дату, а `scripts/demo.mjs` ставить 2026-08-23 (останній день фікстур)
>
> — `sad.md §8, «Час», abridged` · full text: [sad.md](../sad.md)

> | Переносимість тестів: файлові symlink на Windows можуть вимагати прав, а тести днів залежать від часової зони | Medium | для тек використовувати junction; випадок із файловим посиланням пропускати лише з явною причиною; часову зону тест задає сам; перевірка в матриці CI | agent |
>
> — `sad.md §11, «Переносимість тестів», verbatim` · full text: [sad.md](../sad.md)

> | Фікстури датовані серпнем 2026 і не входять у жоден період відносно сьогодні | Low | підмінний поточний час (§8) | agent |
>
> — `sad.md §11, «Фікстури датовані», verbatim` · full text: [sad.md](../sad.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full
([spec.md](../spec.md) · [sad.md](../sad.md) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes.

## API contract

Internal — no API surface.

## Acceptance criteria

### AC-23 — cross-context

> **Given** журнали сесій містять текст повідомлень, результати інструментів і міркування агента
>
> **When** розробник користується дашбордом: відкриває головну, перемикає період і фільтр, шукає, перейменовує сесію
>
> **Then** жоден фрагмент тексту розмови не зʼявляється на сторінці, у підказках чи в результатах пошуку, а в домашній теці агента не створено й не змінено жодного файла
>
> — `spec.md §5, AC-23, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] `test/helpers.js` при імпорті задає `AGENT_OPS_HOME` на нову тимчасову теку (`mkdtempSync`) для кожного тестового процесу
- [ ] `scripts/demo.mjs`: окрема тимчасова тека з незмінним іменем, що переживає перезапуск demo; успадкована `AGENT_OPS_HOME` перекривається
- [ ] `scripts/demo.mjs`: задати `app.locals.now` як функцію, що повертає `Date` для 2026-08-23
- [ ] `test/temp-home.js`: хелпер створює тимчасову домашню теку агента з проєктами, файлами `.jsonl`, заданими mtime і вмістом та прибирає її після тесту
- [ ] `test/env.test.js`: перевірки для `demoEnvironment()` і хелпера

## Edge cases

| Case | Behaviour |
|---|---|
| У середовищі вже є особиста `AGENT_OPS_HOME` | Тести й demo її перекривають |
| Посилання на теку на Windows | Хелпер створює junction |

## Definition of Done

- [x] test/env.test.js доводить, що тести й demo задають власні AGENT_OPS_HOME поза CLAUDE_HOME, а хелпер тимчасової теки працює.
- [x] every Hard Rule inlined above still holds
- [x] `npm run verify` зелений (лінтера й vet у репо немає)

> Позначки 2026-12-01 (виправлення F7): стан коду після виправлень, `npm run verify` 180/180 локально (Windows, Node 24.15.0), таблиця DoD незалежного ревʼю та додані тести. Це не доказ gate на коміті самої задачі. Пункти Checklist по одному не перевірялись, тому лишені без позначок.
