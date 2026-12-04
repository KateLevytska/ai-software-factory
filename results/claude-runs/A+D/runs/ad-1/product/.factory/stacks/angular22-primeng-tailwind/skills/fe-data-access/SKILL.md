---
name: fe-data-access
requires:
  - fe-api-models
  - fe-state-signals
description: Shows how feature services reach the backend on this stack - environment base URL, one endpoint enum per area, generated OpenAPI types mapped to view models, httpResource for reads and typed Observables for writes. Use whenever code calls the API or adds an endpoint.
---

# Data access

Rules: FE-DATA-01 … FE-DATA-05, FE-STATE-04.

## Pieces

| Piece                               | Where                                                                                                                                  | Rule                   |
| ----------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Base URL                            | `environment.apiBaseUrl`, added by the skeleton's `apiBaseUrlInterceptor`, never a service                                             | FE-DATA-01, FE-DATA-04 |
| Endpoint paths                      | `<feature>/models/<feature>-endpoint.enum.ts` → `enum OrderEndpoint { List = '/orders', Item = '/orders/{id}' }`, the contract's paths | FE-DATA-02, FE-CQ-01   |
| Request/response types              | `shared/api/generated/api-models.ts` (interfaces and enums, generated, never edited)                                                   | FE-DATA-03             |
| View models                         | `<feature>/models/<name>.model.ts`, mapped in the service                                                                              | FE-DATA-03             |
| Auth header, refresh, error mapping | interceptors in `core/http/` (see `fe-http-interceptors`)                                                                              | FE-DATA-04             |

## Service

```ts
import { Service, Signal, inject } from '@angular/core';
import { HttpClient, httpResource } from '@angular/common/http';
import { buildApiPath } from '@core/http/build-api-path.util';
import type { OrderResponse } from '@shared/api/generated/api-models';
import { OrderEndpoint } from '../../models/order-endpoint.enum';
import { OrderFilterValue, OrderViewModel } from '../../models/order.model';
import { OrderStatusFilter } from '../../models/order-status-filter.enum';

/** Reads and changes the current user's orders. */
@Service()
export class OrdersService {
  private readonly http = inject(HttpClient);

  /** Reactive list; re-fetches whenever `filter` changes. */
  createOrdersResource(filter: Signal<OrderFilterValue>) {
    return httpResource<OrderViewModel[]>(
      () => ({
        url: OrderEndpoint.List,
        params: filter().status === OrderStatusFilter.All ? {} : { status: filter().status },
      }),
      { parse: raw => (raw as OrderResponse[]).map(toOrderViewModel) }
    );
  }

  cancel(orderId: string) {
    return this.http.delete<void>(buildApiPath(OrderEndpoint.Item, { id: orderId }));
  }
}

function toOrderViewModel(dto: OrderResponse): OrderViewModel {
  return { id: dto.id, title: dto.title, total: dto.totalAmount, status: dto.status };
}
```

## After a write, show the answer at once

A successful `PUT`/`PATCH`/`POST`/`DELETE` updates every place that shows the data from the server's answer, in the same tick: the page's state signal and the session's user (header avatar, name). The person never reloads to see their change.

- Set the state from the response body, not from the form's values, so what is shown is what was stored.
- An image's URL comes from the response. If the server keeps the same URL for new content, the client adds a version (`?v=<updatedAt>`); a browser shows a cached old image for an unchanged URL.
- A photo URL comes from the API absolute (its file storage, later a bucket, builds it); the client uses it as it comes and never prefixes it.
- The signed-in user is one signal in the session store that the header, the menu and the profile read; a write sets it from the answer (or re-reads `GET /me` and sets it), so every place changes at once.
- A component test proves it: after the write's response, the card's and the header's `img[src]` are the new URL, without a reload.

## Checklist

- Reads that depend on signals → `httpResource()` returned from the service; the page reads `value()`, `isLoading()`, `error()`, calls `reload()` (FE-STATE-04).
- A reactive request returns `undefined` while its inputs are incomplete; the resource stays idle instead of firing a bad request.
- Writes → methods returning typed `Observable<T>`; the page subscribes (FE-DATA-05).
- Services never subscribe, show toasts, navigate or touch tokens (FE-DATA-04, FE-DATA-05).
- Map DTOs to view models in the service so templates never depend on wire names.
- No `any`: an unknown payload is `unknown` and narrowed (FE-DATA-03).
- Cross-folder imports use the aliases `@core/*`, `@shared/*`, `@env/*` (FE-STRUCT-08).
