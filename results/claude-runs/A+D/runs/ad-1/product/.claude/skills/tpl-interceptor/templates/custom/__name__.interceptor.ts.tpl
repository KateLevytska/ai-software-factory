import { HttpInterceptorFn } from '@angular/common/http';

/** __Name__ interceptor; register it in app.config.ts before errorInterceptor (FE-HTTP-01). */
export const __nameCamel__Interceptor: HttpInterceptorFn = (req, next) => next(req);
