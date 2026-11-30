---
id: T1
title: "Оновити AGENTS.md §Межі під читання полів журналу й сховище назв"
layer: "docs"
deps: []
blocks: ["T4","T6"]
acs: ["AC-23"]
files_hint: ["AGENTS.md"]
owner: "maintainer"
estimate: "S"
context_budget: "S"
status: "done"
step: "COMMIT"
---

# T1 — Оновити AGENTS.md §Межі під читання полів журналу й сховище назв

## Place in the sequence

- **Blocked by:** — · **Blocks:** T4 — Звести один журнал до дозволених полів у lib/claude/journal.js; T6 — Додати атомарне сховище власних назв lib/store.js · **Wave:** 1, залежностей немає.
- **Lane:** власна смуга.

## Why (user story)

> **As a** розробник
> **I want** щоб дашборд не показував тексту розмов, не читав нічого поза домашньою текою агента і нічого в неї не писав
> **So that** спокійно відкривати його на справжніх даних зі своїм кодом і ключами
>
> — `spec.md §4, US-08, verbatim` · full text: [spec.md](../spec.md)

Задача фіксує в правилах репозиторію межу, всередині якої наступні задачі мають право читати вміст журналів і писати власні назви.

## Inlined context

> **Погоджене оновлення `AGENTS.md` §Межі** (maintainer, 2026-11-29). Вноситься окремою задачею разом із кодом. Перший пункт замінює пункт про переліки з метаданих, другий додається:
>
> - «Перелік і порядок сесій будуємо з метаданих файлів: імʼя, розмір, час зміни. З вмісту JSONL читаємо лише поля, яких прямо вимагає специфікація фічі, у межах ADR-0001. Зараз їх сім: `type`, `timestamp`, `cwd`, `aiTitle`, `message.id`, `message.model`, `message.usage`. Читає їх лише `lib/claude/journal.js`; помилки розбору не логуємо й не прокидаємо далі.»
>
> - «Єдиний запис застосунку це власні назви сесій у `AGENT_OPS_HOME` (типово `~/.agent-ops`) через `lib/store.js`. Ця тека не може лежати в `CLAUDE_HOME`, а запит на запис приймається лише зі сторінки самого дашборду. Тести й demo задають `AGENT_OPS_HOME` самі; особисту `~/.agent-ops` у них не використовуємо.»
>
> — `sad.md §8, «Погоджене оновлення AGENTS.md §Межі», verbatim` · full text: [sad.md](../sad.md)

> **Hard rule:**
>
> - **Data classification:** confidential. Домашня тека агента містить повні транскрипти з кодом, ключами й особистими даними; дашборд показує лише похідні метадані, але читає файли з такими даними.
>
> — `spec.md §6.1, Data classification, verbatim` · full text: [spec.md](../spec.md)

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

- [ ] Замінити пункт «Переліки й індекси будуємо з метаданих файлів…» першим погодженим пунктом — `AGENTS.md`
- [ ] Додати другий погоджений пункт про єдиний запис — `AGENTS.md`
- [ ] Узгодити сусідні пункти §Межі, щоб вони не суперечили новим (пункт про `CLAUDE_HOME` лишається чинним) — `AGENTS.md`

## Edge cases

| Case | Behaviour |
|---|---|
| Текст пункту хочеться переформулювати | Не переформульовувати: maintainer погодив саме цей текст |
| Потрібне поле поза сімома | Не додавати; зупинитися й погодити з людиною |

## Definition of Done

- [ ] Обидва погоджені пункти стоять в AGENTS.md §Межі дослівно, а npm run verify зелений.
- [ ] every Hard Rule inlined above still holds
- [ ] `npm run verify` зелений (лінтера й vet у репо немає)
