---
status: current
mode: current            # current (brownfield scan) | greenfield-bootstrap (target foundation)
updated_at: "2026-11-28"
reflects_commit: "1712a73"
# machine-readable keys — filled by survey from the explorer's findings; "" = unknown, NEVER guessed.
# implement's command-detection cascade reads test_cmd/lint_cmd right after the settings override.
language: "javascript (node 24, ESM)"
build_cmd: ""            # збірки немає: застосунок запускається напряму `node server.js`
test_cmd: "npm run verify"
lint_cmd: ""             # лінтера в репо немає, ворота це тести
migration_tool: ""       # бази даних і міграцій немає
frontend: "server-rendered HTML strings + vanilla CSS (public/style.css)"
---

# Architecture map — agent-ops-dashboard

> **Поточна** архітектура (те, що існує зараз). Її створює `survey`, а читають specify / design / data-model / implement. Коли репо відійде від `reflects_commit`, онови карту через `survey`. Карта згенерована. Авторські документи (`AGENTS.md`, `CONTEXT.md`, `docs/adr/`) мають перевагу: карта з ними звірена, але їх не замінює.

## Stack

- Мова / рантайм: JavaScript, ESM (`package.json:5` `"type": "module"`), Node `>=22` (`package.json:7-9`), типово Node 24 (`.nvmrc`).
- Фреймворки: рівно одна залежність, `express` `^5.2.1` (`package.json:19-21`). Dev-залежностей немає.
- Збірка / тести / лінт: збірки немає. Ворота: `npm run verify` = `node --test --test-reporter=spec "test/*.test.js"` (`package.json:16`), перед ним `preverify` вирівнює mtime фікстур (`package.json:15`, `scripts/pin-fixture-mtimes.mjs`). Лінтера немає. CI: `.github/workflows/verify.yml:33-34`, матриця ubuntu/macos/windows × Node 22/24/26, кроки `npm ci` і `npm run verify` (`:41-42`).
- Запуск: `npm run demo` на фікстурах, порт 4180 (`scripts/demo.mjs`); `npm start` / `npm run dev` читають справжню `~/.claude` (`package.json:11-14`).

## C4 — system as it is

```mermaid
C4Container
    title Current containers — agent-ops-dashboard
    Person(dev, "Розробник", "Дивиться дашборд у браузері на своїй машині")
    Container(browser, "Браузер", "HTML + CSS + theme.js", "Рендерить сторінки, перемикає тему")
    Container(server, "server.js", "Node 24, Express 5", "Маршрути, складання сторінок, static, лише 127.0.0.1")
    Container(registry, "lib/sources.js", "ESM module", "Реєстр джерел у Map")
    Container(adapter, "lib/claude/index.js", "ESM module", "Адаптер Claude Code, шляхи до CLAUDE_HOME")
    Container(views, "views/layout.js", "ESM module", "Оболонка HTML, CSP, esc, empty, icon")
    ContainerDb(home, "CLAUDE_HOME", "Файлова система", "Домашня тека агента, лише читання")
    Rel(dev, browser, "Відкриває http://127.0.0.1:4180")
    Rel(browser, server, "HTTP GET")
    Rel(server, registry, "listSources()")
    Rel(server, adapter, "claudeHome()")
    Rel(adapter, registry, "registerSource() на імпорті")
    Rel(server, views, "layout({title, body})")
    Rel(adapter, home, "Будує шляхи (читань ще немає)")
```

## Module inventory

| Module | Path | Layers | Wired at | Responsibility |
|---|---|---|---|---|
| Сервер | `server.js` | composition root, маршрути | `server.js:9` (`export const app`), `:27-31` (listen лише при прямому запуску) | Express-застосунок, `express.static`, маршрути `GET /api/health` (`:13`) і `GET /` (`:17`, заглушка), порт `PORT` або 4180 (`:26`), хост `127.0.0.1` (`:28`) |
| Реєстр джерел | `lib/sources.js` | domain-registry | імпортується з `server.js:5` | `registerSource` (`:12`, перевіряє лише `id`/`label`/`home`, `:13`), `getSource` (`:20`), `listSources` (`:26`). Контракт адаптера `{ id, label, home(), listSessions(), readSession(id) }` існує лише в коментарі (`:7-8`) |
| Адаптер Claude | `lib/claude/index.js` | infra-adapter | імпортується з `server.js:4`, реєструється на імпорті (`:14-18`) | `claudeHome()` (`:6`), `projectsDir()` (`:10`), обʼєкт `claude` (`:14-18`). Імпортує лише `node:os` і `node:path`, `node:fs` не використовує. `listSessions` / `readSession` ще не реалізовані, і `registerSource` їх не вимагає |
| HTML-шар | `views/layout.js` | view | імпортується з `server.js:6` | `esc` (`:3`), `icon` (`:40`), `layout` (`:58`, CSP `:66`), `empty` (`:96`). Нічого не імпортує; карта шару у `views/AGENTS.md` |
| Статика | `public/` | frontend assets | `server.js:11` | `style.css` (токени й компоненти), `theme.js` (тема до першого малювання) |
| Скрипти | `scripts/` | tooling (`.mjs`) | `package.json:11-17` | `demo.mjs` (`demoEnvironment` `:8`, `startDemo` `:12`, власний `app.listen` на `127.0.0.1` `:18`, бо `server.js` слухає лише при прямому запуску), `pin-fixture-mtimes.mjs`, `verify-hook.mjs` (Stop-hook), `cert-check.mjs` |
| Тести | `test/` | tests | `package.json:16` | `*.test.js` це ворота; `helpers.js` (`startServer`, `fixtureHome`), `oracle.js` (підрахунки з диска); `*.check.js` лежать поза воротами |
| Фікстури | `fixtures/claude-home/` | test data | `test/helpers.js:6`, `scripts/demo.mjs:6` | Синтетичні сесії замість особистої `~/.claude` |

## Conventions (cited — the rules a new feature must match)

- **Module wiring / registration:** адаптер реєструє себе на імпорті через `registerSource()` (`lib/claude/index.js:14`); `server.js` імпортує адаптер (`server.js:4`), без цього рядка `listSources()` його мовчки не покаже (`AGENTS.md`, «Де що лежить»). Маршрути пишуться інлайн на `app` у `server.js` (`server.js:13`, `:17`), окремих router-модулів немає.
- **Сторінки:** маршрут збирає `body` рядком і віддає `res.type('html').send(layout({ title, body }))` (`server.js:17-24`). За правилом дані з диска проходять через `esc()` (`.claude/rules/views.md:7-8`); у коді єдиний такий випадок `esc(claudeHome())` у `GET /` (`server.js:21`). Порожній стан рендерить `empty()` (`.claude/rules/views.md:10`, `views/layout.js:96`).
- **Error handling:** `throw new Error('текст')`, без кодів і власних класів (`.claude/rules/javascript.md:9`), напр. `lib/sources.js:14`, `:22`. `catch` пишеться без привʼязки й повертає дефолт (`.claude/rules/javascript.md:10`), напр. `public/theme.js:8`.
- **IDs:** id джерела це рядок (`'claude'`, `lib/claude/index.js:15`); id сесії це імʼя файлу `<sessionId>.jsonl` (`CONTEXT.md`). Генератора id немає.
- **Модулі:** тільки named exports, класів немає, стан у замиканні (`Map` у `lib/sources.js:10`), префікс `node:` для вбудованих модулів, лише синхронний `node:fs` (`.claude/rules/javascript.md:5-8`).
- **Persistence / DB access:** бази немає. Єдине джерело даних це `CLAUDE_HOME` на диску, лише читання (`docs/adr/0001-read-only-agent-home-closed-field-list.md`). Переліки будуються з метаданих (імʼя, розмір, mtime), вміст JSONL читається лише там, де цього вимагає специфікація фічі (`AGENTS.md`, «Межі»).
- **Migrations:** немає (ні БД, ні теки міграцій). Сховище самого дашборду за ADR-0002 буде одним JSON-файлом поза домашньою текою агента; у коді його ще немає (`docs/adr/0002-dashboard-store-outside-agent-home.md`).
- **Tests:** `node:test` + `node:assert/strict` (`.claude/rules/tests.md:7`, `test/skeleton.test.js:1-2`). Імпорт `test/helpers.js` ставить `CLAUDE_HOME` на фікстури (`test/helpers.js:9`). `startServer()` слухає порт 0 на `127.0.0.1` (`test/helpers.js:11-24`). Підрахунки з диска роблять чистим Node через `test/oracle.js`, shell-утиліти не використовуються (`.claude/rules/tests.md:11`).
- **Inter-module communication:** лише прямі ES-імпорти (`server.js:4-6`, `lib/claude/index.js:4`). Подій і DI немає.
- **Безпека / конфіг:** строгий CSP у `<meta>` у `layout()` (`views/layout.js:66`) і привʼязка до `127.0.0.1` (`server.js:28`) без рішення людини не послаблюються (`AGENTS.md`, «Межі»). Змінні середовища: `CLAUDE_HOME` (`lib/claude/index.js:7`), `PORT` (`server.js:26`).
- **UI / styling:** server-rendered HTML-рядки + один `public/style.css` на CSS-змінних, без фреймворку і збірки (`.claude/rules/views.md:11`). Деталі нижче, у §Frontend / UI foundation.

## Datastores

| Store | Engine | Accessed via | Notes |
|---|---|---|---|
| Домашня тека агента (`CLAUDE_HOME` або `~/.claude`, сесії в `projects/`) | файлова система | `lib/claude/index.js:6-12`, лише шляхи (`node:os`, `node:path`) | Лише читання, закритий перелік полів журналу (ADR-0001). Читань через `node:fs` у коді ще немає |
| Мемо статистики | памʼять процесу | — (ще не реалізовано) | ADR-0006: ключ path/size/mtime, кешу на диску немає |
| Сховище дашборду (назви сесій) | один JSON-файл поза `CLAUDE_HOME` | — (ще не реалізовано) | ADR-0002; за роадмапом `lib/store.js` у кроці 1 |

## Frontend / UI foundation

- **Component library / design system:** власний, у репо. Канон і перелік компонентів лежать у `docs/design-system.md` (таблиця компонентів: Shell, Nav, Source badge, Page heading, Toolbar, Segmented links, Note, Empty state, Data table, Project cell, Stat strip, Chart, Sparkline, Theme toggle, Share bar, Project marks). Екран бере лише ці імена або явно оголошує `NEW: <name>`.
- **Design tokens:** CSS custom properties на `:root` (`public/style.css:4-71`): поверхні `--bg`/`--surface`/`--line`, текст `--text`/`--muted`, акцент `--accent*`, статуси `--warn`/`--bad`/`--good`, мітки проєктів `--mark-0…5` (`:30-35`), токени `--tok-*` (`:38-40`), моделі `--model-0…3` (`:43-46`), шрифти й розміри (`:52-58`), відступи `--s1…s7` (`:61-67`). Темна тема перевизначає ті самі токени (`:78-99`, ADR-0004).
- **Styling approach:** один vanilla CSS-файл, підключений у `layout()` (`views/layout.js:70`). Сторінка токенів заново не оголошує (`public/style.css:1-2`), inline-стилі заборонені CSP (`.claude/rules/views.md:9`).
- **Shared primitives:** `layout()`, `esc()`, `empty()`, `icon()` у `views/layout.js`. CSS-класи вже є в `public/style.css`: `.sub` (`:232`), `.toolbar` (`:236`), `.segmented` (`:246`), `.search` (`:264`), `.stats`/`.stat` (`:300-317`), `.panel` (`:319`), `.chart*` (`:325-345`), `.spark` (`:366`), `.note`/`.empty` (`:397-411`), `.table-wrap` (`:414`), `.mark` (`:440-445`).
- **State / data-fetching:** клієнтського стану немає. Стан сторінки живе в query string (ADR-0003). `public/theme.js` тримає лише тему в `localStorage` (`agent-ops-theme`, `public/theme.js:5`) і застосовує її до першого малювання; `layout()` підключає скрипт перед стилями (`views/layout.js:69-70`).
- **Closest UI precedent:** єдиний справжній екран це заглушка `GET /` (`server.js:17-24`): `h1` + `.sub` + `empty()`. Він не передає в `layout()` параметри `source` і `home` (`views/layout.js:58-60`), тому бейдж джерела й рядок «Reading …» у футері зараз не рендеряться; шлях виводиться в `.sub` (`server.js:21`). Компоненти таблиці, стат-смуги й графіка вже є в CSS, але в коді ще не використовуються.

## Where things live / closest precedents

- Нове джерело (інший coding-агент) → `lib/<vendor>/index.js` з викликом `registerSource()` за зразком `lib/claude/index.js:14-18` і рядок імпорту в `server.js` (як `server.js:4`). Розширення контракту адаптера роадмап віддає кроку `codex-source` (`docs/roadmap.md`, крок 5).
- Новий маршрут / сторінка → `app.get(...)` у `server.js` між `:17` і `:26` за зразком `server.js:17-24`; HTML сторінки виноситься у власний `views/<page>.js`, який збирає `body` для `layout()` (роадмап, хвиля 1: `views/session-index.js`).
- Новий JSON-ендпоінт → за зразком `GET /api/health` (`server.js:13-15`), поля перелічуються явно.
- Новий UI-компонент → складається з канону `docs/design-system.md` і класів `public/style.css`; новий компонент оголошується як `NEW: <name>` і реєструється в каноні.
- Тест маршруту → `test/<feature>.test.js` за зразком `test/skeleton.test.js:5-27` (`startServer()` + `srv.text` / `srv.json`, `srv.get` для статики `:25`), очікування з диска рахує `test/oracle.js`.

## Constraints & known tech-debt

- `CLAUDE_HOME` лише читається; застосунок нічого туди не пише (ADR-0001, `AGENTS.md` «Межі»). Виняток тільки `scripts/pin-fixture-mtimes.mjs`, і він чіпає лише фікстури.
- Текст розмов не потрапляє в репозиторій, фікстури, логи й будь-куди за межі машини (`AGENTS.md` «Межі»). Фікстури тільки синтетичні.
- Нові залежності, UI-фреймворк чи збірка фронтенду, послаблення CSP або відвʼязка від `127.0.0.1` можливі лише за рішенням людини (`AGENTS.md` «Межі»).
- Тести мають проходити на Windows, macOS і Linux, тому shell-утиліт у тестах немає (`.claude/rules/tests.md:11`). Git не зберігає mtime, тож перед тестами треба запускати `pin-fixture-mtimes` (`.claude/rules/tests.md:12`).
- Борг: контракт адаптера в коментарі (`lib/sources.js:7-8`) обіцяє `listSessions()` / `readSession(id)`, але `registerSource` їх не перевіряє (`:13`), а адаптер Claude їх не реалізує. Роадмап планує інший контракт (`scan`, `readHead`, `readStats`, `readTimeline`, `readExtras`, крок 5), тож коментар застарів.
- Борг: коментар `lib/sources.js:3-5` каже, що дашборд ніколи не імпортує адаптер напряму і `server.js` при новому адаптері не змінюється. Насправді `server.js:4` імпортує `claudeHome` з адаптера й викликає його в обхід реєстру (`/api/health` `:14`, `GET /` `:21`), а новий адаптер треба дописати імпортом у `server.js` (`AGENTS.md`, «Де що лежить»).
- `docs/features/session-index/` містить лише `.size` і `.route`, специфікації ще немає. `NAV` у `views/layout.js` має один пункт.
- Відкрите питання D6 з роадмапу: швидкість першого читання сотень журналів на справжній домашній теці не перевірена.

## Reconciliation with the authored architecture doc

Окремого `docs/architecture.md` немає. Авторські джерела: `AGENTS.md` (межі, конвенції, де що лежить), `CONTEXT.md` (словник), `docs/adr/0001…0007`, `docs/design-system.md`, `docs/roadmap.md`. Карта з ними узгоджена, розходжень із кодом не знайдено. Частину рішень ADR у коді ще не втілено: сховище дашборду (0002), мемо (0006), таблиця цін (0007). Їх тут позначено як «ще не реалізовано», а не як дрейф. Усередині коду є дві розбіжності між коментарем і кодом: застарілий контракт адаптера в `lib/sources.js:7-8` і твердження про непрямий доступ до адаптера в `lib/sources.js:3-5` (обидві в Constraints).
