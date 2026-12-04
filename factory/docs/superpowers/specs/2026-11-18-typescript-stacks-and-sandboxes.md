# Стеки на TypeScript і еталонні sandbox-и

Дата: 2026-11-18 · Статус: реалізовано (етап 8) · Розділи дисертації: 3.2, 3.3, 3.7, 3.8

## Чому

Джерело істини для рішень Factory — текст магістерської. Розділ 3.2: _«Серверну частину доцільно реалізувати на Node.js із TypeScript, що зменшує кількість різнорідних мов у прототипі та дозволяє використовувати спільні типи контрактів»_. Python у тексті не згадується. Тому стеки продукту Booking Factory, що лежать у тому самому репозиторії прототипу, переведено на TypeScript:

| Було                                                                  | Стало                                                                                  |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| `fastapi-postgres` (FastAPI, SQLAlchemy, Alembic, pytest, ruff, mypy) | `fastify-postgres` (Fastify 5 + TypeBox, Kysely, PostgreSQL 17, Vitest, ESLint, `tsc`) |
| `qa-pytest-playwright` (pytest + Playwright)                          | `qa-playwright` (Playwright: проєкти `api` і `e2e`)                                    |

Fastify — той самий HTTP-фреймворк, що в сервері самої Factory. Код запускається Node 24 без збірки (type stripping), як оркестратор.

> **Уточнення (етап 9).** Розділ 3.2 описує сервер самої Factory, а не продукту. Технології продукту за 2.3.3 належать рівню Project, тому текст не вимагав переходу. Рішення узгоджене з текстом (одна мова в прототипі, спільні типи контрактів) і стало доказом незалежності предметного пакета від стеку: під час заміни змінився лише рівень Project, а `factory/domains/booking/` і ядро — ні.

Що **не** змінилося: ролі Backend Agent і QA Agent, їхні гейти (`validation.yaml`), 38 і 22 правила за змістом (ідентифікатори ті самі), доменні правила `BKG-*`, один оркестратор і цикл «дефект → виправлення».

## Що додано

- **`contracts/openapi.yaml`** — спільний ApiContract: `GET /room-offers` (у форматі, який уже очікує frontend-sandbox), `POST /bookings`, `POST /auth/guest-token`, `POST /test-support/rooms`.
- **`sandbox-backend/`** — еталонний бекенд стеку: шари routes → service → repository, BKG-INV-001 через exclusion constraint `ex_bookings_room_stay` (захищає й від одночасних запитів), BKG-INV-002/003/004 у сервісах, problem details з ідентифікатором правила, міграції з `up`/`down`, тести Vitest проти PostgreSQL (у т. ч. гонка `Promise.all`).
- **`sandbox-qa/`** — набори тестера: API-тести B-01 і B-02 та браузерні сценарії T-02 … T-04; назви `'B-02 AC-2: …'`, теги правил `@BKG-INV-001`.
- **`checks/api-contract.mjs`** — порівнює OpenAPI, згенерований Fastify зі схем маршрутів, з контрактом.
- Демо-беклог оркестратора вказує на файли sandbox-ів, тож `validate.ts --backend sandbox-backend` і `--qa sandbox-qa` перевіряють реальні файли.

## Як перевірено

- Перевірки конвенцій Factory на sandbox-ах: `fastify-postgres` — 20 перевірок, 0 знахідок; `qa-playwright` — 11 перевірок, 0 знахідок.
- Структурні гейти на sandbox-ах через `validate.ts`: `output-contract`, `conventions`, `ac-trace`, `domain-trace`, `verification-trace`, `scope` — пройдено.
- Компіляція TypeScript sandbox-ів (strict) із заглушками зовнішніх пакетів — без помилок у власному коді; чиста логіка (правила дат, підрахунок ночей, сума в копійках) виконана й збігається з валідатором фронтенду.
- 43 тести оркестратора, 9 тестів перевірок обох стеків, `check:skills` — 0 помилок.

## Обмеження

1. Пакети (fastify, kysely, pg, vitest, Playwright) у середовищі розробки прототипу недоступні, тому sandbox-и ще **жодного разу не запускалися**: перший `npm install`, `npm test` і `npm run test:api` треба зробити локально, і можливі дрібні виправлення.
2. Браузерні тести шукають поля frontend-sandbox за підписами (`Check-in`, `Check-out`, `Guests`); якщо поля дат — не звичайні input, правиться лише `e2e/stay-search.page.ts`.
3. У розділі 3.7 магістерської варто одним реченням зафіксувати стек продукту Booking Factory (Node.js + TypeScript, Fastify, PostgreSQL), щоб текст і прототип збігалися.
