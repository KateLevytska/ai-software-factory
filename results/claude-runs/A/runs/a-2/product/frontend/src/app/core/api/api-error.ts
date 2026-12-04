import { HttpErrorResponse } from '@angular/common/http';
import type { FieldTree } from '@angular/forms/signals';

/** An error of the API in a shape the screens can show: a message and the errors of fields. */
export interface ApiProblem {
  status: number;
  code: string;
  message: string;
  fields: Record<string, string>;
}

const OFFLINE = 'Немає зв’язку з сервером. Перевірте інтернет і спробуйте ще раз';
const FALLBACK = 'Щось пішло не так. Спробуйте ще раз';

export function toProblem(error: unknown): ApiProblem {
  if (error instanceof HttpErrorResponse) {
    const body = error.error?.error;
    if (body && typeof body.message === 'string') {
      return { status: error.status, code: body.code ?? 'ERROR', message: body.message, fields: body.fields ?? {} };
    }
    return { status: error.status, code: 'ERROR', message: error.status === 0 ? OFFLINE : FALLBACK, fields: {} };
  }
  return { status: 0, code: 'ERROR', message: FALLBACK, fields: {} };
}

/** The API's field errors as Signal Forms errors of the matching fields; fields the form lacks are left out. */
export function fieldErrors(problem: ApiProblem, fields: Record<string, FieldTree<unknown>>) {
  return Object.entries(problem.fields)
    .filter(([name]) => fields[name])
    .map(([name, message]) => ({ kind: 'server', message, fieldTree: fields[name]! }));
}
