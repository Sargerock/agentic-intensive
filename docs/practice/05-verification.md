---
status: Draft
feature: session-index
FEATURE_BASE_COMMIT: "02a2610ba667b656935237da9a747aff47e95efb"
CANDIDATE_COMMIT: "849dc2ec5b5e2e19dd0e41474a2f889d665b60e0"
updated_at: "2026-12-01"
---

# Записка перевірки: session-index

> **Стан доказів:** із фактичних даних людина передала лише два хеші. Замість виводу `npm run verify` і спостережень за сторінкою та HTTP у запиті лишилися незаповнені підказки. Тому жоден AC і жодна NFR тут не мають результату виконання. Записка не є прийманням.

## 1. Версія та джерела

- **Гілка:** не перевірено (у наданих виводах немає).
- **Початкова межа:** `FEATURE_BASE_COMMIT` = `02a2610ba667b656935237da9a747aff47e95efb`; те саме значення є в `docs/practice/04-workflow.md`.
- **Кандидат:** `849dc2ec5b5e2e19dd0e41474a2f889d665b60e0`.
- **Стан Git під час фіксації:** не перевірено (виводу `git status --short` не надано).
- **Вимоги й Test plan:** `docs/features/session-index/spec.md` (`status: Draft`).
- **Технічне рішення, HTTP і стани:** `docs/features/session-index/sad.md` (`status: Draft`); `docs/features/session-index/adr/0001-project-journals-into-per-file-summaries-in-one-module.md`, `docs/features/session-index/adr/0002-accept-requests-only-from-own-host-and-origin.md` (обидва Accepted).
- **План і стан виконання:** `docs/features/session-index/tasks.json`, `docs/features/session-index/tasks/tracker.md`.
- **Чи всі задачі завершено:** за записами так: T1–T18 мають `done` у `tasks.json`, tracker і frontmatter файлів задач. Статичне звіряння коду й тестових файлів 2026-12-01 не виявило задачі без реалізації. Виконанням це не підтверджено, і це не оцінка відповідності AC.
- **Середовище:** `node --version`, ОС і дата перевірки: не перевірено.
- **Дані:** які дані використовувала людина, не перевірено (виводів не надано). За `AGENTS.md` §Межі дозволені лише синтетичні `fixtures/claude-home/` та окремі тимчасові теки тестів.

**Розбіжності документів, помічені під час звіряння:**

- `docs/practice/04-workflow.md` §4 зупинився на T1: там T2–T18 досі `todo`, а ручні перевірки, сторінка й поточний обсяг не заповнені. Це суперечить tracker.
- Та сама карта §3 забороняє змінювати `docs/roadmap.md`, але в діапазоні фічі крок 1 отримав статус `building` (коміт `acddba5`, `implement: session-index roadmap.md building`). Запису про рішення, яке це дозволило, у карті не знайдено.
- SAD §11 вимагав вирішити D8 (підписи осей на вузькому екрані) до T12. Окремого запису рішення не знайдено; у Result задачі T18 D8 названо відкритим.
- У переглянутих файлах T16 і T18 пункти Checklist і Definition of Done лишилися `[ ]`, хоча задачі `done`.

## 2. Докази за вимогами

Як читати таблиці:

- Назви тестів узяті з тестових файлів під час статичного читання. Наявність тесту не означає, що він проходить.
- «Тест не знайдено» означає, що в переглянутих `test/*.test.js` немає тесту на названу частину вимоги.
- **Фактичний результат** і **дата**: виводів не надано, тому всюди «не перевірено», без дати.
- **Доказ; версія**: «немає» означає, що для кандидата `849dc2e…` (повний хеш у §1) доказу не надано.
- **Межа** описує, чого перевірка не побачить навіть після успішного запуску.
- Записи в Result задач T16 і T18 про минулі перевірки в браузері зроблені агентом під час реалізації. Серед наданих виводів їх немає, тому доказом кандидата вони тут не є.

### Acceptance criteria

| Вимога та джерело | Перевірка (наявний тест або «тест не знайдено») | Фактичний результат і дата | Доказ; версія | Межа або прогалина |
|---|---|---|---|---|
| AC-01, spec §5 | `dashboard-period`: «by default the last 30 calendar days up to today are counted, tokens without cache»; `journal`: «records sharing a message.id are one turn: model and tokens from the last, day from the first»; `view-overview`: «four numbers for the period, tokens without cache, thousands separated», «the period switch marks the current choice…» | не перевірено | немає | Перемикач перевірено тестом лише з `days=7`; позначка 30 за замовчуванням: тест не знайдено. Однаковий id повідомлення у двох різних файлах: тест не знайдено |
| AC-02, spec §5 | `dashboard-period`: «any other period, or a repeated one, gives 30 days and a note»; `view-overview`: «notes for ignored parameters and unreadable items» | не перевірено | немає | Позначка 30 як поточного за неправильного періоду: тест не знайдено. Графіки в HTML для цього випадку окремо не перевіряються |
| AC-03, spec §5 | `view-charts`: «two charts side by side with one focusable, labelled column per day…», «a sessions column is stacked by project…», «a tokens column has all three types…», «a day without activity keeps an empty column…», «the tooltip script is a static file that only inserts text»; `dashboard-period`: «7 and 90 days can be chosen» | не перевірено | немає | Відкриття підказки наведенням і фокусом: тест поведінки не знайдено (є лише пошук рядків у `chart-tip.js` і розбір синтаксису). Розташування графіків поруч у браузері тест не бачить |
| AC-04, spec §5 | `dashboard-period`: «a session counts on each of its active days and once in the total…», «only turns and tokens that happened inside the period are counted»; `journal`: «a session is active on every local day that has a record of any type»; `dashboard-projects`: «only models with turns inside the period and filter are listed»; `view-charts`: «a sessions column is stacked by project and its tooltip lists them» | не перевірено | немає | Unit-тести працюють на даних у памʼяті. Межу доби перевірено в зоні `Europe/Kyiv` |
| AC-05, spec §5 | `dashboard-projects`: «a project is named after the last part of the cwd…», «the table has sessions, tokens and a per-day sparkline…», «the six projects with most sessions of all time get colors…»; `view-overview`: «the projects table shows the colored mark, name, path…»; `view-charts`: «the axis is labelled with dates and the legend uses the project colors» | не перевірено | немає | Тест, що в одному рендері порівнює колір того самого проєкту в таблиці й на графіку, не знайдено. Видимих кольорів тести не бачать |
| AC-06, spec §5 | `dashboard-projects`: «without any cwd the path is rebuilt…»; `view-overview`: «a derived path never appears without its asterisk»; `view-charts`: «a derived name keeps its asterisk in tooltips, titles and legend»; `view-list`: «a derived project keeps its asterisk in a row»; `rename-route`: «a derived project name keeps its asterisk on the rename page too» | не перевірено | немає | Перевіряється HTML, не відображення в браузері |
| AC-07, spec §5 | `dashboard-period`: «a project filter narrows numbers and daily series», «an existing project without activity, or even without sessions, shows zeros and no note»; `dashboard-projects`: «the chosen project is described even without activity…»; `dashboard-list`: «the list ignores the period but follows the project filter»; `view-overview`: «the chosen project is named above the panels and removed with one link»; `dashboard-route`: «address parameters reach the dashboard» | не перевірено | немає | E2E з Test plan «filtering by a project narrows the whole page»: тест не знайдено. Наявний HTTP-тест не перевіряє, що всі панелі звужені, і не переходить за посиланням зняття фільтра |
| AC-08, spec §5 (error) | `dashboard-period`: «an unknown or repeated project is not applied and a note says so» | не перевірено | немає | Показ цієї примітки на сторінці (component «unknown project filter shows an explanation»): тест не знайдено |
| AC-09, spec §5 | `dashboard-projects`: «four largest models take four steps in share order…», «with no tokens in the period the shares are 0, never NaN»; `view-overview`: «models: one stacked bar, four hue steps, the rest folded into "other"» | не перевірено | немає | Чи розрізняються кроки відтінку на екрані, тест не бачить |
| AC-10, spec §5 | `dashboard-list`: «rows go from the newest change to the oldest…», «by default the 50 newest are shown…», «the list ignores the period…», «a limit from 1 to 1000 is applied after sorting», «changing the period does not change the list»; `view-list`: «each row has the title, project, size and local date…», «with more than 50 matches: a counter and an "All N" link…», «over 1000 sessions the link shows at most 1000» | не перевірено | немає | Правильний ліміт через HTTP: спостереження людини не надано. Серед HTTP-тестів перевірку правильного значення `limit` не знайдено |
| AC-11, spec §5 (boundary) | `dashboard-list`: «equal times are ordered by id, then project directory, whatever the scan order» | не перевірено | немає | Кілька відкриттів поспіль через HTTP із файлами з однаковим часом зміни: тест не знайдено |
| AC-12, spec §5 (error) | `dashboard-list`: «any other limit gives 50 rows and a note»; `dashboard-route`: «address parameters reach the dashboard» (`limit=abc`, текст примітки) | не перевірено | немає | Неправильний ліміт через HTTP: спостереження людини не надано. HTTP-тест бере лише `abc` разом із фільтром і пошуком, тому 50 рядків не перевіряє. Component-тест примітки у `view-*` не знайдено |
| AC-13, spec §5 | `dashboard-list`: «search matches the shown title, project name or id, ignoring case», «search runs over every session before the limit», «an absent or repeated search term means no search»; `view-list`: «search is a GET form…», «no matches: "Nothing found"…»; `rename-route`: «saving a name redirects back; the list shows it and search finds it, not the old title» | не перевірено | немає | Надсилання форми пошуку в браузері не перевіряється |
| AC-14, spec §5 (boundary) | `scan`: «fixtures: one session per top-level .jsonl file, nested transcripts ignored»; `dashboard-route`: «the fixtures give a dashboard: one row per top-level session file», «subagent turns are not counted and an outside link is neither shown nor counted» | не перевірено | немає | Лише синтетичні структури тек; відповідність реальному формату Claude Code не перевіряється |
| AC-15, spec §5 | `journal`: «cwd is the first one in the file, aiTitle the last one from an ai-title record»; `dashboard-list`: «own label wins over the agent title, which wins over "Untitled"»; `view-list`: «own, agent and missing titles look different; a missing one shows a short id» | не перевірено | немає | Те, що перший запит людини не стає назвою, перевіряється опосередковано маркерними тестами (AC-23) |
| AC-16, spec §5 | `store`: «a saved label is trimmed, written in the agreed shape and read back»; `rename-route`: «saving a name redirects back…», «the saved name is read from the store by a new process»; `boundaries`: «using the dashboard shows no conversation text and writes nothing to the agent home» | не перевірено | немає | Перезапуск самого дашборду з переглядом сторінки: тест не знайдено (новий процес лише читає сховище) |
| AC-17, spec §5 | `store`: «an empty or blank label removes it»; `rename-route`: «an empty or blank name removes the own name» | не перевірено | немає | HTTP-тест перевіряє повернення до назви агента; повернення до «Untitled» через HTTP тест не знайдено |
| AC-18, spec §5 (error, boundary) | `store`: «the limit is 120 code points after trimming; a longer label changes nothing»; `rename-route`: «121 characters are refused…», «120 astral characters fit through the request body limit», «an oversized body gets the same explanation about length» | не перевірено | немає | Поведінку поля введення в браузері не перевіряється |
| AC-19, spec §5 (захищена поведінка) | `rename-route`: «a foreign or missing Origin changes nothing and reveals nothing»; `request-guard`: «a foreign Host is refused on every path…», «a write needs an Origin equal to http:// plus its own Host», «every response forbids framing» | не перевірено | немає | Запити формує тестовий клієнт. Справжня стороння сторінка в браузері та DNS rebinding не відтворюються |
| AC-20, spec §5 | `rename-route`: «a session that vanished after the form was opened gets no label», «ids with path elements are just unknown ids», «labels of vanished sessions are not shown and do not break the page» | не перевірено | немає | Зникнення файла між перевіркою існування та записом у межах одного запиту не відтворюється |
| AC-21, spec §5 | `skeleton`: «the shell loads the theme script before the stylesheet and renders the theme toggle»; `boundaries`: «every page keeps the same CSP and loads nothing from other addresses» (порядок підключення) | не перевірено | немає | Системна тема, перемикання, перезавантаження без спалаху й подвійний клік: тест поведінки не знайдено. Потрібна ручна перевірка; перегляд у браузері не надано |
| AC-22, spec §5 (захищена поведінка) | `scan`: «directory links: a target inside gives one row…, a target outside is ignored», «file links add no rows…»; `dashboard-route`: «subagent turns are not counted and an outside link is neither shown nor counted» | не перевірено | немає | Тест файлових посилань викликає `t.skip`, якщо їх не вдається створити; чи був skip, невідомо. Hard link не перевіряється (прийнятий ризик, SAD §11) |
| AC-23, spec §5 (приватність) | `boundaries`: «using the dashboard shows no conversation text and writes nothing to the agent home», «an unreadable home gives an error page with nothing from inside it»; `journal`: «nothing but cwd, aiTitle, model names and numbers leaves the module» | не перевірено | немає | Маркер охоплює лише поля синтетичних записів тесту. Знімок домашньої теки порівнює імена, розміри й mtime, а не вміст. Те, що читаються тільки сім дозволених полів, ці тести не доводять |
| AC-24, spec §5 | `scan`: «state is "missing"…», «state is "empty"…»; `view-overview`: «missing and empty states name the folder and show no panels», «with sessions but no activity: zeros and no model bar, not the empty state»; `dashboard-route`: «missing and empty homes show the empty state naming the projects directory» | не перевірено | немає | Вигляд станів у браузері не перевіряється |
| AC-25, spec §5 (error) | `scan`: «one unreadable project is counted and the rest are returned», «when the only project is unreadable…»; `journal`: «unparsable lines and non-object JSON are skipped…»; `journal-memo`: «a failed read gives null…»; `dashboard-list`: «an unreadable file stays in the list…»; `view-overview`: «notes for ignored parameters and unreadable items»; `dashboard-route`: «a session that cannot be read stays in the list and is noted» | не перевірено | немає | HTTP-тест із нечитабельним проєктом не знайдено (є лише з нечитабельним файлом). Відмови читання імітуються підміною `fs`, справжні права ОС не перевіряються |
| AC-26, spec §5 (error) | `scan`: «state is "unreadable" when a file sits in place…», «…when access is denied to stat or to listing»; `view-overview`: «unreadable is an error that names the folder and differs from the empty state»; `dashboard-route`: «an unreadable projects directory is an error page and health still answers» | не перевірено | немає | Відмова доступу імітується; через HTTP перевірено лише файл на місці теки |
| AC-27, spec §5 (захищена поведінка) | `boundaries`: «every page keeps the same CSP…», «the health check answers as before, even to a plain request»; `dashboard-route`: «the page keeps the same CSP…», «health does not scan or read sessions»; `skeleton`: «health reports the configured Claude home and the registered sources» | не перевірено | немає | Перевіряються HTML і відповідь; мережеві запити та порушення CSP у браузері не спостерігаються |

### NFR

| Вимога та джерело | Перевірка (наявний тест, дія або «тест не знайдено») | Фактичний результат і дата | Доказ; версія | Межа або прогалина |
|---|---|---|---|---|
| Перше відкриття головної, spec §6; D6 | `measure`: «on the fixtures it prints the session count and the time, and nothing else»; замір власника через `scripts/measure-first-open.mjs` | не перевірено | немає | Порогу немає (TBD). Тест перевіряє формат виводу, а не швидкість. Результату заміру власника не надано; за SAD §11 D6 вирішується до ship |
| 0 повторних читань незмінених журналів, spec §6 | `journal-memo`: «a second load of unchanged files reads nothing», «a changed size or mtime makes only that file be read again»; `dashboard-route`: «a second opening without changes reads no journal» | не перевірено | немає | Рахує внутрішній лічильник модуля, а не звернення ОС до файлів |
| Межа приватності, spec §6 | Тести з рядка AC-23 | не перевірено | немає | Ті самі межі, що в AC-23. Читання лише дозволених полів потребує ревʼю `lib/claude/journal.js` |
| 0 записів у домашню теку агента, spec §6 | `boundaries`: «using the dashboard shows no conversation text and writes nothing to the agent home»; `store`: «a store inside CLAUDE_HOME is refused and nothing is created, links included» | не перевірено | немає | Лише сценарії тесту; зміна вмісту зі збереженими розміром і mtime не була б помічена |
| Цілісність сховища, spec §6 | `store`: «corrupt content reads as no labels and is copied aside…», «an existing file that cannot be read…», «a failure before rename leaves the old file whole and no temporary file», «a missing file means no labels…»; `dashboard-route`: «own labels from the store are shown; a corrupt store just means no labels» | не перевірено | немає | Збій імітується винятком; аварійне завершення процесу й паралельний запис не перевіряються |
| Переносимість (Linux, macOS, Windows × Node 22, 24, 26), spec §6 | Матриця CI `.github/workflows/verify.yml` | не перевірено | немає | Результату CI не надано. Наявність workflow не доводить, що кандидат запускався |
| Контраст ≥ 4.5:1, spec §6 | `contrast`: «light theme: text tokens reach 4.5:1», «dark theme: text tokens reach 4.5:1», «the dark theme picked by the system carries the same values…»; ручна перевірка інструментом контрасту | не перевірено | немає | Тест рахує лише перелічені в ньому пари токенів, а не пікселі сторінки. Ручну перевірку не надано |
| Ширина 360 px без горизонтальної прокрутки, spec §6 | Тест не знайдено; ручна перевірка в браузері | не перевірено | немає | Перегляду в браузері не надано. Читабельність підписів осей (D8) відкрита |
| Доступність графіків, spec §6 | `view-charts`: «two charts side by side with one focusable, labelled column per day of the period»; ручна перевірка клавіатурою | не перевірено | немає | Тест бачить `tabindex` і підпис, але не роботу з клавіатури. Ручну перевірку не надано; скрінрідер тестом не охоплений |
| 0 нових залежностей, spec §6 | Тест не знайдено; ревʼю `package.json` | не перевірено | немає | Результату ревʼю не надано |
| Security review, spec §6.1 (Required) | Ревʼю, не тест | не перевірено | немає | Обовʼязкове до ship; погодження Security Lead за картою уроку 4 §3 не отримане |

**Повний gate кандидата:**

~~~text
Команда: npm run verify
Дата: не перевірено
Коміт: не перевірено (кандидат: 849dc2ec5b5e2e19dd0e41474a2f889d665b60e0; запуску на ньому не надано)
Результат: не перевірено (tests / pass / fail / skipped / todo невідомі)
Код завершення: не перевірено
Доказ: немає (у запиті лишилася незаповнена підказка замість виводу)
~~~

- **Екран і HTTP:** не перевірено. Спостережень за сторінкою та відповідями на правильний і неправильний ліміт не надано (у запиті лишилася незаповнена підказка).
- **Автоматичний запуск:** не перевірено.
- **Блокування merge:** не перевірено.
- **Hook у репо:** не перевірено; контрольний провал не надано.

Код завершення 0 не доводить пропущену перевірку. Якщо потрібний для AC тест має skipped чи todo, це прогалина. Лічильник усіх тестів не замінює відповідності вимогам.

## 3. Сила одного тесту

Обери один зрозумілий критерій. Наприклад, порядок двох сесій з однаковим часом зміни: якщо тест має лише різні дати, він не перевіряє це правило.

- **Критерій:** `<ID і джерело>`.
- **Тест:** `<файл, назва>`.
- **Звідки очікування:** `<правило spec; чому очікування незалежне від production-функції>`.
- **Історичний RED:** `<власний хеш/стан, команда, точний рядок падіння й причина; або доказ не збережено>`.
- **Історичний GREEN:** `<його версія та результат; або поведінка працювала до змін>`.
- **GREEN кандидата:** `<посилання на фактичний запуск у §2>`.
- **Яку помилку тест може пропустити:** `<конкретний сценарій>`.
- **Перевірка чутливості:** `<фактично виконана на ізольованій копії: версія, зміна, команда й результат / не запускалася; лише гіпотеза>`.

Історичний RED має право належати старій версії: це доказ розвитку тесту, не приймання поточного коду. Помилка імпорту або середовища не є поведінковим RED. Якщо тест був зелений відразу, поясни наявну поведінку або слабкість перевірки; не вимагай штучного падіння.

Контрольована мутація необовʼязкова для цієї вправи. Її запускають тільки в окремій одноразовій копії точного коміту із синтетичними даними. Робочу реалізацію, видані fixtures та особисті логи заради демонстрації не змінюємо.

## 4. Незалежне ревʼю та виправлення

- **Рецензент:** `<свіжа сесія/модель або колега; дата>`.
- **Обсяг:** `<точні базовий і кандидатний хеші; вся зміна фічі>`.
- **Отримані джерела:** `<spec, SAD, ADR, задачі, diff, код, тести, фактичні докази>`.
- **Права:** `<фактичне технічне обмеження / лише інструкція не редагувати>`.
- **Звіт:** `<точний шлях у docs/features/session-index/_review/ або інший фактичний запис>`.
- **Вердикт і межі:** `<PASS / CHANGES REQUESTED або фактичний вердикт колеги; що не перевірено>`.

Три погляди на один обсяг. Другий і третій запускаються після першого в свіжому контексті; порожній список із названими межами теж результат.

| Погляд | Інструмент | Обсяг | Знахідок | Звіт |
|---|---|---|---|---|
| Ревʼю за spec | `/sdd:review session-index` або відповідник | `<FEATURE_BASE_COMMIT..CANDIDATE_COMMIT>` | `<число>` | `<шлях у _review/>` |
| Коректність коду | `/code-review medium <BASE>...<CANDIDATE>` або запит C | `<той самий діапазон>` | `<число або «не знайдено в обсязі»>` | `<де збережено вивід>` |
| Безпека | `/security-review` або блок «безпека» запиту C | `<той самий діапазон>` | `<число або «не знайдено в обсязі»; класи, які дивились>` | `<де збережено вивід>` |

| Знахідка та місце | Вплив / порушене правило | Рішення людини | Виправлення й повторна перевірка |
|---|---|---|---|
| `<ID, file:line, джерело>` | `<наслідок і доказ>` | `<виправити / відкласти: чому, хто, коли / відхилити: доказ>` | `<новий хеш, команда, результат і повторний review / не застосовується>` |

Якщо знахідок немає, напиши «не знайдено в перевіреному обсязі» та назви межі. Вигадувати дефект не потрібно. Зміни коду або тестів створюють нового кандидата: повтори його gate, зачеплені ручні сценарії й незалежне ревʼю. Старі звіти залишаються історією.

Відкладений дефект, який порушує погоджений AC або безпеку, не стає прийнятним через запис у таблиці. Потрібне виправлення чи явне нове погодження вимог із наступною перевіркою.

## 5. Рішення людини

- **Перевірений кандидат:** `<повний хеш>`.
- **Моє рішення:** `<прийнято / не прийнято / прийнято з явно погодженим обмеженням>`.
- **Підстава:** `<усі AC/NFR/DoD підтверджено; review завершено; або конкретні прогалини>`.
- **Обмеження й залишковий ризик:** `<що не перевірено, чому це припустимо або що блокує приймання>`.
- **Хто погодив і коли:** `<імʼя, дата>`.
- **Наступна дія:** `<потрібне виправлення / тема для уроку 6>`.
- **Один висновок для Learning:** `<що пропустило помилку; який тест, уточнення або gate варто обговорити; або чому нового механізму не потрібно>`.

Це локальне приймання. Воно не запускає автоматично ship, push, PR, merge чи deploy. Рекомендація скіла перейти далі не замінює дозволу людини.
