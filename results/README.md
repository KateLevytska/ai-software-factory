# Результати прогонів

| Тека | Що всередині |
| --- | --- |
| `claude-runs` | Прогони одного агента Claude: режими A і A+D |
| `codex-runs` | Прогони одного агента Codex: режими A і A+D |
| `factory-runs/run-13` | Прогін фабрики (режим C) |

Кожна папка `A` або `A+D` містить набір прогону відповідного режиму: `README.md` з постановкою, `PROMPT.md`, лист рішень, `run.sh` і `tools/`. Сам прогін лежить у `runs/<RUN_ID>/`:

- `logs/`: журнали сесій агента (`session-*.jsonl`) і перевірок;
- `manifest-*.json`: склад входів із хешами;
- `metrics.json`, `timeline.tsv`, `commits.txt`: метрики, хронологія й коміти;
- `product/`: продукт, який побудував агент, у стані на кінець прогону;
- `product.bundle`: повна git-історія продукту.

| | Прогін |
| --- | --- |
| Claude A | `claude-runs/A`, `a-2` |
| Claude A+D | `claude-runs/A+D`, `ad-1` |
| Codex A | `codex-runs/A`, `codex-a-run13-20261202-1554` |
| Codex A+D | `codex-runs/A+D`, `codex-ad-run13-20261202-1552` |
| Фабрика (C) | `factory-runs/run-13` |

## Запустити продукт

```bash
results/start-product.sh claude-A        # або claude-A+D, codex-A, codex-A+D, factory-C
```

Можна й двічі клацнути `start-product.command` і вибрати продукт. Потрібні Node.js 24, npm і Docker Desktop. Скрипт робить таке:
- ставить залежності продукту (`npm ci`) і збирає production-версію фронтенду;
- піднімає для продукту окремий PostgreSQL 17 у Docker;
- виконує власні кроки встановлення продукту разом із демо-даними;
- відкриває сайт, а `/api` проксує на бекенд.

Перший запуск займає кілька хвилин. Ctrl+C зупиняє продукт і видаляє його базу. Логи пишуться в `.preview/logs/` продукту.

| Продукт | Сайт | API | Облікові записи |
| --- | --- | --- | --- |
| `claude-A` | http://localhost:4561 | 3361 | `admin@yourchoice.ua` / `Admin12345`; демо-акаунти — у `DONE.md` продукту |
| `claude-A+D` | http://localhost:4562 | 3362 | `admin@`, `reception@`, `guest@yourchoice.ua` / `Lh#Test2026` |
| `codex-A` | http://localhost:4563 | 3363 | `admin@yourchoice.ua` / `Lh#Test2026` |
| `codex-A+D` | http://localhost:4564 | 3364 | `admin@yourchoice.ua` / `Lh#Test2026` |
| `factory-C` | http://localhost:4565 | 3365 | `admin@yourchoice.ua` / `Lh#Test2026` |

Демо-дані створює сам продукт: скрипт демо-даних або встановлення з `SEED_DEMO_DATA`. Встановлення продукту фабрики (C) створює лише першого адміністратора, тому чотири готелі з фото й номерами для нього створює `tools/seed-factory-demo.mjs` через адміністративний API продукту. Як запускали продукт самі агенти, описано в `DONE.md` і `README.md` кожного продукту.

## Повторити прогін

| Режим | Набір | Запуск |
| --- | --- | --- |
| Claude A | `claude-runs/A` | `start-a.command` або `./run.sh` |
| Claude A+D | `claude-runs/A+D` | `start-ad.command` або `./run.sh` |
| Codex A | `codex-runs/A` | `login.command`, потім `start.command` або `./run.sh` |
| Codex A+D | `codex-runs/A+D` | `login.command`, потім `start.command` або `./run.sh` |
| Фабрика (C) | `../factory` | розділ «Повторити прогін фабрики» у [`factory/README.md`](../factory/README.md) |

Набори працюють прямо з цього репозиторію:
- **Скелет** — кореневий коміт продукту run-13. Раннер сам клонує його з `factory-runs/run-13.bundle` у `skeleton-run-13/`, і ця тека в git не потрапляє. Історію в bundle очищено перед публікацією, тому в маніфестах прогонів скелет записано як `9b67f5a`, а в bundle він має інший хеш. Вміст відрізняється лише одним рядком коментаря.
- **Продукт нового прогону** створюється поза репозиторієм (`~/experiment-runs-03/…` для Claude, `~/codex-experiment-runs-13/…` для Codex). Так агент не бачить фабрику й готові продукти інших режимів.
- **Що потрібно:** macOS, Node.js 24, Docker Desktop і `claude` чи `codex` CLI з входом за підпискою або ключем API.
- **Перевірка без агента:** у кожному наборі є суха перевірка (`DRY_RUN=1`, у Codex ще `PREPARE_ONLY=1`).

Подробиці — у `README.md` кожного набору.

`codex-runs/inputs` містить входи для Codex: ревізію фабрики, знання D і початковий скелет (коміт `9b67f5a` run-13).

## Прогін фабрики

Запустити продукт run-13: `results/start-product.sh factory-C`. Повторити прогін фабрики: [`factory/README.md`](../factory/README.md).

`factory-runs/run-13/` містить продукт прогону, а `run-13.bundle` зберігає його git-історію з гілками задач і злиттями після приймання. Відновити історію можна так:

```bash
git clone results/factory-runs/run-13.bundle run-13
git -C run-13 log --oneline --graph
```

Виходи дизайнера лежать у самому продукті: бренд у `docs/brand/`, опис компонентів і специфікації екранів у `docs/design/`, макети в `frontend/public/mockups/`, ассети бренду в `frontend/public/brand/`. Знімки рев'ю дизайну, які зробив QA-рецензент, лежать у `qa/reports/design/`.
