---
id: T7
title: "Перевіряти Host і Origin, ставити X-Frame-Options і безпечний обробник помилок"
layer: "ports"
deps: []
blocks: ["T14"]
acs: ["AC-19","AC-27"]
files_hint: ["server.js","test/request-guard.test.js"]
owner: "maintainer"
estimate: "M"
context_budget: "M"
status: "done"
step: "COMMIT"
---

# T7 — Перевіряти Host і Origin, ставити X-Frame-Options і безпечний обробник помилок

## Place in the sequence

- **Blocked by:** — · **Blocks:** T14 — Підключити GET / до сканування, мемо, сховища, агрегації та вигляду · **Wave:** 1, залежностей немає.
- **Lane:** `server.js` спільний з T14, T15: серіалізовано.

## Why (user story)

> **As a** розробник
> **I want** щоб дашборд не показував тексту розмов, не читав нічого поза домашньою текою агента і нічого в неї не писав
> **So that** спокійно відкривати його на справжніх даних зі своїм кодом і ключами
>
> — `spec.md §4, US-08, verbatim` · full text: [spec.md](../spec.md)

Задача закриває сторонньому сайту читання і запис ще до появи маршруту запису.

## Inlined context

> - Перевірка стоїть у `server.js` перед статикою й усіма маршрутами.
>
> - `Host` має бути `127.0.0.1:<port>` або `localhost:<port>`, де порт це той, на якому прийнято зʼєднання (для порту 80 допускається значення без порту). Регістр не враховується.
>
> - Для кожного запиту, крім `GET` і `HEAD`, заголовок `Origin` обовʼязковий і має дорівнювати `http://` плюс значення `Host` того самого запиту. Відсутній `Origin` або `null` означає відмову.
>
> - Відмова повертає коротку відповідь без жодних даних про сесії й нічого не записує.
>
> - Усі відповіді дістають заголовок `X-Frame-Options: DENY`, щоб чужа сторінка не вбудувала дашборд у frame і не підсунула клік по справжній формі. CSP у `<meta>` не змінюється: директива `frame-ancestors` там не діє.
>
> — `adr/0002 §Decision outcome, verbatim` · full text: [adr/0002](../adr/0002-accept-requests-only-from-own-host-and-origin.md)

> **Помилки:** помилки читання джерела показуються приміткою або станом сторінки. Відсутню теку проєктів визначає `statSync(p, { throwIfNoEntry: false })`, який повертає `undefined`; будь-який виняток (`catch` без привʼязки) означає «неможливо прочитати». Власний обробник помилок Express не віддає стек-трейсів, системних повідомлень і шляхів
>
> — `sad.md §8, «Помилки», abridged` · full text: [sad.md](../sad.md)

> **Hard rule:**
>
> - **AuthZ/AuthN impact:** облікових записів і ролей немає, дашборд слухає лише локальну адресу. Нова можливість запису (власна назва) приймається тільки від сторінки самого дашборду; запис іде лише у сховище дашборду, ніколи в домашню теку агента. Читання обмежене текою проєктів домашньої теки агента, посилання назовні не відстежуються.
>
> — `spec.md §6.1, AuthZ/AuthN impact, verbatim` · full text: [spec.md](../spec.md)

**Fallback:** insufficient or contradicted by the code → read the named file in full
([spec.md](../spec.md) · [sad.md](../sad.md) · [adr/](../adr/)) and follow it. Do not guess.

## Data delta

No DB changes.

## API contract

Internal — no API surface.

## Acceptance criteria

### AC-19 — authorization

> **Given** у тому самому браузері відкрито сторонній сайт, який намагається змінити назву сесії в дашборді від імені розробника
>
> **When** такий запит доходить до дашборду
>
> **Then** назва не змінюється, бо змінювати назви можна лише зі сторінки самого дашборду; сторінка стороннього сайту не отримує жодних даних про сесії
>
> — `spec.md §5, AC-19, verbatim` · full text: [spec.md](../spec.md)

### AC-27 — cross-context

> **Given** до цієї зміни перевірка здоровʼя повертала стан і перелік джерел, а оболонка сторінки мала строгу політику безпеки вмісту
>
> **When** розробник відкриває перевірку здоровʼя і будь-яку сторінку дашборду після зміни
>
> **Then** перевірка здоровʼя відповідає так само, як раніше, а оболонка має ту саму політику безпеки вмісту без послаблень і не завантажує жодного ресурсу з інших адрес
>
> — `spec.md §5, AC-27, verbatim` · full text: [spec.md](../spec.md)

## Checklist

- [ ] Middleware перевірки `Host`/`Origin` і заголовка `X-Frame-Options: DENY` перед `express.static` і маршрутами — `server.js`
- [ ] Власний обробник помилок Express без стеків, системних повідомлень і шляхів — `server.js`
- [ ] `test/request-guard.test.js` через `node:http`, бо `fetch` не дає задати `Host`; тут `POST` перевіряє саму відмову, маршрут назви зʼявиться в T15
- [ ] CSP у `views/layout.js` не змінювати

## Edge cases

| Case | Behaviour |
|---|---|
| Чужий `Host` на `/api/health` | Відмова без шляху домашньої теки |
| `POST` без `Origin` або з `null` | Відмова |
| `Host` іншим регістром | Приймається |
| Порт 80, `Host` без порту | Приймається |
| Виняток у маршруті | Коротка відповідь без стек-трейсу |

## Definition of Done

- [ ] test/request-guard.test.js проходить для чужого Host, чужого, відсутнього, null і правильного Origin та заголовка X-Frame-Options; skeleton-тести зелені без змін.
- [ ] every Hard Rule inlined above still holds
- [ ] `npm run verify` зелений (лінтера й vet у репо немає)
