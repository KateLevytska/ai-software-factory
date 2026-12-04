---
name: tpl-feature-service
description: Scaffolds a data service with an httpResource list read, a typed delete, an endpoints enum, a view model and HttpTestingController tests, in a feature or in shared. Use when a task reads from or writes to the API.
---

# Feature service

Rules: FE-DATA-01 … FE-DATA-05, FE-STATE-04, FE-TEST-04.

`$SCAFFOLD` is `stack.yaml → commands.scaffold`; the prefix comes from `project.yaml → frontend.prefix` (examples use `acme`).

## Run

Run from the frontend root (`stack.yaml → paths.root`) so the project's Prettier formats the result:

```bash
$SCAFFOLD tpl-feature-service --name rooms --feature room-search --prefix acme
$SCAFFOLD tpl-feature-service --name hotels --variant shared --prefix acme
```

The command prints JSON: `created` (paths relative to `src/app`) goes into `changedFiles` with `scaffoldedBy: "tpl-feature-service"`; `next` lists the follow-up edits. It never overwrites a file and exits with `{ "error": … }` on an invalid name or a missing prerequisite — fix the input, do not create the files by hand.

## Options

- `--variant feature` (default, needs `--feature`) or `shared`.
- `--name` is the resource (plural noun), without `-service`.

## Creates

```
feature/room-search/                       (or shared/)
  services/rooms-service/rooms-service.ts       RoomsService: listResource(query), remove(id)
  services/rooms-service/rooms-service.spec.ts  idle → request with params → value; DELETE
  models/rooms-endpoint.enum.ts                 RoomsEndpoint
  models/rooms.model.ts                         RoomsViewModel
```

## Requires

The skeleton's `core/http/build-api-path.util.ts` and `apiBaseUrlInterceptor` (registered in `app.config.ts`).

## After scaffolding

1. Set the endpoint paths from the ApiContract.
2. Type the response with its model from `@shared/api/generated/api-models` (`fe-api-models`) and map it to the view model with the `parse` option of `httpResource`.
3. Add the task's methods: reads as resources, writes as typed `Observable<T>`; no subscribe, toast or navigation in the service.
4. Keep the generated test pattern: `TestBed.tick()` to start a resource request, not `whenStable()` (see `fe-testing-services`).

Generated code passes build, lint, tests and Prettier as is (checked by `verify-sandbox.mjs`). Keep it that way: extend, do not delete, the generated tests.
