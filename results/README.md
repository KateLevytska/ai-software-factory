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

`codex-runs/inputs` містить входи для Codex: ревізію фабрики, знання D і початковий скелет (коміт `9b67f5a` run-13).

## Прогін фабрики

`factory-runs/run-13/` містить продукт прогону, а `run-13.bundle` зберігає його git-історію з гілками задач і злиттями після приймання. Відновити історію можна так:

```bash
git clone results/factory-runs/run-13.bundle run-13
git -C run-13 log --oneline --graph
```

Виходи дизайнера лежать у самому продукті: бренд у `docs/brand/`, опис компонентів і специфікації екранів у `docs/design/`, макети в `frontend/public/mockups/`, ассети бренду в `frontend/public/brand/`. Знімки рев'ю дизайну, які зробив QA-рецензент, лежать у `qa/reports/design/`.
