# Backend Agent і один оркестратор для всіх ролей

Дата: 2026-11-18 · Статус: реалізовано (етап 6) · Розділи дисертації: 2.3.3, 2.4, 2.5.3, 3.3, 3.8

> **Оновлено того ж дня:** за розділом 3.2 магістерської (Node.js + TypeScript) Python-стеки цієї спеки замінено на `fastify-postgres` і `qa-playwright`; роль, гейти й доменні правила не змінилися. Див. [2026-11-18-typescript-stacks-and-sandboxes.md](2026-11-18-typescript-stacks-and-sandboxes.md).

## Мета

Додати до Factory другу виконавчу роль — **Backend Agent** — так, щоб:

1. одна роль = один набір артефактів у `factory/core/agents/<role>/` (інструкція, контракт входу/виходу, гейти), як у Frontend Agent;
2. знання стеку бекенду жили в окремому стек-профілі `fastapi-postgres` рівня Project (C_stack), а знання домену — у Domain Package `booking` без прив'язки до стеку;
3. **один оркестратор** планував задачі всіх ролей з одного беклогу, з міжрольовими залежностями, а Quality Service перевіряв кожну роль її власними гейтами.

## Рішення

### 1. Роль `backend-agent`

| Файл                                         | Зміст                                                                                                                                                                                                                    |
| -------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `factory/core/agents/backend-agent/agent.md` | інструкція: вхід (задача, AC, фрагмент OpenAPI, інваріанти `BKG-*`), порядок роботи від контракту, інваріанти — обмеженнями БД, межі (лише `backend/`, без встановлення пакетів), таблиця handback архітектору/аналітику |
| `io-contract.json`                           | вихід = контракт фронтенду + `endpoints` (реалізовані операції API) і `migrations` (ревізії Alembic)                                                                                                                     |
| `validation.yaml`                            | 12 гейтів: `output-contract`, `lint`, `format`, `typecheck`, `migrations`, `tests` (needs `migrations`), `coverage-new-files` (needs `tests`), `conventions`, `api-contract`, `ac-trace`, `domain-trace`, `scope`        |

Сервер — авторитет для доменних правил: те, що фронтенд лише пояснює, бекенд гарантує, зокрема за конкурентних запитів (BKG-INV-001 — exclusion constraint PostgreSQL, а не «прочитати й перевірити в Python»).

### 2. Стек-профіль `fastapi-postgres`

- `stack.yaml`: Python 3.13, FastAPI, async SQLAlchemy 2 + asyncpg, Alembic, Pydantic v2, pytest, ruff, mypy, менеджер `uv`; команди гейтів; шаблон тестових файлів `test_*.py`; що вимірює покриття (`app/**`); захищені файли (`pyproject.toml`, lock-файли, конфігурація якості).
- `conventions/`: **38 правил** у 8 розділах (BE-STRUCT, BE-API, BE-DATA, BE-MIG, BE-ERR, BE-SEC, BE-TEST, BE-CODE), 27 автоматичних. Шари router → service → repository; заборонено запис без атомарної перевірки перетину, проковтнуті винятки, наївний час і пошук без фільтра власника.
- `checks/run.mjs`: **20 детермінованих перевірок** на Node (Python-оточення не потрібне), `enforcement.json` для всіх 27 auto-правил, тести на фікстурах `bad.mjs` / `good.mjs`.
- `checks/api_contract.py`: порівнює OpenAPI застосунку з `ApiContract` — шляхи, методи, параметри, тіло запиту, коди успіху та задекларовані коди помилок (BE-API-04).
- 9 скілів `be-*`: індекс, структура, ендпоінти, моделі й репозиторії, транзакції й обмеження, міграції, помилки (RFC 9457), власність і ролі, тести.

### 3. Domain Package `booking`: серверні скіли

`booking-reservation-integrity` (INV-001, INV-002), `booking-period-validation` (INV-003, INV-004), `booking-lifecycle-ownership` (LC-001, AUTH-001, REV-001, EVT-001). Вони описують **що** має виконуватися на сервері, без слів стеку; **як** — у скілах `be-*`.

### 4. Один оркестратор

```
                     ┌──────────── Orchestrator (один) ─────────────┐
 backlog B-01 … T-06 │ δ(S, agent, quality, human) · залежності       │
                     │ concurrency · бюджет запуску · журнал подій    │
                     └──────┬───────────────────────────┬────────────┘
                 ContextBuilder(role)              Quality[role]
            stacks: project.yaml → stackProfiles   frontend-agent: validation.yaml FE
            fe-skill-index | be-skill-index        backend-agent:  validation.yaml BE
            доменні скіли клієнта | сервера        Scripted | Workspace(layer root)
```

- Ролі та їхні стеки читаються з `project.yaml → stackProfiles`; задача ролі без Quality Service не запускається.
- `ContextBuilder` обирає індекс скілів і доменні скіли за шаром ролі (клієнт / сервер) і визначає рівень джерела за розташуванням файлу.
- Ліміт автоматичних REWORK — з `validation.yaml` ролі задачі.
- Залежність гейтів задається в `validation.yaml` полем `needs`, а не в коді.
- Демо-беклог: `B-01` (API доступності), `B-02` (бронювання без перетинів, перша спроба падає на гейті `tests` → REWORK), `T-03` залежить від `T-01` і `B-01`.

## Як перевірено

- 35 тестів оркестратора (`npm test` у `apps/orchestrator`), зокрема: обидві ролі в одному прогоні; `T-03` стартує після `B-01`; бекенд-гейти на тимчасовому `backend/` (pytest-файли, lcov-покриття, маркери `@pytest.mark.rule`); провал міграцій пропускає тести; захист `pyproject.toml`; контекст бекенд-задачі без `fe-*` скілів.
- 4 тести перевірок конвенцій бекенду (`factory/stacks/fastapi-postgres/checks/run.test.mjs`).
- `npm run check:skills` для нових файлів: 0 помилок.

## Обмеження та наступні кроки

1. **Немає backend-sandbox.** Справжні гейти бекенду (`ruff`, `mypy`, `alembic`, `pytest`, `api_contract.py`) ще не запускалися на реальному коді; у демо вони сценарні. Наступний крок — `backend-sandbox/` на FastAPI + PostgreSQL з демо-фічею бронювання та `docker compose` для БД.
2. Немає шаблонів `tpl-*` і генератора для бекенду.
3. `api_contract.py` вимагає PyYAML в оточенні продукту для YAML-контракту.
4. Агенти все ще імітовані (`FakeProvider`); справжній Agent Runtime — окремий етап.
