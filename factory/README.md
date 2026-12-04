# AI Software Factory

Прототип до магістерської дисертації «Предметно-орієнтована AI Software Factory для розробки вебзастосунків».

Factory керує спеціалізованими AI-агентами, які виконують задачі розробки вебзастосунків. Знання розкладено на рівні:

| Рівень                  | Тека                          | Що містить                                                                        |
| ----------------------- | ----------------------------- | --------------------------------------------------------------------------------- |
| Core                    | `factory/core/`               | ролі агентів, політики, універсальні скіли                                        |
| Domain                  | `factory/domains/<domain>/`   | предметні інваріанти, сценарії, предметні скіли (не залежать від стеку)           |
| Project → Stack Profile | `factory/stacks/<stack>/`     | перевикористовувані конвенції, скіли, шаблони й перевірки конкретного стеку       |
| Project → Local         | `factory/projects/<project>/` | конфігурація конкретного продукту: які стеки й домен підключено, префікс, команди |

Контекст агента: `C(Aᵢ, t) = C_core ∪ C_domain ∪ C_stack ∪ C_local ∪ C_task ∪ C_artifacts`, де `C_project = C_stack ∪ C_local`.

## Швидкий старт: консоль у демо-режимі

Потрібні Node.js 24 (`.nvmrc`) і npm. Демо-режим не викликає моделей: детермінований тестовий провайдер проводить демо-проєкт hotel-booking через усі стани задач і гейти, тож нічого не витрачається.

Одною командою: скрипт ставить залежності під час першого запуску, піднімає оркестратор і консоль та відкриває браузер. Ctrl+C зупиняє обидва.

```bash
factory/start-console.sh                   # або подвійний клік на factory/start-console.command (macOS)
```

Те саме вручну, у двох терміналах:

```bash
cd factory
nvm use                                    # Node 24
(cd apps/orchestrator && npm ci)
(cd apps/console && npm ci)

cd apps/orchestrator && npm start          # термінал 1: оркестратор, http://127.0.0.1:4300
cd apps/console && npm start               # термінал 2: консоль, http://localhost:4200 (/api проксується на 4300)
```

У консолі натисніть **Start**: агенти беруть задачі, а на гейтах (специфікація, бренд, контракт, беклог, тема) фабрика чекає на рішення власника. Темп демо задає `FACTORY_STEP_MS` (типово 700 мс). Режим **Manual** вимикає автоматичний запуск беклогу, а агентів можна запускати по одному з **Agent lab**. Інтеграції (Jira, GitHub, Figma, пошта, Telegram) налаштовуються на сторінці **Integrations**. Їхні налаштування зберігаються в `factory/projects/hotel-booking/integrations/`, ця тека в git не потрапляє. Без налаштованої пошти листи лише записуються в `integrations/email.log`. Знімки екранів консолі є в [`../screenshots/`](../screenshots/).

## Повторити прогін фабрики (режим C, як run-13)

```bash
cd factory
npm run workspace:init                     # репозиторій продукту workspace/hotel-booking-app зі скелетів стеків
cp workspace/hotel-booking-app/backend/.env.example workspace/hotel-booking-app/backend/.env
(cd apps/orchestrator && npm ci)
cd apps/orchestrator && FACTORY_PROVIDER=subscription FACTORY_DB=run.db npm start   # або FACTORY_PROVIDER=api ANTHROPIC_API_KEY=…
cd apps/console && npm start               # другий термінал, далі Start у консолі
```

Вхід фабрики — бриф `factory/projects/hotel-booking/brief.md`. Рішення власниці, які вона ухвалила на гейтах run-13, записано в листі рішень [`../results/claude-runs/A+D/decision-sheet.md`](../results/claude-runs/A+D/decision-sheet.md). Фабрика сама піднімає базу продукту (Docker) і запускає продукт у **Product preview**. Тека `factory/` містить фабрику станом на 04.12.2026, а її оновлювали і під час run-13. Тому новий прогін повторює процес, а не дає побайтово той самий продукт. Продукт run-13 та його історія лежать у [`../results/factory-runs/`](../results/factory-runs/). Подробиці про змінні середовища — у розділі «Справжні агенти» нижче.

## Стан

- [x] Етап 1 — роль Frontend Agent і стандарт стеку `angular22-primeng-tailwind`
- [x] Етап 2 — скіли-конвенції (18 скілів + `fe-skill-index`)
- [x] Етап 3 — 11 скілів-шаблонів, генератор `scaffold/` і `sandbox/` (Angular 22.2)
- [x] Етап 4 — Domain Package `booking` v0.1, 4 booking-скіли, 34 перевірки конвенцій, демо-фіча `stay-search`
- [x] Етап 5 — оркестратор, консоль і справжній Quality Service: 10 гейтів `validation.yaml` виконуються на робочому каталозі фронтенду
- [x] Етап 6 — роль Backend Agent, стек-профіль бекенду (38 правил, 20 перевірок, 9 скілів), 3 серверні доменні скіли; один оркестратор планує frontend- і backend-задачі ([спека](docs/superpowers/specs/2026-11-18-backend-agent-design.md))
- [x] Етап 7 — роль QA Agent і QA-стек (22 правила, 11 перевірок, 5 скілів): API- і браузерні тести як чорна скринька; дефект повертає готову задачу в REWORK, після виправлення QA перевіряє знову ([спека](docs/superpowers/specs/2026-11-18-qa-agent-design.md))
- [x] Етап 8 — за магістерською (3.2: Node.js + TypeScript) стеки бекенду й тестера переведено на TypeScript: `fastify-postgres` і `qa-playwright`; спільний контракт `contracts/openapi.yaml`, еталонні `sandbox-backend/` і `sandbox-qa/` ([спека](docs/superpowers/specs/2026-11-18-typescript-stacks-and-sandboxes.md))
- [x] Етап 9 — ролі Product Analyst, Solution Architect і Review Agent (усі 6 ролей розділу 2.4.1): baseline P-01 → A-01 → P-02 з human gates, беклог створює оркестратор після затвердження декомпозиції; версії артефактів; handback маршрутизується до архітектора чи аналітика; Review Agent — рівень Q_agent у стані REVIEW ([спека](docs/superpowers/specs/2026-11-18-analyst-architect-review-agents.md))
- [x] Етап 10 — надійність і відтворюваність за розділами 3.2, 3.4, 3.5.1 і 2.6.1: ревізія Git і diff у кожному Run, ключі ідемпотентності команд, відновлення незавершених задач після перезапуску, поля `agent` і `status` у подіях ([спека](docs/superpowers/specs/2026-11-18-reliability-git-events.md))
- [x] Етап 11 — справжні агенти: Agent Runtime на Claude Agent SDK (API-ключ або підписка Claude Code), модель за роллю, права на запис лише в межах ролі, порожній репозиторій продукту `workspace/hotel-booking-app` ([спека](docs/superpowers/specs/2026-11-19-real-agents.md))
- [x] Етап 12 — продукт наживо (Product preview) й описи задач ([спека](docs/superpowers/specs/2026-11-19-product-preview.md))
- [x] Етап 13 — за висновками першого прогону (run-1): апрув із питаннями й журналом рішень, стан TESTING (QA на кожну задачу), стекові рев'юери, дизайнер і бренд-ресурси, гілка, worktree і pull request на задачу, паралельні ролі, межі інструментів агента, облік токенів і часу
- [x] Етап 14 — за висновками run-2: агентам дозволено запускати скрипти стеку, хук читає команди, а не текст; тестова база на кожну задачу; API-типи генерує фабрика; питання агента й handback без адресата стають питаннями до людини; задачі вручну й пріоритет; бренд D-01 з пікерами кольорів, своїм лого й макетом
- [x] Етап 15 — підготовка run-3: скелет проходить власні гейти (lint бекенду, prettier на порожніх теках) і `init-workspace` перевіряє це сам; повтор тих самих зауважень без змін одразу йде людині; назви скілів унікальні в межах стеку
- [x] Етап 16 — середовище — справа фабрики (run-3): сама обирає Node 24 і дає його гейтам, агентам і preview; сама піднімає базу продукту, створює її, зупиняє залишки інших прогонів на портах; збій середовища не витрачає переробку, а заблоковані через нього задачі продовжуються самі
- [x] Етап 17 — кейси run-3: ліміт лише змістовних переробок, повтор рев'ю без агента, гейт покриття, формат selfCheck, effort за пріоритетом і переробками, усі агенти в New task, фільтр станів на дошці, waiver двома кнопками, три правила конвенцій стали автоматичними
- [x] Етап 18 — наступна ітерація після run-3: беклог окремо від дошки (CREATED у вкладці Backlog, OPEN замість READY — фабрика відкриває задачу сама), тестування окремою колонкою (READY_TO_TEST → IN_TEST, DONE автоматично), мобільна дошка без горизонтального скролу, вкладки Console і API docs (контракт і запити до запущеного бекенду), екран Tablet у Product preview, префікс `F-nn` фронтенду, правила `review-evidence` у скілі рев'юерів, розбір shell-команд з урахуванням лапок, один вигляд шляхів у результатах агентів
- [x] Етап 19 — якість коду й контроль QA: правила FE-CQ / BE-CQ / QA-CQ (без вкладених `@if`, enum замість `as const`, ESLint `max-depth`, `complexity`, `max-params`), lint-on-save для агентів, свій генератор API-моделей, QA з результатами `internal`/`deferred` і лімітом вартості перевірки (`FACTORY_MAX_QA_USD`), пауза фабрики на ліміті провайдера, погодження іконок дизайнером, у консолі — Schemas і готовність ендпоінтів в API docs, пошук на дошці, дії з картки в беклозі
- [x] Етап 20 — імена, вкладеність, чисті функції: FE-CQ-09/10, BE-CQ-08/09, QA-CQ-05, `id-length`, `no-shadow`, `max-nested-callbacks`, `no-param-reassign`; `tools/short-names.mjs`; консоль переписана за правилами (сервіси для логіки, чисті хелпери, сигнали замість DOM), оркестратор без однолітерних імен (`npm run lint` показує, що лишилось у структурі)

## Що де лежить

| Шлях                                                     | Зміст                                                                                                                                      |
| -------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `factory/core/agents/frontend-agent/`                    | роль Frontend Agent: інструкція, контракт входу/виходу, quality gates                                                                      |
| `factory/core/agents/backend-agent/`                     | роль Backend Agent: інструкція, контракт (+ `endpoints`, `migrations`), 12 гейтів                                                          |
| `factory/core/agents/qa-agent/`                          | роль QA Agent: інструкція, контракт (`verified`, `defects`), 11 гейтів (`suite`, `defect-evidence`)                                        |
| `factory/core/agents/product-analyst/`                   | роль Product Analyst: специфікація (`specification`) і декомпозиція (`backlog`); гейти узгодженості, human gates `product-spec`, `backlog` |
| `factory/core/agents/solution-architect/`                | роль Solution Architect: `contract`, `dataModel`, поправки контракту з аналізом впливу; гейти `contract-coverage`, `rule-enforcement`      |
| `factory/core/agents/review-agent/`                      | роль Review Agent (Q_agent): рецензія змін виконавця за `review`-правилами, доменними правилами й архітектурою; лише читання               |
| `factory/core/skills/`                                   | універсальні скіли (`result-format`, `ac-traceability`, `spec-writing`, `backlog-decomposition`, `api-contract-design`, `code-review`)     |
| `factory/stacks/angular22-primeng-tailwind/conventions/` | 92 правила стеку, по файлу на розділ                                                                                                       |
| `…/skills/`                                              | 18 скілів-конвенцій, `fe-skill-index`, 11 скілів-шаблонів                                                                                  |
| `…/scaffold/`                                            | генератор шаблонів, тести, `verify-sandbox.mjs`                                                                                            |
| `…/checks/`                                              | 34 детерміновані перевірки конвенцій, `enforcement.json`, фікстури                                                                         |
| `factory/domains/booking/`                               | словник, 8 інваріантів `BKG-*`, сценарії, 4 доменні скіли (без прив'язки до стеку)                                                         |
| `factory/projects/hotel-booking/`                        | конфігурація продукту, бриф (`brief.md`, вхід аналітика) та відповідність термінів домену готелю                                           |
| `factory/stacks/fastify-postgres/`                       | стек бекенду (Fastify, Kysely, PostgreSQL, Vitest): 38 правил, 20 перевірок `checks/run.mjs`, `checks/api-contract.mjs`, 9 скілів `be-*`   |
| `factory/stacks/qa-playwright/`                          | стек QA (Playwright: API і браузер): 22 правила, 11 перевірок `checks/run.mjs`, 5 скілів `qa-*`                                            |
| `sandbox/`                                               | еталонний застосунок стеку (Angular 22.2) з демо-фічею `stay-search`                                                                       |
| `sandbox-backend/`                                       | еталонний бекенд стеку `fastify-postgres`: `GET /room-offers`, `POST /bookings` (BKG-INV-001 через exclusion constraint), Vitest           |
| `sandbox-qa/`                                            | еталонні набори тестера: API (B-01, B-02) і браузер (T-02 … T-04)                                                                          |
| `contracts/openapi.yaml`                                 | спільний ApiContract sandbox-ів                                                                                                            |

## Перевірка валідності фронтенду (Quality Service)

Quality Service (`apps/orchestrator/src/quality/`) незалежно від самозвіту агента виконує гейти `factory/core/agents/frontend-agent/validation.yaml`:

| Гейт                               | Що перевіряє                                                                                          |
| ---------------------------------- | ----------------------------------------------------------------------------------------------------- |
| `output-contract`                  | результат агента валідний за `io-contract.json#/output`, належить цій задачі й запуску                |
| `build`, `lint`, `format`, `tests` | команди стек-профілю (`stack.yaml → commands`) у корені фронтенду                                     |
| `coverage-new-files`               | покриття рядків кожного зміненого `.ts` ≥ `qualityGates.coverageNewFiles` (Istanbul JSON або lcov)    |
| `conventions`                      | 34 детерміновані перевірки `checks/run.mjs --json`                                                    |
| `ac-trace`                         | кожен AC задачі має статус `covered`, наявний код і наявний `.spec.ts`                                |
| `domain-trace`                     | кожне правило домену задачі (`BKG-*`) указане в `domainRules` і назване хоча б в одному тесті         |
| `scope`                            | змінені файли лише в `frontend/`, без змін конфігурації якості (`eslint`, `tsconfig`, `package.json`) |

Якщо `build` не пройшов, `tests` і `coverage-new-files` пропускаються; невалідний контракт пропускає всі інші гейти. Результати команд повторно використовуються, доки вміст робочого каталогу не змінився. Діагностика гейтів, що впали, стає зворотним зв'язком REWORK.

```bash
cd sandbox && npm ci && cd ..                              # один раз
npm run validate:frontend                                  # sandbox, усі задачі демо-беклогу
node apps/orchestrator/src/validate.ts --task T-02         # одна задача
node apps/orchestrator/src/validate.ts --frontend <шлях>   # інший фронтенд цього стеку
node apps/orchestrator/src/validate.ts --backend <шлях до backend/> --contract <openapi.yaml>
API_URL=… BASE_URL=… node apps/orchestrator/src/validate.ts --qa <шлях до qa/>
cd apps/orchestrator && npm run start:real                 # оркестратор + консоль зі справжніми гейтами
```

Звіт зберігається в `reports/validation-<час>.json`. Один оркестратор обслуговує всі ролі з `project.yaml → stackProfiles`; гейти кожної ролі — з її `validation.yaml`. Без `FACTORY_FRONTEND` / `FACTORY_BACKEND` / `FACTORY_QA` гейти відповідної ролі сценарні (демо-режим).

## Справжні агенти

```bash
npm run workspace:init                     # порожній репозиторій продукту + npm ci у frontend/, backend/, qa/
npm run workspace:init -- --github         # те саме + приватний репозиторій на GitHub (gh auth login): задачі стають pull request
cp workspace/hotel-booking-app/backend/.env.example workspace/hotel-booking-app/backend/.env
(cd workspace/hotel-booking-app/backend && npm run db:up)
cd apps/orchestrator && npm install        # встановлює @anthropic-ai/claude-agent-sdk

FACTORY_PROVIDER=api ANTHROPIC_API_KEY=sk-ant-… npm start   # оплата за токени, точна вартість кожного Run
FACTORY_PROVIDER=subscription npm start                      # через вхід у Claude Code на цьому комп'ютері
```

| Змінна                 | Значення                                                                            |
| ---------------------- | ----------------------------------------------------------------------------------- |
| `FACTORY_PROVIDER`     | `fake` (за замовчуванням), `api`, `subscription`                                    |
| `FACTORY_WORKSPACE`    | репозиторій продукту; за замовчуванням `workspace/hotel-booking-app`                |
| `FACTORY_MODEL_<ROLE>` | модель ролі, напр. `FACTORY_MODEL_BACKEND_AGENT=opus`; інакше `model:` з `agent.md` |
| `FACTORY_MAX_RUN_USD`  | стеля вартості одного Run (за замовчуванням 5)                                      |
| `FACTORY_CONCURRENCY`  | паралельні Run; за замовчуванням 4, по одному агенту на роль                        |
| `FACTORY_ISOLATION`    | `worktree` (за замовчуванням): гілка й робоча копія на задачу; `shared`: одна копія |
| `FACTORY_TESTING`      | `off` вимикає тестування (READY_TO_TEST, IN_TEST: QA на кожну задачу)               |
| `FACTORY_DB`           | файл сховища, щоб історія переживала перезапуск                                     |
| `FACTORY_PREVIEW`      | `auto` (за замовчуванням): запустити продукт разом з оркестратором; `manual`; `off` |

### Як іде задача

`CREATED (беклог) → OPEN → IN_PROGRESS → VALIDATING → REVIEW → READY_TO_TEST → IN_TEST → DONE`. Агент працює у власній гілці `task/<id>-…` (git worktree поруч із репозиторієм, `workspace/.worktrees/`); після кожного Run — коміт. Коли гейти пройдено, гілка публікується як pull request (GitHub, якщо є `origin` і `gh`; інакше локально), стековий рев'юер залишає висновок, гілка зливається в `main`, і QA перевіряє задачу на запущеному продукті. Невдача на будь-якому кроці повертає задачу в REWORK з причиною; після ліміту автопереробок — BLOCKED.

Людина вирішує у трьох випадках (стан WAITING): апрув гейта (специфікація, контракт, backlog, бренд, тема) з відповідями на питання агента; питання агента посеред роботи; заява агента, що перевірка помилкова. З картки дошки можна додати нотатку, повернути на доопрацювання, продовжити чи перевідкрити задачу.

Свою задачу для конкретного агента додає кнопка **New task** над дошкою: агент, вид роботи (за ним агент отримує скіли), що і навіщо, критерії приймання, залежності, пріоритет. Вона проходить той самий цикл, має id `H-nn` і рахується окремо. Пріоритет (High / Medium / Low) змінюється на картці й на сторінці задачі: серед готових задач однієї ролі першою береться вища; залежності важать більше.

Бренд (D-01) приймається на картці з макетом сторінки продукту: кожен колір палітри — пікер, свій логотип чи фавікон можна завантажити замість дизайнерських; макет перемальовується одразу. Змінені кольори й файли стають рішеннями для теми та всіх наступних Run.

Бренд-ресурси (логотип, фавікон, фото): покладіть у `factory/projects/hotel-booking/assets/` до `workspace:init` або завантажте в консолі (Product preview → Brand assets) до Start.

### Продукт наживо

Зі справжніми агентами оркестратор сам запускає продукт, який вони будують: бекенд (`npm run dev`, http://localhost:3000, перед стартом `npm run migrate`) і фронтенд (`ng serve`, http://localhost:4201) з `workspace/hotel-booking-app`. Обидва перезавантажуються самі, коли агент зберігає файл. Продукт працює з `main`: після кожного злиття задачі застосовуються нові міграції, а сервер, що впав, перезапускається.

Консоль → **Product preview**: сайт у фреймі (desktop / mobile), стан і логи обох серверів, Start / Restart / Stop. Ті самі адреси отримують гейти QA (`API_URL`, `BASE_URL`). Порти: `PREVIEW_BACKEND_PORT`, `PREVIEW_FRONTEND_PORT`.

## Вимоги

Node 24 (`.nvmrc`): Angular CLI 22.2 потребує ≥ 22.22.3 / 24.15.

## Команди

```bash
npm run check:skills   # валідація всіх SKILL.md , конвенцій і посилань
npm test               # тести інструментів
```

## Формат скілів

Кожен скіл — тека з `SKILL.md` (frontmatter `name`, `description`) і необов'язковими `references/`, `templates/`, `scripts/`. Формат сумісний із Claude Code / Claude Agent SDK: під час запуску Agent Runtime копіює роль і потрібні скіли в `.claude/` робочого каталогу.
