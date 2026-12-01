---
slug: session-index
date: 2026-12-01
triage: gap
acs: [AC-01, AC-02, AC-03, AC-05, AC-07, AC-08, AC-12, AC-25, AC-27]
commit: 4232e49
recurrence_of: none
---

# Fix: рядки Test plan відсутні або не ловлять поломку (F4)

## Symptom

На `849dc2e` ворота лишались зеленими (166/166), коли ревʼю вносило дефекти M1–M4, M6, M7, M9 і M10.

Це прогалина в тестах, а не в AC: критерії є, поведінка працювала. `gap` тут означає лише це, нового AC не потрібно. Продакшн-код заради F4 не змінювався.

## Root cause

Кілька рядків Test plan не мали власника серед `acs` задач (`docs/practice/04-workflow.md` §3). Частина наявних тестів була заслабкою: health рахував лише читання, а тест `chart-tip.js` шукав слова в тексті скрипта.

## The pinning test

На справному коді нові тести зелені одразу, тому звичайного RED немає. Замість нього кожен дефект вносився по одному в копію репозиторію в scratchpad, а робоче дерево не змінювалось. Мутанти відтворені за описами з ревʼю, оригінальних патчів рецензента не було. Спіймано всі 13, вижив 0.

| Дефект | Тест (файл, рядок на момент перевірки) | Рядок падіння |
|---|---|---|
| M1: типові 30 не позначені | `view-overview:44` «30 days is marked as current by default and after an unsupported period» | `{} + actual - expected + []` |
| M2: немає примітки про невідомий проєкт | `view-overview:50` «unknown project filter shows an explanation» | `The input did not match /class="note"[^>]*>No such project was found…/` |
| M3: підказка не показується | `chart-tip:54`, `:65` (pointerover, focusin, Escape) | `true !== false` |
| M4: немає focus-listener | `chart-tip:54` (focusin), `:65` (Escape) | `true !== false` |
| M6: health сканує сесії | `dashboard-route:164` «health does not scan or read sessions» | `Expected values to be strictly deep-equal` (список звернень не порожній) |
| M7: `GET /` губить лічильник | `dashboard-route:226` «dashboard stays usable with an unreadable project next to a readable one» | `The input did not match /class="note">Projects that could not be read: 1\./` |
| M9: графіки не поруч | `view-charts:136` «the two charts stand side by side…» | `The input did not match /^\.charts \{ display: grid; grid-template-columns: 1fr 1fr;/m` |
| M10: усі кольори легенди інші, ніж у таблиці | `view-charts:121` «project table and chart use the same project identity», а також старий тест легенди (`:101`) | `Expected values to be strictly deep-equal` |
| M10b: колір легенди за позицією в таблиці | `view-charts:121` лише новий тест | `Expected values to be strictly deep-equal` |
| AC-07: перелік ігнорує фільтр | `dashboard-route:189` «filtering by a project narrows the whole page…» | `3 !== 1` |
| AC-07: числа ігнорують фільтр | `dashboard-route:188`, той самий тест | `Expected values to be strictly deep-equal` |
| AC-12: немає примітки про ліміт | `view-list:107` «invalid row limit shows an explanation» | `The input did not match /class="note"[^>]*>The number of rows must be…/` |
| AC-25: непрочитана сесія зникає з переліку | `view-list:118` «partial read failure is reported without hiding the rest» | `Expected values to be strictly deep-equal` |

Два останні тести закривають рядки, призначені T13. У ревʼю вони названі в таблиці DoD, а не серед пунктів F4.

## Межі

- `test/chart-tip.test.js` виконує скрипт у `node:vm` з мінімальною заміною DOM, без нової залежності. Він доводить реакцію на події, але не поведінку справжнього браузера. Ручна перевірка `e2e-through-UI` для AC-03 лишається обовʼязковою.
- Тест M9 читає CSS і порядок HTML, ширини він не міряє.

## Spec patch

Немає.

## Follow-ups

- M5 (тема не зберігається) у ревʼю теж вижив, але серед пунктів F4 його немає. Тесту не додано; AC-21 лишається ручною перевіркою.
