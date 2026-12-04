# Sandbox — `qa-playwright`

Reference QA suites of the stack profile `factory/stacks/qa-playwright`. They show what the QA Agent must produce (22 conventions, `qa-*` skills) and are the test bed on which the Factory's QA gates run for real.

Both suites are black-box tests of the running product (task Q-01 of the demo backlog):

| Project | Verifies                                       | Files                     |
| ------- | ---------------------------------------------- | ------------------------- |
| `api`   | B-01 `GET /room-offers`, B-02 `POST /bookings` | `api/*.spec.ts`           |
| `e2e`   | T-02, T-03, T-04 — the stay search screen      | `e2e/stay-search.spec.ts` |

Titles start with task and AC (`'B-02 AC-2: …'`), domain rules are tags (`@BKG-INV-001`).

## Run

Start the product first: the backend sandbox (`../sandbox-backend`, `ENABLE_TEST_SUPPORT=1`) on `API_URL` and the frontend sandbox (`../sandbox`, pointed at that backend) on `BASE_URL`.

```bash
npm install && npx playwright install chromium   # first time
API_URL=http://localhost:3000 npm run test:api
BASE_URL=http://localhost:4200 API_URL=http://localhost:3000 npm run test:e2e
npm run lint && npm run format:check && npm run check:conventions
```

Through the Factory: `API_URL=… BASE_URL=… node ../apps/orchestrator/src/validate.ts --no-frontend --qa .` runs the QA gates; failing assertions become defects of the verified tasks.

## Known gap

The browser tests locate the frontend sandbox's fields by their labels (`Check-in`, `Check-out`, `Guests`) and the `Search` button. If its date fields are not plain inputs, adjust `e2e/stay-search.page.ts` only — the specs stay as they are.
