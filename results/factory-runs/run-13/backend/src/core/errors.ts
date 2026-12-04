// Domain errors and the one handler that turns them into RFC 9457 problem details
// (BE-ERR-01, BE-ERR-02). Services throw these; only HTTP code replies.
import { Type, type Static } from '@sinclair/typebox';
import type { FastifyError, FastifyInstance, FastifyReply } from 'fastify';
import { HttpStatus } from './http-status.ts';

/** A field the request got wrong (validation): the frontend shows it next to that field. */
export const FieldProblem = Type.Object({ field: Type.String(), message: Type.String() });
export type FieldProblem = Static<typeof FieldProblem>;

/** What an error carries besides its status: the rule it enforces, the fields it names and the headers its answer needs. */
interface ErrorExtras {
  readonly rule?: string;
  readonly errors?: readonly FieldProblem[];
  readonly headers?: Readonly<Record<string, string>>;
}

export class DomainError extends Error {
  readonly status: HttpStatus;
  /** Domain rule id the error enforces, e.g. BKG-INV-001. */
  readonly rule: string | undefined;
  /** The fields of the request the error is about, named next to their own message (the contract's `errors`). */
  readonly errors: readonly FieldProblem[];
  /** Headers of the answer (`Retry-After`, `X-Sign-In-Attempts-Left`): numbers the client's own texts use. */
  readonly headers: Readonly<Record<string, string>>;

  constructor(message: string, status: HttpStatus, extras: ErrorExtras = {}) {
    super(message);
    this.status = status;
    this.rule = extras.rule;
    this.errors = extras.errors ?? [];
    this.headers = extras.headers ?? {};
  }
}

export class NotFound extends DomainError {
  override readonly name = 'NotFound';
  constructor(message: string, rule?: string) {
    super(message, HttpStatus.NotFound, { rule });
  }
}

export class Unauthorized extends DomainError {
  override readonly name = 'Unauthorized';
  constructor(message = 'Sign in first.', headers: Readonly<Record<string, string>> = {}) {
    super(message, HttpStatus.Unauthorized, { headers });
  }
}

export class Forbidden extends DomainError {
  override readonly name = 'Forbidden';
  constructor(message: string, rule?: string) {
    super(message, HttpStatus.Forbidden, { rule });
  }
}

export class Conflict extends DomainError {
  override readonly name = 'Conflict';
  constructor(message: string, rule?: string, errors: readonly FieldProblem[] = []) {
    super(message, HttpStatus.Conflict, { rule, errors });
  }
}

export class RuleViolation extends DomainError {
  override readonly name = 'RuleViolation';
  constructor(message: string, rule?: string, errors: readonly FieldProblem[] = []) {
    super(message, HttpStatus.UnprocessableEntity, { rule, errors });
  }
}

/** A 422 that names its field, as the contract asks (`errors`); the rule is named when the violation enforces one. */
export const buildFieldViolation = (field: string, message: string, rule?: string): RuleViolation =>
  new RuleViolation(message, rule, [{ field, message }]);

/** The client is told to wait: `Retry-After` says for how many seconds. */
export class TooManyRequests extends DomainError {
  override readonly name = 'TooManyRequests';
  constructor(message: string, retryAfterSeconds: number) {
    super(message, HttpStatus.TooManyRequests, {
      headers: { 'Retry-After': String(retryAfterSeconds) },
    });
  }
}

/** The error body of every operation (API contract, RFC 9457): one shape for every error. */
export const Problem = Type.Object({
  type: Type.Optional(Type.String()),
  title: Type.String(),
  status: Type.Integer(),
  detail: Type.Optional(Type.String()),
  rule: Type.Optional(Type.String()),
  errors: Type.Optional(Type.Array(FieldProblem)),
});
export type Problem = Static<typeof Problem>;

type ValidationIssue = NonNullable<FastifyError['validation']>[number];

/** An index in a path (`/amenities/1`): the form's field is the list, not its n-th item. */
const isIndex = (segment: string): boolean => /^\d+$/.test(segment);

/** `/checkIn` → `checkIn`, `/amenities/1` → `amenities`; a missing or an unknown property is named by its own field. */
function toFieldProblem(issue: ValidationIssue): FieldProblem {
  const params = issue.params as { missingProperty?: unknown; additionalProperty?: unknown };
  const named = params.missingProperty ?? params.additionalProperty;
  const path = issue.instancePath
    .split('/')
    .filter(segment => segment && !isIndex(segment))
    .join('.');
  const field = typeof named === 'string' ? [path, named].filter(Boolean).join('.') : path;
  return { field, message: issue.message ?? 'is not valid' };
}

/**
 * The client errors Fastify answers itself before any handler runs — a body that is not JSON, a
 * body too large, a media type it does not parse — by the title of their status, never a 500.
 */
const FRAMEWORK_CLIENT_ERRORS: Readonly<Partial<Record<number, string>>> = {
  [HttpStatus.BadRequest]: 'BadRequest',
  [HttpStatus.PayloadTooLarge]: 'PayloadTooLarge',
  [HttpStatus.UnsupportedMediaType]: 'UnsupportedMediaType',
};

function sendProblem(reply: FastifyReply, body: Problem): FastifyReply {
  return reply.code(body.status).type('application/problem+json').send(body);
}

export function installErrorHandler(app: FastifyInstance): void {
  // A path nobody serves — every /test/ path while test support is off — is a problem too.
  app.setNotFoundHandler((request, reply) =>
    sendProblem(reply, {
      type: 'about:blank',
      title: 'NotFound',
      status: HttpStatus.NotFound,
      detail: `There is nothing at ${request.method} ${request.url.split('?')[0]}.`,
    })
  );
  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (error instanceof DomainError)
      return sendProblem(reply.headers(error.headers), {
        type: 'about:blank',
        title: error.name,
        status: error.status,
        detail: error.message,
        ...(error.rule ? { rule: error.rule } : {}),
        ...(error.errors.length ? { errors: [...error.errors] } : {}),
      });
    if (error.validation)
      return sendProblem(reply, {
        type: 'about:blank',
        title: 'ValidationError',
        status: HttpStatus.UnprocessableEntity,
        detail: 'The request is not valid.',
        errors: error.validation.map(toFieldProblem),
      });
    const clientTitle = error.statusCode ? FRAMEWORK_CLIENT_ERRORS[error.statusCode] : undefined;
    if (clientTitle && error.statusCode)
      return sendProblem(reply, {
        type: 'about:blank',
        title: clientTitle,
        status: error.statusCode,
        detail: error.message,
      });
    request.log.error(error);
    return sendProblem(reply, {
      type: 'about:blank',
      title: 'InternalError',
      status: HttpStatus.InternalServerError,
      detail: 'Unexpected error.',
    });
  });
}
