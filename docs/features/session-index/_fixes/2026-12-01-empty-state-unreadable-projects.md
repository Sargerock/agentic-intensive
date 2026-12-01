---
slug: session-index
date: 2026-12-01
triage: spec-bug
acs: [AC-24, AC-25]
commit: 4194567
recurrence_of: none
---

# Fix: порожній стан із лічильником непрочитаних проєктів був недосяжний (F2)

## Symptom

Відкриваємо головну, коли єдиний проєкт нечитабельний. За SAD §6 (потік 1) і edge case T11 очікуємо порожній стан із кількістю непрочитаних проєктів. Натомість зʼявляється дашборд із нулями, панелями й текстом «No sessions in this project.», хоча фільтра немає.

## Root cause

`lib/claude/scan.js` давав `empty` лише коли `unreadable === 0`. Тому гілка `renderState('empty', { unreadableProjects })` ніколи не виконувалась. `test/view-overview.test.js` перевіряв вигляд, якого сервер не віддавав, а `test/scan.test.js` закріплював протилежне до SAD.

На рівні AC формулювання неоднозначне: AC-24 дозволяє порожній стан «лише тоді, коли немає жодного файла сесії», а при нечитабельному проєкті цього не відомо. Тому тріаж: `spec-bug`, з відхиленням коду від погодженого SAD.

**Рішення власника (2026-12-01):** варіант A, «як у SAD §6».

## The pinning test

- e2e, `test/dashboard-route.test.js`: «when nothing but an unreadable project is there, the empty state says how many could not be read (AC-24, AC-25)». RED:
  `AssertionError [ERR_ASSERTION]: The expression evaluated to a falsy value: assert.ok(html.includes(`There are no sessions yet in ${tmp.projectsDir}.`))` (`dashboard-route.test.js:127` на момент RED).
- integration, `test/scan.test.js`. RED: `'ok' !== 'empty'` (`scan.test.js:132`).

**Змінене твердження.** Тест «when the only project is unreadable the state is not "empty", so the note can be shown» замінено на «with no session file to show, the state is "empty" and keeps the unreadable count (sad.md §6)». Очікуваний стан змінено з `ok` на `empty` за рішенням A; перевірка `unreadableProjects === 1` лишилась. Примітку, заради якої стояло старе твердження, тепер перевіряє HTTP-тест.

## Spec patch

Spec не змінювався. Пропозиція для AC-24, **чекає погодження**:

- До: «цей стан показується лише тоді, коли немає жодного файла сесії (теки проєктів без файлів сесій теж порожні)»
- Після: «цей стан показується лише тоді, коли дашборд не бачить жодного файла сесії (теки проєктів без файлів сесій теж порожні); якщо серед проєктів є непрочитані, разом із порожнім станом примітка каже, скільки їх»

SAD і T11 уже описували цю поведінку, їхній текст заради F2 не змінювався.

## Follow-ups

- Речення «There are no sessions yet» поруч із приміткою про непрочитані проєкти стверджує більше, ніж дашборд знає. Інший текст вимагав би зміни AC-24, тому його лишено.
