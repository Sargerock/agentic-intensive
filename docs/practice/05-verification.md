---
status: Draft
feature: session-index
FEATURE_BASE_COMMIT: "02a2610ba667b656935237da9a747aff47e95efb"
CANDIDATE_COMMIT: "7493c44cea804ccf0029282372b26fc6d77e3529"
updated_at: "2026-12-02"
---

# Записка перевірки: session-index

> **Стан доказів (2026-12-02):** gate виконано на поточному кандидаті `7493c44`. Ревʼю й перегляд у браузері виконані лише на попередньому кандидаті `849dc2e`; після виправлень вони не повторювались.

## 1. Версія та джерела

- **Гілка:** `feature/session-index`.
- **Початкова межа:** `FEATURE_BASE_COMMIT` = `02a2610ba667b656935237da9a747aff47e95efb`; те саме значення є в `docs/practice/04-workflow.md`.
- **Кандидат:** `7493c44cea804ccf0029282372b26fc6d77e3529`. Попередній, на якому було ревʼю: `849dc2ec5b5e2e19dd0e41474a2f889d665b60e0`. Код і тести між ними змінювали `49a83bc`, `4194567`, `4232e49`.
- **Стан Git під час фіксації:** 2026-12-02 під час gate відстежені файли збігались із кандидатом; невідстежуваний лише `docs/practice/06-delta.md`. Після цього змінювались тільки ці два документи, не закомічені.
- **Вимоги й Test plan:** `docs/features/session-index/spec.md` (`status: Draft`).
- **Технічне рішення, HTTP і стани:** `docs/features/session-index/sad.md` (`status: Draft`); `docs/features/session-index/adr/0001-project-journals-into-per-file-summaries-in-one-module.md`, `docs/features/session-index/adr/0002-accept-requests-only-from-own-host-and-origin.md` (обидва Accepted).
- **План і стан виконання:** `docs/features/session-index/tasks.json`, `docs/features/session-index/tasks/tracker.md`.
- **Чи всі задачі завершено:** за записами T1–T18 мають `done`. Це статус реалізації, а не приймання.
- **Середовище:** Node `v24.15.0`, Windows 11; gate 2026-12-02.
- **Дані:** синтетичні `fixtures/claude-home/` і тимчасові теки тестів.

**Розбіжності документів, помічені 2026-12-01, і їхній стан:**

- `docs/practice/04-workflow.md` §4 зупинявся на T1. Дописано в `fbcf2ab`; для T2–T18 здебільшого стоїть «не записано».
- Зміна `docs/roadmap.md` (`acddba5`) всупереч забороні: власник підтвердив дозвіл (F6).
- Рішення D8 не було записане: записане в SAD §11 (`fbcf2ab`).
- Чекбокси задач лишались `[ ]`: позначено 49 із 54 пунктів DoD; checklist не позначений.

## 2. Докази за вимогами

Як читати таблиці:

- Назви тестів узяті з тестових файлів. «Тест не знайдено» означає, що тесту на названу частину вимоги не знайдено.
- **gate** означає `npm run verify` на `7493c44`, 2026-12-02: 180/180, skip 0. Він доводить лише те, що перевіряють названі тести.
- **ревʼю** означає вердикт рецензента на `849dc2e`, 2026-12-01 ([звіт](../features/session-index/_review/review-2026-12-01.md) §3–§4), разом з його пробами в demo й headless Edge. Це доказ попередньої версії.
- **Межа** описує, чого перевірка не бачить.

### Acceptance criteria

| Вимога та джерело | Перевірка (наявний тест або «тест не знайдено») | Фактичний результат і дата | Доказ; версія | Межа або прогалина |
|---|---|---|---|---|
| AC-01, spec §5 | `dashboard-period`: «by default the last 30 calendar days up to today are counted, tokens without cache»; `journal`: «records sharing a message.id are one turn: model and tokens from the last, day from the first»; `view-overview`: «four numbers for the period, tokens without cache, thousands separated», «the period switch marks the current choice…»; додано: «30 days is marked as current by default and after an unsupported period» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Однаковий id повідомлення у двох файлах: окремого тесту немає (ревʼю: ловиться побічно) |
| AC-02, spec §5 | `dashboard-period`: «any other period, or a repeated one, gives 30 days and a note»; `view-overview`: «notes for ignored parameters and unreadable items»; додано: «30 days is marked as current by default and after an unsupported period» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Графіки в HTML для цього випадку окремо не перевіряються |
| AC-03, spec §5 | `view-charts`: «two charts side by side with one focusable, labelled column per day…», «a sessions column is stacked by project…», «a tokens column has all three types…», «a day without activity keeps an empty column…», «the tooltip script is a static file that only inserts text»; `dashboard-period`: «7 and 90 days can be chosen»; додано: `chart-tip` (зокрема «Escape closes the chart tip»); `view-charts`: «the two charts stand side by side, and stack only on a narrow screen» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Скрипт підказки виконується з заміною DOM, не в браузері; ширину тест не міряє |
| AC-04, spec §5 | `dashboard-period`: «a session counts on each of its active days and once in the total…», «only turns and tokens that happened inside the period are counted»; `journal`: «a session is active on every local day that has a record of any type»; `dashboard-projects`: «only models with turns inside the period and filter are listed»; `view-charts`: «a sessions column is stacked by project and its tooltip lists them» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Unit-тести працюють на даних у памʼяті. Межу доби перевірено в зоні `Europe/Kyiv` |
| AC-05, spec §5 | `dashboard-projects`: «a project is named after the last part of the cwd…», «the table has sessions, tokens and a per-day sparkline…», «the six projects with most sessions of all time get colors…»; `view-overview`: «the projects table shows the colored mark, name, path…»; `view-charts`: «the axis is labelled with dates and the legend uses the project colors»; додано: `view-charts`: «project table and chart use the same project identity» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Видимих кольорів тести не бачать |
| AC-06, spec §5 | `dashboard-projects`: «without any cwd the path is rebuilt…»; `view-overview`: «a derived path never appears without its asterisk»; `view-charts`: «a derived name keeps its asterisk in tooltips, titles and legend»; `view-list`: «a derived project keeps its asterisk in a row»; `rename-route`: «a derived project name keeps its asterisk on the rename page too» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Перевіряється HTML, не відображення в браузері |
| AC-07, spec §5 | `dashboard-period`: «a project filter narrows numbers and daily series», «an existing project without activity, or even without sessions, shows zeros and no note»; `dashboard-projects`: «the chosen project is described even without activity…»; `dashboard-list`: «the list ignores the period but follows the project filter»; `view-overview`: «the chosen project is named above the panels and removed with one link»; `dashboard-route`: «address parameters reach the dashboard»; додано: `dashboard-route`: «filtering by a project narrows the whole page, and one link brings everything back» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Проєкт без активності через HTTP не перевірявся |
| AC-08, spec §5 (error) | `dashboard-period`: «an unknown or repeated project is not applied and a note says so»; додано: `view-overview`: «unknown project filter shows an explanation» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Лише component-рівень і unit; у браузері на кандидаті не дивились |
| AC-09, spec §5 | `dashboard-projects`: «four largest models take four steps in share order…», «with no tokens in the period the shares are 0, never NaN»; `view-overview`: «models: one stacked bar, four hue steps, the rest folded into "other"» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Чи розрізняються кроки відтінку на екрані, тест не бачить |
| AC-10, spec §5 | `dashboard-list`: «rows go from the newest change to the oldest…», «by default the 50 newest are shown…», «the list ignores the period…», «a limit from 1 to 1000 is applied after sorting», «changing the period does not change the list»; `view-list`: «each row has the title, project, size and local date…», «with more than 50 matches: a counter and an "All N" link…», «over 1000 sessions the link shows at most 1000» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Понад 1000 сесій посилання «All N» показує лише 1000 (F8, відкладено). Правильний ліміт через HTTP репозиторним тестом не перевірено |
| AC-11, spec §5 (boundary) | `dashboard-list`: «equal times are ordered by id, then project directory, whatever the scan order» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Кілька відкриттів поспіль через HTTP із файлами з однаковим часом зміни: тест не знайдено |
| AC-12, spec §5 (error) | `dashboard-list`: «any other limit gives 50 rows and a note»; `dashboard-route`: «address parameters reach the dashboard» (`limit=abc`, текст примітки); додано: `view-list`: «invalid row limit shows an explanation» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | 50 рядків при неправильному ліміті доводить unit-тест, не HTTP |
| AC-13, spec §5 | `dashboard-list`: «search matches the shown title, project name or id, ignoring case», «search runs over every session before the limit», «an absent or repeated search term means no search»; `view-list`: «search is a GET form…», «no matches: "Nothing found"…»; `rename-route`: «saving a name redirects back; the list shows it and search finds it, not the old title» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Надсилання форми пошуку в браузері не перевіряється |
| AC-14, spec §5 (boundary) | `scan`: «fixtures: one session per top-level .jsonl file, nested transcripts ignored»; `dashboard-route`: «the fixtures give a dashboard: one row per top-level session file», «subagent turns are not counted and an outside link is neither shown nor counted» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Лише синтетичні структури тек; відповідність реальному формату Claude Code не перевіряється |
| AC-15, spec §5 | `journal`: «cwd is the first one in the file, aiTitle the last one from an ai-title record»; `dashboard-list`: «own label wins over the agent title, which wins over "Untitled"»; `view-list`: «own, agent and missing titles look different; a missing one shows a short id» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Те, що перший запит людини не стає назвою, перевіряється опосередковано маркерними тестами (AC-23) |
| AC-16, spec §5 | `store`: «a saved label is trimmed, written in the agreed shape and read back»; `rename-route`: «saving a name redirects back…», «the saved name is read from the store by a new process»; `boundaries`: «using the dashboard shows no conversation text and writes nothing to the agent home» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Перезапуск самого дашборду з переглядом сторінки: тест не знайдено (новий процес лише читає сховище) |
| AC-17, spec §5 | `store`: «an empty or blank label removes it»; `rename-route`: «an empty or blank name removes the own name» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | HTTP-тест перевіряє повернення до назви агента; повернення до «Untitled» через HTTP тест не знайдено |
| AC-18, spec §5 (error, boundary) | `store`: «the limit is 120 code points after trimming; a longer label changes nothing»; `rename-route`: «121 characters are refused…», «120 astral characters fit through the request body limit», «an oversized body gets the same explanation about length» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Поведінку поля введення в браузері не перевіряється |
| AC-19, spec §5 (захищена поведінка) | `rename-route`: «a foreign or missing Origin changes nothing and reveals nothing»; `request-guard`: «a foreign Host is refused on every path…», «a write needs an Origin equal to http:// plus its own Host», «every response forbids framing» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Запити формує тестовий клієнт. Справжня стороння сторінка в браузері та DNS rebinding не відтворюються |
| AC-20, spec §5 | `rename-route`: «a session that vanished after the form was opened gets no label», «ids with path elements are just unknown ids», «labels of vanished sessions are not shown and do not break the page» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Зникнення файла між перевіркою існування та записом у межах одного запиту не відтворюється |
| AC-21, spec §5 | `skeleton`: «the shell loads the theme script before the stylesheet and renders the theme toggle»; `boundaries`: «every page keeps the same CSP and loads nothing from other addresses» (порядок підключення) | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Системна тема, перемикання, перезавантаження без спалаху й подвійний клік: тест поведінки не знайдено. Потрібна ручна перевірка; перегляд у браузері не надано |
| AC-22, spec §5 (захищена поведінка) | `scan`: «directory links: a target inside gives one row…, a target outside is ignored», «file links add no rows…»; `dashboard-route`: «subagent turns are not counted and an outside link is neither shown nor counted» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Hard link не перевіряється (прийнятий ризик, SAD §11); лише Windows |
| AC-23, spec §5 (приватність) | `boundaries`: «using the dashboard shows no conversation text and writes nothing to the agent home», «an unreadable home gives an error page with nothing from inside it»; `journal`: «nothing but cwd, aiTitle, model names and numbers leaves the module» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Маркер охоплює лише поля синтетичних записів тесту. Знімок домашньої теки порівнює імена, розміри й mtime, а не вміст. Те, що читаються тільки сім дозволених полів, ці тести не доводять |
| AC-24, spec §5 | `scan`: «state is "missing"…», «with no session file to show, the state is "empty"…»; `view-overview`: «missing and empty states name the folder and show no panels», «with sessions but no activity: zeros and no model bar, not the empty state»; `dashboard-route`: «missing and empty homes show the empty state naming the projects directory»; додано: `dashboard-route`: «when nothing but an unreadable project is there…», «a session file whose metadata cannot be read stays listed…»; `scan`: «a file that vanished between listing and metadata is skipped…» | gate: пройшов, 2026-12-02. ревʼю: partially met (F1, F2), 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Виправлення F1, F2 без повторного ревʼю; уточнення AC-24 чекає погодження; відмова імітується |
| AC-25, spec §5 (error) | `scan`: «one unreadable project is counted and the rest are returned», «when the only project is unreadable…»; `journal`: «unparsable lines and non-object JSON are skipped…»; `journal-memo`: «a failed read gives null…»; `dashboard-list`: «an unreadable file stays in the list…»; `view-overview`: «notes for ignored parameters and unreadable items»; `dashboard-route`: «a session that cannot be read stays in the list and is noted»; додано: `dashboard-route`: «dashboard stays usable with an unreadable project next to a readable one», «a session file whose metadata cannot be read…»; `view-list`: «partial read failure is reported without hiding the rest» | gate: пройшов, 2026-12-02. ревʼю: partially met (F1, F2), 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Виправлення F1 без повторного ревʼю; справжні права ОС не перевірено; уточнення AC-25 не внесене |
| AC-26, spec §5 (error) | `scan`: «state is "unreadable" when a file sits in place…», «…when access is denied to stat or to listing»; `view-overview`: «unreadable is an error that names the folder and differs from the empty state»; `dashboard-route`: «an unreadable projects directory is an error page and health still answers» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Відмова доступу імітується; через HTTP перевірено лише файл на місці теки |
| AC-27, spec §5 (захищена поведінка) | `boundaries`: «every page keeps the same CSP…», «the health check answers as before, even to a plain request»; `dashboard-route`: «the page keeps the same CSP…», «health does not scan or read sessions»; `skeleton`: «health reports the configured Claude home and the registered sources» | gate: пройшов, 2026-12-02. ревʼю: met, 2026-12-01 | gate на `7493c44`; звіт §3 на `849dc2e` | Перевіряються HTML і відповідь; мережеві запити та порушення CSP у браузері не спостерігаються |

### NFR

| Вимога та джерело | Перевірка (наявний тест, дія або «тест не знайдено») | Фактичний результат і дата | Доказ; версія | Межа або прогалина |
|---|---|---|---|---|
| Перше відкриття головної, spec §6; D6 | `measure`: «on the fixtures it prints the session count and the time, and nothing else»; замір власника через `scripts/measure-first-open.mjs` | gate: тест формату пройшов. ревʼю: not verified | заміру власника немає | Порогу немає (TBD). Тест перевіряє формат виводу, а не швидкість. Результату заміру власника не надано; за SAD §11 D6 вирішується до ship |
| 0 повторних читань незмінених журналів, spec §6 | `journal-memo`: «a second load of unchanged files reads nothing», «a changed size or mtime makes only that file be read again»; `dashboard-route`: «a second opening without changes reads no journal» | gate: пройшов. ревʼю: met | gate; звіт §4 | Рахує внутрішній лічильник модуля, а не звернення ОС до файлів |
| Межа приватності, spec §6 | Тести з рядка AC-23 | gate: пройшов. ревʼю: met | gate; звіт §4 | Ті самі межі, що в AC-23. Читання лише дозволених полів потребує ревʼю `lib/claude/journal.js` |
| 0 записів у домашню теку агента, spec §6 | `boundaries`: «using the dashboard shows no conversation text and writes nothing to the agent home»; `store`: «a store inside CLAUDE_HOME is refused and nothing is created, links included» | gate: пройшов. ревʼю: met у штатній конфігурації; F5 обходить захист | gate; звіт §4, F5 | Лише сценарії тесту; зміна вмісту зі збереженими розміром і mtime не була б помічена |
| Цілісність сховища, spec §6 | `store`: «corrupt content reads as no labels and is copied aside…», «an existing file that cannot be read…», «a failure before rename leaves the old file whole and no temporary file», «a missing file means no labels…»; `dashboard-route`: «own labels from the store are shown; a corrupt store just means no labels» | gate: пройшов. ревʼю: met | gate; звіт §4 | Збій імітується винятком; аварійне завершення процесу й паралельний запис не перевіряються |
| Переносимість (Linux, macOS, Windows × Node 22, 24, 26), spec §6 | Матриця CI `.github/workflows/verify.yml` | не перевірено; лише Windows, Node 24.15.0 | результату CI немає | Результату CI не надано. Наявність workflow не доводить, що кандидат запускався |
| Контраст ≥ 4.5:1, spec §6 | `contrast`: «light theme: text tokens reach 4.5:1», «dark theme: text tokens reach 4.5:1», «the dark theme picked by the system carries the same values…»; ручна перевірка інструментом контрасту | gate: пройшов. ревʼю: met | gate; звіт §4 на `849dc2e` | Тест рахує лише перелічені пари; ревʼю рахувало власним обчислювачем, не інструментом; без hover, focus і підказки |
| Ширина 360 px без горизонтальної прокрутки, spec §6 | Тест не знайдено; ручна перевірка в браузері | ревʼю: partially met, з довгими назвами є прокрутка (F3) | звіт F3 на `849dc2e`; не виправлено | Headless-емуляція, не телефон |
| Доступність графіків, spec §6 | `view-charts`: «two charts side by side with one focusable, labelled column per day of the period»; ручна перевірка клавіатурою | gate: пройшов. ревʼю: met (клавіатура 7/30/90) | gate; звіт §4 на `849dc2e` | Без скрінрідера й touch |
| 0 нових залежностей, spec §6 | Тест не знайдено; ревʼю `package.json` | ревʼю: met | звіт §4; `package.json` після `849dc2e` не змінювався | Репозиторного тесту немає; вразливості залежностей не сканувались |
| Security review, spec §6.1 (Required) | Ревʼю, не тест | не перевірено | погодження Security Lead не записане | Обовʼязкове до ship; ревʼю коду таким погодженням не є |

**Повний gate кандидата:**

~~~text
Команда: npm run verify
Дата: 2026-12-02
Коміт: 7493c44cea804ccf0029282372b26fc6d77e3529
Результат: tests 180, pass 180, fail 0, cancelled 0, skipped 0, todo 0
Код завершення: 0
Доказ: запуск агента під час заповнення записки; Node v24.15.0, Windows 11
~~~

- **Екран і HTTP:** на `7493c44` не перевірялись. Є перегляд рецензента на `849dc2e` (звіт §2) і HTTP-перевірка незакоміченого стану виправлень 2026-12-01 (`04-workflow.md` §4).
- **Автоматичний запуск:** Stop-hook на `npm run verify` увімкнений (`9f9a970`); записаного спрацювання не знайдено.
- **Блокування merge:** не перевірено.
- **Hook у репо:** `.claude/settings.json` є; контрольний провал не записаний.

Код завершення 0 не доводить пропущену перевірку. Якщо потрібний для AC тест має skipped чи todo, це прогалина. Лічильник усіх тестів не замінює відповідності вимогам.

## 3. Сила одного тесту

Заповнено 2026-12-02. Поточний кандидат: `7493c44cea804ccf0029282372b26fc6d77e3529`.

- **Критерій:** AC-24 і AC-25, spec §5: файл сесії, який не вдається прочитати, лишається в переліку з приміткою; порожній стан не показується, коли файл сесії є.
- **Тест:** `test/dashboard-route.test.js`, «a session file whose metadata cannot be read stays listed and is noted, never hidden (AC-24, AC-25)».
- **Звідки очікування:** з правил AC-24 і AC-25 та знахідки F1 [ревʼю](../features/session-index/_review/review-2026-12-01.md). Тест перевіряє відповідь HTTP, а не повторює логіку `scanSessions()`. Показ невідомих розміру й часу як `unknown` є рішенням фіксу: AC-25 цього випадку не описує.
- **Історичний RED:** за [записом фіксу](../features/session-index/_fixes/2026-12-01-lstat-hides-sessions.md), дефект відтворено на `849dc2e` з підміненим `fs.lstatSync` (EACCES): `AssertionError [ERR_ASSERTION]: The input was expected to not match the regular expression /no sessions yet/.` (`dashboard-route.test.js:169` на момент RED). Команда в записі не названа.
- **Історичний GREEN:** виправлення в `49a83bc`. Окремого виводу GREEN для цього коміту не збережено.
- **GREEN кандидата:** `npm run verify` з §2, 2026-12-02, HEAD `7493c44`, Node `v24.15.0`, Windows: код 0; tests 180, pass 180, fail 0, cancelled 0, skipped 0, todo 0. Запускав агент під час заповнення цього розділу. У дереві був лише невідстежуваний `docs/practice/06-delta.md`.
- **Яку помилку тест може пропустити:** відмова імітується підміною `fs`, тому поведінка справжніх прав ОС (наприклад POSIX-тека з `r` без `x`) не перевірена. Тека проєкту, що зникла між переліком і `lstat`, досі рахується як нечитабельна, і цей тест такого випадку не стосується.
- **Перевірка чутливості:** виконана агентом 2026-12-02 на одноразовій копії `git archive 7493c44` у тимчасовій теці. У копії `lib/claude/scan.js` повернуто мовчазний `continue` в `catch` навколо `lstatSync`. Команда `node --test test/dashboard-route.test.js test/scan.test.js`: tests 29, pass 28, fail 1. Упав саме названий тест із тим самим рядком про `/no sessions yet/`. Робоче дерево не змінювалось.

## 4. Незалежне ревʼю та виправлення

- **Рецензент:** свіжий `sdd:reviewer` без історії виконавця, `model: sonnet`, `effort: medium`; 2026-12-01.
- **Обсяг:** `02a2610ba667b656935237da9a747aff47e95efb`..`849dc2ec5b5e2e19dd0e41474a2f889d665b60e0`: 23 коміти, 57 файлів, +3634 / -106.
- **Отримані джерела:** spec, SAD, ADR, задачі, diff, код і тести; ця записка як доказ поза diff. Межі читання названі у звіті §7.
- **Права:** рецензент мав Bash і запускав проби на копіях; за звітом, у репозиторії нічого не редагував (`preverify` і `predemo` виставили mtime фікстур). Заборона редагувати трималась на інструкції.
- **Звіт:** `docs/features/session-index/_review/review-2026-12-01.md`.
- **Вердикт і межі:** **CHANGES REQUESTED** для `849dc2e`. Не перевірялись Linux, macOS, Node 22/26, CI, телефон, скрінрідер, справжня відмова доступу, навантаження, паралельні процеси (звіт §7).

| Погляд | Інструмент | Обсяг | Знахідок | Звіт |
|---|---|---|---|---|
| Ревʼю за spec | `/sdd:review session-index` (з відступами, звіт §0) | `02a2610..849dc2e` | 7 (F1–F7) | `_review/review-2026-12-01.md` §5 |
| Коректність коду | `/code-review`: окремого запису не знайдено | не записано | не записано | немає |
| Безпека | `/security-review` | не записано | 1 (F8); це дефект підпису посилання, а не вразливість. Класи, які дивились, не записані | `_review/review-2026-12-01.md`, розділ «security-review» |

| Знахідка та місце | Вплив / порушене правило | Рішення людини | Виправлення й повторна перевірка |
|---|---|---|---|
| F1, `lib/claude/scan.js:46` | Помилка `lstat` мовчки ховала сесії; AC-24, AC-25 | виправити | `49a83bc`; тест із §3 |
| F2, `lib/claude/scan.js:52-53` | Порожній стан із лічильником був недосяжний; SAD §6 | виправити, варіант «як у SAD §6» | `4194567`; уточнення AC-24 чекає погодження |
| F3, `public/style.css:405-407` та ін. | Горизонтальна прокрутка на 360 px з довгими назвами; NFR spec §6 | відкласти; причину й строк не записано | не застосовується; NFR не виконана |
| F4, `test/dashboard-route.test.js`, `test/view-*.test.js` | Рядки Test plan відсутні або не ловили поломку | виправити | `4232e49`; за записом фіксу спіймано 13 із 13 внесених дефектів. M5 (тема не зберігається) тесту не має |
| F5, `lib/store.js:36-51` | Захист «сховище не в `CLAUDE_HOME`» обходиться аліасами; `AGENTS.md` §Межі | відкласти; причину й строк не записано | не застосовується; межа порушується в незвичній конфігурації |
| F6, `docs/roadmap.md:23` | Зміна роадмапу всупереч забороні (процес) | підтверджено: «Я це дозволив» | запис у `04-workflow.md` §4, `fbcf2ab` |
| F7, записи фічі | Неповні докази й ланцюг простежуваності | виправити | `fbcf2ab`; частково: 5 із 54 пунктів DoD відкриті, checklist не позначений |
| F8, `views/session-index.js:297-298` | «All N» понад 1000 сесій показує лише 1000; AC-10 (spec-bug) | відкласти (змінено з «виправити», `7493c44`); строк не записано | не застосовується |

**Повторна перевірка після виправлень.** Gate на `7493c44` зелений (§3). Повторного незалежного ревʼю для `49a83bc`, `4194567`, `4232e49` не знайдено. Ручні сценарії в браузері на `7493c44` не повторювались; `04-workflow.md` §4 фіксує лише HTTP-перевірку незакоміченого стану виправлень 2026-12-01.

**Правило й hook.** Правило про тест відмови кожного виклику читання додане в `AGENTS.md` (`24e1e61`), Stop-hook увімкнений у `.claude/settings.json` (`9f9a970`). Запису про контрольний провал hook (код 2, потім 0) не знайдено.

## 5. Рішення людини

> Поля рішення й погодження заповнює людина. Агент пропонує **«не прийнято»**.

- **Перевірений кандидат:** `7493c44cea804ccf0029282372b26fc6d77e3529` (gate 180/180; незалежне ревʼю було лише на `849dc2e`).
- **Моє рішення:** `не прийнято`.
- **Підстава:** `підтвержую`. Пропозиція агента: NFR 360 px не виконана (F3), захист сховища обходиться (F5), AC-10 понад 1000 сесій не виконано по суті (F8), виправлення F1, F2, F4 не пройшли повторного ревʼю.
- **Обмеження й залишковий ризик:** відкладені F3, F5, F8; тесту M5 немає (AC-21 лише вручну); справжню відмову доступу ОС не перевірено; матриця CI, замір першого відкриття (D6) і security review з погодженням Security Lead (spec §6.1) відсутні; уточнення AC-24 чекає погодження, уточнення AC-25 не внесене; контрольний провал hook не записаний.
- **Хто погодив і коли:** `Олексій, 02.12.26>`.
- **Наступна дія (пропозиція):** повторне незалежне ревʼю виправлень на `7493c44`, потім рішення щодо F3, F5, F8: виправити або явно змінити spec.
- **Один висновок для Learning (пропозиція):** ворота були зеленими, бо тести перевіряли падіння лише `readdirSync`, а не `lstat`. Тому відмову кожного виклику читання з диска варто перевіряти окремим тестом; правило вже в `AGENTS.md`. Hook не помітить тесту, якого немає.

Це локальне приймання. Воно не запускає автоматично ship, push, PR, merge чи deploy. Рекомендація скіла перейти далі не замінює дозволу людини.
