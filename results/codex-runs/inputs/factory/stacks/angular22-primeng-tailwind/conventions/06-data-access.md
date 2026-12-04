# FE-DATA — Data access

[← FE-STATE](05-state.md) · [Index](README.md) · [FE-HTTP →](07-http-interceptors.md)

Stack `angular22-primeng-tailwind` · 7 rules (5 auto, 2 review). Legend and terms: [Index](README.md#legend).

### FE-DATA-01 · auto

Base URL comes from `environments/` (`environment.apiBaseUrl`), and so does every other host the client reaches (`environment.mapsUrl`). No hard-coded hosts.

- **Fixed:** two hard-coded base URLs in `shared/models/api.ts`.

### FE-DATA-02 · auto

Endpoint paths live in one `<Area>Endpoint` **enum** per area (`models/<area>-endpoint.enum.ts`), each the ApiContract's own path with its placeholders (`HotelEndpoint.Item = '/hotels/{id}'`); a service builds a URL only from it with the skeleton's `buildApiPath(HotelEndpoint.Item, { id })` (`core/http/build-api-path.util.ts`), never by joining strings. One area, one enum: an operation is named once, in the area that owns it.

- **Kept:** enum `API_ENDPOINTS`.
- **Fixed (run-3):** the first statement of this rule asked for a constant object `as const`, against the reference.

### FE-DATA-03 · auto

Request/response types come from `shared/api/generated/` (OpenAPI); feature models are mapped from them in the service. No `any`.

- **Fixed:** 58 `any`, `Observable<any>` in `AuthService`.

### FE-DATA-04 · auto

Services never add auth headers or base URLs by hand; interceptors do (FE-HTTP): the skeleton's `apiBaseUrlInterceptor` (`core/http/`) puts `environment.apiBaseUrl` before every API path, so no service holds a `baseUrl` or imports `environment` (run-8: 14 services each held one).

- **Fixed:** `getAuthOptions` used 46 times.

### FE-DATA-05 · review

Services return typed `Observable<T>` (or resources); they do not subscribe, show toasts or navigate.

### FE-DATA-06 · auto

The mechanical part of FE-DATA-05, checked: a service outside `core/` and `shared/services/` neither injects `Router`, `MessageService`, `ToastService` or `ConfirmService` nor calls `.subscribe(`. It returns a typed `Observable` or a resource; the page subscribes, navigates and shows the toast.

### FE-DATA-07 · review

Test mode: while the backend of a frontend task is not ready, the frontend runs on **mocks of the API contract**, written by the frontend agent. Mock responses live in `src/mocks/<area>.mocks.ts`, typed by `shared/api/generated/api-models` and built from `contracts/openapi.yaml` (its examples; otherwise values valid against the schema, enums from the generated enums, errors as the contract's problem body). `core/http/mock.interceptor.ts` answers API requests from them and passes anything else on. It is registered only in the `mock` configuration (`environment.mock.ts` with `useMocks: true`, `angular.json` → `configurations.mock`, `npm run start:mock`). Only `core/http/mock.interceptor.ts` imports from `mocks/` — no page, service or component does — and only the `mock` configuration registers it, so the production build contains none of it. When the backend is ready, the same screens work against it unchanged.

- **Added (21.11, Agent lab):** the owner's decision — the frontend is tested on contract mocks it makes itself, not on a mock server of the Factory.

---

[← FE-STATE](05-state.md) · [Index](README.md) · [FE-HTTP →](07-http-interceptors.md)
