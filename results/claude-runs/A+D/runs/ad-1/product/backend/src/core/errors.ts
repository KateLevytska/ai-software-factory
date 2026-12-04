// Domain errors and the one handler that turns them into RFC 9457 problem
// details (BE-ERR-01, BE-ERR-02). Services throw these; only HTTP code replies.
import { Type, type Static } from '@sinclair/typebox';
import type { FastifyError, FastifyInstance, FastifyReply } from 'fastify';
import { HttpStatus } from './http-status.ts';

export class DomainError extends Error {
  readonly status: HttpStatus;
  /** Domain rule id the error enforces, e.g. BKG-INV-001. */
  readonly rule: string | undefined;

  constructor(message: string, status: HttpStatus, rule?: string) {
    super(message);
    this.status = status;
    this.rule = rule;
  }
}

export class NotFound extends DomainError {
  override readonly name = 'NotFound';
  constructor(message: string, rule?: string) {
    super(message, HttpStatus.NotFound, rule);
  }
}

export class Unauthorized extends DomainError {
  override readonly name = 'Unauthorized';
  constructor(message = 'Sign in first.') {
    super(message, HttpStatus.Unauthorized);
  }
}

export class Forbidden extends DomainError {
  override readonly name = 'Forbidden';
  constructor(message: string, rule?: string) {
    super(message, HttpStatus.Forbidden, rule);
  }
}

export class Conflict extends DomainError {
  override readonly name = 'Conflict';
  constructor(message: string, rule?: string) {
    super(message, HttpStatus.Conflict, rule);
  }
}

export class RuleViolation extends DomainError {
  override readonly name = 'RuleViolation';
  constructor(message: string, rule?: string) {
    super(message, HttpStatus.UnprocessableEntity, rule);
  }
}

/**
 * A field the request got wrong that only the service can tell (an unknown customer's e-mail, an
 * unreadable map link): 422 with the field, so the client shows it next to that field.
 */
export class FieldViolation extends DomainError {
  override readonly name = 'ValidationError';
  readonly field: string;
  constructor(field: string, message: string, rule?: string) {
    super(message, HttpStatus.UnprocessableEntity, rule);
    this.field = field;
  }
}

/** Too many attempts (DEF-SEC-01): 429 with a message the client shows. */
export class TooManyAttempts extends DomainError {
  override readonly name = 'TooManyAttempts';
  constructor(message: string) {
    super(message, HttpStatus.TooManyRequests);
  }
}

/** A field the request got wrong (validation): the frontend shows it next to that field. */
export const FieldProblem = Type.Object({ field: Type.String(), message: Type.String() });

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

/** The answers of a route behind a session and a role: no session 401, another role 403. */
export const DENIED_RESPONSES = { 401: Problem, 403: Problem } as const;

type ValidationIssue = NonNullable<FastifyError['validation']>[number];

/**
 * `/checkIn` → `checkIn`; a missing property and a property the operation does not name
 * (BKG-RES-002: `stars=4` → 422 at `stars`) are named by their own field.
 */
function toFieldProblem(issue: ValidationIssue): Static<typeof FieldProblem> {
  const params = issue.params as { missingProperty?: unknown; additionalProperty?: unknown };
  const named = params.missingProperty ?? params.additionalProperty;
  const path = issue.instancePath.replace(/^\//, '').replace(/\//g, '.');
  const field = typeof named === 'string' ? [path, named].filter(Boolean).join('.') : path;
  return { field, message: issue.message ?? 'is not valid' };
}

/**
 * One problem per field: a nullable field (`anyOf` of a value and null) fails each branch, and the
 * client shows a field's first message only.
 */
function listFieldProblems(issues: readonly ValidationIssue[]): Static<typeof FieldProblem>[] {
  const byField = new Map<string, Static<typeof FieldProblem>>();
  for (const problem of issues.map(toFieldProblem))
    if (!byField.has(problem.field)) byField.set(problem.field, problem);
  return [...byField.values()];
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
  app.setErrorHandler((error: FastifyError, request, reply) => {
    if (error instanceof DomainError)
      return sendProblem(reply, {
        type: 'about:blank',
        title: error.name,
        status: error.status,
        detail: error.message,
        ...(error.rule ? { rule: error.rule } : {}),
        ...(error instanceof FieldViolation
          ? { errors: [{ field: error.field, message: error.message }] }
          : {}),
      });
    if (error.validation)
      return sendProblem(reply, {
        type: 'about:blank',
        title: 'ValidationError',
        status: HttpStatus.UnprocessableEntity,
        detail: 'The request is not valid.',
        errors: listFieldProblems(error.validation),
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
