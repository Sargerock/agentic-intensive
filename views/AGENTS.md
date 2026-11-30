# views/

Карта HTML-шару. Сторінки рендерить сервер: кожна це рядок HTML, загорнутий у `layout()`. Фреймворка, гідратації та збірки фронтенду немає.

## Файли й експорти

`views/layout.js` це каркас. Він експортує чотири функції:

- `esc(value)`: екранує `&`, `<`, `>` і `"`. `null` та `undefined` стають порожнім рядком.
- `layout({ title, body, nav, head, current, source, home })`: повертає готовий документ від `<!doctype html>`: шапка з бренд-знаком, бейджем джерела (`source`) і навігацією, футер зі шляхом, який читаємо (`home`). `current` це href поточної сторінки в навігації, за замовчуванням `/`. `nav` і `head` за замовчуванням порожні; розділи навігації лежать у масиві `NAV` усередині файла.
- `empty(message)`: абзац `<p class="empty">` для порожнього стану.
- `icon(name, label)`: inline `<svg>` з прихованого спрайта іконок (`ICONS` у тому ж файлі). Декоративна за замовчуванням; `label` робить її значущою для скрінрідера. Нову іконку додають у `ICONS`, а не інлайнять у сторінці.

`views/session-index.js` це тіло головної сторінки:

- `renderDashboard(model)`: числа, моделі, два графіки, проєкти й перелік сесій із готової моделі.
- `renderState(state, { home, unreadableProjects })`: замість дашборду для станів `missing`, `empty` і `unreadable`.
- `DASHBOARD_HEAD`: тег скрипта підказок для `head`.
- `queryString(params, overrides)`: адреса лише з відомих параметрів `days`, `project`, `limit`, `q`; типові значення пропускаються.
- `titleHtml(session)`, `projectNameHtml(project)`: назва сесії та назва проєкту з позначкою похідного шляху.

`views/rename.js` це сторінка власної назви: `renderRename({ session, value, error, action, back })` і `renderSessionNotFound({ back })`.

Бренд-знак це inline SVG, той самий рядок іде у favicon як `data:` URI; зовнішніх ресурсів шапка не тягне. У `<head>` перед стилями підключено `public/theme.js`: він ставить `data-theme` на `<html>` з `localStorage` до першого кадру, а кнопка `data-theme-toggle` в навігації перемикає тему; подвійний клік повертає системну. `public/chart-tip.js` показує підказки графіків і вставляє лише текст.

## Залежності

Шар не імпортує `lib/*` і про джерела сесій не знає: сторінки отримують готові дані. `layout.js` не імпортує нічого; `session-index.js` бере з нього `esc`, `empty` та `icon`; `rename.js` бере `esc` та `icon`, а з `session-index.js` `titleHtml` і `projectNameHtml`.

Єдиний споживач це `server.js`: функція `page()` загортає body у `layout()` для маршрутів `GET /`, `GET /sessions/:id/rename` і `POST /sessions/:id/rename`. Нова сторінка йде тим самим шляхом: рядок → `layout()` → `res.send()`.

## Стилі

`public/style.css` віддає `express.static` у `server.js`. `layout()` лише посилається на `/style.css` рядком у `<head>`; імпорту стилів у JS немає. Токени, інвентар компонентів і конвенції описує `docs/design-system.md`; нова сторінка складається з класів, які там перелічені, а нові токени в сторінці не оголошує.

## Конвенції

Як писати сторінки, лежить у `.claude/rules/views.md`. Claude Code підтягує це правило сам на файлах `views/**/*.js`; якщо твій інструмент правил не читає, відкрий його явно.
