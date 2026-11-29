---
id: T18
title: "Оновити design-system і views/AGENTS.md та виконати ручні перевірки вигляду"
layer: "docs"
deps: ["T15"]
blocks: []
acs: ["AC-03"]
files_hint: ["docs/design-system.md","views/AGENTS.md","public/style.css"]
owner: "maintainer"
estimate: "S"
context_budget: "M"
status: "todo"
step: ""
---

# T18 — Оновити design-system і views/AGENTS.md та виконати ручні перевірки вигляду

## Place in the sequence

- **Blocked by:** T15 — Додати сторінку й POST-маршрут власної назви · **Blocks:** — · **Wave:** 9, після завершення залежностей.
- **Lane:** `public/style.css` спільний з T11, T12, T13, T15: серіалізовано.

## Why (user story)

> **As a** розробник
> **I want** бачити два графіки за днями, сесії за проєктами і токени за типами, з підказкою для кожного дня
> **So that** помітити, у які дні й на який проєкт пішла робота і токени
>
> — `spec.md §4, US-02, verbatim` · full text: [spec.md](../spec.md)

Задача перевіряє графіки й вигляд вручну та прибирає розбіжність документів із кодом.

## Inlined context

> - Після реалізації `docs/architecture-map.md` застаріє, а `docs/design-system.md` треба доповнити винятком для `POST`-форми.
>
> — `sad.md §11, Accepted debt, verbatim` · full text: [sad.md](../sad.md)

> **Hard rule:**
>
> | Контраст тексту | ≥ 4.5:1 для основного й приглушеного тексту в обох темах | ручна перевірка пар токенів `public/style.css` інструментом контрасту перед ship |
>
> — `spec.md §6, «Контраст тексту», verbatim` · full text: [spec.md](../spec.md)

> **Hard rule:**
>
> | Вузький екран | сторінка читається на ширині 360 px без горизонтальної прокрутки всієї сторінки; підписи осей графіків → §8 (D8) | ручна перевірка в браузері на 360 px |
>
> — `spec.md §6, «Вузький екран», verbatim` · full text: [spec.md](../spec.md)

> **Hard rule:**
>
> | Доступність графіків | кожен стовпчик має текстовий підпис без скрипта; підказка відкривається і наведенням, і фокусом клавіатури | тест HTML на наявність підпису; ручна перевірка клавіатурою |
>
> — `spec.md §6, «Доступність графіків», verbatim` · full text: [spec.md](../spec.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full
([spec.md](../spec.md) · [sad.md](../sad.md) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes.

## API contract

Internal — no API surface.

## Acceptance criteria

### AC-03 — happy path

> **Given** за обраний період є дні з активністю і дні без неї
>
> **When** розробник дивиться на графіки
>
> **Then** поруч стоять два графіки з одним стовпчиком на кожен день періоду: сесії, складені за проєктами, і токени, складені за типами (вхідні, вихідні, кеш); дні без активності мають порожній стовпчик, а наведення чи фокус клавіатури на стовпчик показує дату, підсумок і з чого він складається; стовпчик токенів має всі три типи, тому його підказка показує кеш окремо, підсумок «токени» без кешу і пояснює, що висота стовпчика через кеш більша за цей підсумок
>
> — `spec.md §5, AC-03, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] Виняток для `POST`-форми й нові примітиви (якщо зʼявилися) — `docs/design-system.md`
- [ ] Карту шару оновити під `session-index.js` і `rename.js` — `views/AGENTS.md`
- [ ] На `npm run demo`: контраст пар токенів в обох темах, ширина 360 px, підказки з клавіатури; виправлення стилів у `public/style.css`
- [ ] `docs/architecture-map.md` не переписувати руками: у звіті порадити `/sdd:survey`

## Edge cases

| Case | Behaviour |
|---|---|
| Інструмента перевірки немає | Записати «не виконано», не вигадувати числа |
| Контраст нижчий за 4.5:1 | Виправити токен і перевірити обидві теми |

## Definition of Done

- [ ] Документи відповідають коду, а результати трьох ручних перевірок записані такими, якими вони були.
- [ ] every Hard Rule inlined above still holds
- [ ] `npm run verify` зелений (лінтера й vet у репо немає)
