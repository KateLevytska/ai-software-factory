# Product repository of the AI Software Factory

The product's name, like every other value of the product, lives only in `product.variables.yaml` (`identity.name`): this file never spells it.

Created by `tools/init-workspace.mjs` from the stack skeletons, without features. The Factory's agents build the product here:

| Path | Who writes it |
| --- | --- |
| `docs/product/` | product-analyst (specification, backlog) |
| `docs/architecture/`, `contracts/openapi.yaml` | solution-architect |
| `frontend/` | frontend-agent (Angular 22, PrimeNG, Tailwind) |
| `backend/` | backend-agent (Fastify, Kysely, PostgreSQL) |
| `qa/` | qa-agent (Playwright API and browser tests) |

The first commit is the starting revision of every run; each run records its revision and diff.
