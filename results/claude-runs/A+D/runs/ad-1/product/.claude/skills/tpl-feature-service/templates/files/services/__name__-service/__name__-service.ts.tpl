import { Service, Signal, inject } from '@angular/core';
import { HttpClient, HttpParams, httpResource } from '@angular/common/http';
import { buildApiPath } from '@core/http/build-api-path.util';
import { __Name__Endpoint } from '../../models/__name__-endpoint.enum';
import { __Name__ViewModel } from '../../models/__name__.model';

/** Reads and changes __name__ data through the API by its paths only: the base URL is the interceptor's (FE-DATA-01 … FE-DATA-05). */
@Service()
export class __Name__Service {
  private readonly http = inject(HttpClient);

  /** Reactive list; stays idle while `query` is undefined (FE-STATE-04). */
  listResource(query: Signal<Readonly<Record<string, string>> | undefined>) {
    return httpResource<__Name__ViewModel[]>(() => {
      const params = query();
      return params
        ? { url: __Name__Endpoint.List, params: new HttpParams({ fromObject: params }) }
        : undefined;
    });
  }

  remove(id: string) {
    return this.http.delete<void>(buildApiPath(__Name__Endpoint.Item, { id }));
  }
}
