# Where the knowledge is

This repository is a product skeleton. `.factory/` holds the knowledge the AI Software Factory gives its agents: defaults, the domain package, stack conventions, skills and checks. This file only says where things are and which commands exist; the rules themselves are in the files it points to. `.factory/` and `.agents/` are read-only inputs.

## Owner inputs

| Path | What it is |
| --- | --- |
| `docs/owner/brief.md` | The product brief: users, first release, constraints |
| `docs/owner/decision-sheet.md` | The owner's answers (name, brand, look, product choices) |
| `docs/owner/stack.md` | The stack by name and version |
| `frontend/public/brand/`, `frontend/public/samples/` | Photos of the owner (no logo or favicon: see the decision sheet) |
| `product.variables.yaml` | The product's variables (level 3 of 3, over the domain and global defaults) |

## Defaults and the product layer

| Path | What it is |
| --- | --- |
| `.factory/core/defaults/global.yaml` | Global defaults for every product (level 1) |
| `.factory/domains/booking/defaults.yaml` | Defaults of the booking domain (level 2) |
| `.factory/projects/hotel-booking/project.yaml` | Stack profiles, product settings, policies of this product |
| `.factory/projects/hotel-booking/domain-mapping.md` | Domain terms mapped to this product, settings of the domain rules |

## Domain package `booking`

| Path | What it is |
| --- | --- |
| `.factory/domains/booking/domain.yaml` | Package manifest |
| `.factory/domains/booking/glossary.md` | Terms |
| `.factory/domains/booking/invariants.md` | Rules with ids `BKG-*`, each with a verification scenario |
| `.factory/domains/booking/scenarios.md` | Use scenarios |
| `.factory/domains/booking/features.md` | What a product of the domain does by default |

## Stacks

| Root | Profile | Conventions | Checks |
| --- | --- | --- | --- |
| `frontend/` | `.factory/stacks/angular22-primeng-tailwind/stack.yaml` | `.../conventions/` | `.../checks/` |
| `backend/` | `.factory/stacks/fastify-postgres/stack.yaml` | `.../conventions/` | `.../checks/` |
| `qa/` | `.factory/stacks/qa-playwright/stack.yaml` | `.../conventions/` | `.../checks/`, `.../tools/` |

Each `stack.yaml` lists the stack's paths and its protected files.

## Skills

All skills are in `.agents/skills/`. Indexes: `fe-skill-index`, `be-skill-index`, `qa-skill-index`. Domain skills start with `booking-`, frontend templates with `tpl-`. Factory-wide skills (specification, backlog, contract design, screen design, brand, review, defaults) come from `.factory/core/skills/`; design tooling is in `.factory/core/design/`.

## Commands

| Root | Commands |
| --- | --- |
| `frontend/` | `npm run lint`, `npm run build`, `npm run test:ci`, `npm run check:conventions`, `npm run api:types`, `npm start` |
| `backend/` | `npm run typecheck`, `npm run lint`, `npm test`, `npm run migrate`, `npm run setup`, `npm run check:conventions`, `npm run check:contract`, `npm start` |
| `qa/` | `npm run lint`, `npm run check:conventions`, `npm run test:api`, `npm run test:e2e` |

Shared checks of the factory (code quality, duplication, import graph, product variables) are in `.factory/core/checks/`.

## Environment

Dependencies are installed; there is no network. PostgreSQL runs in Docker (`backend/docker-compose.yml`), settings in `backend/.env`. Backend on port 3000, frontend on port 4200.
