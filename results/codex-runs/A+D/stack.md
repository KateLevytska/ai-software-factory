# Stack

The stack the product is built on, by name and version. The same file goes to every mode.

| Part | Stack |
| --- | --- |
| Frontend | Angular 22.2 (zoneless, signals), PrimeNG 22.1 with `@primeuix/themes` 3, Tailwind CSS 4.3 with `tailwindcss-primeui`, TypeScript 6.0; unit tests with Vitest through the Angular unit-test builder; Node 22.12+, 24 or 26 |
| Backend | Node.js 24 and TypeScript 6.0 run natively (`--experimental-transform-types`, no build step), Fastify 5 with TypeBox schemas, Kysely 0.28 on PostgreSQL 17 (`pg` 8), Vitest 4 |
| QA | Playwright 1.56 for API and browser tests, TypeScript 6.0 |
| Ports and addresses | In `docs/owner/environment.md` of the repository |
| PrimeUI licence | The owner's key is in `frontend/src/environments/primeui-license.ts` (`export const PRIMEUI_LICENSE`, kept out of git); PrimeNG reads it through the `license` option of its configuration |
