import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { AppError, type FieldErrors } from './errors.ts';

/** What the API answers on an error: `{ error: { code, message, fields? } }`. */
export interface ErrorBody {
  error: { code: string; message: string; fields?: FieldErrors };
}

const FIELD_MESSAGES: Record<string, string> = {
  email: 'Введіть e-mail у форматі name@example.com',
  customerEmail: 'Введіть e-mail у форматі name@example.com',
  password: 'Введіть пароль',
  checkIn: 'Вкажіть дату заїзду у форматі РРРР-ММ-ДД',
  checkOut: 'Вкажіть дату виїзду у форматі РРРР-ММ-ДД',
  from: 'Вкажіть початок періоду у форматі РРРР-ММ-ДД',
  to: 'Вкажіть кінець періоду у форматі РРРР-ММ-ДД',
  guests: 'Вкажіть кількість гостей',
  phone: 'Введіть телефон у форматі +380 50 123 45 67',
  code: 'Введіть код з листа',
};

interface ValidationItem {
  instancePath: string;
  keyword: string;
  params: Record<string, unknown>;
  message?: string;
}

function fieldOf(item: ValidationItem): string {
  const missing = item.params['missingProperty'];
  const segments = item.instancePath.split('/').filter(Boolean);
  if (typeof missing === 'string') segments.push(missing);
  // A nested field reports its leaf name ('/visitor/email' → 'email') unless it is unknown.
  return segments.at(-1) ?? 'body';
}

/** Turns Ajv's validation errors into field errors of the API's format. */
export function validationFields(items: ValidationItem[]): FieldErrors {
  const fields: FieldErrors = {};
  for (const item of items) {
    const field = fieldOf(item);
    if (fields[field]) continue;
    fields[field] = FIELD_MESSAGES[field] ?? 'Перевірте це значення';
  }
  return fields;
}

export function errorHandler(error: FastifyError | AppError, request: FastifyRequest, reply: FastifyReply) {
  if (error instanceof AppError) {
    const body: ErrorBody = { error: { code: error.code, message: error.message } };
    if (error.fields) body.error.fields = error.fields;
    return reply.status(error.status).send(body);
  }
  if (error.validation) {
    const body: ErrorBody = {
      error: {
        code: 'VALIDATION_FAILED',
        message: 'Перевірте введені дані',
        fields: validationFields(error.validation as ValidationItem[]),
      },
    };
    return reply.status(422).send(body);
  }
  const status = error.statusCode && error.statusCode >= 400 && error.statusCode < 500 ? error.statusCode : 500;
  if (status === 500) request.log.error({ err: error }, 'unhandled error');
  const message =
    status === 413
      ? 'Файл завеликий'
      : status === 415
        ? 'Непідтримуваний формат файлу'
        : status === 500
          ? 'Сталася помилка на сервері. Спробуйте ще раз пізніше'
          : 'Некоректний запит';
  return reply.status(status).send({ error: { code: error.code ?? 'ERROR', message } } satisfies ErrorBody);
}
