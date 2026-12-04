---
name: be-api-endpoints
description: Shows how to implement an HTTP operation of the ApiContract on the fastify-postgres stack - Fastify route with TypeBox schemas for input and every response code, problem responses, and the generated OpenAPI checked against the contract. Use when a backend task adds or changes an endpoint.
---

# Endpoints that match the contract

Rules: BE-API-01 … BE-API-05, BE-ERR-02. Gate: `api-contract` (`checks/api-contract.mjs`).

## Procedure

1. Find the operation in the `ApiContract` fragment: method, path, parameters, request body, success code, error codes. These are fixed; a gap is a handback to `solution-architect`.
2. Write TypeBox schemas in `schemas.ts` with the contract's field names (camelCase). Dates are `Type.String({ format: 'date' })`, money a decimal string.
3. Declare the route with `schema.body` / `params` / `querystring` and `schema.response` for **every** code the contract lists (BE-API-02, BE-API-03, BE-API-04).
4. The handler reads the validated input, calls one service function and replies (BE-API-01).

## Example

```ts
import type { FastifyInstance } from 'fastify';
import { Problem } from '../../core/errors.ts';
import { HttpStatus } from '../../core/http-status.ts';
import { requirePrincipal } from '../../core/security.ts';
import { book } from './service.ts';
import { Booking, BookingIn } from './schemas.ts';

/** The feature's paths, the contract's in Fastify's form (BE-CQ-19). */
enum BookingRoute {
  List = '/bookings',
}

export async function registerBookingRoutes(app: FastifyInstance): Promise<void> {
  app.post(
    BookingRoute.List,
    {
      preHandler: requirePrincipal,
      schema: { body: BookingIn, response: { 201: Booking, 401: Problem, 404: Problem, 409: Problem, 422: Problem } },
    },
    async (request, reply) => {
      const booking = await book(app.deps, request.principal, request.body as BookingIn);
      return reply.code(HttpStatus.Created).send(booking);
    }
  );
}
```

Use `app.withTypeProvider<TypeBoxTypeProvider>()` in the feature plugin so `request.body` is typed from the schema instead of the cast above.

## The browser may call it (CORS)

The web client runs on another origin (`CORS_ORIGIN`), so the browser sends a preflight before every `PUT`, `PATCH` and `DELETE` and before any request with JSON, multipart or an `authorization` header. `@fastify/cors` allows only `GET,HEAD,POST` unless told otherwise, and an `app.inject` test sends no preflight, so a missing method is seen only by a person in the browser (DEF-SEC-05).

- `src/app.ts` registers CORS once, with the configured origin only and the methods and headers listed:

  ```ts
  await app.register(cors, {
    origin: config.corsOrigin,
    methods: ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE'],
    allowedHeaders: ['authorization', 'content-type'],
  });
  ```

- An endpoint with a method or a header not in that list adds it there, in the same task.
- A test sends the browser's preflight for the new endpoint and asserts it is allowed for `CORS_ORIGIN` and not for another origin:

  ```ts
  const preflight = await app.inject({
    method: 'OPTIONS',
    url: '/me',
    headers: {
      origin: config.corsOrigin,
      'access-control-request-method': 'PATCH',
      'access-control-request-headers': 'authorization,content-type',
    },
  });
  expect(preflight.headers['access-control-allow-origin']).toBe(config.corsOrigin);
  expect(preflight.headers['access-control-allow-methods']).toContain('PATCH');
  ```

## Checklist

- Path parameters in the contract's position; query parameters with its names and required flags.
- `204` replies send nothing and declare `204` in `schema.response`.
- List endpoints take `limit` (≤ 100) and `offset`, and order by a unique key (BE-API-05).
- A `PUT`, `PATCH` or `DELETE` endpoint: its method is in the CORS list and a preflight test proves it (DEF-SEC-05).
- Run `node <factory>/factory/stacks/fastify-postgres/checks/api-contract.mjs` (stack command `checkApiContract`) before finishing.
