---
name: result-format
description: Defines how a Factory agent ends a run with one structured JSON result that is valid against its role's io-contract.json. Use at the end of every task, including failed and handed-back ones.
---

# Result format

Checked by: `output-contract` (every role).

The Factory reads **only** your final structured result. Prose outside it is ignored.

## Rules

1. Your last message contains exactly one JSON object in a ```json fenced block, valid against `output`in your role's`io-contract.json`.
2. `status`:
   - `completed` — all your gates pass locally and every AC is traced. The task moves to VALIDATING, where the Factory re-runs the gates itself.
   - `needs_rework` — another role must act first: a contract gap (`solution-architect`), a specification gap (`product-analyst`) or a gap in the brand or the design (`designer`). Fill `handback` (who, why, exact refs: the AC, the endpoint, the field, the screen — the follow-up task carries them).
   - `needs_input` — a **product question** nobody answered: behaviour, scope, a setting, a wording. You never decide it yourself and nobody answers inside the session (AskUserQuestion is refused). List it in `questions`; the run stops, the person answers, and your next attempt gets the answers as binding decisions.
   - `failed` — a technical blocker (tool error, broken environment). Explain it in `summary`.
3. `changedFiles` lists every file you added, modified or deleted. **Every path in the result** (`changedFiles`, `acTrace`, `domainRules`, `migrations`, `verified`, review `findings`) is relative to the repository root and starts with its top folder (`frontend/…`, `backend/…`, `qa/…`, `docs/…`), also when it is a file of another layer; never an absolute path or `./…`. The Quality Service checks that each traced file exists. Mark scaffolded files with `scaffoldedBy`.
4. `selfCheck` lists every gate id from your role's `validation.yaml` with its real outcome. Never report `pass` for a gate you did not run; use `skipped` and put the reason in `detail` (each entry has only `gate`, `outcome`, `detail`).
5. `skillsUsed` lists the skills you loaded. It is logged for analysis.
6. Keep `summary` factual and under 1000 characters: what changed and why, no marketing.
7. `questions` (`{ "id": "Q-1", "text": "…", "options": ["…", "…"] }`): one decision per question, with the options you see. Write it for a person who has not read your documents: say what the thing is in plain words before any id (`F-01`, `UC-5`, `Q-3`), and ask only about the product, never about the Factory's own checks. With `completed`, the analyst's and the architect's questions are shown on the approval card and must be answered before the approval counts; never leave a product question only in prose or in a document.
8. `checkDefects` (`{ "gate": "conventions", "rule": "FE-DATA-04", "file": "…", "reason": "…" }`): a finding of a gate you are sure is a defect of the **check**, not of your code (e.g. it matches a comment in generated code). Give the evidence in `reason`. Do not work around a check by changing generated files or configuration; a person decides whether to waive it.
9. **Decisions of the product owner** in your prompt are binding. Do not decide them differently, do not ask them again.

## Example (frontend-agent)

```json
{
  "taskId": "T-012",
  "runId": "R-012-2",
  "status": "completed",
  "summary": "Added room search page with date range and guests filter; results list with room cards; availability service mapped from GET /rooms/availability.",
  "changedFiles": [
    {
      "path": "frontend/src/app/feature/room-search/room-search-page.ts",
      "change": "added",
      "scaffoldedBy": "tpl-feature-page"
    }
  ],
  "acTrace": [
    {
      "acId": "AC-1",
      "status": "covered",
      "code": ["frontend/src/app/feature/room-search/room-search-page.ts"],
      "tests": ["frontend/src/app/feature/room-search/room-search-page.spec.ts"]
    }
  ],
  "domainRules": [
    {
      "ruleId": "BKG-INV-003",
      "where": [
        "frontend/src/app/shared/validators/stay-range.validator.ts",
        "frontend/src/app/shared/validators/stay-range.validator.spec.ts"
      ]
    }
  ],
  "skillsUsed": ["fe-skill-index", "tpl-feature-page", "booking-date-range-nights"],
  "selfCheck": [
    { "gate": "build", "outcome": "pass" },
    { "gate": "tests", "outcome": "pass", "detail": "42 passed" }
  ]
}
```

How an executor's `acTrace.status` and QA's `verified.outcome` meet (the same AC, two stages):

| Executor (`acTrace.status`)                                                                                     | QA (`verified.outcome`)                                                                                                     |
| --------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `covered` — its tests prove the AC                                                                              | `passed` or `failed` with black-box tests; `internal` when nothing of it shows from outside (QA names the executor's tests) |
| `partial` — only for an AC marked `verifiedBy: qa`: the unit tests reach part of it, `note` says what QA checks | `passed` or `failed` with a black-box test, never `internal`                                                                |
| `not_covered` — fails `ac-trace`; never a finished task                                                         | —                                                                                                                           |
| —                                                                                                               | `deferred` — QA cannot reach it yet; `until` names the task that makes it reachable                                         |

The backend agent adds `endpoints` (`{ "method": "POST", "path": "/bookings", "change": "added" }`) and `migrations` (`{ "revision": "0003", "path": "backend/migrations/0003_bookings_stay.ts", "reversible": true }`), as its `io-contract.json` defines.
