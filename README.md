# AI Software Factory: магістерська дисертація

Матеріали магістерської дисертації «Предметно-орієнтована AI Software Factory для розробки вебзастосунків» (КПІ ім. Ігоря Сікорського, ФІОТ, кафедра ОТ, 2026). Тут лежать прототип фабрики, результати експериментальних прогонів у режимах A, A+D і C та незалежне оцінювання отриманих продуктів.

*Materials of the master's thesis "Domain-oriented AI Software Factory for web application development" (Igor Sikorsky KPI, 2026): the factory prototype, the experiment runs in modes A, A+D and C, and the independent evaluation of the products they built.*

## Структура

| Тека | Що всередині |
| --- | --- |
| [`factory/`](factory/) | Прототип фабрики станом на 04.12.2026, разом з інтеграціями (Jira, Figma, GitHub, пошта) і Lab, над якими ще триває робота. |
| [`results/`](results/) | Результати прогонів: Claude і Codex у режимах A і A+D та прогін фабрики run-13. Для кожного режиму тут набір прогону, логи сесій агентів, маніфести, метрики, таймлайни й сам продукт. Деталі в [`results/README.md`](results/README.md). |
| [`tests/`](tests/) | Незалежне оцінювання продуктів: покриття тестами, мутаційне тестування, лінтери, дублювання, конвенції, доступність, конкурентні бронювання, а також матеріали незалежної приймальної перевірки. Деталі в [`tests/README.md`](tests/README.md). |
| [`screenshots/`](screenshots/) | Знімки екранів консолі фабрики та запущених продуктів, з яких складено додатки Ж та И магістерської. Відповідність рисунків файлам — у [`screenshots/README.md`](screenshots/README.md). |

Режими експерименту:
- **A**: один агент без знань фабрики;
- **A+D**: один агент з активами фабрики D (скелет, конвенції, скіли, перевірки, доменний пакет), але без ролей, гейтів і оркестратора;
- **C**: повна фабрика.

## Демо для рецензента

Потрібні Node.js 24 і npm, для продуктів ще Docker Desktop. Перший запуск ставить залежності (`npm ci`) і триває кілька хвилин, наступні швидші. Ctrl+C або закрите вікно терміналу все зупиняє.

| Що | Як запустити | Що відкрити |
| --- | --- | --- |
| Консоль фабрики в демо-режимі: тестовий провайдер замість моделей, нічого не витрачається, облікові записи не потрібні | `factory/start-console.sh` або подвійний клік на `factory/start-console.command`, у консолі натиснути **Start** | http://localhost:4200 |
| Готовий продукт будь-якого режиму з демо-даними | `results/start-product.sh factory-C` (або `claude-A`, `claude-A+D`, `codex-A`, `codex-A+D`) чи подвійний клік на `results/start-product.command` | адресу й облікові записи скрипт виводить у терміналі, усі разом — у [`results/README.md`](results/README.md) |

## Повторити експеримент

Прогони зі справжніми агентами потребують ще macOS, `claude` чи `codex` CLI і підписки або API-ключа, тобто витрачають ліміти моделей.

| Що | Як | Докладно |
| --- | --- | --- |
| Прогін фабрики зі справжніми агентами (режим C) | `npm run workspace:init` у `factory/`, далі оркестратор з `FACTORY_PROVIDER=subscription` або `api` | [`factory/README.md`](factory/README.md) |
| Повторний прогін A чи A+D | `./run.sh` або `start*.command` у теці набору в `results/claude-runs/` чи `results/codex-runs/` | [`results/README.md`](results/README.md) |
| Незалежне оцінювання | скрипти в `tests/` | [`tests/README.md`](tests/README.md) |

## Історія git продуктів

Кожен продукт поруч зі своєю текою має файл `*.bundle` з повною історією власного репозиторію: коміти агентів, а у фабрики ще й гілки задач і злиття. Щоб відновити історію:

```bash
git clone results/factory-runs/run-13.bundle run-13
git -C run-13 log --oneline --graph
```
