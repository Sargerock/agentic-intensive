# Epic — session-index

> **Spec:** [spec.md](../spec.md) · **Design:** [sad.md](../sad.md) · **ADRs:** [adr/](../adr/) · Data model і OpenAPI відсутні: схеми БД і машинного API крок не додає.

## Goal

Головна сторінка стає дашбордом: числа, графіки, проєкти й моделі за обраний період, а також перелік сесій із пошуком і власними назвами (spec §2). Межа приватності перевіряється механічно: тексту розмови на сторінках немає, у домашню теку агента нічого не пишеться.

## Scope

- **In:** `lib/claude/{scan,journal}.js`, `lib/store.js`, `lib/dashboard.js`, `server.js`, `views/`, `public/`, тести, `scripts/`, `AGENTS.md` §Межі.
- **Out:** текст розмов, сторінки сесії й проєкту, вартість, перейменування проєкту, теги й експорт, друге джерело, кеш на диску, нові залежності (spec §3).

## Task map

```mermaid
flowchart LR
    T1["T1 update-agents-boundaries"]
    T2["T2 isolate-test-and-demo-env"]
    T3["T3 scan-session-metadata"]
    T4["T4 summarize-journal-file"]
    T5["T5 memoize-journal-summaries"]
    T6["T6 add-label-store"]
    T7["T7 guard-host-and-origin"]
    T8["T8 aggregate-period-and-filter"]
    T9["T9 derive-projects-and-models"]
    T10["T10 build-session-list-model"]
    T11["T11 render-overview-and-states"]
    T12["T12 render-daily-charts"]
    T13["T13 render-session-list"]
    T14["T14 wire-dashboard-route"]
    T15["T15 add-rename-flow"]
    T16["T16 verify-boundaries-end-to-end"]
    T17["T17 add-first-open-measurement"]
    T18["T18 sync-docs-and-manual-checks"]
    T2 --> T3
    T1 --> T4
    T2 --> T4
    T3 --> T5
    T4 --> T5
    T1 --> T6
    T2 --> T6
    T3 --> T8
    T4 --> T8
    T8 --> T9
    T9 --> T10
    T9 --> T11
    T11 --> T12
    T10 --> T13
    T11 --> T13
    T5 --> T14
    T6 --> T14
    T7 --> T14
    T10 --> T14
    T12 --> T14
    T13 --> T14
    T14 --> T15
    T15 --> T16
    T14 --> T17
    T15 --> T18
```

## Tasks

See [tracker.md](./tracker.md) for status. Machine contract: [tasks.json](../tasks.json).

| # | Task | Layer | Blocked by | DoD (short) |
|---|---|---|---|---|
| T1 | [Оновити AGENTS.md §Межі під читання полів журналу й сховище назв](./update-agents-boundaries.md) | docs | — | Обидва погоджені пункти стоять в AGENTS.md §Межі дослівно, а npm run verify зелений. |
| T2 | [Ізолювати AGENT_OPS_HOME і поточний час у тестах та demo, додати будівник тимчасової домашньої теки](./isolate-test-and-demo-env.md) | tests | — | test/env.test.js доводить, що тести й demo задають власні AGENT_OPS_HOME поза CLAUDE_HOME, а хелпер тимчасової теки працює. |
| T3 | [Сканувати проєкти й сесії лише з метаданих із межею посилань](./scan-session-metadata.md) | infra | T2 | test/scan.test.js проходить для чотирьох станів, вкладених файлів, посилань усередину й назовні та нечитабельного проєкту; scan.js не читає вмісту файлів. |
| T4 | [Звести один журнал до дозволених полів у lib/claude/journal.js](./summarize-journal-file.md) | infra | T1, T2 | test/journal.test.js проходить, а результат summarizeJournal для маркерних даних не містить маркерів із жодного поля, крім cwd і aiTitle. |
| T5 | [Читати журнали через мемо в памʼяті з виселенням і лічильником читань](./memoize-journal-summaries.md) | infra | T3, T4 | test/journal-memo.test.js доводить 0 повторних читань незмінених файлів, перечитування змінених, виселення і повторну спробу після невдачі. |
| T6 | [Додати атомарне сховище власних назв lib/store.js](./add-label-store.md) | infra | T1, T2 | test/store.test.js проходить для відсутнього, пошкодженого й нечитабельного файла, межі 120 code points, збою до rename і теки всередині CLAUDE_HOME. |
| T7 | [Перевіряти Host і Origin, ставити X-Frame-Options і безпечний обробник помилок](./guard-host-and-origin.md) | ports | — | test/request-guard.test.js проходить для чужого Host, чужого, відсутнього, null і правильного Origin та заголовка X-Frame-Options; skeleton-тести зелені без змін. |
| T8 | [Агрегувати період, фільтр проєкту, числа зверху й денні ряди в lib/dashboard.js](./aggregate-period-and-filter.md) | app | T3, T4 | test/dashboard-period.test.js проходить для AC-01, AC-02, AC-04, AC-07, AC-08, а lib/dashboard.js не імпортує node:fs. |
| T9 | [Рахувати назви, ранги й кольори проєктів, спарклайни та частки моделей](./derive-projects-and-models.md) | app | T8 | test/dashboard-projects.test.js проходить для AC-05, AC-06 і AC-09, включно з нічиєю в рангу та нульовими токенами. |
| T10 | [Побудувати перелік сесій: назви, стабільний порядок, ліміт і пошук](./build-session-list-model.md) | app | T9 | test/dashboard-list.test.js проходить для AC-10, AC-11, AC-12, AC-13 і AC-15. |
| T11 | [Відрендерити числа, перемикачі, моделі, таблицю проєктів і стани сторінки](./render-overview-and-states.md) | ui | T9 | test/view-overview.test.js проходить для чисел, перемикача, фільтра, позначки похідного шляху, моделей, станів і екранування. |
| T12 | [Відрендерити два денні графіки з легендою та підказками chart-tip.js](./render-daily-charts.md) | ui | T11 | test/view-charts.test.js перевіряє кількість стовпчиків для 7, 30 і 90 днів, текстовий підпис кожного, вміст data-tip і обидва пояснення. |
| T13 | [Відрендерити перелік сесій із пошуком і лімітом](./render-session-list.md) | ui | T10, T11 | test/view-list.test.js перевіряє колонки, три види назв, форму пошуку, стан без збігів, посилання All N та екранування. |
| T14 | [Підключити GET / до сканування, мемо, сховища, агрегації та вигляду](./wire-dashboard-route.md) | wiring | T5, T6, T7, T10, T12, T13 | test/dashboard-route.test.js проходить на фікстурах і тимчасових теках, доводить 0 повторних читань, а npm run verify зелений. |
| T15 | [Додати сторінку й POST-маршрут власної назви](./add-rename-flow.md) | ports | T14 | test/rename-route.test.js проходить для AC-16–AC-20, включно з пошуком за новою назвою та читанням назви зі сховища новим процесом. |
| T16 | [Перевірити наскрізно приватність, незмінність домашньої теки, оболонку й тему](./verify-boundaries-end-to-end.md) | tests | T15 | test/boundaries.test.js зелений: 0 маркерів на сторінках і у виводі, домашня тека незмінна, CSP і health ті самі; результат ручної перевірки AC-21 записано. |
| T17 | [Додати скрипт заміру першого відкриття головної (D6)](./add-first-open-measurement.md) | tests | T14 | test/measure.test.js доводить, що на фікстурах вивід містить лише кількість сесій і час. |
| T18 | [Оновити design-system і views/AGENTS.md та виконати ручні перевірки вигляду](./sync-docs-and-manual-checks.md) | docs | T15 | Документи відповідають коду, а результати трьох ручних перевірок записані такими, якими вони були. |

## Interfaces fixed by this breakdown

SAD задає модулі й маршрути, але не сигнатури. Імена експортів і форми даних у Checklist задач T2–T11, а також статуси `303`, `400`, `404`, `500` у T15 це рішення цієї розбивки, щоб паралельні задачі зійшлися. Якщо під час реалізації форму треба змінити, зміна вноситься в усі задачі, що її споживають.

## Risks / Hard rules

- Вміст JSONL читає лише `lib/claude/journal.js`; пише на диск лише `lib/store.js`; `lib/dashboard.js` диска не торкається; `views/` не імпортують `lib/` (sad.md §5).
- 0 фрагментів тексту розмови в HTML, 0 змін у `CLAUDE_HOME` (spec §6).
- CSP і привʼязка до `127.0.0.1` не послаблюються; нових залежностей немає.
- `test/skeleton.test.js` і `.github/workflows/verify.yml` не змінювати: їх перевіряє `scripts/cert-check.mjs`.
- Стадії `ux-flows` і `screens` не запускалися: `screens.md` немає, тому UI-задачі T11–T13 спираються на AC і `docs/design-system.md` без `SCR-NN`.
- Відкрите: D9 (пункти UX-аудиту, default: жодного), D8 (підписи осі, default: лише по датах), D6 (замір, T17; вирішити до `sdd:ship`).
- `CONTEXT.md` визначає «хід» вужче, ніж sad.md §8. SAD призначив оновлення через `/sdd:glossary` до цієї стадії, і його ще не зроблено. T4 і наступні задачі йдуть за sad.md §8.
