# Tracker — session-index

> Status of every task in the epic. `implement` updates **Status** and **Step** after every
> subagent it runs (and commits them with the task), so this table shows where the run is right now.
> Status: `todo` · `in_progress` · `blocked` · `review` · `done`.
> Step: `SELECT` · `RED` · `GREEN` · `REFACTOR` · `GATE` · `REVIEW` · `COMMIT` (`—` before the task starts).
> A `blocked` row carries its reason in Step, e.g. `GATE — lint red after 3 retries`.

| # | Task | Layer | Owner | Estimate | Blocked by | Status | Step |
|---|---|---|---|---|---|---|---|
| T1 | [Оновити AGENTS.md §Межі під читання полів журналу й сховище назв](./update-agents-boundaries.md) | docs | maintainer | S | — | done | COMMIT |
| T2 | [Ізолювати AGENT_OPS_HOME і поточний час у тестах та demo, додати будівник тимчасової домашньої теки](./isolate-test-and-demo-env.md) | tests | maintainer | S | — | done | COMMIT |
| T3 | [Сканувати проєкти й сесії лише з метаданих із межею посилань](./scan-session-metadata.md) | infra | maintainer | M | T2 | done | COMMIT |
| T4 | [Звести один журнал до дозволених полів у lib/claude/journal.js](./summarize-journal-file.md) | infra | maintainer | M | T1, T2 | done | COMMIT |
| T5 | [Читати журнали через мемо в памʼяті з виселенням і лічильником читань](./memoize-journal-summaries.md) | infra | maintainer | S | T3, T4 | done | COMMIT |
| T6 | [Додати атомарне сховище власних назв lib/store.js](./add-label-store.md) | infra | maintainer | M | T1, T2 | done | COMMIT |
| T7 | [Перевіряти Host і Origin, ставити X-Frame-Options і безпечний обробник помилок](./guard-host-and-origin.md) | ports | maintainer | M | — | done | COMMIT |
| T8 | [Агрегувати період, фільтр проєкту, числа зверху й денні ряди в lib/dashboard.js](./aggregate-period-and-filter.md) | app | maintainer | M | T3, T4 | done | COMMIT |
| T9 | [Рахувати назви, ранги й кольори проєктів, спарклайни та частки моделей](./derive-projects-and-models.md) | app | maintainer | M | T8 | done | COMMIT |
| T10 | [Побудувати перелік сесій: назви, стабільний порядок, ліміт і пошук](./build-session-list-model.md) | app | maintainer | M | T9 | done | COMMIT |
| T11 | [Відрендерити числа, перемикачі, моделі, таблицю проєктів і стани сторінки](./render-overview-and-states.md) | ui | maintainer | M | T9 | done | COMMIT |
| T12 | [Відрендерити два денні графіки з легендою та підказками chart-tip.js](./render-daily-charts.md) | ui | maintainer | M | T11 | done | COMMIT |
| T13 | [Відрендерити перелік сесій із пошуком і лімітом](./render-session-list.md) | ui | maintainer | M | T10, T11 | done | COMMIT |
| T14 | [Підключити GET / до сканування, мемо, сховища, агрегації та вигляду](./wire-dashboard-route.md) | wiring | maintainer | M | T5, T6, T7, T10, T12, T13 | done | COMMIT |
| T15 | [Додати сторінку й POST-маршрут власної назви](./add-rename-flow.md) | ports | maintainer | M | T14 | done | COMMIT |
| T16 | [Перевірити наскрізно приватність, незмінність домашньої теки, оболонку й тему](./verify-boundaries-end-to-end.md) | tests | maintainer | M | T15 | done | COMMIT |
| T17 | [Додати скрипт заміру першого відкриття головної (D6)](./add-first-open-measurement.md) | tests | maintainer | S | T14 | done | COMMIT |
| T18 | [Оновити design-system і views/AGENTS.md та виконати ручні перевірки вигляду](./sync-docs-and-manual-checks.md) | docs | maintainer | S | T15 | done | COMMIT |

**Total:** 18 tasks, ~15.5 person-days.
