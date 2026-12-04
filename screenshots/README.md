# Знімки екранів

Знімки консолі фабрики та запущених продуктів, з яких складено додатки Ж та И магістерської.

*Screenshots of the factory console and of the running products used in appendices Ж and И of the thesis.*

| Тека | Що всередині |
| --- | --- |
| `console/` | 27 знімків консолі з додатка Ж; номер у назві файлу відповідає номеру рисунка (`Zh13-…` — рис. Ж.13) |
| `console/states/` | Дошка й картки задач у послідовних станах демонстраційного прогону |
| `console/full-pages/` | Ті самі сторінки консолі на всю висоту: гейти, картка задачі, документація, лабораторія |
| `products/` | Сторінки п’яти продуктів run-13 з додатка И, кожна окремим файлом |

## Консоль (додаток Ж)

| Рисунок | Файл | Що на знімку |
| --- | --- | --- |
| Ж.1 | `console/Zh01-board-before-start.png` | Головна сторінка до запуску: фабрика на паузі, показники прогону, картки дев’яти агентів |
| Ж.2 | `console/Zh02-board-first-task-in-progress.png` | Перша задача в стані IN_PROGRESS |
| Ж.3 | `console/Zh03-board-waiting-for-owner.png` | Блок «Needs your attention»: задача P-01 чекає на рішення власника |
| Ж.4 | `console/Zh04-board-during-run.png` | Дошка під час прогону, фільтр карток за станами |
| Ж.5 | `console/Zh05-board-run-finished.png` | Завершений прогін |
| Ж.6 | `console/Zh06-new-task-dialog.png` | Створення задачі власником |
| Ж.7 | `console/Zh07-task-created-A-01.png` | Картка задачі в стані CREATED |
| Ж.8 | `console/Zh08-task-open-F-05.png` | Картка задачі в стані OPEN |
| Ж.9 | `console/Zh09-task-review-F-01.png` | Картка задачі в стані REVIEW |
| Ж.10 | `console/Zh10-run-inspector-F-01.png` | Інспектор запуску: токени, ходи, вартість, склад контексту, журнал дій |
| Ж.11 | `console/Zh11-task-rework-F-02.png` | Картка задачі в стані REWORK з причиною повернення |
| Ж.12 | `console/Zh12-task-done-B-01.png` | Картка виконаної задачі (DONE) |
| Ж.13 | `console/Zh13-code-remarks-B-12.png` | Вкладка Code: зміни коду за раундами та ремарки власника до рядків |
| Ж.14 | `console/Zh14-bug-reports-F-07.png` | Вкладка Bug reports: дефекти, знайдені тестами QA |
| Ж.15 | `console/Zh15-gate-product-spec-P-01.png` | Гейт product-spec |
| Ж.16 | `console/Zh16-gate-comment-for-agent-P-01.png` | Коментар власника для агента на гейті |
| Ж.17 | `console/Zh17-gate-brand-D-01.png` | Гейт brand |
| Ж.18 | `console/Zh18-gate-api-contract-A-01.png` | Гейт api-contract з причиною попереднього повернення |
| Ж.19 | `console/Zh19-gate-backlog-P-02.png` | Гейт backlog |
| Ж.20 | `console/Zh20-gate-theme-F-01.png` | Гейт theme |
| Ж.21 | `console/Zh21-archive.png` | Архів виконаних задач |
| Ж.22 | `console/Zh22-docs.png` | Документація: варіанти використання, доменні правила й задачі |
| Ж.23 | `console/Zh23-lab-agent-combination.png` | Лабораторія: комбінація агентів (full stack, + review, + QA, модель, зусилля) |
| Ж.24 | `console/Zh24-lab-experiment-LAB-01.png` | Експеримент у лабораторії |
| Ж.25 | `console/Zh25-lab-reviewers-test-cases.png` | Тест-кейси рецензентів |
| Ж.26 | `console/Zh26-integrations.png` | Інтеграції: GitHub, пошта, Telegram, Jira, Figma |
| Ж.27 | `console/Zh27-product-preview.png` | Попередній перегляд продукту з бренд-ресурсами власника |

## Продукти (додаток И)

| Продукт | Тека | Рисунки |
| --- | --- | --- |
| Claude A | `products/claude-A/` | И.1 — `home`, `hotels`, `hotel`, `login`; И.2 — `customer-profile`, `receptionist-desk`, `admin-hotels`, `admin-staff` |
| Codex A | `products/codex-A/` | И.3 — `home`, `hotel`, `login`, `register`; И.4 — `customer-profile`, `customer-hotel`, `receptionist-reception`, `admin-admin` |
| Claude A+D | `products/claude-A+D/` | И.5 — `home`, `hotels`, `hotel`, `register`; И.6 — `customer-profile`, `receptionist-reception`, `admin-hotels`, `admin-staff` |
| Codex A+D | `products/codex-A+D/` | И.7 — `home`, `hotels`, `hotel`, `register`; И.8 — `customer-profile`, `receptionist-reception`, `admin-hotels`, `admin-staff` |
| C (фабрика) | `products/factory-C/` | И.9 — `home`, `hotels`, `hotel`, `register`; И.10 — `customer-profile`, `receptionist-reception`, `admin-hotels`, `admin-staff` |

Назви файлів продуктів: публічні сторінки (`home`, `hotels`, `hotel`, `login`, `register`) і сторінки ролей з префіксом ролі: `customer-` (клієнт), `receptionist-` (адміністратор рецепції), `admin-` (адміністратор мережі). У теках є й сторінки, що не ввійшли до рисунків (`customer-bookings`, `admin-reports`, `admin-rooms` тощо).
